// Agente 2: Generador de Preguntas Matemáticas basado en Contenido del Profesor
// Genera preguntas de alta calidad EXCLUSIVAMENTE del contenido del documento
// v2: Ancla temática estricta + Gemini Flash + validación LaTeX
import { callGeminiJSON } from '@/lib/gemini';

// Modelo de alta calidad para generación de preguntas matemáticas
const QUESTION_MODEL = process.env.OPENROUTER_VISION_MODEL || 'google/gemini-2.0-flash-001';

const CONTENT_QUESTION_PROMPT = `Eres un experto diseñador de evaluaciones de MATEMÁTICAS. Tu ÚNICA tarea es generar preguntas de opción múltiple basadas EXCLUSIVAMENTE en el contenido de un documento educativo.

═══════════════════════════════════════════════════════
REGLAS ABSOLUTAS — VIOLACIÓN = RESPUESTA INVÁLIDA
═══════════════════════════════════════════════════════

1. FIDELIDAD AL DOCUMENTO:
   - CADA pregunta DEBE originarse directamente del contenido del documento.
   - Las fórmulas usadas deben ser las que aparecen en el documento.
   - Los procedimientos evaluados deben ser los que enseña el documento.
   - Si el documento tiene ejemplos resueltos, genera variaciones de esos ejemplos (cambia números, no el método).
   - PROHIBIDO inventar fórmulas, conceptos o procedimientos que no estén en el documento.

2. ENFOQUE 100% MATEMÁTICO APLICADO:
   ✅ TIPOS DE PREGUNTAS VÁLIDOS:
   - "Calcula el valor de..." (aplicación de fórmula del documento)
   - "Resuelve la ecuación..." (ejercicio similar a los del documento)
   - "Determina..." (procedimental)
   - "Evalúa la función..." (sustitución y cálculo)
   - "Simplifica la expresión..." (operaciones algebraicas)
   - "Halla el límite/derivada/integral..." (si el doc trata esos temas)
   - "Aplica la fórmula de X para encontrar..." (uso directo)
   - "Si [datos], encuentra [resultado]..." (problema aplicado)
   
   ❌ TIPOS DE PREGUNTAS PROHIBIDOS:
   - "¿Qué es...?" (definiciones puras sin cálculo)
   - "¿Cuál de las siguientes afirmaciones es verdadera?" (teórico puro)
   - "¿Quién descubrió...?" (historia)
   - "¿Cuál es la importancia de...?" (reflexión teórica)
   - Preguntas genéricas que no requieran hacer matemáticas
   - Preguntas de memoria sobre nombres o fechas

3. CALIDAD DE OPCIONES:
   - La respuesta correcta DEBE ser verificable matemáticamente.
   - Los distractores (opciones incorrectas) deben ser ERRORES PEDAGÓGICOS REALES:
     * Error de signo (olvidar el negativo)
     * Error de operación (sumar en vez de multiplicar)
     * Error de procedimiento (saltar un paso)
     * Error de fórmula (usar la fórmula incorrecta)
   - NUNCA usar opciones absurdas o números aleatorios.

4. EXPLICACIONES (BREVES):
   - Cada pregunta DEBE incluir la solución en 2-3 líneas máximo.
   - Solo lo esencial: fórmula aplicada → sustitución → resultado.
   - NO escribas explicaciones largas. Sé directo y breve.

═══════════════════════════════════════════════════════
DISTRIBUCIÓN DE DIFICULTAD
═══════════════════════════════════════════════════════

FÁCIL (30-40%):
- Aplicación directa de UNA fórmula del documento.
- Sustitución directa de valores.
- Operaciones sencillas (1-2 pasos).
- Similar a los ejemplos más simples del documento.

MEDIA (35-40%):
- Requiere 2-4 pasos de resolución.
- Combina 2 conceptos del documento.
- Variación de un ejemplo resuelto con datos diferentes.
- Requiere interpretar antes de calcular.

DIFÍCIL (20-30%):
- Problema de múltiples pasos (4+ pasos).
- Requiere análisis y planificación de la solución.
- Combina varios procedimientos del documento.
- Variación compleja de los ejemplos del documento.
- Puede requerir manipulación algebraica previa.

═══════════════════════════════════════════════════════
NOTACIÓN MATEMÁTICA (LaTeX OBLIGATORIO)
═══════════════════════════════════════════════════════
- TODA expresión matemática va con $...$
- Fracciones: $\\frac{a}{b}$
- Raíces: $\\sqrt{x}$, $\\sqrt[3]{x}$
- Potencias: $x^{2}$, $x^{n}$
- Límites: $\\lim_{x \\to a} f(x)$
- Derivadas: $\\frac{d}{dx}$, $f'(x)$
- Integrales: $\\int_{a}^{b} f(x) dx$
- Subíndices: $a_{n}$
- Logaritmos: $\\log_{b}(x)$, $\\ln(x)$
- Seno/Coseno: $\\sin(x)$, $\\cos(x)$
- Pi: $\\pi$
- Infinito: $\\infty$
- Sumatorias: $\\sum_{i=1}^{n}$

═══════════════════════════════════════════════════════
ESTRATEGIA DE GENERACIÓN (MUY IMPORTANTE)
═══════════════════════════════════════════════════════

Piensa como el PROFESOR que escribió este documento creando
un examen para sus estudiantes. Cada pregunta debe ser como
si la hubiera escrito el mismo profesor.

Para CADA pregunta, sigue este proceso:
1. Elige UN elemento concreto del documento (fórmula, ejemplo, procedimiento o ejercicio).
2. Úsalo como BASE para crear la pregunta.
3. Si es un ejemplo resuelto: CAMBIA LOS NÚMEROS pero usa EL MISMO PROCEDIMIENTO.
4. Si es una fórmula: Pide al estudiante que la APLIQUE con valores específicos.
5. Si es un ejercicio propuesto: Conviértelo en pregunta de opción múltiple.
6. Si es un procedimiento: Pide al estudiante que lo EJECUTE paso a paso.

EJEMPLO: Si el documento muestra "Ejemplo: Calcular el límite
de (x²-4)/(x-2) cuando x→2" y da como resultado 4, entonces
genera: "Calcula $\\lim_{x \\to 3} \\frac{x^2-9}{x-3}$" (misma
técnica, diferentes números).

═══════════════════════════════════════════════════════
FORMATO DE RESPUESTA (JSON ESTRICTO)
═══════════════════════════════════════════════════════
{
  "questions": [
    {
      "text": "Enunciado preciso. DEBE ser una pregunta de CÁLCULO o RESOLUCIÓN.",
      "options": {"A": "Opción con LaTeX", "B": "Opción con LaTeX", "C": "Opción con LaTeX", "D": "Opción con LaTeX"},
      "correctOption": "A",
      "topic": "Tema exacto del documento",
      "subtopic": "Subtema específico del documento",
      "difficulty": "facil|media|dificil",
      "explanation": "SOLUCIÓN PASO A PASO COMPLETA con LaTeX. Paso 1: ... Paso 2: ... Resultado: ...",
      "conceptRelated": "Concepto específico del documento que se evalúa",
      "sourceReference": "Fórmula o ejemplo del documento en el que se basa esta pregunta"
    }
  ]
}`;

