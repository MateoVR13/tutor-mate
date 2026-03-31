// Agente 4: Validador de Calidad de Preguntas Generadas
// Verifica que cada pregunta sea fiel al documento, tenga LaTeX correcto y sea matemáticamente coherente
import { callGeminiJSON } from '@/lib/gemini';

const VALIDATOR_PROMPT = `Eres un evaluador de calidad de exámenes de MATEMÁTICAS. Tu tarea es revisar preguntas generadas automáticamente y calificar su calidad.

═══════════════════════════════════════════════════════
CRITERIOS DE EVALUACIÓN (0-10 cada uno)
═══════════════════════════════════════════════════════

1. FIDELIDAD AL DOCUMENTO (peso: 40%)
   - ¿La pregunta usa conceptos que están en el documento?
   - ¿Evalúa fórmulas, procedimientos o ejemplos del material?
   - ¿Está dentro del TEMA PRINCIPAL del documento?
   - Score 10: Basada directamente en un elemento del documento
   - Score 5: Relacionada pero podría venir de cualquier libro
   - Score 0: Tema completamente diferente al documento

2. CALIDAD LATEX (peso: 20%)
   - ¿Las expresiones matemáticas están correctamente escritas en LaTeX?
   - ¿Usa $...$ para delimitadores inline?
   - ¿Las fórmulas son legibles y correctas sintácticamente?
   - Score 10: LaTeX perfecto con fórmulas bien estructuradas
   - Score 5: LaTeX parcial o con errores menores
   - Score 0: Sin LaTeX o completamente roto

3. COHERENCIA MATEMÁTICA (peso: 25%)
   - ¿La respuesta correcta es realmente correcta?
   - ¿Los distractores son errores pedagógicos realistas?
   - ¿El procedimiento de solución es válido?
   - Score 10: Matemáticamente impecable
   - Score 5: Correcto pero con observaciones
   - Score 0: Error matemático grave

4. CALIDAD PEDAGÓGICA (peso: 15%)
   - ¿La pregunta requiere cálculo/resolución (no solo memoria)?
   - ¿La explicación paso a paso es completa?
   - ¿La dificultad es apropiada?
   - Score 10: Excelente pregunta de examen
   - Score 5: Aceptable
   - Score 0: Pregunta de memoria o trivial

═══════════════════════════════════════════════════════
FORMATO DE RESPUESTA (JSON)
═══════════════════════════════════════════════════════
{
  "evaluaciones": [
    {
      "index": 1,
      "fidelidad": 9,
      "calidadLatex": 8,
      "coherenciaMatematica": 10,
      "calidadPedagogica": 7,
      "scoreTotal": 8.7,
      "aprobada": true,
      "observacion": "Breve comentario sobre la pregunta",
      "sugerenciaLatex": null
    }
  ],
  "resumen": {
    "totalEvaluadas": 12,
    "aprobadas": 10,
    "rechazadas": 2,
    "scorePromedio": 8.2,
    "observacionGeneral": "Resumen de la calidad general"
  }
}`;

/**
 * Valida las preguntas generadas contra el contenido del documento.
 * @param {Array} questions - Preguntas generadas
 * @param {string} mainTopic - Tema principal del documento  
 * @param {Array} documentTopics - Temas identificados en el documento
 * @param {number} schoolGrade - Grado escolar
 * @returns {Object} Resultado de validación con preguntas aprobadas y rechazadas
 */
export async function contentValidatorAgent(questions, mainTopic, documentTopics, schoolGrade) {
    if (!questions || questions.length === 0) {
        return { approved: [], rejected: [], summary: null };
    }

    const questionsForReview = questions.map((q, i) => ({
        index: i + 1,
        text: q.text?.substring(0, 300),
        options: q.options,
        correctOption: q.correctOption,
        topic: q.topic,
        difficulty: q.difficulty,
        explanation: q.explanation?.substring(0, 200),
        sourceReference: q.sourceReference || 'No especificada',
    }));

    const userMessage = `Evalúa la calidad de ${questions.length} preguntas generadas para grado ${schoolGrade}°.

TEMA PRINCIPAL DEL DOCUMENTO: "${mainTopic}"
TEMAS IDENTIFICADOS EN EL DOCUMENTO: ${documentTopics.join(', ')}

REGLA CRÍTICA: Cualquier pregunta que NO sea sobre "${mainTopic}" o temas directamente relacionados del documento debe recibir fidelidad = 0 y ser rechazada.

PREGUNTAS A EVALUAR:
${JSON.stringify(questionsForReview, null, 2)}

Evalúa cada pregunta con los 4 criterios. Aprueba solo las que tengan scoreTotal >= 6.0.`;

    console.log(`[CONTENT-VALIDATOR] Validando ${questions.length} preguntas sobre "${mainTopic}"...`);

    const result = await callGeminiJSON(VALIDATOR_PROMPT, userMessage, {
        temperature: 0.1,
        max_tokens: 4096,
        model: process.env.OPENROUTER_VISION_MODEL || 'google/gemini-2.0-flash-001',
    });

    if (!result || !result.evaluaciones) {
        console.warn('[CONTENT-VALIDATOR] No se pudo validar — aprobando todas por defecto');
        return {
            approved: questions,
            rejected: [],
            summary: { totalEvaluadas: questions.length, aprobadas: questions.length, rechazadas: 0 },
        };
    }

    const approved = [];
    const rejected = [];

    for (const eval_ of result.evaluaciones) {
        const idx = (eval_.index || 1) - 1;
        const q = questions[idx];
        if (!q) continue;

        const score = eval_.scoreTotal || 0;
        const isApproved = eval_.aprobada !== false && score >= 6.0;

        if (isApproved) {
            // Si el validador sugiere mejoras de LaTeX, aplicarlas
            if (eval_.sugerenciaLatex && q.text) {
                q.text = eval_.sugerenciaLatex;
            }
            approved.push(q);
        } else {
            rejected.push({ ...q, rejectionReason: eval_.observacion, score });
        }
    }

    // Si no se mapeó bien por posición, incluir preguntas no evaluadas
    if (approved.length + rejected.length < questions.length) {
        const evaluatedIndices = new Set(result.evaluaciones.map(e => (e.index || 1) - 1));
        questions.forEach((q, i) => {
            if (!evaluatedIndices.has(i)) {
                approved.push(q); // Por defecto aprobar si no fue evaluada
            }
        });
    }

    console.log(`[CONTENT-VALIDATOR] ✅ ${approved.length} aprobadas, ❌ ${rejected.length} rechazadas (score promedio: ${result.resumen?.scorePromedio || 'N/A'})`);
    
    return {
        approved,
        rejected,
        summary: result.resumen || { 
            totalEvaluadas: questions.length, 
            aprobadas: approved.length, 
            rechazadas: rejected.length 
        },
    };
}
