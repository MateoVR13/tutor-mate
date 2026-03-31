'use client';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useRef, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import Navbar from '@/components/Navbar';
import MathText from '@/components/MathText';
import ScientificCalculator from '@/components/ScientificCalculator';
import GraphingCalculator from '@/components/GraphingCalculator';
import Whiteboard from '@/components/Whiteboard';
import TextToSpeech from '@/components/TextToSpeech';
import SpeechToText from '@/components/SpeechToText';
import ImageUpload from '@/components/ImageUpload';

export default function TutorPage() {
    const { data: session, status } = useSession();
    const router = useRouter();
    const [messages, setMessages] = useState([]);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [sessionId, setSessionId] = useState(null);
    const [currentQuestion, setCurrentQuestion] = useState(null);
    const [attemptNumber, setAttemptNumber] = useState(0);
    const [lastEvaluation, setLastEvaluation] = useState(null);
    const [questionStartTime, setQuestionStartTime] = useState(null);
    const [progressData, setProgressData] = useState(null);
    const [showProgress, setShowProgress] = useState(false);
    const [isRestoring, setIsRestoring] = useState(true);
    const [pendingImage, setPendingImage] = useState(null);
    const [isAnalyzingImage, setIsAnalyzingImage] = useState(false);
    const [whiteboardAnalyzing, setWhiteboardAnalyzing] = useState(false);
    const messagesEndRef = useRef(null);

    useEffect(() => {
        if (status === 'unauthenticated') router.push('/login');
    }, [status, router]);

    useEffect(() => {
        if (session) {
            initializeTutor();
        }
    }, [session]);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    // Cargar progreso y restaurar sesión activa
    const initializeTutor = async () => {
        setIsRestoring(true);
        try {
            // 1. Obtener progreso y sesión activa
            const progressRes = await fetch('/api/progress');
            if (progressRes.ok) {
                const data = await progressRes.json();
                setProgressData(data);

                // 2. Restaurar sesión activa si existe
                if (data.activeSession && data.activeSession.messages.length > 0) {
                    setSessionId(data.activeSession.id);
                    setCurrentQuestion(data.activeSession.lastQuestion);
                    setQuestionStartTime(Date.now());

                    // Restaurar mensajes previos con mensaje de contexto
                    const restoredMessages = [
                        {
                            role: 'tutor',
                            content: `¡Bienvenido de vuelta! 🧠 Continuemos donde lo dejamos. Tienes ${data.stats.totalCorrect} respuestas correctas de ${data.stats.totalQuestions} intentos (${data.stats.accuracy}% de precisión).`,
                            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                        },
                        ...data.activeSession.messages,
                    ];

                    setMessages(restoredMessages);
                    setIsRestoring(false);
                    return;
                }
            }

            // 3. Si no hay sesión activa, cargar primera pregunta
            await loadFirstQuestion();
        } catch (e) {
            console.error('Error initializing tutor:', e);
            await loadFirstQuestion();
        }
        setIsRestoring(false);
    };

    const loadFirstQuestion = async () => {
        try {
            const res = await fetch('/api/questions/next');
            if (res.ok) {
                const data = await res.json();
                if (data.question) {
                    setCurrentQuestion(data.question);
                    setQuestionStartTime(Date.now());

                    const welcomeMsg = progressData?.stats?.totalQuestions > 0
                        ? `¡Hola de nuevo! 🧠 Llevas ${progressData.stats.totalCorrect} respuestas correctas. Sigamos practicando.`
                        : '¡Hola! Soy tu tutor de matemáticas YedaTech 🧠\n\nVoy a guiarte a resolver problemas, pero recuerda: no te daré las respuestas directamente. Mi trabajo es ayudarte a pensar y descubrir por ti mismo.\n\nAquí va tu primer ejercicio:';

                    setMessages([{
                        role: 'tutor',
                        content: welcomeMsg,
                        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    }, {
                        role: 'tutor',
                        content: `📝 ${data.question.topic || 'Matemáticas'} (Nivel ${data.question.difficulty})\n\n${data.question.content}\n\n¿Qué piensas? ¿Por dónde empezarías a resolver este problema?`,
                        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    }]);
                }
            }
        } catch (e) {
            console.error(e);
            setMessages([{
                role: 'tutor',
                content: '¡Hola! Soy tu tutor YedaTech 🧠 Escríbeme cualquier problema de matemáticas y te ayudaré a resolverlo con preguntas guía.',
                time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            }]);
        }
    };

    // Refrescar datos de progreso
    const refreshProgress = async () => {
        try {
            const res = await fetch('/api/progress');
            if (res.ok) {
                const data = await res.json();
                setProgressData(data);
            }
        } catch (e) {
            console.error('Error refreshing progress:', e);
        }
    };

    const sendMessage = async () => {
        if ((!input.trim() && !pendingImage) || loading) return;

        const userMsg = input.trim();
        setInput('');

        const timeSpent = questionStartTime
            ? Math.round((Date.now() - questionStartTime) / 1000)
            : null;

        // Guardar imagen para enviar y limpiar el estado
        const imageToSend = pendingImage;
        setPendingImage(null);

        setMessages(prev => [...prev, {
            role: 'student',
            content: userMsg || '📷 Imagen enviada',
            imagePreview: imageToSend?.preview || null,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        }]);

        setLoading(true);
        if (imageToSend) setIsAnalyzingImage(true);

        try {
            const requestBody = {
                message: userMsg,
                sessionId,
                questionId: currentQuestion?.id,
                timeSpent,
            };

            // Agregar imagen si hay una pendiente
            if (imageToSend) {
                requestBody.imageBase64 = imageToSend.base64;
                requestBody.imageMimeType = imageToSend.mimeType;
            }

            const res = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(requestBody),
            });

            const data = await res.json();

            if (data.error) {
                setMessages(prev => [...prev, {
                    role: 'tutor',
                    content: `⚠️ ${data.error}`,
                    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                }]);
            } else {
                if (data.sessionId) setSessionId(data.sessionId);
                setAttemptNumber(data.attemptNumber || 0);
                setLastEvaluation(data.evaluation);

                // Mensaje del tutor
                setMessages(prev => [...prev, {
                    role: 'tutor',
                    content: data.response,
                    evaluation: data.evaluation,
                    imageAnalysis: data.imageAnalysis || null,
                    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                }]);

                // Si hay nueva pregunta (el estudiante acertó y se avanza)
                if (data.nextQuestion) {
                    setCurrentQuestion(data.nextQuestion);
                    setQuestionStartTime(Date.now());
                    setAttemptNumber(0);

                    const levelMsg = data.adaptive?.action === 'INCREASE'
                        ? `\n\n🎉 ¡Subiste al nivel ${data.adaptive.newLevel}!`
                        : data.adaptive?.action === 'DECREASE'
                            ? `\nVamos a reforzar algunos conceptos. Nivel ajustado a ${data.adaptive.newLevel}.`
                            : '';

                    setTimeout(() => {
                        setMessages(prev => [...prev, {
                            role: 'tutor',
                            content: `¡Excelente trabajo! 🌟${levelMsg}\n\nAquí va tu siguiente ejercicio:\n\n📝 ${data.nextQuestion.topic || 'Matemáticas'} (Nivel ${data.nextQuestion.difficulty})\n\n${data.nextQuestion.content}\n\n¿Cómo abordarías este problema?`,
                            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                        }]);
                    }, 1500);

                    // Refrescar progreso tras acertar
                    refreshProgress();
                }
            }
        } catch (e) {
            console.error(e);
            setMessages(prev => [...prev, {
                role: 'tutor',
                content: '⚠️ Error de conexión. Por favor intenta de nuevo.',
                time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            }]);
        } finally {
            setLoading(false);
            setIsAnalyzingImage(false);
        }
    };

    // Callbacks para SpeechToText
    const handleVoiceTranscript = useCallback((text) => {
        setInput(prev => prev ? `${prev} ${text}` : text);
    }, []);

    const handleVoiceInterim = useCallback((text) => {
        // Mostrar resultado parcial en el textarea
        setInput(text);
    }, []);

    // Callbacks para ImageUpload
    const handleImageSelect = useCallback((imageData) => {
        setPendingImage(imageData);
    }, []);

    const handleClearImage = useCallback(() => {
        setPendingImage(null);
    }, []);

    // Callback para analizar la pizarra → se envía como imagen al chat
    const handleWhiteboardAnalyze = useCallback((imageData) => {
        setPendingImage(imageData);
        setWhiteboardAnalyzing(true);
        // Auto-enviar con mensaje descriptivo
        setTimeout(() => {
            setInput('Analiza mi trabajo en la pizarra y dame retroalimentación');
            // Trigger send after state update
            setTimeout(() => {
                document.getElementById('chat-send')?.click();
                setWhiteboardAnalyzing(false);
            }, 100);
        }, 50);
    }, []);

    const handleKeyDown = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    };

    if (status === 'loading' || isRestoring) {
        return (
            <div className="loading-container">
                <div className="loading-spinner"></div>
                <p className="loading-text">{isRestoring ? 'Restaurando tu progreso...' : 'Preparando tu sesión...'}</p>
            </div>
        );
    }

    return (
        <div className="app-container">
            <Navbar activePage="tutor" />

            <div style={{ display: 'flex', flex: 1, overflow: 'hidden' }}>
                {/* Panel de progreso lateral */}
                <div className={`progress-sidebar ${showProgress ? 'progress-sidebar-open' : ''}`}>
                    <div className="progress-sidebar-header">
                        <h3><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{marginRight: 6, verticalAlign: '-2px'}}><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>Mi Progreso</h3>
                        <button className="progress-sidebar-close" onClick={() => setShowProgress(false)}>✕</button>
                    </div>

                    {progressData && (
                        <div className="progress-sidebar-content">
                            {/* Estadísticas principales */}
                            <div className="progress-stats-grid">
                                <div className="progress-stat-card">
                                    <div className="progress-stat-value">{progressData.stats.accuracy}%</div>
                                    <div className="progress-stat-label">Precisión</div>
                                </div>
                                <div className="progress-stat-card">
                                    <div className="progress-stat-value">{progressData.stats.totalCorrect}</div>
                                    <div className="progress-stat-label">Correctas</div>
                                </div>
                                <div className="progress-stat-card">
                                    <div className="progress-stat-value">{progressData.stats.totalQuestions}</div>
                                    <div className="progress-stat-label">Total</div>
                                </div>
                                <div className="progress-stat-card">
                                    <div className="progress-stat-value">{progressData.user?.currentLevel || 1}</div>
                                    <div className="progress-stat-label">Nivel</div>
                                </div>
                            </div>

                            {/* Dominio por temas */}
                            {progressData.topicMasteries.length > 0 && (
                                <div className="progress-section">
                                    <h4>Dominio por Tema</h4>
                                    <div className="progress-topics-list">
                                        {progressData.topicMasteries.map((tm, i) => (
                                            <div key={i} className="progress-topic-item">
                                                <div className="progress-topic-header">
                                                    <span className="progress-topic-name">
                                                        {tm.isMastered ? '✅' : tm.masteryLevel >= 0.5 ? '📈' : '📉'} {tm.topicName}
                                                    </span>
                                                    <span className="progress-topic-pct">{Math.round(tm.masteryLevel * 100)}%</span>
                                                </div>
                                                <div className="progress-bar-track">
                                                    <div
                                                        className={`progress-bar-fill ${tm.isMastered ? 'progress-bar-mastered' : tm.masteryLevel >= 0.5 ? 'progress-bar-medium' : 'progress-bar-weak'}`}
                                                        style={{ width: `${Math.round(tm.masteryLevel * 100)}%` }}
                                                    />
                                                </div>
                                                <div className="progress-topic-detail">
                                                    {tm.questionsCorrect}/{tm.questionsTotal} correctas
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Temas débiles y fuertes */}
                            {progressData.profile && (
                                <div className="progress-section">
                                    {progressData.profile.weakTopics.length > 0 && (
                                        <div className="progress-tag-group">
                                            <h4>🔴 Necesitan Refuerzo</h4>
                                            <div className="progress-tags">
                                                {progressData.profile.weakTopics.map((t, i) => (
                                                    <span key={i} className="progress-tag progress-tag-weak">{t}</span>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                    {progressData.profile.strongTopics.length > 0 && (
                                        <div className="progress-tag-group">
                                            <h4>🟢 Dominados</h4>
                                            <div className="progress-tags">
                                                {progressData.profile.strongTopics.map((t, i) => (
                                                    <span key={i} className="progress-tag progress-tag-strong">{t}</span>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Último resumen de sesión */}
                            {progressData.profile?.lastSessionSummary && (
                                <div className="progress-section">
                                    <h4>📝 Última Sesión</h4>
                                    <p className="progress-summary-text">{progressData.profile.lastSessionSummary}</p>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* Chat principal */}
                <div className="chat-container" style={{ flex: 1 }}>
                    <div className="chat-header">
                        <div className="chat-header-info">
                            <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                <Image src="/img/logo.png" alt="YT" width={28} height={28} style={{ objectFit: 'contain' }} />
                                Tutor Socrático
                            </h2>
                            <p>Te guío con preguntas, tú descubres las respuestas</p>
                        </div>
                        <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                            <button
                                className="progress-toggle-btn"
                                onClick={() => { setShowProgress(!showProgress); if (!showProgress) refreshProgress(); }}
                                title="Ver progreso"
                            >
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{marginRight: 4}}><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg> Progreso
                            </button>
                            {attemptNumber > 0 && (
                                <span className="chat-header-badge" style={{ background: 'rgba(99,102,241,0.12)', borderColor: 'rgba(99,102,241,0.25)', color: '#818cf8' }}>
                                    🔄 Intento {attemptNumber}
                                </span>
                            )}
                            {session?.user?.schoolGrade && (
                                <span className="chat-header-badge" style={{ background: 'rgba(139,92,246,0.12)', borderColor: 'rgba(139,92,246,0.25)', color: '#a78bfa' }}>
                                    🏫 Grado {session.user.schoolGrade}°
                                </span>
                            )}
                            <span className="chat-header-badge">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{marginRight: 4}}><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg> Nivel {session?.user?.currentLevel || 1}
                            </span>
                        </div>
                    </div>

                    <div className="chat-messages">
                        {messages.map((msg, i) => (
                            <div key={i} className={`message message-${msg.role}`}>
                                {msg.role === 'tutor' ? (
                                    <div className="message-tutor-avatar">
                                        <Image src="/img/logo.png" alt="Tutor" width={28} height={28} className="avatar-icon-img" style={{ objectFit: 'contain' }} />
                                        <div>
                                            <div className="message-bubble">
                                                <MathText text={msg.content} />
                                            </div>

                                            {/* Retroalimentación de análisis de imagen */}
                                            {msg.imageAnalysis?.evaluacion && (
                                                <ImageFeedbackCard analysis={msg.imageAnalysis} />
                                            )}

                                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '4px' }}>
                                                {msg.evaluation && (
                                                    <div className={`eval-badge ${msg.evaluation.correcto ? 'eval-correct' : 'eval-incorrect'}`}>
                                                        {msg.evaluation.correcto ? '✓ Correcto' : `✗ ${msg.evaluation.tipo_error || 'Incorrecto'}`}
                                                    </div>
                                                )}
                                                <TextToSpeech text={msg.content} />
                                            </div>
                                            <div className="message-time">{msg.time}</div>
                                        </div>
                                    </div>
                                ) : (
                                    <div>
                                        {msg.imagePreview && (
                                            <div className="message-image-container">
                                                <img
                                                    src={msg.imagePreview}
                                                    alt="Imagen enviada"
                                                    className="message-image"
                                                    onClick={() => window.open(msg.imagePreview, '_blank')}
                                                />
                                            </div>
                                        )}
                                        <div className="message-bubble"><MathText text={msg.content} /></div>
                                        <div className="message-time">{msg.time}</div>
                                    </div>
                                )}
                            </div>
                        ))}

                        {loading && (
                            <div className="typing-indicator">
                                {isAnalyzingImage && (
                                    <span className="typing-label">📸 Analizando imagen...</span>
                                )}
                                <div className="typing-dot"></div>
                                <div className="typing-dot"></div>
                                <div className="typing-dot"></div>
                            </div>
                        )}

                        <div ref={messagesEndRef} />
                    </div>

                    <div className="chat-input-area">
                        {currentQuestion && (
                            <div className="chat-question-card">
                                <div className="chat-question-label">Ejercicio actual</div>
                                <div><MathText text={currentQuestion.content} /></div>
                            </div>
                        )}

                        <ImageUpload
                            onImageSelect={handleImageSelect}
                            pendingImage={pendingImage}
                            onClearImage={handleClearImage}
                            disabled={loading}
                        />

                        <div className="chat-input-wrapper">
                            <SpeechToText
                                onTranscript={handleVoiceTranscript}
                                onInterimResult={handleVoiceInterim}
                                disabled={loading}
                            />
                            <textarea
                                className="chat-input"
                                placeholder={pendingImage ? 'Agrega un mensaje sobre la imagen (opcional)...' : 'Escribe tu respuesta o pregunta...'}
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                onKeyDown={handleKeyDown}
                                rows={1}
                                id="chat-input"
                            />
                            <button
                                className="chat-send-btn"
                                onClick={sendMessage}
                                disabled={(!input.trim() && !pendingImage) || loading}
                                id="chat-send"
                                title="Enviar"
                            >
                                ➤
                            </button>
                        </div>
                    </div>
                </div>
            </div>
            <ScientificCalculator />
            <GraphingCalculator />
            <Whiteboard onAnalyze={handleWhiteboardAnalyze} analyzing={whiteboardAnalyzing || isAnalyzingImage} />
        </div>
    );
}

/**
 * Componente que muestra la retroalimentación visual del análisis de imagen.
 * Muestra pasos analizados con ✅/❌, errores, y sugerencias.
 */
function ImageFeedbackCard({ analysis }) {
    const [expanded, setExpanded] = useState(false);
    const eval_ = analysis.evaluacion;
    if (!eval_) return null;

    const totalPasos = eval_.pasos_analizados?.length || 0;
    const correctos = eval_.pasos_analizados?.filter(p => p.correcto).length || 0;
    const incorrectos = totalPasos - correctos;

    return (
        <div className={`img-feedback-card ${eval_.es_correcto ? 'img-feedback-correct' : 'img-feedback-incorrect'}`}>
            {/* Header */}
            <div className="img-feedback-header" onClick={() => setExpanded(!expanded)}>
                <div className="img-feedback-verdict">
                    <span className="img-feedback-icon">
                        {eval_.es_correcto ? '✅' : '❌'}
                    </span>
                    <div>
                        <div className="img-feedback-title">
                            {eval_.es_correcto ? '¡Solución Correcta!' : 'Solución con Errores'}
                        </div>
                        <div className="img-feedback-subtitle">
                            {correctos}/{totalPasos} pasos correctos
                            {analysis.tema_detectado && ` • ${analysis.tema_detectado}`}
                        </div>
                    </div>
                </div>
                <span className={`img-feedback-chevron ${expanded ? 'img-feedback-chevron-open' : ''}`}>▾</span>
            </div>

            {/* Veredicto siempre visible */}
            <div className="img-feedback-veredicto">
                <MathText text={eval_.veredicto} />
            </div>

            {/* Expanded details */}
            {expanded && (
                <div className="img-feedback-details">
                    {/* Pasos analizados */}
                    {eval_.pasos_analizados?.length > 0 && (
                        <div className="img-feedback-steps">
                            <div className="img-feedback-section-title">📋 Análisis paso a paso</div>
                            {eval_.pasos_analizados.map((paso, i) => (
                                <div key={i} className={`img-feedback-step ${paso.correcto ? 'img-step-ok' : 'img-step-error'}`}>
                                    <div className="img-step-header">
                                        <span className="img-step-icon">{paso.correcto ? '✅' : '❌'}</span>
                                        <span className="img-step-num">Paso {paso.numero}</span>
                                        {paso.tipo_error && (
                                            <span className="img-step-error-badge">{paso.tipo_error}</span>
                                        )}
                                    </div>
                                    <div className="img-step-desc">
                                        <MathText text={paso.descripcion} />
                                    </div>
                                    {paso.expresion && (
                                        <div className="img-step-expr">
                                            <MathText text={paso.expresion} />
                                        </div>
                                    )}
                                    {paso.error && (
                                        <div className="img-step-error-detail">
                                            <span className="img-step-error-label">Error:</span> <MathText text={paso.error} />
                                        </div>
                                    )}
                                    {paso.correccion && (
                                        <div className="img-step-correction">
                                            <span className="img-step-correction-label">✏️ Corrección:</span> <MathText text={paso.correccion} />
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}

                    {/* Sugerencias */}
                    {eval_.sugerencias?.length > 0 && (
                        <div className="img-feedback-suggestions">
                            <div className="img-feedback-section-title">💡 Sugerencias</div>
                            {eval_.sugerencias.map((s, i) => (
                                <div key={i} className="img-suggestion-item">
                                    <MathText text={s} />
                                </div>
                            ))}
                        </div>
                    )}

                    {/* Pregunta guía socrática */}
                    {eval_.pregunta_guia && (
                        <div className="img-feedback-guide-question">
                            <span className="img-guide-icon">🤔</span>
                            <MathText text={eval_.pregunta_guia} />
                        </div>
                    )}

                    {/* Respuestas */}
                    {(eval_.respuesta_estudiante || eval_.respuesta_correcta) && (
                        <div className="img-feedback-answers">
                            {eval_.respuesta_estudiante && (
                                <div className="img-answer-row">
                                    <span className="img-answer-label">Tu respuesta:</span>
                                    <span className="img-answer-value"><MathText text={eval_.respuesta_estudiante} /></span>
                                </div>
                            )}
                            {eval_.respuesta_correcta && !eval_.es_correcto && (
                                <div className="img-answer-row img-answer-correct">
                                    <span className="img-answer-label">Respuesta correcta:</span>
                                    <span className="img-answer-value"><MathText text={eval_.respuesta_correcta} /></span>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
