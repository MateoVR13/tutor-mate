// Agente de Recomendaciones de Aprendizaje
// Genera plan de estudio personalizado con prioridades y estrategias
import { callGeminiJSON } from '@/lib/gemini';

const RECOMMENDATIONS_PROMPT = `Eres un consejero academico experto en matematicas para estudiantes de bachillerato en Colombia.

INSTRUCCIONES:
1. Recibes el diagnostico academico del estudiante y su grado.
2. Genera RECOMENDACIONES DE ESTUDIO personalizadas que incluyan:
   a) Temas organizados por PRIORIDAD (alta, media, baja)
   b) Ejercicios recomendados para cada tema
   c) Estrategia de mejora paso a paso
   d) Recursos sugeridos
   e) Meta de tiempo estimada

FORMATO DE RESPUESTA (JSON):
{
  "planDeEstudio": {
    "resumen": "Descripcion general del plan de estudio recomendado",
    "duracionEstimada": "4-6 semanas",
    "metaPrincipal": "Cerrar brecha en algebra y fortalecer bases aritmeticas"
  },
  "temasPorPrioridad": {
    "alta": [
      {
        "tema": "Algebra basica",
        "razon": "Base necesaria para temas avanzados",
        "ejerciciosRecomendados": [
          "Resolver 10 ecuaciones lineales de primer grado",
          "Practicar simplificacion de expresiones algebraicas"
        ],
        "tiempoEstimado": "2 semanas"
      }
    ],
    "media": [
      {
        "tema": "Fracciones",
        "razon": "Errores frecuentes en operaciones",
        "ejerciciosRecomendados": [
          "Sumar y restar fracciones con diferente denominador",
          "Convertir entre fracciones, decimales y porcentajes"
        ],
        "tiempoEstimado": "1 semana"
      }
    ],
    "baja": [
      {
        "tema": "Geometria basica",
        "razon": "Buen dominio pero puede mejorar",
        "ejerciciosRecomendados": [
          "Calcular areas de figuras compuestas"
        ],
        "tiempoEstimado": "3 dias"
      }
    ]
  },
  "estrategia": [
    "1. Comenzar con ejercicios basicos de algebra durante la primera semana",
    "2. Avanzar a problemas mas complejos gradualmente",
    "3. Reforzar fracciones en paralelo con ejercicios diarios cortos"
  ],
  "consejos": [
    "Dedica al menos 30 minutos diarios a matematicas",
    "Intenta resolver problemas sin calculadora para fortalecer calculo mental"
  ]
}`;

export async function learningRecommendationsAgent(diagnosis, schoolGrade) {
    const userMessage = `Genera recomendaciones de estudio personalizadas para un estudiante de grado ${schoolGrade} basado en este diagnostico:

${JSON.stringify(diagnosis, null, 2)}

Genera un plan de estudio con temas por prioridad, ejercicios recomendados, y estrategia de mejora.`;

    const result = await callGeminiJSON(RECOMMENDATIONS_PROMPT, userMessage);

    if (!result) {
        return {
            planDeEstudio: {
                resumen: 'No se pudieron generar recomendaciones automaticas',
                duracionEstimada: 'N/A',
                metaPrincipal: 'Revisar resultados manualmente',
            },
            temasPorPrioridad: { alta: [], media: [], baja: [] },
            estrategia: [],
            consejos: [],
        };
    }

    return result;
}
