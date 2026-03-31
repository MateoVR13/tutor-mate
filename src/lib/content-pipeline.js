// Pipeline de procesamiento de contenido del profesor
// Módulo separado para evitar imports circulares entre rutas API
// Flujo: Extraer texto (Gemini Vision) → Analizar → Generar preguntas → Validar → Guardar
import prisma from '@/lib/db';
import { extractTextFromFile, truncateText } from '@/lib/file-extractor';
import { documentAnalyzerAgent } from '@/lib/agents/document-analyzer';
import { contentQuestionGeneratorAgent } from '@/lib/agents/content-question-generator';
import { contentValidatorAgent } from '@/lib/agents/content-validator';

/**
 * Pipeline asíncrono de procesamiento de contenido
 * 
 * @param {string} contentId - ID del contenido en BD
 * @param {string} filePath - Ruta al archivo subido
 * @param {string} mimeType - Tipo MIME del archivo
 * @param {string} fileName - Nombre del archivo
 * @param {number} schoolGrade - Grado escolar
 * @param {string|null} existingText - Texto previamente extraído (para regeneración)
 */
export async function processContentAsync(contentId, filePath, mimeType, fileName, schoolGrade, existingText = null) {
    try {
        console.log(`[CONTENT-PIPELINE] ═══════════════════════════════════════`);
        console.log(`[CONTENT-PIPELINE] Iniciando pipeline para ${contentId}`);
        console.log(`[CONTENT-PIPELINE] Archivo: ${fileName} (${mimeType})`);
        console.log(`[CONTENT-PIPELINE] ═══════════════════════════════════════`);

        // ═══════════════════════════════════════
        // PASO 1: EXTRAER TEXTO DEL DOCUMENTO
        // ═══════════════════════════════════════
        let text;
        let extractionMethod = 'existing';
        
        if (existingText && existingText.length > 200) {
            // Verificar calidad del texto existente
            const isGarbage = isLowQualityText(existingText);
            if (isGarbage) {
                console.log(`[CONTENT-PIPELINE] ⚠️ Texto existente es de baja calidad (posiblemente metadatos PDF). Re-extrayendo con Gemini Vision...`);
                const extracted = await extractTextFromFile(filePath, mimeType);
                text = extracted.text;
                extractionMethod = extracted.method;
            } else {
                text = existingText;
                console.log(`[CONTENT-PIPELINE] Reutilizando texto existente (${text.length} chars)`);
            }
        } else {
            console.log(`[CONTENT-PIPELINE] Extrayendo texto del archivo...`);
            const extracted = await extractTextFromFile(filePath, mimeType);
            text = extracted.text;
            extractionMethod = extracted.method;
        }

        console.log(`[CONTENT-PIPELINE] Método de extracción: ${extractionMethod}`);
        console.log(`[CONTENT-PIPELINE] Texto extraído: ${text?.length || 0} chars`);

        if (!text || text.trim().length < 100) {
            console.error(`[CONTENT-PIPELINE] ❌ Texto insuficiente para generar preguntas`);
            await prisma.teacherContent.update({
                where: { id: contentId },
                data: {
                    status: 'error',
                    extractedText: 'No se pudo extraer contenido matemático del documento. Asegúrese de que el PDF contenga texto legible.',
                },
            });
            return;
        }

        // Guardar el texto extraído de buena calidad
        await prisma.teacherContent.update({
            where: { id: contentId },
            data: { extractedText: truncateText(text, 50000) },
        });

        const truncated = truncateText(text);

        // ═══════════════════════════════════════
        // PASO 2: ANALIZAR DOCUMENTO CON IA
        // ═══════════════════════════════════════
        console.log(`[CONTENT-PIPELINE] Analizando contenido matemático...`);
        const analysis = await documentAnalyzerAgent(truncated, schoolGrade, fileName);

        const mainTopic = analysis?.temaPrincipal || 'General';
        const forbiddenTopics = analysis?.temasProhibidos || [];
        
        console.log(`[CONTENT-PIPELINE] ┌─ Tema principal: "${mainTopic}"`);
        console.log(`[CONTENT-PIPELINE] ├─ Conceptos: ${(analysis.conceptosClave || []).length}`);
        console.log(`[CONTENT-PIPELINE] ├─ Fórmulas: ${(analysis.formulasIdentificadas || []).length}`);
        console.log(`[CONTENT-PIPELINE] ├─ Ejemplos: ${(analysis.ejemplosResueltos || []).length}`);
        console.log(`[CONTENT-PIPELINE] ├─ Procedimientos: ${(analysis.procedimientosMatematicos || []).length}`);
        console.log(`[CONTENT-PIPELINE] └─ Temas prohibidos: [${forbiddenTopics.join(', ')}]`);

        // Guardar análisis
        await prisma.teacherContent.update({
            where: { id: contentId },
            data: {
                keyConcepts: JSON.stringify(analysis),
                status: 'analyzing',
            },
        });

        // ═══════════════════════════════════════
        // PASO 3: GENERAR PREGUNTAS
        // ═══════════════════════════════════════
        const numQuestions = Math.min(analysis.cantidadPreguntasSugerida || 10, 15);
        console.log(`[CONTENT-PIPELINE] Generando ${numQuestions} preguntas sobre "${mainTopic}"...`);
        
        const questions = await contentQuestionGeneratorAgent(
            truncated,
            analysis.conceptosClave,
            schoolGrade,
            numQuestions,
            analysis
        );

        console.log(`[CONTENT-PIPELINE] Preguntas generadas: ${questions.length}`);

        if (questions.length === 0) {
            console.error(`[CONTENT-PIPELINE] ❌ No se generaron preguntas`);
            await prisma.teacherContent.update({
                where: { id: contentId },
                data: { status: 'error' },
            });
            return;
        }

        // ═══════════════════════════════════════
        // PASO 4: VALIDAR CALIDAD
        // ═══════════════════════════════════════
        console.log(`[CONTENT-PIPELINE] Validando ${questions.length} preguntas...`);
        const documentTopics = (analysis.temasIdentificados || []).map(t => t.tema);
        const validation = await contentValidatorAgent(
            questions,
            mainTopic,
            documentTopics,
            schoolGrade
        );

        const approvedQuestions = validation.approved || questions;
        const rejectedCount = (validation.rejected || []).length;

        if (rejectedCount > 0) {
            console.log(`[CONTENT-PIPELINE] ✅ ${approvedQuestions.length} aprobadas | ❌ ${rejectedCount} rechazadas`);
            (validation.rejected || []).forEach(r => {
                console.log(`  ❌ Score ${r.score || 'N/A'}: "${(r.text || '').substring(0, 60)}..." — ${r.rejectionReason || 'Baja calidad'}`);
            });
        }

        // ═══════════════════════════════════════
        // PASO 5: GUARDAR EN BASE DE DATOS
        // ═══════════════════════════════════════
        for (const q of approvedQuestions) {
            await prisma.contentQuestion.create({
                data: {
                    contentId,
                    text: q.text,
                    options: JSON.stringify(q.options),
                    correctOption: q.correctOption,
                    topic: q.topic,
                    subtopic: q.subtopic || null,
                    difficulty: q.difficulty,
                    explanation: q.explanation || null,
                    conceptRelated: q.sourceReference || q.conceptRelated || null,
                    isApproved: false,
                    isManual: false,
                },
            });
        }

        // Marcar como listo
        await prisma.teacherContent.update({
            where: { id: contentId },
            data: { status: 'ready' },
        });

        console.log(`[CONTENT-PIPELINE] ═══════════════════════════════════════`);
        console.log(`[CONTENT-PIPELINE] ✅ Pipeline completado exitosamente`);
        console.log(`[CONTENT-PIPELINE] ${approvedQuestions.length} preguntas guardadas (${rejectedCount} rechazadas)`);
        console.log(`[CONTENT-PIPELINE] ═══════════════════════════════════════`);

    } catch (error) {
        console.error(`[CONTENT-PIPELINE] ❌ Error fatal:`, error);
        await prisma.teacherContent.update({
            where: { id: contentId },
            data: { status: 'error' },
        }).catch(() => {});
    }
}

