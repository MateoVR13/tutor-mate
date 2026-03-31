// Agente Generador de Examenes Diagnosticos
// Basado en el curriculo del Ministerio de Educacion Nacional de Colombia (MEN)
// Lineamientos Curriculares (1998), Estándares Básicos de Competencias (2006), DBA V2 (2016)
// Genera 15 preguntas de opcion multiple adaptadas al grado escolar (6°-11°)
import { callGeminiJSON } from '@/lib/gemini';

// ──────────────────────────────────────────────────
// CURRÍCULO MEN POR GRADO — Extraído del documento oficial
// "Arquitectura Curricular de las Matemáticas en la Educación Básica
//  Secundaria y Media en Colombia" (MEN)
// ──────────────────────────────────────────────────

const CURRICULO_MEN = {
  6: {
    nombre: "Sexto - La Consolidación de los Racionales y la Introducción a la Proporcionalidad",
    pensamientoNumerico: [
      "Operaciones con números naturales con comprensión profunda",
      "Teoría de números: MCD (máximo común divisor) y mcm (mínimo común múltiplo)",
      "Números decimales y su relación con fracciones decimales",
      "Transición entre representaciones de una misma cantidad (fracción ↔ decimal ↔ porcentaje)",
      "Orden y ubicación en la recta numérica de los racionales positivos",
      "Operaciones básicas con fracciones: suma, resta, multiplicación y división"
    ],
    pensamientoVariacional: [
      "Reconocimiento de patrones y regularidades en secuencias numéricas y geométricas",
      "Proporciones y análisis de magnitudes directamente proporcionales",
      "Expresiones algebraicas sencillas para representar relaciones",
      "Razones y proporciones en contextos de reparto y escala"
    ],
    pensamientoEspacialMetrico: [
      "Caracterización de polígonos (triángulos, cuadriláteros)",
      "Líneas paralelas y perpendiculares",
      "Medición de ángulos (agudos, rectos, obtusos)",
      "Perímetros y áreas de figuras planas (triángulos y cuadriláteros)",
      "Sistema métrico decimal y conversión de unidades de longitud"
    ],
    pensamientoAleatorio: [
      "Organización de datos en tablas de frecuencia",
      "Gráficos estadísticos: barras y pictogramas",
      "La moda como medida de tendencia central",
      "Recolección y clasificación de datos del entorno escolar"
    ],
    competenciaTransversal: "Modelar situaciones de reparto y escala en la vida diaria"
  },
  7: {
    nombre: "Séptimo - Los Números Enteros y el Razonamiento Proporcional",
    pensamientoNumerico: [
      "Números negativos: el paso de ℕ (naturales) a ℤ (enteros)",
      "Suma, resta, multiplicación y división de números enteros",
      "Valor absoluto y orden de números enteros",
      "Ecuaciones lineales básicas de la forma ax + b = c con enteros",
      "Operaciones con racionales (ℚ): fracciones más complejas",
      "Concepto de densidad de los racionales"
    ],
    pensamientoVariacional: [
      "Proporcionalidad inversa",
      "Regla de tres simple y compuesta",
      "Representación de variaciones en el plano cartesiano",
      "Relación entre variación de magnitudes y fenómenos cotidianos"
    ],
    pensamientoEspacialMetrico: [
      "Transformaciones en el plano: rotaciones, traslaciones y reflexiones",
      "Simetría y congruencia de figuras",
      "Factores de escala: diseño de maquetas e interpretación de mapas",
      "Cálculo de áreas y volúmenes mediante composición y descomposición de cuerpos geométricos"
    ],
    pensamientoAleatorio: [
      "Media aritmética para datos agrupados y no agrupados",
      "Mediana para datos agrupados y no agrupados",
      "Interpretación de información estadística para emitir juicios",
      "Diagramas circulares y de líneas"
    ],
    competenciaTransversal: "Utilizar los enteros para representar cambios de estado y posiciones"
  },
  8: {
    nombre: "Octavo - El Lenguaje de las Expresiones Algebraicas y los Números Reales",
    pensamientoNumerico: [
      "Conjunto de los números reales (ℝ): racionales e irracionales",
      "Potenciación: propiedades y operaciones",
      "Radicación como operación inversa de la potenciación",
      "Logaritmación: concepto básico",
      "Simplificación de expresiones numéricas y algebraicas usando propiedades"
    ],
    pensamientoVariacional: [
      "Operaciones con polinomios: suma, resta, multiplicación",
      "División de polinomios",
      "Casos de factorización: factor común, diferencia de cuadrados, trinomio cuadrado perfecto, trinomio de la forma x²+bx+c",
      "Productos notables",
      "Introducción a funciones: diagramas sagitales y tablas",
      "Concepto de variable y expresión algebraica"
    ],
    pensamientoEspacialMetrico: [
      "Teorema de Pitágoras y sus aplicaciones",
      "Cálculo de áreas y volúmenes de sólidos: cilindros y pirámides",
      "Estimaciones y conversiones entre unidades de volumen y capacidad",
      "Ángulos internos de polígonos"
    ],
    pensamientoAleatorio: [
      "Varianza y desviación estándar",
      "Tablas de frecuencia para datos agrupados",
      "Proyectos de investigación estadística sencillos",
      "Análisis de dispersión de datos"
    ],
    competenciaTransversal: "Operar con expresiones simbólicas para generalizar propiedades"
  },
  9: {
    nombre: "Noveno - Funciones, Sistemas de Ecuaciones y Geometría Demostrativa",
    pensamientoNumerico: [
      "Propiedades de los números reales",
      "Operaciones con radicales",
      "Racionalización de denominadores",
      "Notación científica"
    ],
    pensamientoVariacional: [
      "Función lineal: pendiente, intercepto, gráfica",
      "Función cuadrática: vértice, raíces, gráfica (parábola)",
      "Sistemas de ecuaciones lineales 2×2: método de sustitución",
      "Sistemas de ecuaciones lineales 2×2: método de igualación",
      "Sistemas de ecuaciones lineales 2×2: método de eliminación (reducción)",
      "Sistemas de ecuaciones lineales 2×2: método gráfico",
      "Ecuaciones cuadráticas: fórmula general, factorización",
      "Lenguaje algebraico para poner a prueba conjeturas"
    ],
    pensamientoEspacialMetrico: [
      "Teorema de Tales y proporcionalidad de segmentos",
      "Semejanza de triángulos y figuras planas",
      "Congruencia de figuras",
      "Demostraciones geométricas sencillas",
      "Medidas indirectas usando semejanza"
    ],
    pensamientoAleatorio: [
      "Probabilidad de eventos simples",
      "Eventos independientes y dependientes",
      "Principio de conteo (multiplicación)",
      "Permutaciones básicas",
      "Espacio muestral de un experimento",
      "Interpretación crítica de información estadística"
    ],
    competenciaTransversal: "Resolver problemas de optimización mediante modelos funcionales"
  },
  10: {
    nombre: "Décimo - Trigonometría, Cónicas y Estadística Descriptiva Avanzada",
    pensamientoNumerico: [
      "Estructura de los números reales: densidad e incompletitud",
      "Matemáticas financieras: interés simple",
      "Matemáticas financieras: interés compuesto",
      "Toma de decisiones económicas con matemáticas"
    ],
    pensamientoVariacional: [
      "Funciones trigonométricas: seno, coseno, tangente",
      "Dominio, rango, período y amplitud de funciones trigonométricas",
      "Modelación de fenómenos periódicos (sonido, ondas, ciclos)",
      "Identidades trigonométricas fundamentales",
      "Ecuaciones trigonométricas",
      "Resolución de triángulos rectángulos y oblicuángulos (ley de senos y cosenos)"
    ],
    pensamientoEspacialMetrico: [
      "Geometría analítica: la recta en el plano cartesiano",
      "Ecuación de la circunferencia",
      "Secciones cónicas: elipse (definición y ecuación)",
      "Secciones cónicas: parábola (definición y ecuación)",
      "Secciones cónicas: hipérbola (definición y ecuación)",
      "Traslaciones y rotaciones de cónicas"
    ],
    pensamientoAleatorio: [
      "Medidas de posición: cuartiles, deciles, percentiles",
      "Análisis de correlación entre dos variables",
      "Muestreo aleatorio y validez de estudios estadísticos",
      "Diagramas de dispersión"
    ],
    competenciaTransversal: "Modelar fenómenos periódicos y analizar lugares geométricos"
  },
  11: {
    nombre: "Undécimo - Introducción al Cálculo y Estadística Inferencial",
    pensamientoNumerico: [
      "Formalización de los números reales",
      "Procesos infinitos numéricos: sucesiones",
      "Series numéricas y convergencia",
      "Sumatorias y notación sigma"
    ],
    pensamientoVariacional: [
      "Concepto de límite de una función",
      "Límites al infinito y en puntos de discontinuidad",
      "La derivada como razón de cambio instantáneo",
      "La derivada como pendiente de la recta tangente",
      "Reglas de derivación: potencia, producto, cociente, cadena",
      "Aplicaciones de la derivada: máximos y mínimos (optimización)",
      "La integral definida como área bajo la curva",
      "Teorema Fundamental del Cálculo",
      "Integrales básicas"
    ],
    pensamientoEspacialMetrico: [
      "Volúmenes de sólidos de revolución (introducción)",
      "Geometrías no euclidianas (conceptos introductorios)",
      "Vectores en el plano"
    ],
    pensamientoAleatorio: [
      "Distribuciones de probabilidad discreta",
      "Distribución Binomial",
      "Distribución Normal (campana de Gauss)",
      "Inferencia estadística: conclusiones sobre población a partir de muestra",
      "Error estándar y nivel de confianza",
      "Intervalos de confianza"
    ],
    competenciaTransversal: "Analizar el cambio y la incertidumbre en contextos científicos"
  }
};

