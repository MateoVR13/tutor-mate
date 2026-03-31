import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '../auth/[...nextauth]/route';
import prisma from '@/lib/db';
import { examGeneratorAgent } from '@/lib/agents/exam-generator';
import { answerAnalyzerAgent } from '@/lib/agents/answer-analyzer';
import { academicDiagnosticAgent } from '@/lib/agents/academic-diagnostic';
import { learningRecommendationsAgent } from '@/lib/agents/learning-recommendations';

// GET — verificar estado del diagnostico
export async function GET() {
    try {
        const session = await getServerSession(authOptions);
        if (!session) {
            return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
        }

        const existing = await prisma.diagnosticResult.findFirst({
            where: { userId: session.user.id },
            orderBy: { completedAt: 'desc' },
            include: {
                answers: { orderBy: { questionIndex: 'asc' } },
            },
        });

        if (existing) {
            return NextResponse.json({
                completed: true,
                result: {
                    ...existing,
                    aiAnalysis: existing.aiAnalysis ? JSON.parse(existing.aiAnalysis) : null,
                    aiDiagnosis: existing.aiDiagnosis ? JSON.parse(existing.aiDiagnosis) : null,
                    aiRecommendations: existing.aiRecommendations ? JSON.parse(existing.aiRecommendations) : null,
                    topicScores: existing.topicScores ? JSON.parse(existing.topicScores) : null,
                },
            });
        }

        return NextResponse.json({ completed: false });
    } catch (error) {
        console.error('Error obteniendo diagnostico:', error);
        return NextResponse.json({ error: 'Error interno' }, { status: 500 });
    }
}

// POST — generar examen o enviar respuestas
export async function POST(request) {
    try {
        const session = await getServerSession(authOptions);
        if (!session) {
            return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
        }

        const body = await request.json();
        const { action } = body;

        if (action === 'generate') {
            return await handleGenerate(body, session);
        } else if (action === 'submit') {
            return await handleSubmit(body, session);
        } else if (action === 'reset') {
            return await handleReset(session);
        }

        return NextResponse.json({ error: 'Accion no valida' }, { status: 400 });
    } catch (error) {
        console.error('Error en diagnostico:', error);
        return NextResponse.json({ error: 'Error interno: ' + error.message }, { status: 500 });
    }
}

// Generar examen con IA
async function handleGenerate({ schoolGrade }, session) {
    if (!schoolGrade || schoolGrade < 6 || schoolGrade > 11) {
        return NextResponse.json({ error: 'Grado debe ser entre 6 y 11' }, { status: 400 });
    }

    // Guardar grado en el usuario
    await prisma.user.update({
        where: { id: session.user.id },
        data: { schoolGrade },
    });

    // Agente 1: Generar preguntas
    console.log(`[EXAM-GENERATOR] Generando examen para grado ${schoolGrade}...`);
    const questions = await examGeneratorAgent(schoolGrade);
    console.log(`[EXAM-GENERATOR] ${questions.length} preguntas generadas`);

    return NextResponse.json({
        success: true,
        questions,
        schoolGrade,
    });
}

