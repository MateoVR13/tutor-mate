// Agente de Diagnostico Academico
// Genera un diagnostico profundo basado en el currículo MEN de Colombia
// Usa los 5 pensamientos matemáticos: Numérico, Variacional, Espacial, Métrico, Aleatorio
import { callGeminiJSON } from '@/lib/gemini';
import { CURRICULO_MEN } from './exam-generator';

const ACADEMIC_DIAGNOSTIC_PROMPT = `Eres un diagnosticador académico experto en matemáticas, especializado en el currículo del Ministerio de Educación Nacional de Colombia (MEN).

Tu diagnóstico debe estar basado en los 5 PENSAMIENTOS MATEMÁTICOS del MEN:
1. Pensamiento Numérico (Sistemas Numéricos)
2. Pensamiento Variacional (Sistemas Algebraicos y Analíticos)
3. Pensamiento Espacial y Métrico (Sistemas Geométricos y de Medida)
4. Pensamiento Aleatorio (Sistemas de Datos)

INSTRUCCIONES:
1. Recibes los resultados del examen y el análisis de errores.
2. Genera un DIAGNÓSTICO ACADÉMICO PROFUNDO que incluya:
   a) Temas que el estudiante DOMINA, clasificados por tipo de pensamiento MEN
   b) Temas donde tiene DIFICULTAD (con nivel de gravedad), clasificados por pensamiento
   c) Nivel académico ESTIMADO: ¿domina su grado actual o está por debajo?
   d) Fortalezas cognitivas detectadas según los pensamientos matemáticos
   e) Áreas de mejora prioritarias con referencia a los DBA (Derechos Básicos de Aprendizaje)
   f) Brecha académica: comparación con lo esperado para su grado según el MEN

FORMATO DE RESPUESTA (JSON):
{
  "nivelEstimado": 7,
  "nivelEsperado": 9,
  "brechaAcademica": "Descripción de la brecha entre nivel estimado y esperado",
  "rendimientoPorPensamiento": {
    "numerico": { "porcentaje": 75, "estado": "adecuado" },
    "variacional": { "porcentaje": 40, "estado": "critico" },
    "espacialMetrico": { "porcentaje": 60, "estado": "en desarrollo" },
    "aleatorio": { "porcentaje": 80, "estado": "adecuado" }
  },
  "temasDominados": [
    {
      "tema": "Nombre del tema",
      "pensamiento": "Numérico|Variacional|Espacial y Métrico|Aleatorio",
      "nivel": "alto|medio",
      "comentario": "Por qué se considera dominado"
    }
  ],
  "temasConDificultad": [
    {
      "tema": "Nombre del tema",
      "pensamiento": "Numérico|Variacional|Espacial y Métrico|Aleatorio",
      "nivel": "moderado|critico",
      "comentario": "Qué demuestra la dificultad y cómo afecta al aprendizaje"
    }
  ],
  "fortalezas": ["Lista de fortalezas cognitivas"],
  "debilidades": ["Lista de debilidades detectadas"],
  "diagnosticoGeneral": "Párrafo completo con el diagnóstico global del estudiante, usando terminología del MEN",
  "observacionesTiempo": "Análisis del comportamiento temporal del estudiante",
  "dbasPrioritarios": ["Lista de Derechos Básicos de Aprendizaje que el estudiante debe reforzar"]
}`;

export async function academicDiagnosticAgent(analysisResult, schoolGrade, timeData) {
  const grade = parseInt(schoolGrade);
  const curriculo = CURRICULO_MEN[grade];

  // Construir contexto del currículo para el grado
  let curriculoContext = '';
  if (curriculo) {
    curriculoContext = `
CURRÍCULO MEN PARA GRADO ${grade}° — ${curriculo.nombre}:
- Competencia transversal: "${curriculo.competenciaTransversal}"
- Temas de Pensamiento Numérico: ${curriculo.pensamientoNumerico.join(', ')}
- Temas de Pensamiento Variacional: ${curriculo.pensamientoVariacional.join(', ')}
- Temas de Pensamiento Espacial/Métrico: ${curriculo.pensamientoEspacialMetrico.join(', ')}
- Temas de Pensamiento Aleatorio: ${curriculo.pensamientoAleatorio.join(', ')}`;
  }

  const userMessage = `Genera un diagnóstico académico profundo para un estudiante de grado ${schoolGrade}° de bachillerato en Colombia.

${curriculoContext}

RESULTADOS DEL ANÁLISIS DE ERRORES:
${JSON.stringify(analysisResult, null, 2)}

DATOS DE TIEMPO:
- Tiempo total del examen: ${timeData.totalTimeMs}ms (${Math.round(timeData.totalTimeMs / 1000)}s)
- Tiempo promedio por pregunta: ${Math.round(timeData.avgTimeMs / 1000)}s
- Pregunta más lenta: pregunta ${timeData.slowest?.index || '?'} (${Math.round((timeData.slowest?.time || 0) / 1000)}s)
- Pregunta más rápida: pregunta ${timeData.fastest?.index || '?'} (${Math.round((timeData.fastest?.time || 0) / 1000)}s)
- Preguntas donde tardó más de 60s: ${timeData.slowQuestions || 0}
- Preguntas respondidas en menos de 5s: ${timeData.fastQuestions || 0}

Compara el rendimiento con lo esperado para grado ${schoolGrade}° según el currículo MEN de Colombia.
Clasifica los resultados por cada PENSAMIENTO MATEMÁTICO (Numérico, Variacional, Espacial/Métrico, Aleatorio).`;

  const result = await callGeminiJSON(ACADEMIC_DIAGNOSTIC_PROMPT, userMessage);

  if (!result) {
    return {
      nivelEstimado: grade,
      nivelEsperado: grade,
      brechaAcademica: 'No se pudo generar el diagnóstico automático',
      rendimientoPorPensamiento: {
        numerico: { porcentaje: 0, estado: 'sin datos' },
        variacional: { porcentaje: 0, estado: 'sin datos' },
        espacialMetrico: { porcentaje: 0, estado: 'sin datos' },
        aleatorio: { porcentaje: 0, estado: 'sin datos' },
      },
      temasDominados: [],
      temasConDificultad: [],
      fortalezas: [],
      debilidades: [],
      diagnosticoGeneral: 'Diagnóstico no disponible',
      observacionesTiempo: '',
      dbasPrioritarios: [],
    };
  }

  return result;
}
