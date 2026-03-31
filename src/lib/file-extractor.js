// Utilidad de extracción de texto de documentos
// ESTRATEGIA: Gemini Vision (primario) → pdf-parse (fallback)
// Gemini 2.0 Flash puede leer PDFs directamente y extraer contenido matemático
import fs from 'fs';
import path from 'path';

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const OPENROUTER_VISION_MODEL = process.env.OPENROUTER_VISION_MODEL || 'google/gemini-2.0-flash-001';
const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';

/**
 * Extrae texto de un archivo usando Gemini Vision como método principal.
 * Gemini 2.0 Flash puede "ver" PDFs con fórmulas, gráficas y contenido escaneado
 * que pdf-parse no puede leer.
 * 
 * @param {string} filePath - Ruta absoluta al archivo
 * @param {string} mimeType - Tipo MIME del archivo
 * @returns {Promise<{text: string, pages?: number, method: string}>}
 */
export async function extractTextFromFile(filePath, mimeType) {
    if (!fs.existsSync(filePath)) {
        throw new Error(`Archivo no encontrado: ${filePath}`);
    }

    // Intentar primero con Gemini Vision para PDFs
    if (mimeType === 'application/pdf' && OPENROUTER_API_KEY) {
        try {
            console.log(`[FILE-EXTRACTOR] Extrayendo con Gemini Vision (PDF)...`);
            const result = await extractWithGeminiVision(filePath, mimeType);
            if (result.text && result.text.trim().length > 200) {
                console.log(`[FILE-EXTRACTOR] ✅ Gemini Vision: ${result.text.length} chars extraídos`);
                return result;
            }
            console.log(`[FILE-EXTRACTOR] ⚠️ Gemini Vision devolvió texto insuficiente, usando fallback...`);
        } catch (error) {
            console.error(`[FILE-EXTRACTOR] Error con Gemini Vision:`, error.message);
        }
    }

    // Fallback a extracción local
    const buffer = fs.readFileSync(filePath);

    switch (mimeType) {
        case 'application/pdf':
            return extractFromPDF(buffer);
        case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
        case 'application/msword':
            return extractFromDOCX(buffer);
        default:
            return { text: buffer.toString('utf-8'), pages: 1, method: 'plaintext' };
    }
}

/**
 * Usa Gemini 2.0 Flash con visión para leer el contenido de un PDF.
 * Envía el archivo como base64 y pide una extracción completa del contenido matemático.
 */
async function extractWithGeminiVision(filePath, mimeType) {
    const buffer = fs.readFileSync(filePath);
    const base64 = buffer.toString('base64');

    const extractionPrompt = `Eres un extractor de texto especializado en documentos matemáticos y académicos.

Tu tarea es EXTRAER TODO el contenido textual y matemático de este documento PDF de forma COMPLETA y FIEL.

INSTRUCCIONES CRÍTICAS:
1. Extraer TODO el texto visible en el documento, página por página.
2. Transcribir TODAS las fórmulas, ecuaciones y expresiones matemáticas usando notación LaTeX ($...$).
   - Fracciones: $\\frac{a}{b}$
   - Integrales: $\\int_{a}^{b} f(x) dx$
   - Límites: $\\lim_{x \\to a} f(x)$
   - Derivadas: $\\frac{d}{dx}$, $f'(x)$
   - Sumatorias: $\\sum_{i=1}^{n}$
   - Raíces: $\\sqrt{x}$, $\\sqrt[n]{x}$
   - Potencias: $x^{n}$
   - Subíndices: $x_{i}$
3. Transcribir TODOS los ejemplos resueltos con sus pasos completos.
4. Transcribir TODOS los ejercicios propuestos.
5. Mantener la estructura del documento: títulos, secciones, párrafos.
6. Incluir descripciones de gráficas, tablas o diagramas si los hay.

REGLAS ESTRICTAS:
- NO resumas ni parafrasees. Extrae el texto COMPLETO.
- NO omitas ninguna fórmula o expresión matemática.
- NO inventes contenido que no esté en el documento.
- NO incluyas metadatos del PDF (dimensiones, resolución, número de objetos).
- SOLO incluye el CONTENIDO VISIBLE del documento (texto, fórmulas, gráficas descritas).
- Ignora completamente: headers/footers técnicos, marcas de agua, números de página irrelevantes.

FORMATO DE SALIDA:
Devuelve el texto extraído directamente, organizado por secciones/páginas si aplica.
Usa LaTeX para TODAS las expresiones matemáticas.`;

    const messages = [
        {
            role: 'user',
            content: [
                { type: 'text', text: extractionPrompt },
                {
                    type: 'image_url',
                    image_url: {
                        url: `data:${mimeType};base64,${base64}`,
                    },
                },
            ],
        },
    ];

    const res = await fetch(OPENROUTER_URL, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
            'HTTP-Referer': 'http://localhost:3000',
            'X-Title': 'YedaTech Tutor - PDF Extractor',
        },
        body: JSON.stringify({
            model: OPENROUTER_VISION_MODEL,
            messages,
            temperature: 0.05, // Mínima creatividad — solo transcribir
            max_tokens: 16000, // Espacio amplio para documentos largos
        }),
    });

    if (!res.ok) {
        const errorText = await res.text();
        throw new Error(`Gemini Vision API error: ${res.status} - ${errorText}`);
    }

    const data = await res.json();
    const text = data.choices?.[0]?.message?.content || '';

    // Limpiar formato markdown si Gemini responde con ello
    const cleaned = text
        .replace(/^```[a-z]*\n?/gm, '')
        .replace(/```\s*$/gm, '')
        .trim();

    return {
        text: cleaned,
        pages: 1, // No sabemos el conteo exacto de páginas
        method: 'gemini-vision',
    };
}

