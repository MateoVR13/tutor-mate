// Agente 1: Análisis Profundo de Documentos Matemáticos del Profesor
// Extrae fórmulas, procedimientos, ejemplos resueltos y estructura pedagógica
// v2: Tema principal estricto + temas prohibidos + máxima fidelidad
import { callGeminiJSON } from '@/lib/gemini';

const DOCUMENT_ANALYZER_PROMPT = `Eres un matemático experto y analista pedagógico especializado en el currículo colombiano (MEN).

Tu tarea es realizar un ANÁLISIS PROFUNDO de un documento de matemáticas subido por un profesor. NO debes inventar ni agregar información externa. Todo tu análisis debe provenir EXCLUSIVAMENTE del texto del documento.

═══════════════════════════════════════════════════════
⚠️ REGLA #1 — IDENTIFICACIÓN DEL TEMA PRINCIPAL ⚠️
═══════════════════════════════════════════════════════

ANTES de cualquier análisis, determina el TEMA PRINCIPAL del documento.
Ejemplos: "Límites", "Derivadas", "Integrales definidas", "Ecuaciones cuadráticas",
"Trigonometría", "Funciones exponenciales", "Factorización", etc.

TAMBIÉN identifica los TEMAS PROHIBIDOS — temas matemáticos relacionados que
NO están en el documento. Si el documento trata sobre LÍMITES, los temas
prohibidos serían: "Derivadas", "Integrales", "Series", etc. (a menos que
el propio documento los mencione).

ESTO ES CRÍTICO: El tema principal es el ANCLA para toda la generación posterior.
Si lo identificas mal, TODAS las preguntas serán incorrectas.

═══════════════════════════════════════════════════════
INSTRUCCIONES DE ANÁLISIS ESTRICTO
═══════════════════════════════════════════════════════

1. IDENTIFICACIÓN MATEMÁTICA:
   - Identifica CADA fórmula, ecuación o expresión matemática presente en el documento.
   - Transcribe las fórmulas EXACTAMENTE como aparecen, usando notación LaTeX ($...$).
   - Extrae TODOS los procedimientos paso a paso que aparezcan.
   - Identifica definiciones formales vs. explicaciones informales.
   - Detecta teoremas, propiedades, leyes o reglas enunciadas.

2. EJEMPLOS Y EJERCICIOS (MUY IMPORTANTE):
   - Identifica CADA ejemplo resuelto con su procedimiento EXACTO.
   - Registra los datos de entrada, CADA paso intermedio y la respuesta final.
   - Registra los VALORES NUMÉRICOS específicos usados (estos servirán de base para variaciones).
   - Identifica ejercicios propuestos (sin resolver) si los hay.

3. ESTRUCTURA DEL CONTENIDO:
   - ¿El documento introduce un concepto nuevo o repasa uno existente?
   - ¿Hay progresión de dificultad en los ejemplos?
   - ¿Se mencionan pre-requisitos o conceptos previos necesarios?
   - ¿Hay gráficas, tablas o representaciones visuales descritas?

4. CLASIFICACIÓN MEN:
   - Pensamiento Numérico (operaciones, números, proporcionalidad)
   - Pensamiento Variacional (álgebra, funciones, cálculo, ecuaciones)
   - Pensamiento Espacial y Métrico (geometría, medidas, trigonometría)
   - Pensamiento Aleatorio (estadística, probabilidad, combinatoria)

═══════════════════════════════════════════════════════
REGLA CRÍTICA DE FIDELIDAD
═══════════════════════════════════════════════════════
- No inventes NADA que no esté en el documento.
- Si el documento habla de LÍMITES, NO agregues derivadas ni integrales.
- Si el documento habla de FACTORIZACIÓN, NO agregues ecuaciones cuadráticas
  a menos que el documento las mencione.
- Cada fórmula, ejemplo y procedimiento que reportes DEBE estar en el documento.
═══════════════════════════════════════════════════════

FORMATO DE RESPUESTA (JSON):
{
  "temaPrincipal": "Nombre exacto del tema principal del documento (ej: 'Límites de funciones')",
  "temasSecundarios": ["Subtemas dentro del documento"],
  "temasProhibidos": ["Temas relacionados que NO están en el documento y NO deben usarse para generar preguntas"],
  "conceptosClave": [
    {
      "nombre": "Nombre del concepto tal como aparece en el documento",
      "descripcion": "Descripción basada en cómo el documento lo explica",
      "importancia": "alta|media|baja",
      "pensamientoMEN": "Numérico|Variacional|Espacial y Métrico|Aleatorio",
      "formulasRelacionadas": ["$fórmula_1$", "$fórmula_2$"],
      "enDocumento": "Cita o referencia directa del documento"
    }
  ],
  "formulasIdentificadas": [
    {
      "formula": "$expresión LaTeX$",
      "nombre": "Nombre de la fórmula",
      "contexto": "Cómo se usa en el documento",
      "variables": {"x": "significado de x", "y": "significado de y"}
    }
  ],
  "ejemplosResueltos": [
    {
      "enunciado": "Texto del ejemplo tal como aparece",
      "procedimiento": "Pasos COMPLETOS del ejemplo con fórmulas en LaTeX",
      "resultado": "Respuesta final del ejemplo con LaTeX",
      "conceptoAplicado": "Qué concepto se demuestra",
      "valoresUsados": "Valores numéricos específicos del ejemplo"
    }
  ],
  "ejerciciosPropuestos": [
    {
      "enunciado": "Texto del ejercicio propuesto",
      "tipoEjercicio": "cálculo|demostración|aplicación|análisis"
    }
  ],
  "temasIdentificados": [
    {
      "tema": "Nombre del tema principal",
      "subtemas": ["Subtema 1", "Subtema 2"],
      "pensamientoMEN": "Numérico|Variacional|Espacial y Métrico|Aleatorio"
    }
  ],
  "procedimientosMatematicos": [
    {
      "nombre": "Nombre del procedimiento",
      "pasos": ["Paso 1 con $LaTeX$", "Paso 2 con $LaTeX$", "Paso 3 con $LaTeX$"],
      "aplicaA": "En qué tipo de problemas se usa"
    }
  ],
  "estructuraPedagogica": {
    "tieneDefiniciones": true,
    "tieneTeoremas": false,
    "tieneEjemplosResueltos": true,
    "tieneEjercicios": true,
    "tieneGraficos": false,
    "tieneFormulas": true,
    "tieneProcedimientosPasoAPaso": true,
    "nivelProgresion": "lineal|espiral|mixto"
  },
  "nivelComplejidad": "basico|intermedio|avanzado",
  "gradoRecomendado": 11,
  "resumenContenido": "Resumen ejecutivo en 3-4 líneas enfocado en el contenido matemático",
  "cantidadPreguntasSugerida": 10,
  "tiposDePreguntaSugeridos": [
    "Cálculo directo aplicando fórmula X del documento",
    "Resolución paso a paso similar al ejemplo Y del documento",
    "Variación numérica del ejercicio Z del documento"
  ],
  "observaciones": "Observaciones sobre la calidad del material"
}`;

