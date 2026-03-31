import { callGemini } from '../gemini';
import { SOCRATIC_TUTOR_PROMPT, buildSocraticContext } from '../prompts';

export async function socraticTutorAgent({
    studentMessage,
    studentLevel,
    currentTopic,
    currentQuestion,
    correctAnswer,
    conversationHistory,
    attemptNumber,
    studentProfile,
    lastSessionSummary,
    topicMasteryInfo,
}) {
    const contextBlock = buildSocraticContext({
        studentLevel,
        currentTopic,
        currentQuestion: currentQuestion || 'Sin pregunta activa',
        correctAnswer: correctAnswer || 'N/A',
        conversationHistory: conversationHistory
            .slice(-10)
            .map(m => `${m.role}: ${m.content}`)
            .join('\n'),
        attemptNumber: attemptNumber || 1,
        studentProfile,
        lastSessionSummary,
        topicMasteryInfo,
    });

    const fullPrompt = SOCRATIC_TUTOR_PROMPT + '\n\n' + contextBlock;

    const history = conversationHistory.slice(-8).map(m => ({
        role: m.role === 'student' ? 'user' : 'model',
        content: m.content,
    }));

    const response = await callGemini(fullPrompt, studentMessage, history);
    return response;
}