// ──────────────────────────────────────────────────
// PROMPT DEL GENERADOR
// ──────────────────────────────────────────────────

function buildExamPrompt(grade) {
  const curriculo = CURRICULO_MEN[grade];
  if (!curriculo) throw new Error(`Grado ${grade} no soportado. Use 6-11.`);

  return `Eres un experto en diseño de evaluaciones matemáticas de alta calidad para estudiantes de bachillerato colombiano.
Tu trabajo se fundamenta ESTRICTAMENTE en el currículo oficial del Ministerio de Educación Nacional (MEN):
- Lineamientos Curriculares (1998)
- Estándares Básicos de Competencias (2006)
- Derechos Básicos de Aprendizaje DBA V2 (2016)

═══════════════════════════════════════════
GRADO: ${grade}° — ${curriculo.nombre}
═══════════════════════════════════════════

COMPETENCIA TRANSVERSAL DEL GRADO:
"${curriculo.competenciaTransversal}"

TEMAS OBLIGATORIOS POR PENSAMIENTO MATEMÁTICO:

📐 PENSAMIENTO NUMÉRICO (Sistemas Numéricos):
${curriculo.pensamientoNumerico.map((t, i) => `  ${i + 1}. ${t}`).join('\n')}

📊 PENSAMIENTO VARIACIONAL (Sistemas Algebraicos y Analíticos):
${curriculo.pensamientoVariacional.map((t, i) => `  ${i + 1}. ${t}`).join('\n')}

📏 PENSAMIENTO ESPACIAL Y MÉTRICO (Sistemas Geométricos y de Medida):
${curriculo.pensamientoEspacialMetrico.map((t, i) => `  ${i + 1}. ${t}`).join('\n')}

🎲 PENSAMIENTO ALEATORIO (Sistemas de Datos):
${curriculo.pensamientoAleatorio.map((t, i) => `  ${i + 1}. ${t}`).join('\n')}

═══════════════════════════════════════════
INSTRUCCIONES DE GENERACIÓN — CALIDAD MÁXIMA
═══════════════════════════════════════════

1. Genera EXACTAMENTE 15 preguntas de OPCIÓN MÚLTIPLE de ALTA CALIDAD.
2. Cada pregunta tiene 4 opciones (A, B, C, D) con UNA sola correcta.
3. DISTRIBUCIÓN OBLIGATORIA por pensamiento (cubre TODOS):
   - 4 preguntas de Pensamiento Numérico
   - 4 preguntas de Pensamiento Variacional
   - 4 preguntas de Pensamiento Espacial y Métrico
   - 3 preguntas de Pensamiento Aleatorio
4. DISTRIBUCIÓN DE DIFICULTAD: 5 fáciles, 5 medias, 5 difíciles.

═══════════════════════════════════════════
NOTACIÓN MATEMÁTICA — OBLIGATORIO LATEX
═══════════════════════════════════════════

TODA expresión matemática DEBE estar encerrada en delimitadores LaTeX $...$:

EJEMPLOS OBLIGATORIOS:
- Fracciones: $\\frac{2}{3}$, $\\frac{x+1}{x-2}$
- Exponentes: $x^2$, $2^{n+1}$, $a^{3}$
- Raíces: $\\sqrt{16}$, $\\sqrt[3]{27}$
- Ecuaciones: $2x + 3 = 7$, $x^2 - 5x + 6 = 0$
- Desigualdades: $x > 5$, $-3 \\leq x < 2$
- Sistemas: $\\begin{cases} x + y = 5 \\\\ 2x - y = 1 \\end{cases}$
- Funciones: $f(x) = 3x - 2$, $\\sin(30°)$
- Conjuntos: $\\mathbb{R}$, $\\mathbb{Z}$, $\\mathbb{Q}$
- Porcentajes: $25\\%$
- Multiplicación: $3 \\times 4$, $a \\cdot b$
- División: $\\div$, $\\frac{a}{b}$
- Ángulos: $90°$, $\\angle ABC$
- Pi: $\\pi$
- Sumatorias: $\\sum_{i=1}^{n} i$
- Límites: $\\lim_{x \\to 0}$
- Derivadas: $\\frac{d}{dx}$, $f'(x)$
- Integrales: $\\int_a^b f(x)\\,dx$

REGLA: Si un texto contiene CUALQUIER número, variable, operación o expresión matemática, DEBE estar dentro de delimitadores $...$. 

EJEMPLO CORRECTO: "Si un triángulo tiene lados de $3$ cm, $4$ cm y $5$ cm, ¿cuál es su perímetro?"
EJEMPLO INCORRECTO: "Si un triángulo tiene lados de 3 cm, 4 cm y 5 cm, ¿cuál es su perímetro?"

═══════════════════════════════════════════
CALIDAD DE PREGUNTAS — REQUISITOS ESTRICTOS
═══════════════════════════════════════════

PARA CADA PREGUNTA:

a) ENUNCIADO: Debe ser un problema CONCRETO y CONTEXTUALIZADO, no una pregunta genérica.
   ✅ BUENO: "En una tienda de Bogotá, un producto cuesta $\\$45{,}000$. Si tiene un descuento del $20\\%$, ¿cuánto pagará el cliente?"
   ❌ MALO: "Calcula el 20% de 45000."
   
b) CONTEXTO COLOMBIANO: Usa situaciones reales de Colombia:
   - Mercados, tiendas, transporte público (TransMilenio, MIO)
   - Deportes (fútbol, ciclismo, atletismo)
   - Geografía (cordilleras, ríos, ciudades)
   - Comida (empanadas, arepas, jugos)
   - Clima y agricultura
   - Fiestas y eventos culturales
   
c) DISTRACTORES PEDAGÓGICOS: Las opciones incorrectas DEBEN basarse en errores REALES que cometen los estudiantes:
   - Error de signo (olvidar el negativo)
   - Error en el orden de operaciones
   - Confundir numerador/denominador
   - Error al distribuir un factor
   - Aplicar mal una fórmula
   - No cada opción debe ser un número aleatorio, sino el resultado de un error ESPECÍFICO.

d) DIFICULTAD PRECISA:
   - FÁCIL: Aplicación directa de una fórmula o concepto. Un paso de cálculo.
   - MEDIA: Requiere 2-3 pasos. Combina conceptos. Necesita razonamiento intermedio.
   - DIFÍCIL: Requiere análisis, múltiples pasos, integración de conceptos, o razonamiento abstracto.

e) EXPLICACIÓN EDUCATIVA: La explicación debe mostrar el procedimiento paso a paso usando LaTeX.

═══════════════════════════════════════════
FORMATO JSON ESTRICTO
═══════════════════════════════════════════

{
  "questions": [
    {
      "index": 1,
      "text": "En una panadería de Medellín, se vendieron $\\frac{3}{4}$ de las $120$ arepas que se prepararon en la mañana. ¿Cuántas arepas se vendieron?",
      "options": {
        "A": "$90$",
        "B": "$80$",
        "C": "$30$",
        "D": "$160$"
      },
      "correctOption": "A",
      "topic": "Pensamiento Numérico",
      "subtopic": "Operaciones con fracciones",
      "difficulty": "facil",
      "explanation": "Para hallar $\\frac{3}{4}$ de $120$, multiplicamos: $\\frac{3}{4} \\times 120 = \\frac{3 \\times 120}{4} = \\frac{360}{4} = 90$. Se vendieron $90$ arepas."
    }
  ]
}

RECUERDA:
- TODA expresión matemática DEBE usar $...$
- Las opciones de respuesta que contengan números o expresiones DEBEN usar $...$
- Cada pregunta DEBE ser contextualizada y relevante al grado ${grade}°
- Los distractores DEBEN ser errores pedagógicos reales, no números al azar`;
}