/**
 * Detecta si un texto extraído es de baja calidad (metadatos PDF, basura, etc.)
 * Estas son heurísticas para identificar cuando pdf-parse extrajo metadatos
 * en lugar del contenido real del documento.
 */
function isLowQualityText(text) {
    if (!text || text.length < 100) return true;

    const lines = text.split('\n').filter(l => l.trim().length > 0);
    const totalWords = text.split(/\s+/).length;

    // Señales de metadatos de PDF
    const metadataSignals = [
        /\b(MediaBox|CropBox|BleedBox|TrimBox)\b/i,
        /\b\d+\s+\d+\s+obj\b/,
        /\/Type\s+\/Page/,
        /endobj/,
        /stream\s/,
        /xref/,
        /BBox\s*\[/,
        /\bImage\d+\b.*\d+\s*×\s*\d+/i, // "Image5 747 × 1025"
        /^\s*\d+\s+\d+\s*$/gm,           // Solo pares de números (coordenadas)
        /\/Filter\s*\//,
        /\bobj\b.*\bendobj\b/s,
    ];

    let metadataMatches = 0;
    for (const signal of metadataSignals) {
        if (signal.test(text)) metadataMatches++;
    }

    // Si 3+ señales de metadatos, es basura
    if (metadataMatches >= 3) return true;

    // Si la mayoría del texto son números y puntuación (no palabras reales)
    const meaningfulWords = text.match(/[a-záéíóúñ]{3,}/gi) || [];
    if (meaningfulWords.length < totalWords * 0.15) return true;

    // Muy pocas palabras para un documento
    if (totalWords < 50) return true;

    return false;
}