async function extractFromPDF(buffer) {
    try {
        const pdfParse = (await import('pdf-parse')).default;
        const data = await pdfParse(buffer);

        // Verificar que pdf-parse extrajo contenido útil y no solo metadatos
        const text = data.text || '';
        const hasUsefulContent = text.length > 200 &&
            !text.match(/^[\s\d\.\,\;\:\(\)\/\%\n\r\t]+$/) && // No solo números y puntuación
            text.split(/\s+/).length > 50; // Al menos 50 palabras

        if (!hasUsefulContent) {
            console.warn(`[FILE-EXTRACTOR] pdf-parse extrajo texto de baja calidad (${text.length} chars, posiblemente metadatos)`);
            return { text: '', pages: data.numpages || 1, method: 'pdf-parse-empty' };
        }

        return {
            text: data.text,
            pages: data.numpages || 1,
            method: 'pdf-parse',
        };
    } catch (error) {
        console.error('[FILE-EXTRACTOR] Error extrayendo PDF:', error.message);
        return { text: '', pages: 1, method: 'pdf-parse-error' };
    }
}

async function extractFromDOCX(buffer) {
    try {
        const mammoth = await import('mammoth');
        const result = await mammoth.extractRawText({ buffer });
        return {
            text: result.value || '',
            pages: Math.ceil((result.value || '').length / 3000),
            method: 'mammoth',
        };
    } catch (error) {
        console.error('[FILE-EXTRACTOR] Error extrayendo DOCX:', error.message);
        return { text: '', pages: 0, method: 'mammoth-error' };
    }
}

/**
 * Determina si un MIME type es soportado
 */
export function isSupportedFileType(mimeType) {
    const supported = [
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/msword',
        'text/plain',
    ];
    return supported.includes(mimeType);
}

/**
 * Genera un nombre de archivo seguro
 */
export function safeFileName(original) {
    const ext = path.extname(original);
    const base = path.basename(original, ext)
        .replace(/[^a-zA-Z0-9_\-\s]/g, '')
        .replace(/\s+/g, '_')
        .substring(0, 50);
    const timestamp = Date.now();
    return `${base}_${timestamp}${ext}`;
}

/**
 * Trunca texto para caber en el contexto de Gemini
 */
export function truncateText(text, maxChars = 30000) {
    if (!text || text.length <= maxChars) return text;
    return text.substring(0, maxChars) + '\n\n[... TEXTO TRUNCADO POR LONGITUD ...]';
}