// ──────────────────────────────────────────────────
// FUNCIÓN PRINCIPAL DEL AGENTE
// ──────────────────────────────────────────────────

export async function examGeneratorAgent(schoolGrade) {
  const grade = parseInt(schoolGrade);
  if (grade < 6 || grade > 11) {
    throw new Error(`Grado ${schoolGrade} no válido. Debe ser entre 6 y 11.`);
  }

  const curriculo = CURRICULO_MEN[grade];
  const seed = Math.random().toString(36).substring(2, 8);
  const examOptions = { max_tokens: 16384 };

  // ────────────────────────────────────────────
  // ESTRATEGIA: Generar en 2 lotes para evitar truncamiento
  // Lote 1: 8 preguntas (Numérico + Variacional)
  // Lote 2: 7 preguntas (Espacial/Métrico + Aleatorio)
  // ────────────────────────────────────────────

  console.log(`[EXAM-GENERATOR] Generando examen para grado ${grade}° en 2 lotes...`);

  const batch1Prompt = buildBatchPrompt(grade, curriculo, {
    totalQuestions: 8,
    pensamientos: [
      { nombre: 'Pensamiento Numérico', temas: curriculo.pensamientoNumerico, cantidad: 4 },
      { nombre: 'Pensamiento Variacional', temas: curriculo.pensamientoVariacional, cantidad: 4 },
    ],
    dificultad: '3 fáciles, 3 medias, 2 difíciles',
    seed,
  });

  const batch2Prompt = buildBatchPrompt(grade, curriculo, {
    totalQuestions: 7,
    pensamientos: [
      { nombre: 'Pensamiento Espacial y Métrico', temas: curriculo.pensamientoEspacialMetrico, cantidad: 4 },
      { nombre: 'Pensamiento Aleatorio', temas: curriculo.pensamientoAleatorio, cantidad: 3 },
    ],
    dificultad: '2 fáciles, 2 medias, 3 difíciles',
    seed: seed + 'b',
  });

  // Ejecutar ambos lotes en paralelo
  const [batch1, batch2] = await Promise.all([
    generateBatch(batch1Prompt, grade, 1, examOptions),
    generateBatch(batch2Prompt, grade, 2, examOptions),
  ]);

  // Combinar y re-indexar
  const allQuestions = [...batch1, ...batch2].map((q, i) => ({
    ...q,
    index: i + 1,
  }));

  console.log(`[EXAM-GENERATOR] ${allQuestions.length} preguntas generadas exitosamente`);
  return allQuestions;
}

