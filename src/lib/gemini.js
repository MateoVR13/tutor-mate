// Módulo de IA — OpenRouter API (compatible con OpenAI format)
// Modelo texto: google/gemma-3-4b-it:free (gratis)
// Modelo visión: google/gemini-2.0-flash-001 (económico, con soporte multimodal)

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const OPENROUTER_MODEL = process.env.OPENROUTER_MODEL || 'google/gemma-3-4b-it:free';
const OPENROUTER_VISION_MODEL = process.env.OPENROUTER_VISION_MODEL || 'google/gemini-2.0-flash-001';
const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';

async function callOpenRouter(messages, options = {}) {
    const body = {
        model: options.model || OPENROUTER_MODEL,
        messages,
        temperature: options.temperature ?? 0.7,
        max_tokens: options.max_tokens ?? 4096,
    };

    if (options.json) {
        body.response_format = { type: 'json_object' };
    }

    // Para modelos con "thinking" (Gemini 2.5), podemos controlar el budget
    if (options.reasoning !== undefined) {
        body.reasoning = options.reasoning;
    }

    const res = await fetch(OPENROUTER_URL, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
            'HTTP-Referer': 'http://localhost:3000',
            'X-Title': 'YedaTech Tutor',
        },
        body: JSON.stringify(body),
    });

    if (!res.ok) {
        const errorText = await res.text();
        console.error(`OpenRouter error ${res.status}:`, errorText);
        throw new Error(`OpenRouter API error: ${res.status} - ${errorText}`);
    }

    const data = await res.json();
    return data.choices?.[0]?.message?.content || '';
}

export async function callGemini(systemPrompt, userMessage, history = []) {
    // Enviar system prompt como primer mensaje de usuario para compatibilidad
    // con modelos que no soportan role "system" (ej: Gemma)
    const messages = [
        { role: 'user', content: `[INSTRUCCIONES DEL SISTEMA]\n${systemPrompt}\n[FIN INSTRUCCIONES]\n\nAhora, sigue estas instrucciones para responder a lo siguiente.` },
        { role: 'assistant', content: 'Entendido. Seguiré todas las instrucciones proporcionadas.' },
    ];

    // Agregar historial de conversacion
    for (const msg of history) {
        messages.push({
            role: msg.role === 'student' ? 'user' : 'assistant',
            content: msg.content,
        });
    }

    messages.push({ role: 'user', content: userMessage });

    return callOpenRouter(messages);
}

export async function callGeminiJSON(systemPrompt, userMessage, options = {}) {
    // Combinar instrucciones + solicitud en un formato simple y claro
    const messages = [
        {
            role: 'user',
            content: `${systemPrompt}\n\n---\n\n${userMessage}\n\nIMPORTANTE: Tu respuesta DEBE ser ÚNICAMENTE JSON válido. Sin markdown, sin bloques de código, sin texto antes o después. Solo el objeto JSON puro comenzando con { y terminando con }.`
        },
    ];

    const text = await callOpenRouter(messages, {
        temperature: options.temperature ?? 0.3,
        max_tokens: options.max_tokens ?? 4096,
        json: true,
        ...options,
    });

    // Limpiar posibles artefactos de formato
    const cleaned = text
        .replace(/^```json\s*/i, '')
        .replace(/```\s*$/, '')
        .trim();

    // Intento 1: parseo directo
    try {
        return JSON.parse(cleaned);
    } catch { }

    // Intento 2: extraer el JSON object más grande
    try {
        const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
        if (jsonMatch) return JSON.parse(jsonMatch[0]);
    } catch { }

    // Intento 3: extraer array JSON
    try {
        const arrayMatch = cleaned.match(/\[[\s\S]*\]/);
        if (arrayMatch) return JSON.parse(arrayMatch[0]);
    } catch { }

    // Intento 4: reparar JSON truncado extrayendo objetos completos
    try {
        const repaired = repairTruncatedJSON(cleaned);
        if (repaired) {
            console.log(`Repaired truncated JSON: extracted ${repaired.questions.length} complete question objects`);
            return repaired;
        }
    } catch { }

    console.error('All JSON parse attempts failed. Raw text (first 800 chars):', cleaned.substring(0, 800));
    return null;
}

/**
 * Intenta reparar un JSON truncado extrayendo los objetos completos de un array.
 * Útil cuando max_tokens trunca la respuesta a mitad de un objeto.
 */
function repairTruncatedJSON(text) {
    // Buscar la estructura {"questions": [...]} incluso si está truncada
    const questionsStart = text.indexOf('"questions"');
    if (questionsStart === -1) return null;

    const arrayStart = text.indexOf('[', questionsStart);
    if (arrayStart === -1) return null;

    // Extraer todos los objetos completos {...} dentro del array
    const objects = [];
    let depth = 0;
    let objStart = -1;

    for (let i = arrayStart + 1; i < text.length; i++) {
        if (text[i] === '{' && depth === 0) {
            objStart = i;
            depth = 1;
        } else if (text[i] === '{') {
            depth++;
        } else if (text[i] === '}') {
            depth--;
            if (depth === 0 && objStart !== -1) {
                const objStr = text.substring(objStart, i + 1);
                try {
                    objects.push(JSON.parse(objStr));
                } catch { }
                objStart = -1;
            }
        }
    }

    if (objects.length > 0) {
        console.log(`Repaired truncated JSON: extracted ${objects.length} complete question objects`);
        return { questions: objects };
    }

    return null;
}

/**
 * Envía una imagen + texto a un modelo con visión (Gemini 2.0 Flash) vía OpenRouter.
 * Usa el formato multimodal de OpenAI con content parts.
 * 
 * @param {string} systemPrompt — instrucciones del sistema
 * @param {string} userMessage — mensaje de texto del usuario
 * @param {string} base64Image — imagen en base64 (sin prefijo data:...)
 * @param {string} mimeType — tipo MIME (ej: image/jpeg, image/png)
 * @returns {string} respuesta del modelo
 */
export async function callGeminiVision(systemPrompt, userMessage, base64Image, mimeType = 'image/jpeg') {
    const messages = [
        {
            role: 'user',
            content: [
                {
                    type: 'text',
                    text: `${systemPrompt}\n\n---\n\n${userMessage}\n\nIMPORTANTE: Tu respuesta DEBE ser ÚNICAMENTE JSON válido. Sin markdown, sin bloques de código, sin texto antes o después. Solo el objeto JSON puro comenzando con { y terminando con }.`,
                },
                {
                    type: 'image_url',
                    image_url: {
                        url: `data:${mimeType};base64,${base64Image}`,
                    },
                },
            ],
        },
    ];

    const body = {
        model: OPENROUTER_VISION_MODEL,
        messages,
        temperature: 0.3,
        max_tokens: 4096,
    };

    const res = await fetch(OPENROUTER_URL, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
            'HTTP-Referer': 'http://localhost:3000',
            'X-Title': 'YedaTech Tutor',
        },
        body: JSON.stringify(body),
    });

    if (!res.ok) {
        const errorText = await res.text();
        console.error(`OpenRouter Vision error ${res.status}:`, errorText);
        throw new Error(`OpenRouter Vision API error: ${res.status} - ${errorText}`);
    }

    const data = await res.json();
    return data.choices?.[0]?.message?.content || '';
}
