import { callGeminiJSON } from '../gemini';
import { EVALUATOR_PROMPT } from '../prompts';

export async function evaluatorAgent(studentAnswer, correctAnswer, questionContent) {
    const message = `
Pregunta: ${questionContent}
Respuesta correcta: ${correctAnswer}
Respuesta del estudiante: ${studentAnswer}

Evalúa si la respuesta del estudiante es correcta. Acepta equivalencias matemáticas.
`;

    const result = await callGeminiJSON(EVALUATOR_PROMPT, message);

    if (!result) {
        return {
            correcto: false,
            tipo_error: 'interpretacion',
            concepto_debil: 'No se pudo evaluar la respuesta',
        };
    }

    return {
        correcto: result.correcto || false,
        tipo_error: result.tipo_error || 'none',
        concepto_debil: result.concepto_debil || 'none',
    };
}