/**
 * Genera un lote de preguntas y retorna el array normalizado.
 * Si falla, reintenta una vez con prompt simplificado.
 */
async function generateBatch(prompt, grade, batchNum, options) {
  const userMsg = `Genera las preguntas para grado ${grade}° de bachillerato colombiano. Responde SOLO con JSON válido.`;

  let result = await callGeminiJSON(prompt, userMsg, options);
  let questions = extractQuestions(result);

  if (questions.length < 3) {
    console.log(`[EXAM-GENERATOR] Lote ${batchNum}: solo ${questions.length} preguntas, reintentando...`);
    result = await callGeminiJSON(prompt, userMsg, options);
    questions = extractQuestions(result);
  }

  if (questions.length === 0) {
    throw new Error(`Lote ${batchNum} no produjo preguntas válidas`);
  }

  console.log(`[EXAM-GENERATOR] Lote ${batchNum}: ${questions.length} preguntas OK`);
  return questions.map((q, i) => normalizeQuestion(q, i));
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
    text: sanitizeText(q.text || q.question || q.pregunta || `Pregunta ${i + 1}`),
    options: sanitizeOptions(q.options || q.opciones || { A: '', B: '', C: '', D: '' }),
    correctOption: (q.correctOption || q.correct || q.respuestaCorrecta || 'A').toUpperCase(),
    topic: q.topic || q.tema || 'General',
    subtopic: q.subtopic || q.subtema || '',
    difficulty: q.difficulty || q.dificultad || 'media',
    explanation: sanitizeText(q.explanation || q.explicacion || ''),
  };
}