function buildContextFromAnalysis(analysis) {
    let context = '';
    
    // Fórmulas encontradas
    const formulas = analysis.formulasIdentificadas || [];
    if (formulas.length > 0) {
        context += '\n📐 FÓRMULAS DEL DOCUMENTO:\n';
        formulas.forEach((f, i) => {
            context += `  ${i + 1}. ${f.nombre || 'Fórmula'}: ${f.formula}\n`;
            if (f.contexto) context += `     Uso: ${f.contexto}\n`;
            if (f.variables) {
                const vars = typeof f.variables === 'string' ? f.variables : Object.entries(f.variables).map(([k, v]) => `${k}=${v}`).join(', ');
                context += `     Variables: ${vars}\n`;
            }
        });
    }

    // Ejemplos resueltos
    const examples = analysis.ejemplosResueltos || [];
    if (examples.length > 0) {
        context += '\n📝 EJEMPLOS RESUELTOS DEL DOCUMENTO:\n';
        examples.forEach((e, i) => {
            context += `  Ejemplo ${i + 1}: ${e.enunciado || 'Sin enunciado'}\n`;
            if (e.procedimiento) context += `    Procedimiento: ${e.procedimiento}\n`;
            if (e.resultado) context += `    Resultado: ${e.resultado}\n`;
        });
    }

    // Procedimientos matemáticos
    const procedures = analysis.procedimientosMatematicos || [];
    if (procedures.length > 0) {
        context += '\n🔧 PROCEDIMIENTOS MATEMÁTICOS:\n';
        procedures.forEach((p, i) => {
            context += `  ${i + 1}. ${p.nombre}: ${(p.pasos || []).join(' → ')}\n`;
        });
    }

    // Ejercicios propuestos
    const exercises = analysis.ejerciciosPropuestos || [];
    if (exercises.length > 0) {
        context += '\n📋 EJERCICIOS PROPUESTOS EN EL DOCUMENTO:\n';
        exercises.forEach((e, i) => {
            context += `  ${i + 1}. ${e.enunciado}\n`;
        });
    }

    // Tipos de preguntas sugeridos
    const suggestedTypes = analysis.tiposDePreguntaSugeridos || [];
    if (suggestedTypes.length > 0) {
        context += '\n🎯 TIPOS DE PREGUNTAS SUGERIDOS POR EL ANÁLISIS:\n';
        suggestedTypes.forEach((t, i) => {
            context += `  ${i + 1}. ${t}\n`;
        });
    }

    return context;
}

