const Database = require('better-sqlite3');
const path = require('path');
const crypto = require('crypto');

const dbPath = path.resolve(__dirname, '..', 'dev.db');
console.log('📂 DB Path:', dbPath);

const db = new Database(dbPath);

console.log('🌱 Seeding database...');

// Verificar que las tablas existen
const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
console.log('📋 Tables:', tables.map(t => t.name));

if (tables.length <= 1) {
    console.log('⚠️ Tables not found. Make sure to run: npx prisma db push');
    process.exit(1);
}

// Insertar temas
const insertTopic = db.prepare('INSERT INTO Topic (id, name, description, orderIndex, category) VALUES (?, ?, ?, ?, ?)');
const topicData = [
    [1, 'Aritmética Básica', 'Operaciones fundamentales', 1, 'Fundamentos'],
    [2, 'Fracciones', 'Operaciones con fracciones', 2, 'Fundamentos'],
    [3, 'Álgebra Básica', 'Ecuaciones lineales y expresiones', 3, 'Álgebra'],
    [4, 'Geometría', 'Áreas, perímetros, ángulos', 4, 'Geometría'],
    [5, 'Potencias y Raíces', 'Exponentes y raíces', 5, 'Álgebra'],
    [6, 'Ecuaciones Cuadráticas', 'Ecuaciones de segundo grado', 6, 'Álgebra'],
    [7, 'Funciones', 'Funciones lineales y cuadráticas', 7, 'Análisis'],
    [8, 'Trigonometría', 'Funciones trigonométricas', 8, 'Trigonometría'],
];

const insertTopics = db.transaction(() => {
    for (const t of topicData) {
        insertTopic.run(...t);
    }
});
insertTopics();
console.log(`✅ ${topicData.length} temas creados`);

// Insertar preguntas
const insertQ = db.prepare('INSERT INTO Question (id, topicId, content, correctAnswer, difficultyLevel, questionType, hints) VALUES (?, ?, ?, ?, ?, ?, ?)');

const questions = [
    // NIVEL 1 - Aritmética
    [crypto.randomUUID(), 1, '¿Cuánto es 15 + 28?', '43', 1, 'diagnostic', '["Suma unidades: 5+8","Luego decenas"]'],
    [crypto.randomUUID(), 1, '¿Cuánto es 56 - 19?', '37', 1, 'diagnostic', '["Resta: 56-20+1"]'],
    [crypto.randomUUID(), 1, '¿Cuánto es 7 × 8?', '56', 1, 'diagnostic', '["Tabla del 7"]'],
    [crypto.randomUUID(), 1, '¿Cuánto es 144 ÷ 12?', '12', 1, 'practice', '["¿Qué número por 12 da 144?"]'],
    [crypto.randomUUID(), 1, 'Si tienes 45 manzanas y regalas 18, ¿cuántas te quedan?', '27', 1, 'practice', '["Es una resta: 45-18"]'],
    [crypto.randomUUID(), 1, '¿Cuánto es 25 × 4?', '100', 1, 'practice', '["4 monedas de 25 centavos"]'],
    // NIVEL 2 - Fracciones
    [crypto.randomUUID(), 2, '¿Cuánto es 1/2 + 1/4?', '3/4', 2, 'diagnostic', '["Denominador común: 4"]'],
    [crypto.randomUUID(), 2, 'Simplifica la fracción 12/18', '2/3', 2, 'diagnostic', '["MCD de 12 y 18 es 6"]'],
    [crypto.randomUUID(), 2, '¿Cuánto es 3/5 × 2/3?', '2/5', 2, 'diagnostic', '["Multiplica numeradores y denominadores"]'],
    [crypto.randomUUID(), 2, '¿Cuánto es 2/3 - 1/6?', '1/2', 2, 'practice', '["Denominador común: 6"]'],
    [crypto.randomUUID(), 2, '¿Cuánto es 5/8 ÷ 1/4?', '5/2', 2, 'practice', '["Dividir = multiplicar por inverso"]'],
    // NIVEL 3 - Álgebra
    [crypto.randomUUID(), 3, 'Resuelve: 2x + 6 = 14', '4', 3, 'diagnostic', '["Resta 6, divide por 2"]'],
    [crypto.randomUUID(), 3, 'Resuelve: 3x - 9 = 0', '3', 3, 'diagnostic', '["Suma 9 a ambos lados"]'],
    [crypto.randomUUID(), 3, 'Si 5x = 35, ¿cuánto vale x?', '7', 3, 'diagnostic', '["Divide por 5"]'],
    [crypto.randomUUID(), 3, 'Resuelve: x/3 + 2 = 5', '9', 3, 'practice', '["Resta 2, multiplica por 3"]'],
    [crypto.randomUUID(), 3, 'Resuelve: 4(x - 2) = 12', '5', 3, 'practice', '["Distribuye el 4"]'],
    // NIVEL 4 - Geometría y Potencias
    [crypto.randomUUID(), 4, 'Área de triángulo: base 10cm, altura 6cm', '30', 4, 'diagnostic', '["A = (b×h)/2"]'],
    [crypto.randomUUID(), 5, '¿Cuánto es 2⁵?', '32', 4, 'diagnostic', '["2×2×2×2×2"]'],
    [crypto.randomUUID(), 5, '¿Raíz cuadrada de 169?', '13', 4, 'diagnostic', '["¿Qué número al cuadrado da 169?"]'],
    [crypto.randomUUID(), 4, 'Rectángulo: perímetro 30cm, lado 8cm. ¿Otro lado?', '7', 4, 'practice', '["P = 2(l+a)"]'],
    [crypto.randomUUID(), 5, 'Simplifica: 3² × 3³', '243', 4, 'practice', '["Suma exponentes: 3^5"]'],
    // NIVEL 5 - Ecuaciones Cuadráticas y Funciones
    [crypto.randomUUID(), 6, 'Resuelve: x² - 5x + 6 = 0', 'x=2, x=3', 5, 'diagnostic', '["Factoriza: (x-?)(x-?)=0"]'],
    [crypto.randomUUID(), 6, 'Resuelve: x² - 9 = 0', 'x=3, x=-3', 5, 'diagnostic', '["Diferencia de cuadrados"]'],
    [crypto.randomUUID(), 7, 'Si f(x) = 2x + 1, ¿cuánto es f(4)?', '9', 5, 'diagnostic', '["Sustituye x por 4"]'],
    [crypto.randomUUID(), 6, 'Resuelve: x² + 4x + 3 = 0', 'x=-1, x=-3', 5, 'practice', '["Factorización"]'],
    [crypto.randomUUID(), 7, '¿Dominio de f(x) = 1/(x-3)?', 'Todos los reales excepto x=3', 5, 'practice', '["Denominador no puede ser 0"]'],
];

const insertQuestions = db.transaction(() => {
    for (const q of questions) {
        insertQ.run(...q);
    }
});
insertQuestions();
console.log(`✅ ${questions.length} preguntas creadas`);

// Verificar
const topicCount = db.prepare('SELECT COUNT(*) as c FROM Topic').get();
const questionCount = db.prepare('SELECT COUNT(*) as c FROM Question').get();
console.log(`📊 Verificación: ${topicCount.c} temas, ${questionCount.c} preguntas`);

db.close();
console.log('🎉 Seed completado');