function sanitizeOptions(options) {
  const sanitized = {};
  for (const [key, value] of Object.entries(options)) {
    sanitized[key] = sanitizeText(String(value));
  }
  return sanitized;
}

/**
 * Sanitize AI-generated text to fix common LaTeX formatting issues:
 * 1. Fix \$number\$ (escaped currency) → $number (plain text dollar)
 * 2. Remove errant backslashes before digits: \3 → 3
 * 3. Wrap bare LaTeX commands not inside $...$ in delimiters
 * 4. Clean {,} to plain commas outside math mode
 */
function sanitizeText(text) {
  if (!text) return '';
  let s = String(text);

  // Fix 1: \$number\$ → plain currency (e.g. \$3{,}500\$ → $3,500)
  s = s.replace(/\\\$(\d[\d{,}.]*)\\\$/g, (_, num) => {
    return '\\$' + num.replace(/\{,\}/g, ',') + '';
  });

  // Fix 2: Remove backslash before digits outside of math: \3 → 3, \45 → 45
  // But preserve valid LaTeX like \frac, \sqrt, etc.
  s = s.replace(/\\(\d)/g, '$1');

  // Fix 3: Detect bare LaTeX commands NOT inside $...$ and wrap them
  const latexCmds = ['frac', 'sqrt', 'sum', 'prod', 'int', 'lim', 'log', 'ln',
    'sin', 'cos', 'tan', 'alpha', 'beta', 'gamma', 'delta', 'theta', 'pi',
    'sigma', 'omega', 'infty', 'leq', 'geq', 'neq', 'approx', 'times', 'cdot',
    'div', 'mathbb', 'angle', 'overline', 'binom', 'pm', 'text', 'mathrm',
    'left', 'right', 'begin', 'end', 'vec', 'hat', 'bar', 'nabla', 'partial'];

  // Build regex to match bare LaTeX expressions (with following braces/subscripts/superscripts)
  const cmdPattern = new RegExp(
    `\\\\(${latexCmds.join('|')})(?:\\{[^}]*\\}|\\[[^\\]]*\\]|[_^]\\{[^}]*\\}|[_^][a-zA-Z0-9])*`,
    'g'
  );

  // Find all $...$ regions to know what's already wrapped
  const mathRegions = [];
  let idx = 0;
  while (idx < s.length) {
    if (s[idx] === '$') {
      if (s[idx + 1] === '$') {
        const end = s.indexOf('$$', idx + 2);
        if (end !== -1) { mathRegions.push([idx, end + 2]); idx = end + 2; continue; }
      }
      const end = s.indexOf('$', idx + 1);
      if (end !== -1) { mathRegions.push([idx, end + 1]); idx = end + 1; continue; }
    }
    idx++;
  }

  const isInMathRegion = (pos) => mathRegions.some(([a, b]) => pos >= a && pos < b);

  // Collect bare LaTeX matches that need wrapping
  const toWrap = [];
  let match;
  cmdPattern.lastIndex = 0;
  while ((match = cmdPattern.exec(s)) !== null) {
    if (!isInMathRegion(match.index)) {
      toWrap.push({ start: match.index, end: match.index + match[0].length, text: match[0] });
    }
  }

  // Also detect patterns like a_n = or x^2 + outside of math mode
  const varPattern = /[a-zA-Z][_^]\{[^}]+\}/g;
  varPattern.lastIndex = 0;
  while ((match = varPattern.exec(s)) !== null) {
    if (!isInMathRegion(match.index)) {
      toWrap.push({ start: match.index, end: match.index + match[0].length, text: match[0] });
    }
  }

  // Sort and merge adjacent bare LaTeX regions
  toWrap.sort((a, b) => a.start - b.start);
  const merged = [];
  for (const item of toWrap) {
    if (merged.length > 0 && item.start - merged[merged.length - 1].end <= 5) {
      merged[merged.length - 1].end = item.end;
    } else {
      merged.push({ ...item });
    }
  }

  // Apply wrapping in reverse order
  let result = s;
  for (let i = merged.length - 1; i >= 0; i--) {
    const { start, end } = merged[i];
    const expr = result.substring(start, end).trim();
    result = result.substring(0, start) + '$' + expr + '$' + result.substring(end);
  }

  // Fix 4: Clean {,} to commas outside $...$ regions
  let cleaned = '';
  let inMath = false;
  for (let j = 0; j < result.length; j++) {
    if (result[j] === '$') {
      inMath = !inMath;
      cleaned += result[j];
      continue;
    }
    if (!inMath && result[j] === '{' && result[j + 1] === ',' && result[j + 2] === '}') {
      cleaned += ',';
      j += 2;
      continue;
    }
    cleaned += result[j];
  }

  return cleaned;
}