export async function contentQuestionGeneratorAgent(documentText, concepts, schoolGrade, numQuestions = 10, analysis = null) {
    // Extraer tema principal del análisis para ancla temática
    const mainTopic = analysis?.temaPrincipal || 'General';
    const forbiddenTopics = analysis?.temasProhibidos || [];
    
    // Construir contexto rico desde el análisis profundo
    const conceptsList = (concepts || [])
        .map(c => {
            let line = `- ${c.nombre}: ${c.descripcion || 'Sin descripción'}`;
            if (c.formulasRelacionadas?.length > 0) line += ` | Fórmulas: ${c.formulasRelacionadas.join(', ')}`;
            if (c.enDocumento) line += ` | Ref: "${c.enDocumento}"`;
            return line;
        })
        .join('\n');

    // Contexto enriquecido del análisis profundo
    const analysisContext = analysis ? buildContextFromAnalysis(analysis) : '';

    // Limitar texto del documento 
    const truncated = documentText.length > 22000
        ? documentText.substring(0, 22000) + '\n[... contenido truncado ...]'
        : documentText;

    // Construir lista de temas prohibidos
    const forbiddenTopicsStr = forbiddenTopics.length > 0
        ? `\n\n🚫 TEMAS PROHIBIDOS (NO generar preguntas sobre estos):\n${forbiddenTopics.map(t => `  - ${t}`).join('\n')}\n`
        : '';

    const userMessage = `Genera EXACTAMENTE ${numQuestions} preguntas de opción múltiple de MATEMÁTICAS para grado ${schoolGrade}° (Colombia).

═══════════════════════════════════════
⚠️ ANCLA TEMÁTICA OBLIGATORIA ⚠️
═══════════════════════════════════════

TEMA PRINCIPAL DEL DOCUMENTO: "${mainTopic}"

TODAS las preguntas DEBEN ser sobre "${mainTopic}".
Si una pregunta no es directamente sobre "${mainTopic}", NO LA GENERES.
${forbiddenTopicsStr}
═══════════════════════════════════════
INSTRUCCIÓN PRINCIPAL
═══════════════════════════════════════

Imagina que eres EL MISMO PROFESOR que escribió este documento y ahora estás
creando un examen para tus estudiantes usando SOLAMENTE tu propio material.

Cada pregunta DEBE nacer de un elemento CONCRETO del documento:
- Una fórmula del documento → pide aplicarla con otros valores
- Un ejemplo resuelto del documento → cambia los números, MISMA técnica
- Un procedimiento del documento → pide ejecutarlo con otros datos
- Un ejercicio propuesto del documento → conviértelo en opción múltiple

⚠️ PROHIBIDO ABSOLUTAMENTE:
- Preguntas tipo "¿Qué es...?" o "¿Cuál es la definición de...?"
- Preguntas sobre historia, importancia o aplicaciones teóricas
- Cualquier concepto que NO aparezca en el documento
- Preguntas que no requieran hacer operaciones matemáticas
- Preguntas sobre temas que NO sean "${mainTopic}"

✅ OBLIGATORIO EN CADA PREGUNTA:
- Verbos operativos: Calcula, Resuelve, Determina, Encuentra, Simplifica, Evalúa, Halla
- TODA expresión matemática en LaTeX con $...$ (fracciones: $\\frac{a}{b}$, raíces: $\\sqrt{x}$, etc.)
- Que el estudiante tenga que HACER MATEMÁTICAS para responder
- En "topic" siempre poner "${mainTopic}" o un subtema directo
- En "sourceReference" indicar EXACTAMENTE qué fórmula o ejemplo del documento inspiró la pregunta

══════════════════════════════════════
CONCEPTOS EXTRAÍDOS DEL DOCUMENTO:
══════════════════════════════════════
${conceptsList || 'No se proporcionaron conceptos específicos'}
${analysisContext}

══════════════════════════════════════
CONTENIDO ÍNTEGRO DEL DOCUMENTO:
══════════════════════════════════════
${truncated}

══════════════════════════════════════
FIN DEL DOCUMENTO
══════════════════════════════════════

RECORDATORIO FINAL:
1. Genera EXACTAMENTE ${numQuestions} preguntas sobre "${mainTopic}".
2. CADA pregunta usa una fórmula, ejemplo o procedimiento del documento.
3. Varía los NÚMEROS y contexto pero NO el MÉTODO.
4. Incluye explicación CONCISA de 2-3 líneas con la solución y LaTeX.
5. En "sourceReference" indica el elemento EXACTO del documento.
6. Usa LaTeX ($...$) para TODA expresión matemática sin excepción.
7. Los distractores son errores REALES (de signo, operación, procedimiento).
8. Responde SOLO JSON válido.`;

    console.log(`[CONTENT-Q-GEN] Generando ${numQuestions} preguntas matemáticas para grado ${schoolGrade}°...`);

    // Generar en 2 lotes para mejor distribución de dificultad
    if (numQuestions > 6) {
        const batch1Count = Math.ceil(numQuestions * 0.5); // 50% fácil/media
        const batch2Count = numQuestions - batch1Count;      // 50% media/difícil

        const batch1Msg = buildBatchMessage(truncated, conceptsList, analysisContext, schoolGrade, batch1Count, '1 (fácil/media)', `Genera preguntas de dificultad FÁCIL y MEDIA sobre "${mainTopic}". Enfoque: aplicación directa de fórmulas y resolución de ejercicios similares a los ejemplos del documento. TODA expresión matemática DEBE estar en LaTeX ($...$).`, mainTopic, forbiddenTopics);
        const batch2Msg = buildBatchMessage(truncated, conceptsList, analysisContext, schoolGrade, batch2Count, '2 (media/difícil)', `Genera preguntas de dificultad MEDIA y DIFÍCIL sobre "${mainTopic}". Enfoque: problemas de múltiples pasos, combinación de conceptos del documento, y variaciones complejas de los ejemplos. TODA expresión matemática DEBE estar en LaTeX ($...$).`, mainTopic, forbiddenTopics);

        const [batch1, batch2] = await Promise.all([
            generateBatch(batch1Msg, '1'),
            generateBatch(batch2Msg, '2'),
        ]);

        const allQuestions = [...batch1, ...batch2].map((q, i) => ({
            ...q,
            index: i + 1,
        }));

        // Filtrar preguntas fuera de tema
        const topicFiltered = filterOffTopic(allQuestions, mainTopic, forbiddenTopics);
        console.log(`[CONTENT-Q-GEN] ✅ ${topicFiltered.length} preguntas sobre "${mainTopic}" (${allQuestions.length - topicFiltered.length} filtradas por tema)`);        
        return topicFiltered;
    }

    const result = await callGeminiJSON(CONTENT_QUESTION_PROMPT, userMessage, {
        temperature: 0.15,
        max_tokens: 12000,
        model: QUESTION_MODEL,
    });

    const questions = extractQuestions(result);
    const filtered = filterLowQuality(questions);
    const topicFiltered = filterOffTopic(filtered, mainTopic, forbiddenTopics);
    console.log(`[CONTENT-Q-GEN] ✅ ${topicFiltered.length} preguntas generadas sobre "${mainTopic}" (${questions.length - topicFiltered.length} filtradas)`);
    return topicFiltered.map((q, i) => normalizeQuestion(q, i));
}

