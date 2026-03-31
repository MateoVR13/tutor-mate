import prisma from '../db';

export async function adaptiveAgent(userId) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new Error('Usuario no encontrado');

    // Usar últimas 15 interacciones para decisiones más estables
    const recentInteractions = await prisma.interaction.findMany({
        where: {
            session: { userId },
            isCorrect: { not: null },
        },
        orderBy: { createdAt: 'desc' },
        take: 15,
        include: {
            question: { include: { topic: true } },
        },
    });

    if (recentInteractions.length === 0) {
        return {
            action: 'MAINTAIN',
            newLevel: user.currentLevel,
            reinforceTopics: [],
        };
    }

    const correctCount = recentInteractions.filter(i => i.isCorrect).length;
    const accuracy = correctCount / recentInteractions.length;

    // Análisis por temas de las últimas interacciones
    const topicPerformance = {};
    for (const inter of recentInteractions) {
        const topicName = inter.question?.topic?.name || 'General';
        if (!topicPerformance[topicName]) {
            topicPerformance[topicName] = { correct: 0, total: 0 };
        }
        topicPerformance[topicName].total++;
        if (inter.isCorrect) topicPerformance[topicName].correct++;
    }

    let action, newLevel, reinforceTopics = [];

    // Usar umbral con más interacciones para estabilidad
    if (accuracy >= 0.8 && recentInteractions.length >= 5) {
        action = 'INCREASE';
        newLevel = Math.min(10, user.currentLevel + 1);
    } else if (accuracy >= 0.5) {
        action = 'MAINTAIN';
        newLevel = user.currentLevel;
    } else {
        action = 'DECREASE';
        newLevel = Math.max(1, user.currentLevel - 1);

        // Identificar temas débiles
        for (const [topic, stats] of Object.entries(topicPerformance)) {
            if (stats.total >= 2 && (stats.correct / stats.total) < 0.5) {
                reinforceTopics.push(topic);
            }
        }

        // También extraer conceptos débiles de metadata
        const errorInteractions = recentInteractions.filter(i => !i.isCorrect);
        const weakConcepts = errorInteractions
            .map(i => {
                try {
                    const meta = JSON.parse(i.agentMetadata || '{}');
                    return meta.concepto_debil;
                } catch {
                    return null;
                }
            })
            .filter(Boolean);
        reinforceTopics = [...new Set([...reinforceTopics, ...weakConcepts])];
    }

    // Actualizar nivel del usuario
    await prisma.user.update({
        where: { id: userId },
        data: { currentLevel: newLevel },
    });

    return { action, newLevel, reinforceTopics, topicPerformance };
}

export async function getNextQuestion(userId, topicId = null) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new Error('Usuario no encontrado');

    // Obtener dominio por temas del estudiante
    const topicMasteries = await prisma.topicMastery.findMany({
        where: { userId },
    });

    // Identificar temas débiles y dominados
    const weakTopics = topicMasteries
        .filter(tm => tm.masteryLevel < 0.5 && tm.questionsTotal >= 2)
        .map(tm => tm.topicName);

    const masteredTopics = topicMasteries
        .filter(tm => tm.isMastered)
        .map(tm => tm.topicName);

    // Obtener preguntas que el usuario NO ha respondido correctamente
    const answeredCorrectly = await prisma.interaction.findMany({
        where: {
            session: { userId },
            isCorrect: true,
        },
        select: { questionId: true },
        distinct: ['questionId'],
    });

    const answeredIds = answeredCorrectly
        .map(i => i.questionId)
        .filter(Boolean);

    const baseWhere = {
        difficultyLevel: user.currentLevel,
        id: { notIn: answeredIds.length > 0 ? answeredIds : ['none'] },
    };

    if (topicId) {
        baseWhere.topicId = topicId;
    }

    // Estrategia: 70% chance de elegir tema débil, 30% cualquier tema
    let selectedQuestion = null;

    if (weakTopics.length > 0 && Math.random() < 0.7) {
        // Intentar obtener pregunta de tema débil
        const weakTopicRecords = await prisma.topic.findMany({
            where: { name: { in: weakTopics } },
            select: { id: true },
        });

        if (weakTopicRecords.length > 0) {
            const weakTopicIds = weakTopicRecords.map(t => t.id);
            const weakQuestions = await prisma.question.findMany({
                where: {
                    ...baseWhere,
                    topicId: { in: weakTopicIds },
                },
                include: { topic: true },
                take: 5,
            });

            if (weakQuestions.length > 0) {
                selectedQuestion = weakQuestions[Math.floor(Math.random() * weakQuestions.length)];
            }
        }
    }

    // Si no se encontró de tema débil, buscar cualquier tema no dominado
    if (!selectedQuestion) {
        // Evitar temas ya dominados
        let excludeTopicIds = [];
        if (masteredTopics.length > 0) {
            const masteredTopicRecords = await prisma.topic.findMany({
                where: { name: { in: masteredTopics } },
                select: { id: true },
            });
            excludeTopicIds = masteredTopicRecords.map(t => t.id);
        }

        const whereClause = { ...baseWhere };
        if (excludeTopicIds.length > 0) {
            whereClause.topicId = { notIn: excludeTopicIds };
        }

        const questions = await prisma.question.findMany({
            where: whereClause,
            include: { topic: true },
            take: 5,
        });

        if (questions.length > 0) {
            selectedQuestion = questions[Math.floor(Math.random() * questions.length)];
        }
    }

    // Fallback: cualquier pregunta del nivel
    if (!selectedQuestion) {
        const fallback = await prisma.question.findMany({
            where: { difficultyLevel: user.currentLevel },
            include: { topic: true },
            take: 5,
        });
        if (fallback.length === 0) return null;
        selectedQuestion = fallback[Math.floor(Math.random() * fallback.length)];
    }

    // Actualizar tema actual del usuario
    if (selectedQuestion?.topic?.name) {
        await prisma.user.update({
            where: { id: userId },
            data: { currentTopic: selectedQuestion.topic.name },
        });
    }

    return selectedQuestion;
}