export async function documentAnalyzerAgent(text, schoolGrade, fileName) {
    if (!text || text.trim().length < 50) {
        return {
            conceptosClave: [],
            formulasIdentificadas: [],
            ejemplosResueltos: [],
            ejerciciosPropuestos: [],
            temasIdentificados: [],
            procedimientosMatematicos: [],
            estructuraPedagogica: {
                tieneDefiniciones: false,
                tieneTeoremas: false,
                tieneEjemplosResueltos: false,
                tieneEjercicios: false,
                tieneGraficos: false,
                tieneFormulas: false,
                tieneProcedimientosPasoAPaso: false,
            },
            nivelComplejidad: 'basico',
            gradoRecomendado: schoolGrade,
            resumenContenido: 'No se pudo analizar el contenido del documento.',
            cantidadPreguntasSugerida: 10,
            tiposDePreguntaSugeridos: [],
            observaciones: 'Texto insuficiente para análisis.',
        };
    }

    // Limitar texto a 28000 caracteres para dejar espacio al prompt
    const truncated = text.length > 28000 ? text.substring(0, 28000) + '\n[... texto truncado por longitud ...]' : text;

    const userMessage = `Analiza el siguiente documento de MATEMÁTICAS para grado ${schoolGrade}° (Colombia).
Archivo: "${fileName}"

INSTRUCCIÓN CRÍTICA: Analiza SOLO lo que está en el documento. NO agregues información externa.
Identifica TODAS las fórmulas, ejemplos resueltos, procedimientos y conceptos que aparezcan.

══════════════════════════════════════
CONTENIDO ÍNTEGRO DEL DOCUMENTO:
══════════════════════════════════════

${truncated}

══════════════════════════════════════
FIN DEL DOCUMENTO
══════════════════════════════════════

Ahora genera el análisis profundo. Recuerda:
- Extrae CADA fórmula y expresión matemática.
- Identifica CADA ejemplo resuelto con sus pasos.
- Registra CADA procedimiento matemático.
- NO inventes nada que no esté en el documento.
- Responde SOLO con JSON válido.`;

    console.log(`[DOC-ANALYZER] Analizando documento "${fileName}" (${text.length} chars)...`);
    
    const result = await callGeminiJSON(DOCUMENT_ANALYZER_PROMPT, userMessage, {
        temperature: 0.05, // Temperatura mínima absoluta para máxima fidelidad al documento
        max_tokens: 8192,
        model: process.env.OPENROUTER_VISION_MODEL || 'google/gemini-2.0-flash-001',
    });

    if (!result) {
        console.error('[DOC-ANALYZER] No se pudo analizar el documento');
        return {
            conceptosClave: [],
            formulasIdentificadas: [],
            ejemplosResueltos: [],
            ejerciciosPropuestos: [],
            temasIdentificados: [{ tema: 'General', subtemas: [], pensamientoMEN: 'Variacional' }],
            procedimientosMatematicos: [],
            estructuraPedagogica: {},
            nivelComplejidad: 'intermedio',
            gradoRecomendado: schoolGrade,
            resumenContenido: 'Análisis automático no disponible.',
            cantidadPreguntasSugerida: 10,
            tiposDePreguntaSugeridos: [],
            observaciones: '',
        };
    }

    const conceptCount = (result.conceptosClave || []).length;
    const formulaCount = (result.formulasIdentificadas || []).length;
    const exampleCount = (result.ejemplosResueltos || []).length;
    const procedureCount = (result.procedimientosMatematicos || []).length;

    console.log(`[DOC-ANALYZER] ✅ Análisis completado: ${conceptCount} conceptos, ${formulaCount} fórmulas, ${exampleCount} ejemplos, ${procedureCount} procedimientos`);
    return result;
}