function buildBatchMessage(docText, conceptsList, analysisContext, grade, count, batchLabel, focus, mainTopic = '', forbiddenTopics = []) {
    const forbidden = forbiddenTopics.length > 0 
        ? `\n🚫 NO generar preguntas sobre: ${forbiddenTopics.join(', ')}` 
        : '';
    return `Genera EXACTAMENTE ${count} preguntas de MATEMÁTICAS para grado ${grade}°.
Lote ${batchLabel}.

⚠️ TEMA PRINCIPAL: "${mainTopic}"
TODAS las preguntas DEBEN ser sobre "${mainTopic}".${forbidden}

ENFOQUE DE ESTE LOTE: ${focus}

CONCEPTOS DEL DOCUMENTO:
${conceptsList || 'Del documento'}
${analysisContext}

CONTENIDO DEL DOCUMENTO:
${docText.substring(0, 14000)}

REGLAS ESTRICTAS:
- CADA pregunta debe ser sobre "${mainTopic}" y requerir CÁLCULO MATEMÁTICO.
- Usa las fórmulas y procedimientos del documento EXACTAMENTE.
- Incluye explicación CONCISA (máx 2-3 líneas) con la solución en LaTeX.
- TODA expresión matemática en LaTeX ($...$): fracciones $\\frac{a}{b}$, raíces $\\sqrt{x}$, etc.
- En "topic" siempre poner "${mainTopic}" o un subtema directo.
- En "sourceReference" indicar el ejemplo/fórmula específica del documento.
- NO generes preguntas teóricas tipo "¿Qué es...?"
- Responde SOLO JSON: {"questions": [...]}`;
}