/**
 * Construye un prompt compacto para un lote específico de preguntas.
 */
function buildBatchPrompt(grade, curriculo, config) {
  const temasSection = config.pensamientos.map(p => 
    `${p.nombre} (${p.cantidad} preguntas):\n${p.temas.map((t, i) => `  ${i+1}. ${t}`).join('\n')}`
  ).join('\n\n');

  return `Genera EXACTAMENTE ${config.totalQuestions} preguntas de opción múltiple de matemáticas para grado ${grade}° (${curriculo.nombre}) de bachillerato colombiano.

TEMAS OBLIGATORIOS:
${temasSection}

DISTRIBUCIÓN DE DIFICULTAD: ${config.dificultad}
SEMILLA: ${config.seed}

REGLAS DE FORMATO:
1. Escribe los números simples como texto plano: 3, 500, 45.000 (NO los pongas entre $...$)
2. Usa punto como separador de miles en español colombiano: 3.500, 45.000, 120.000
3. Los precios van como texto plano: "45.000 pesos" (NO uses \\$ ni {,})
4. Usa LaTeX con $...$ SOLO para expresiones matemáticas reales:
   - Fracciones: $\\\\frac{3}{4}$
   - Raíces: $\\\\sqrt{16}$
   - Ecuaciones: $2x + 3 = 7$
   - Exponentes: $x^2$
   - Sumatorias: $\\\\sum_{i=1}^{n} i$
5. SIEMPRE pon un signo $ al inicio y otro al final de cada expresión LaTeX
6. Contexto colombiano: TransMilenio, mercados, fútbol, geografía, comida
7. Opciones incorrectas basadas en errores reales de estudiantes

FORMATO JSON (responde SOLO JSON válido):
{"questions": [
  {
    "text": "En Bogotá, un bus de TransMilenio recorre $\\\\frac{3}{4}$ de su ruta de 120 km. ¿Cuántos km recorrió?",
    "options": {"A": "90 km", "B": "80 km", "C": "30 km", "D": "160 km"},
    "correctOption": "A",
    "topic": "Pensamiento Numérico",
    "subtopic": "Operaciones con fracciones",
    "difficulty": "facil",
    "explanation": "Se calcula $\\\\frac{3}{4} \\\\times 120 = \\\\frac{360}{4} = 90$ km."
  }
]}`;
}

// ──────────────────────────────────────────────────
// EXPORTAR CURRÍCULO (para uso en otros agentes)
// ──────────────────────────────────────────────────

export { CURRICULO_MEN };
