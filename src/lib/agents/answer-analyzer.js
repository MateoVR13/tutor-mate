// Agente Analizador de Respuestas
// Analiza cada respuesta incorrecta: identifica errores, explica por que, detecta conceptos debiles
import { callGeminiJSON } from '@/lib/gemini';

const ANSWER_ANALYZER_PROMPT = `Eres un analizador experto de respuestas de examenes de matematicas para estudiantes de bachillerato en Colombia.

INSTRUCCIONES:
1. Recibes la lista de preguntas con las respuestas del estudiante.
2. Para CADA pregunta incorrecta, debes:
   a) Identificar el tema y concepto especifico que fallo
   b) Clasificar el tipo de error (conceptual, procedimental, aritmetico, interpretacion)
   c) Explicar POR QUE la respuesta seleccionada es incorrecta
   d) Explicar POR QUE la respuesta correcta es la correcta
   e) Detectar si hay un patron de confusion (ej: confunde numerador/denominador)

TIPOS DE ERROR:
- "conceptual": No entiende el concepto matematico base
- "procedimental": Entiende el concepto pero aplica mal el procedimiento
- "aritmetico": Error de calculo numerico
- "interpretacion": No comprendio bien el enunciado de la pregunta

FORMATO DE RESPUESTA (JSON):
{
  "totalCorrect": 10,
  "totalIncorrect": 5,
  "analysis": [
    {
      "questionIndex": 5,
      "questionText": "texto de la pregunta",
      "topic": "Fracciones",
      "selectedOption": "B",
      "correctOption": "C",
      "errorType": "conceptual",
      "conceptoDebil": "Operaciones con fracciones - confusion entre numerador y denominador",
      "explicacionError": "El estudiante selecciono B porque probablemente confundio el numerador con el denominador al simplificar la fraccion.",
      "explicacionCorrecta": "La respuesta correcta es C porque al dividir fracciones se multiplica por el reciproco...",
      "patronDetectado": "Confusion entre numerador y denominador"
    }
  ],
  "patrones": [
    {
      "patron": "Confusion con fracciones",
      "frecuencia": 3,
      "gravedad": "alta"
    }
  ]
}`;

export async function answerAnalyzerAgent(questions, studentAnswers, schoolGrade) {
    const questionsWithAnswers = questions.map((q, i) => ({
        index: q.index,
        text: q.text,
        options: q.options,
        correctOption: q.correctOption,
        selectedOption: studentAnswers[i] || null,
        isCorrect: (studentAnswers[i] || '').toUpperCase() === q.correctOption.toUpperCase(),
        topic: q.topic,
        difficulty: q.difficulty,
    }));

    const userMessage = `Analiza las respuestas de un estudiante de grado ${schoolGrade} en su examen diagnostico de matematicas.

PREGUNTAS Y RESPUESTAS:
${JSON.stringify(questionsWithAnswers, null, 2)}

Analiza SOLO las preguntas incorrectas. Identifica errores, explica por que estan mal, y detecta patrones de error.`;

    const result = await callGeminiJSON(ANSWER_ANALYZER_PROMPT, userMessage);

    if (!result) {
        return {
            totalCorrect: questionsWithAnswers.filter(q => q.isCorrect).length,
            totalIncorrect: questionsWithAnswers.filter(q => !q.isCorrect).length,
            analysis: [],
            patrones: [],
        };
    }

    return result;
}