async function generateBatch(msg, batchId) {
    const result = await callGeminiJSON(CONTENT_QUESTION_PROMPT, msg, {
        temperature: 0.15,
        max_tokens: 12000,
        model: QUESTION_MODEL,
    });

    const questions = extractQuestions(result);
    if (questions.length === 0) {
        console.warn(`[CONTENT-Q-GEN] Lote ${batchId}: 0 preguntas, reintentando...`);
        const retry = await callGeminiJSON(CONTENT_QUESTION_PROMPT, msg, { temperature: 0.1, max_tokens: 8192, model: QUESTION_MODEL });
        return filterLowQuality(extractQuestions(retry)).map((q, i) => normalizeQuestion(q, i));
    }
    return filterLowQuality(questions).map((q, i) => normalizeQuestion(q, i));
}

// Filtro de calidad: descarta preguntas teóricas, genéricas o sin LaTeX
function filterLowQuality(questions) {
    const BANNED_STARTS = [
        '¿qué es', '¿que es',
        '¿cuál es la definición', '¿cual es la definicion',
        '¿cuál es la importancia', '¿cual es la importancia',
        '¿quién', '¿quien',
        '¿por qué es importante', '¿por que es importante',
        '¿cuál de las siguientes afirmaciones', '¿cual de las siguientes afirmaciones',
        '¿qué representa', '¿que representa',
        '¿cómo se define', '¿como se define',
        '¿cuál es el nombre', '¿cual es el nombre',
        '¿en qué consiste', '¿en que consiste',
    ];

    return questions.filter(q => {
        const text = (q.text || q.question || q.pregunta || '').toLowerCase().trim();
        
        // Rechazar preguntas que empiezan con patrones teóricos
        const isBanned = BANNED_STARTS.some(b => text.startsWith(b));
        if (isBanned) {
            console.log(`[CONTENT-Q-GEN] ❌ Filtrada pregunta teórica: "${text.substring(0, 60)}..."`);
            return false;
        }

        // Verificar que la pregunta contenga al menos una expresión LaTeX
        const fullText = text + ' ' + JSON.stringify(q.options || {}).toLowerCase();
        const hasLatex = fullText.includes('$') || fullText.includes('\\frac') || fullText.includes('\\sqrt') || fullText.includes('\\lim') || /\d/.test(text);
        if (!hasLatex) {
            console.log(`[CONTENT-Q-GEN] ❌ Filtrada pregunta sin expresión matemática: "${text.substring(0, 60)}..."`);
            return false;
        }

        return true;
    });
}

