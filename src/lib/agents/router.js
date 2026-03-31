import { callGeminiJSON } from '../gemini';
import { ROUTER_PROMPT } from '../prompts';

export async function routerAgent(studentMessage, context) {
    const enrichedMessage = `
Mensaje del estudiante: "${studentMessage}"
Contexto: Nivel ${context.level}, Tema: ${context.topic || 'no definido'}
Está en medio de un ejercicio: ${context.hasActiveQuestion ? 'sí' : 'no'}
  `;

    const result = await callGeminiJSON(ROUTER_PROMPT, enrichedMessage);

    if (!result) {
        return {
            intencion: 'resolver_ejercicio',
            requiere_evaluacion: true,
            contexto: 'fallback por error de parsing',
        };
    }

    return result;
}