// Evaluar respuestas con pipeline multiagente
async function handleSubmit({ schoolGrade, questions, answers, timings, totalTimeMs }, session) {
    const userId = session.user.id;

    if (!questions || !answers || !Array.isArray(questions)) {
        return NextResponse.json({ error: 'Datos incompletos' }, { status: 400 });
    }

    // Calcular correctas/incorrectas
    let totalCorrect = 0;
    const studentAnswers = [];
    const topicScores = {};

    questions.forEach((q, i) => {
        const selected = answers[i] || null;
        const isCorrect = selected && selected.toUpperCase() === (q.correctOption || '').toUpperCase();
        if (isCorrect) totalCorrect++;
        studentAnswers.push(selected);

        const topic = q.topic || 'General';
        if (!topicScores[topic]) topicScores[topic] = { correct: 0, total: 0 };
        topicScores[topic].total++;
        if (isCorrect) topicScores[topic].correct++;
    });

    // Datos de tiempo
    const questionTimings = timings || [];
    const timeData = {
        totalTimeMs: totalTimeMs || 0,
        avgTimeMs: questionTimings.length > 0 ? questionTimings.reduce((a, b) => a + b, 0) / questionTimings.length : 0,
        slowest: null,
        fastest: null,
        slowQuestions: 0,
        fastQuestions: 0,
    };

    if (questionTimings.length > 0) {
        let maxTime = 0, minTime = Infinity, maxIdx = 0, minIdx = 0;
        questionTimings.forEach((t, i) => {
            if (t > maxTime) { maxTime = t; maxIdx = i; }
            if (t < minTime) { minTime = t; minIdx = i; }
            if (t > 60000) timeData.slowQuestions++;
            if (t < 5000) timeData.fastQuestions++;
        });
        timeData.slowest = { index: maxIdx + 1, time: maxTime };
        timeData.fastest = { index: minIdx + 1, time: minTime };
    }

    // Pipeline multiagente
    console.log('[ANSWER-ANALYZER] Analizando respuestas...');
    const analysis = await answerAnalyzerAgent(questions, studentAnswers, schoolGrade);
    console.log('[ANSWER-ANALYZER] Analisis completado');

    console.log('[ACADEMIC-DIAGNOSTIC] Generando diagnostico...');
    const diagnosis = await academicDiagnosticAgent(analysis, schoolGrade, timeData);
    console.log('[ACADEMIC-DIAGNOSTIC] Diagnostico completado');

    console.log('[LEARNING-RECOMMENDATIONS] Generando recomendaciones...');
    const recommendations = await learningRecommendationsAgent(diagnosis, schoolGrade);
    console.log('[LEARNING-RECOMMENDATIONS] Recomendaciones completadas');

    // Calcular nivel asignado
    const percentage = totalCorrect / questions.length;
    let assignedLevel;
    if (percentage >= 0.8) assignedLevel = 5;
    else if (percentage >= 0.6) assignedLevel = 4;
    else if (percentage >= 0.4) assignedLevel = 3;
    else if (percentage >= 0.2) assignedLevel = 2;
    else assignedLevel = 1;

    // Guardar en BD
    const diagnosticResult = await prisma.diagnosticResult.create({
        data: {
            userId,
            score: totalCorrect,
            totalQuestions: questions.length,
            assignedLevel,
            topicScores: JSON.stringify(topicScores),
            schoolGrade,
            totalTimeMs: totalTimeMs || null,
            aiAnalysis: JSON.stringify(analysis),
            aiDiagnosis: JSON.stringify(diagnosis),
            aiRecommendations: JSON.stringify(recommendations),
        },
    });

    // Guardar cada respuesta individual
    for (let i = 0; i < questions.length; i++) {
        const q = questions[i];
        const selected = studentAnswers[i];
        const isCorrect = selected && selected.toUpperCase() === (q.correctOption || '').toUpperCase();

        // Buscar explicacion del error en el analisis
        let explanation = null;
        if (!isCorrect && analysis.analysis) {
            const errorAnalysis = analysis.analysis.find(a => a.questionIndex === (i + 1));
            if (errorAnalysis) {
                explanation = `${errorAnalysis.explicacionError || ''}\n\nRespuesta correcta: ${errorAnalysis.explicacionCorrecta || ''}`;
            }
        }

        await prisma.diagnosticAnswer.create({
            data: {
                diagnosticId: diagnosticResult.id,
                questionIndex: i + 1,
                questionText: q.text,
                options: JSON.stringify(q.options),
                correctOption: q.correctOption,
                selectedOption: selected,
                isCorrect,
                timeSpentMs: questionTimings[i] || 0,
                topic: q.topic || 'General',
                difficulty: q.difficulty || 'media',
                explanation,
            },
        });
    }

    // Crear sesion de diagnostico para tracking admin
    const diagSession = await prisma.session.create({
        data: {
            userId,
            sessionType: 'diagnostic',
            endedAt: new Date(),
            questionsAttempted: questions.length,
            questionsCorrect: totalCorrect,
            accuracyRate: percentage,
        },
    });

    // Crear interactions para tracking
    for (let i = 0; i < questions.length; i++) {
        const selected = studentAnswers[i];
        const isCorrect = selected && selected.toUpperCase() === (questions[i].correctOption || '').toUpperCase();

        await prisma.interaction.create({
            data: {
                sessionId: diagSession.id,
                studentMessage: `Respuesta: ${selected || 'sin respuesta'} - ${questions[i].topic}`,
                tutorResponse: isCorrect ? 'Correcto' : `Incorrecto. Correcta: ${questions[i].correctOption}`,
                isCorrect,
                timeSpentSeconds: questionTimings[i] ? Math.round(questionTimings[i] / 1000) : null,
                attemptNumber: 1,
                difficultyAtTime: assignedLevel,
                errorType: isCorrect ? null : 'diagnostic_error',
            },
        });
    }

    // Actualizar nivel del usuario
    await prisma.user.update({
        where: { id: userId },
        data: { currentLevel: assignedLevel, schoolGrade },
    });

    return NextResponse.json({
        success: true,
        score: totalCorrect,
        total: questions.length,
        percentage: Math.round(percentage * 100),
        assignedLevel,
        topicScores,
        analysis,
        diagnosis,
        recommendations,
        timeData,
    });
}

// Reset diagnostico (para re-hacerlo)
async function handleReset(session) {
    const userId = session.user.id;

    // Eliminar answers primero (foreign key)
    const diagnostics = await prisma.diagnosticResult.findMany({
        where: { userId },
        select: { id: true },
    });

    for (const d of diagnostics) {
        await prisma.diagnosticAnswer.deleteMany({ where: { diagnosticId: d.id } });
    }

    await prisma.diagnosticResult.deleteMany({ where: { userId } });

    return NextResponse.json({ success: true, message: 'Diagnostico reiniciado' });
}