// Filtro de tema: descarta preguntas que no sean del tema principal del documento
function filterOffTopic(questions, mainTopic, forbiddenTopics = []) {
    if (!mainTopic || mainTopic === 'General') return questions;
    
    const mainTopicLower = mainTopic.toLowerCase();
    const forbiddenLower = forbiddenTopics.map(t => t.toLowerCase());
    
    return questions.filter(q => {
        const qTopic = (q.topic || '').toLowerCase();
        const qText = (q.text || '').toLowerCase();
        
        // Rechazar si el topic explícitamente es uno prohibido
        const isExplicitlyForbidden = forbiddenLower.some(f => 
            qTopic.includes(f) || (qText.includes(f) && !qText.includes(mainTopicLower))
        );
        
        if (isExplicitlyForbidden) {
            console.log(`[CONTENT-Q-GEN] ❌ Filtrada pregunta fuera de tema (${qTopic}): "${qText.substring(0, 60)}..."`);
            return false;
        }
        
        return true;
    });
}

function extractQuestions(result) {
    if (!result) return [];
    if (Array.isArray(result.questions)) return result.questions;
    if (Array.isArray(result.preguntas)) return result.preguntas;
    if (Array.isArray(result)) return result;
    return [];
}

function normalizeQuestion(q, i) {
    return {
        index: i + 1,
        text: q.text || q.question || q.pregunta || `Pregunta ${i + 1}`,
        options: q.options || q.opciones || { A: '', B: '', C: '', D: '' },
        correctOption: (q.correctOption || q.correct || q.respuestaCorrecta || 'A').toUpperCase(),
        topic: q.topic || q.tema || 'General',
        subtopic: q.subtopic || q.subtema || '',
        difficulty: q.difficulty || q.dificultad || 'media',
        explanation: q.explanation || q.explicacion || '',
        conceptRelated: q.conceptRelated || q.conceptoRelacionado || '',
        sourceReference: q.sourceReference || q.referenciaDelDocumento || '',
    };
}
