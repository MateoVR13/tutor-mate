'use client';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useRef, useCallback } from 'react';
import Link from 'next/link';
import SharedNavbar from '@/components/Navbar';
import MathText from '@/components/MathText';
import ScientificCalculator from '@/components/ScientificCalculator';
import GraphingCalculator from '@/components/GraphingCalculator';
import Whiteboard from '@/components/Whiteboard';
import TextToSpeech from '@/components/TextToSpeech';
import { GaugeChart, DonutChart, RadarChart, BarChart, HorizontalBarChart, ScatterChart, ProgressRing, ChartLegend } from '@/components/Charts';

export default function DiagnosticPage() {
    const { data: session, status } = useSession();
    const router = useRouter();

    // Estados del flujo
    const [phase, setPhase] = useState('loading'); // loading, grade, generating, exam, processing, results, already-done
    const [schoolGrade, setSchoolGrade] = useState(null);
    const [questions, setQuestions] = useState([]);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [answers, setAnswers] = useState({});
    const [result, setResult] = useState(null);
    const [error, setError] = useState('');

    // Timer
    const [examStartTime, setExamStartTime] = useState(null);
    const [questionStartTime, setQuestionStartTime] = useState(null);
    const [timings, setTimings] = useState([]);
    const [totalElapsed, setTotalElapsed] = useState(0);
    const [questionElapsed, setQuestionElapsed] = useState(0);
    const timerRef = useRef(null);

    const initializedRef = useRef(false);

    useEffect(() => {
        if (status === 'unauthenticated') router.push('/login');
    }, [status, router]);

    useEffect(() => {
        if (session && !initializedRef.current) {
            initializedRef.current = true;
            checkExisting();
        }
    }, [session]);

    // Timer global
    useEffect(() => {
        if (phase === 'exam' && examStartTime) {
            timerRef.current = setInterval(() => {
                setTotalElapsed(Date.now() - examStartTime);
                setQuestionElapsed(Date.now() - (questionStartTime || Date.now()));
            }, 100);
        }
        return () => clearInterval(timerRef.current);
    }, [phase, examStartTime, questionStartTime]);

    const checkExisting = async () => {
        try {
            const res = await fetch('/api/diagnostic');
            const data = await res.json();
            if (data.completed) {
                setResult(data.result);
                // Pre-seleccionar el grado del último diagnóstico para retake
                if (data.result?.schoolGrade) {
                    setSchoolGrade(data.result.schoolGrade);
                }
                setPhase('already-done');
            } else {
                setPhase('grade');
            }
        } catch (e) {
            console.error(e);
            setPhase('grade');
        }
    };

    const handleGenerateExam = async () => {
        if (!schoolGrade) return;
        setPhase('generating');
        setError('');

        try {
            const res = await fetch('/api/diagnostic', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'generate', schoolGrade }),
            });
            const data = await res.json();

            if (!res.ok) throw new Error(data.error || 'Error al generar examen');

            setQuestions(data.questions);
            setAnswers({});
            setTimings(new Array(data.questions.length).fill(0));
            setExamStartTime(Date.now());
            setQuestionStartTime(Date.now());
            setCurrentIndex(0);
            setPhase('exam');
        } catch (e) {
            setError(e.message);
            setPhase('grade');
        }
    };

    const handleSelectOption = (option) => {
        setAnswers({ ...answers, [currentIndex]: option });
    };

    const recordTime = useCallback((index) => {
        if (questionStartTime) {
            const elapsed = Date.now() - questionStartTime;
            setTimings(prev => {
                const newTimings = [...prev];
                newTimings[index] = (newTimings[index] || 0) + elapsed;
                return newTimings;
            });
        }
    }, [questionStartTime]);

    const handleNext = () => {
        recordTime(currentIndex);
        if (currentIndex < questions.length - 1) {
            setCurrentIndex(currentIndex + 1);
            setQuestionStartTime(Date.now());
        }
    };

    const handlePrev = () => {
        recordTime(currentIndex);
        if (currentIndex > 0) {
            setCurrentIndex(currentIndex - 1);
            setQuestionStartTime(Date.now());
        }
    };

    const handleJumpTo = (idx) => {
        recordTime(currentIndex);
        setCurrentIndex(idx);
        setQuestionStartTime(Date.now());
    };

    const handleSubmit = async () => {
        recordTime(currentIndex);
        setPhase('processing');

        const totalTimeMs = Date.now() - examStartTime;
        const answerList = questions.map((_, i) => answers[i] || null);

        try {
            const res = await fetch('/api/diagnostic', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'submit',
                    schoolGrade,
                    questions,
                    answers: answerList,
                    timings,
                    totalTimeMs,
                }),
            });
            const data = await res.json();

            if (!res.ok) throw new Error(data.error || 'Error al procesar');

            setResult(data);
            setPhase('results');
        } catch (e) {
            setError(e.message);
            setPhase('exam');
        }
    };

    const handleRetake = async () => {
        // Usar el grado del diagnóstico anterior o el que seleccionó
        const gradeToUse = result?.schoolGrade || schoolGrade || session?.user?.schoolGrade;
        if (gradeToUse) {
            setSchoolGrade(gradeToUse);
        }
        // Limpiar estado para nuevo examen sin borrar historial
        setResult(null);
        setQuestions([]);
        setCurrentIndex(0);
        setAnswers({});
        setTimings([]);
        setTotalElapsed(0);
        setError('');
        setPhase(gradeToUse ? 'generating' : 'grade');

        // Si ya tenemos grado, generar directamente
        if (gradeToUse) {
            try {
                const res = await fetch('/api/diagnostic', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'generate', schoolGrade: gradeToUse }),
                });
                const data = await res.json();
                if (!res.ok) throw new Error(data.error || 'Error al generar');
                setQuestions(data.questions);
                setExamStartTime(Date.now());
                setQuestionStartTime(Date.now());
                setPhase('exam');
            } catch (e) {
                setError(e.message);
                setPhase('grade');
            }
        }
    };

    const formatTime = (ms) => {
        const totalSec = Math.floor(ms / 1000);
        const min = Math.floor(totalSec / 60);
        const sec = totalSec % 60;
        return `${min}:${sec.toString().padStart(2, '0')}`;
    };

    if (status === 'loading' || phase === 'loading') {
        return (
            <div className="loading-container">
                <div className="loading-spinner"></div>
                <p className="loading-text">Cargando...</p>
            </div>
        );
    }

    // === FASE: SELECCION DE GRADO ===
    if (phase === 'grade') {
        return (
            <div className="app-container">
                                <SharedNavbar activePage="diagnostic" />
                <main className="main-content">
                    <div style={{ maxWidth: 600, margin: '2rem auto', textAlign: 'center' }}>
                        <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>📋</div>
                        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.5rem' }}>
                            Evaluacion Diagnostica Inteligente
                        </h1>
                        <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem', fontSize: '0.9rem' }}>
                            Primero necesitamos saber en que grado del colegio estas para generar un examen personalizado.
                        </p>

                        {error && (
                            <div className="card" style={{ padding: '1rem', marginBottom: '1rem', borderColor: 'rgba(239,68,68,0.3)' }}>
                                <p style={{ color: '#ef4444', fontSize: '0.85rem' }}>{error}</p>
                            </div>
                        )}

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem', marginBottom: '2rem' }}>
                            {[6, 7, 8, 9, 10, 11].map(grade => (
                                <button
                                    key={grade}
                                    onClick={() => setSchoolGrade(grade)}
                                    className="card"
                                    style={{
                                        padding: '1.5rem 1rem',
                                        cursor: 'pointer',
                                        border: schoolGrade === grade ? '2px solid var(--accent-primary)' : '1px solid var(--border-color)',
                                        background: schoolGrade === grade ? 'rgba(255,105,0,0.15)' : 'var(--bg-card)',
                                        transition: 'all 0.2s ease',
                                        textAlign: 'center',
                                    }}
                                >
                                    <div style={{ fontSize: '1.5rem', fontWeight: 700, color: schoolGrade === grade ? 'var(--accent-primary)' : 'var(--text-primary)' }}>
                                        {grade}°
                                    </div>
                                    <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                                        {grade === 6 && 'Sexto'}
                                        {grade === 7 && 'Septimo'}
                                        {grade === 8 && 'Octavo'}
                                        {grade === 9 && 'Noveno'}
                                        {grade === 10 && 'Decimo'}
                                        {grade === 11 && 'Undecimo'}
                                    </div>
                                </button>
                            ))}
                        </div>

                        <button
                            className="btn btn-primary btn-lg"
                            onClick={handleGenerateExam}
                            disabled={!schoolGrade}
                            style={{ width: '100%', padding: '0.875rem' }}
                        >
                            Generar Mi Examen Personalizado
                        </button>
                    </div>
                </main>
            </div>
        );
    }

    // === FASE: GENERANDO ===
    if (phase === 'generating') {
        return (
            <div className="loading-container">
                <div className="loading-spinner"></div>
                <p className="loading-text" style={{ fontSize: '1rem', fontWeight: 600 }}>
                    Generando tu examen personalizado...
                </p>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginTop: '0.5rem' }}>
                    La IA esta creando 15 preguntas adaptadas a grado {schoolGrade}°
                </p>
            </div>
        );
    }

    // === FASE: EXAMEN CON TIMER ===
    if (phase === 'exam' && questions.length > 0) {
        const currentQ = questions[currentIndex];
        const progress = ((currentIndex + 1) / questions.length) * 100;
        const answeredCount = Object.keys(answers).length;
        const allAnswered = answeredCount === questions.length;

        return (
            <div className="app-container">
                                <SharedNavbar activePage="diagnostic" />
                <main className="main-content">
                    <div style={{ maxWidth: 700, margin: '0 auto' }}>
                        {/* Timer y progreso */}
                        <div className="card" style={{ padding: '1rem', marginBottom: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                            <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'center' }}>
                                <div>
                                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Tiempo Total</div>
                                    <div style={{ fontSize: '1.25rem', fontWeight: 700, fontFamily: 'monospace', color: 'var(--accent-primary)' }}>
                                        {formatTime(totalElapsed)}
                                    </div>
                                </div>
                                <div>
                                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Esta Pregunta</div>
                                    <div style={{ fontSize: '1.25rem', fontWeight: 700, fontFamily: 'monospace', color: questionElapsed > 60000 ? '#ef4444' : 'var(--text-primary)' }}>
                                        {formatTime(questionElapsed)}
                                    </div>
                                </div>
                            </div>
                            <div style={{ textAlign: 'right' }}>
                                <div style={{ fontSize: '0.85rem', fontWeight: 600 }}>
                                    {answeredCount}/{questions.length} respondidas
                                </div>
                                <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                                    Grado {schoolGrade}°
                                </div>
                            </div>
                        </div>

                        {/* Barra de progreso */}
                        <div className="diagnostic-progress" style={{ marginBottom: '1rem' }}>
                            <div className="progress-text">
                                Pregunta {currentIndex + 1} de {questions.length}
                                <span style={{ marginLeft: '0.5rem', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                                    | {currentQ.topic} • {currentQ.difficulty}
                                </span>
                            </div>
                            <div className="progress-bar-bg">
                                <div className="progress-bar-fill" style={{ width: `${progress}%` }}></div>
                            </div>
                        </div>

                        {/* Pregunta */}
                        <div className="card" style={{ padding: '1.5rem', marginBottom: '1rem' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                                <div style={{ fontSize: '0.75rem', color: 'var(--accent-primary)', fontWeight: 600, textTransform: 'uppercase' }}>
                                    {currentQ.topic} • Dificultad: {currentQ.difficulty}
                                </div>
                                <TextToSpeech text={currentQ.text} size="md" />
                            </div>
                            <div style={{ fontSize: '1rem', fontWeight: 500, lineHeight: 1.6, marginBottom: '1.5rem', color: 'var(--text-primary)' }}>
                                <MathText text={currentQ.text} />
                            </div>

                            {/* Opciones */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                {Object.entries(currentQ.options).map(([key, value]) => {
                                    const isSelected = answers[currentIndex] === key;
                                    return (
                                        <button
                                            key={key}
                                            onClick={() => handleSelectOption(key)}
                                            style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '0.75rem',
                                                padding: '0.875rem 1rem',
                                                borderRadius: 'var(--radius-md)',
                                                border: isSelected ? '2px solid var(--accent-primary)' : '1px solid var(--border-color)',
                                                background: isSelected ? 'rgba(255,105,0,0.12)' : 'var(--bg-input)',
                                                cursor: 'pointer',
                                                textAlign: 'left',
                                                transition: 'all 0.15s ease',
                                                color: 'var(--text-primary)',
                                                fontSize: '0.9rem',
                                            }}
                                        >
                                            <span style={{
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                width: 28,
                                                height: 28,
                                                borderRadius: '50%',
                                                background: isSelected ? 'var(--accent-primary)' : 'var(--bg-card)',
                                                color: isSelected ? '#fff' : 'var(--text-secondary)',
                                                fontWeight: 700,
                                                fontSize: '0.8rem',
                                                flexShrink: 0,
                                            }}>
                                                {key}
                                            </span>
                                            <span><MathText text={value} /></span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Navegacion */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                            <button className="btn btn-ghost btn-sm" onClick={handlePrev} disabled={currentIndex === 0}>
                                ← Anterior
                            </button>
                            <div style={{ display: 'flex', gap: '0.5rem' }}>
                                {currentIndex < questions.length - 1 ? (
                                    <button className="btn btn-primary btn-sm" onClick={handleNext}>
                                        Siguiente →
                                    </button>
                                ) : (
                                    <button
                                        className="btn btn-success btn-sm"
                                        onClick={handleSubmit}
                                        disabled={!allAnswered}
                                        style={{ background: allAnswered ? '#10b981' : undefined }}
                                    >
                                        Enviar Examen
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Mapa de preguntas */}
                        <div style={{ display: 'flex', gap: '5px', justifyContent: 'center', flexWrap: 'wrap' }}>
                            {questions.map((_, i) => (
                                <button
                                    key={i}
                                    onClick={() => handleJumpTo(i)}
                                    style={{
                                        width: 30,
                                        height: 30,
                                        borderRadius: '6px',
                                        border: i === currentIndex ? '2px solid var(--accent-primary)' : '1px solid var(--border-color)',
                                        background: answers[i]
                                            ? 'rgba(255,105,0,0.25)'
                                            : 'var(--bg-input)',
                                        color: i === currentIndex ? 'var(--accent-primary)' : answers[i] ? 'var(--text-primary)' : 'var(--text-muted)',
                                        cursor: 'pointer',
                                        fontSize: '0.7rem',
                                        fontWeight: 600,
                                    }}
                                >
                                    {i + 1}
                                </button>
                            ))}
                        </div>
                    </div>
                    <ScientificCalculator />
                    <GraphingCalculator />
                    <Whiteboard />
                </main>
            </div>
        );
    }

    // === FASE: PROCESANDO ===
    if (phase === 'processing') {
        return (
            <div className="loading-container">
                <div className="loading-spinner"></div>
                <p className="loading-text" style={{ fontSize: '1rem', fontWeight: 600 }}>
                    Analizando tus respuestas...
                </p>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginTop: '0.5rem', maxWidth: 400, textAlign: 'center', lineHeight: 1.6 }}>
                    Nuestros agentes de IA estan evaluando cada respuesta, detectando patrones de error y generando tu diagnostico personalizado.
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '1.5rem', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    <div>🔍 Agente Analizador: evaluando respuestas...</div>
                    <div>🧠 Agente Diagnostico: generando diagnostico...</div>
                    <div>📚 Agente de Recomendaciones: creando plan de estudio...</div>
                </div>
            </div>
        );
    }

    // === FASE: RESULTADOS / YA COMPLETADO ===
    if (phase === 'results' || phase === 'already-done') {
        const r = result;
        if (!r) return null;

        const score = r.score || 0;
        const total = r.total || r.totalQuestions || 15;
        const pct = r.percentage || Math.round((score / total) * 100);
        const analysis = r.analysis || r.aiAnalysis || {};
        const diagnosis = r.diagnosis || r.aiDiagnosis || {};
        const recommendations = r.recommendations || r.aiRecommendations || {};
        const answersData = r.answers || [];
        const timeData = r.timeData || {};

        return (
            <div className="app-container">
                                <SharedNavbar activePage="diagnostic" />
                <main className="main-content">
                    <div className="layout-main-sidebar">
                        {/* Header de resultados - spans full width */}
                        <div className="full-span card" style={{ padding: '2rem', textAlign: 'center', marginBottom: '0.5rem', background: 'linear-gradient(135deg, var(--bg-card) 0%, rgba(255,105,0,0.08) 100%)' }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '2rem', flexWrap: 'wrap' }}>
                                <div style={{ fontSize: '4rem' }}>
                                    {pct >= 80 ? '🏆' : pct >= 60 ? '👍' : pct >= 40 ? '📊' : '💪'}
                                </div>
                                <div>
                                    <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.5rem' }}>
                                        Reporte de Evaluacion
                                    </h1>
                                    <div style={{ fontSize: '2.5rem', fontWeight: 800, color: pct >= 60 ? '#10b981' : pct >= 40 ? 'var(--accent-primary)' : '#ef4444' }}>
                                        {score}/{total}
                                    </div>
                                    <div style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                                        {pct}% de acierto • Nivel asignado: {r.assignedLevel || 1}
                                        {r.schoolGrade && ` • Grado ${r.schoolGrade}°`}
                                    </div>
                                    {timeData.totalTimeMs && (
                                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.5rem' }}>
                                            Tiempo total: {formatTime(timeData.totalTimeMs)}
                                            {timeData.avgTimeMs && ` • Promedio por pregunta: ${Math.round(timeData.avgTimeMs / 1000)}s`}
                                        </div>
                                    )}
                                </div>
                                {/* Score ring visual */}
                                <div style={{ width: 100, height: 100, borderRadius: '50%', background: `conic-gradient(${pct >= 60 ? '#10b981' : pct >= 40 ? '#ff6900' : '#ef4444'} ${pct * 3.6}deg, var(--bg-input) 0deg)`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    <div style={{ width: 80, height: 80, borderRadius: '50%', background: 'var(--bg-card)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '1.2rem', color: pct >= 60 ? '#10b981' : pct >= 40 ? '#ff6900' : '#ef4444' }}>
                                        {pct}%
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* ═══════ MCKINSEY VISUAL DASHBOARD ═══════ */}
                        <div className="mck-chart-section animate-slide-up" style={{ gridColumn: '1 / -1' }}>

                            {/* Gauge: Score principal */}
                            <div className="mck-chart-card">
                                <GaugeChart
                                    value={pct}
                                    maxValue={100}
                                    title="Precisión General"
                                    subtitle={`${score}/${total} respuestas correctas`}
                                    label="% Acierto"
                                    height={180}
                                />
                            </div>

                            {/* Donut: Aciertos vs Errores */}
                            <div className="mck-chart-card">
                                <DonutChart
                                    data={[
                                        { label: 'Correctas', value: score, color: '#10b981' },
                                        { label: 'Incorrectas', value: total - score, color: '#ef4444' },
                                    ]}
                                    title="Distribución de Respuestas"
                                    subtitle="Aciertos vs errores en el diagnóstico"
                                    centerValue={`${pct}%`}
                                    centerLabel="precisión"
                                    height={180}
                                />
                            </div>

                            {/* Radar: Rendimiento por tema (si hay datos de temas) */}
                            {(() => {
                                const topicMap = {};
                                answersData.forEach(a => {
                                    const t = a.topic || 'General';
                                    if (!topicMap[t]) topicMap[t] = { correct: 0, total: 0 };
                                    topicMap[t].total++;
                                    if (a.isCorrect) topicMap[t].correct++;
                                });
                                const radarData = Object.entries(topicMap).map(([topic, d]) => ({
                                    label: topic.replace('Pensamiento ', 'P. '),
                                    value: Math.round((d.correct / d.total) * 100),
                                    color: '#2563eb',
                                }));
                                return radarData.length >= 3 ? (
                                    <div className="mck-chart-card">
                                        <RadarChart
                                            data={radarData}
                                            title="Perfil de Competencias"
                                            subtitle="Dominio por tipo de pensamiento"
                                            maxValue={100}
                                            height={220}
                                        />
                                    </div>
                                ) : null;
                            })()}

                            {/* Bar: Detalle por tema */}
                            {(() => {
                                const topicMap = {};
                                answersData.forEach(a => {
                                    const t = a.topic || 'General';
                                    if (!topicMap[t]) topicMap[t] = { correct: 0, total: 0 };
                                    topicMap[t].total++;
                                    if (a.isCorrect) topicMap[t].correct++;
                                });
                                const barData = Object.entries(topicMap)
                                    .map(([topic, d]) => ({
                                        label: topic.replace('Pensamiento ', 'P. '),
                                        value: Math.round((d.correct / d.total) * 100),
                                        color: (d.correct / d.total) >= 0.7 ? '#10b981' : (d.correct / d.total) >= 0.4 ? '#f59e0b' : '#ef4444',
                                    }))
                                    .sort((a, b) => b.value - a.value);
                                return barData.length > 0 ? (
                                    <div className="mck-chart-card">
                                        <BarChart
                                            data={barData}
                                            title="Rendimiento por Tema"
                                            subtitle="Porcentaje de acierto por área"
                                            height={200}
                                        />
                                    </div>
                                ) : null;
                            })()}

                            {/* Scatter: Tiempo vs Correctitud */}
                            {answersData.some(a => a.timeSpentMs > 0) && (
                                <div className="mck-chart-card mck-chart-card-full">
                                    <ScatterChart
                                        data={answersData.map((a, i) => ({
                                            x: Math.round((a.timeSpentMs || 0) / 1000),
                                            y: a.isCorrect ? 100 : 0,
                                            label: `P${a.questionIndex || i + 1}`,
                                            color: a.isCorrect ? '#10b981' : '#ef4444',
                                            size: 6,
                                        }))}
                                        title="Análisis Tiempo vs Resultado"
                                        subtitle="Cada punto es una pregunta. Hover para detalles."
                                        xLabel="Tiempo (s)"
                                        yLabel="Resultado"
                                        height={180}
                                    />
                                </div>
                            )}

                            {/* HorizontalBar: Tipos de error */}
                            {analysis.analysis && analysis.analysis.length > 0 && (() => {
                                const errorTypes = {};
                                analysis.analysis.forEach(a => {
                                    const t = a.errorType || 'otro';
                                    errorTypes[t] = (errorTypes[t] || 0) + 1;
                                });
                                const colors = { conceptual: '#ef4444', procedimental: '#f59e0b', aritmetico: '#3b82f6', interpretacion: '#a855f7' };
                                return (
                                    <div className="mck-chart-card">
                                        <HorizontalBarChart
                                            data={Object.entries(errorTypes).map(([type, count]) => ({
                                                label: type.charAt(0).toUpperCase() + type.slice(1),
                                                value: count,
                                                color: colors[type] || '#6b7280',
                                            }))}
                                            title="Tipos de Error"
                                            subtitle="Clasificación de respuestas incorrectas"
                                            unit=""
                                        />
                                    </div>
                                );
                            })()}

                            {/* ProgressRings: KPIs rápidos */}
                            <div className="mck-chart-card" style={{ display: 'flex', justifyContent: 'space-around', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
                                <ProgressRing value={pct} maxValue={100} size={72} label="Precisión" />
                                <ProgressRing value={r.assignedLevel || 1} maxValue={5} size={72} color="#6366f1" label="Nivel Asignado" />
                                <ProgressRing
                                    value={timeData.avgTimeMs ? Math.round(timeData.avgTimeMs / 1000) : 0}
                                    maxValue={120}
                                    size={72}
                                    color="#06b6d4"
                                    label="Seg/Pregunta"
                                />
                            </div>
                        </div>

                        {/* Left column: Diagnosis + Errors + Answer Detail */}
                        <div>

                        {/* Diagnostico Academico */}
                        {diagnosis.diagnosticoGeneral && (
                            <div className="card" style={{ padding: '1.5rem', marginBottom: '1rem' }}>
                                <h2 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                    🧠 Diagnostico Academico
                                    <TextToSpeech text={diagnosis.diagnosticoGeneral} />
                                </h2>
                                <p style={{ color: 'var(--text-secondary)', lineHeight: 1.7, fontSize: '0.9rem' }}>
                                    {diagnosis.diagnosticoGeneral}
                                </p>

                                {diagnosis.brechaAcademica && (
                                    <div style={{ marginTop: '1rem', padding: '0.75rem', borderRadius: 'var(--radius-sm)', background: 'rgba(255,105,0,0.1)', border: '1px solid rgba(255,105,0,0.2)' }}>
                                        <span style={{ fontWeight: 600, color: 'var(--accent-primary)' }}>Brecha Academica: </span>
                                        <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>{diagnosis.brechaAcademica}</span>
                                    </div>
                                )}

                                {diagnosis.observacionesTiempo && (
                                    <div style={{ marginTop: '0.75rem', padding: '0.75rem', borderRadius: 'var(--radius-sm)', background: 'rgba(99,102,241,0.1)', border: '1px solid rgba(99,102,241,0.2)' }}>
                                        <span style={{ fontWeight: 600 }}>⏱️ Observaciones de Tiempo: </span>
                                        <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>{diagnosis.observacionesTiempo}</span>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Temas dominados y con dificultad */}
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
                            {diagnosis.temasDominados && diagnosis.temasDominados.length > 0 && (
                                <div className="card" style={{ padding: '1.25rem' }}>
                                    <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '0.75rem', color: '#10b981' }}>
                                        ✅ Temas Dominados
                                    </h3>
                                    {diagnosis.temasDominados.map((t, i) => (
                                        <div key={i} style={{ padding: '0.5rem 0', borderBottom: i < diagnosis.temasDominados.length - 1 ? '1px solid var(--border-color)' : 'none' }}>
                                            <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>{t.tema}</div>
                                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{t.comentario}</div>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {diagnosis.temasConDificultad && diagnosis.temasConDificultad.length > 0 && (
                                <div className="card" style={{ padding: '1.25rem' }}>
                                    <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '0.75rem', color: '#ef4444' }}>
                                        ⚠️ Temas con Dificultad
                                    </h3>
                                    {diagnosis.temasConDificultad.map((t, i) => (
                                        <div key={i} style={{ padding: '0.5rem 0', borderBottom: i < diagnosis.temasConDificultad.length - 1 ? '1px solid var(--border-color)' : 'none' }}>
                                            <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>
                                                {t.tema}
                                                <span style={{ marginLeft: '0.5rem', fontSize: '0.7rem', padding: '1px 6px', borderRadius: '4px', background: t.nivel === 'critico' ? 'rgba(239,68,68,0.2)' : 'rgba(245,158,11,0.2)', color: t.nivel === 'critico' ? '#ef4444' : '#f59e0b' }}>
                                                    {t.nivel}
                                                </span>
                                            </div>
                                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{t.comentario}</div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Analisis de errores */}
                        {analysis.analysis && analysis.analysis.length > 0 && (
                            <div className="card" style={{ padding: '1.5rem', marginBottom: '1rem' }}>
                                <h2 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '1rem' }}>
                                    🔍 Analisis de Errores ({analysis.analysis.length} preguntas incorrectas)
                                </h2>
                                {analysis.analysis.map((a, i) => (
                                    <div key={i} style={{ padding: '1rem', marginBottom: '0.75rem', borderRadius: 'var(--radius-sm)', background: 'rgba(239,68,68,0.05)', border: '1px solid rgba(239,68,68,0.15)' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                                            <span style={{ fontWeight: 700, fontSize: '0.85rem' }}>
                                                Pregunta {a.questionIndex} — {a.topic}
                                            </span>
                                            <span style={{ fontSize: '0.75rem', padding: '1px 8px', borderRadius: '4px', background: 'rgba(239,68,68,0.15)', color: '#ef4444' }}>
                                                {a.errorType}
                                            </span>
                                        </div>
                                        <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>
                                            Tu respuesta: <strong style={{ color: '#ef4444' }}>{a.selectedOption}</strong> | Correcta: <strong style={{ color: '#10b981' }}>{a.correctOption}</strong>
                                        </div>
                                        {a.explicacionError && (
                                            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.5, marginBottom: '0.25rem' }}>
                                                💡 <MathText text={a.explicacionError} />
                                            </div>
                                        )}
                                        {a.conceptoDebil && (
                                            <div style={{ fontSize: '0.75rem', color: 'var(--accent-primary)', fontWeight: 600 }}>
                                                Concepto debil: {a.conceptoDebil}
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* Respuestas detalladas */}
                        {answersData.length > 0 && (
                            <div className="card" style={{ padding: '1.5rem', marginBottom: '1rem' }}>
                                <h2 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '1rem' }}>
                                    📝 Detalle de Respuestas
                                </h2>
                                <div style={{ overflowX: 'auto' }}>
                                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
                                        <thead>
                                            <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                                                <th style={{ padding: '0.5rem', textAlign: 'left', color: 'var(--text-muted)' }}>#</th>
                                                <th style={{ padding: '0.5rem', textAlign: 'left', color: 'var(--text-muted)' }}>Tema</th>
                                                <th style={{ padding: '0.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>Tu Resp.</th>
                                                <th style={{ padding: '0.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>Correcta</th>
                                                <th style={{ padding: '0.5rem', textAlign: 'center', color: 'var(--text-muted)' }}>Resultado</th>
                                                <th style={{ padding: '0.5rem', textAlign: 'right', color: 'var(--text-muted)' }}>Tiempo</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {answersData.map((a, i) => (
                                                <tr key={i} style={{ borderBottom: '1px solid var(--border-color)' }}>
                                                    <td style={{ padding: '0.5rem', fontWeight: 600 }}>{a.questionIndex || i + 1}</td>
                                                    <td style={{ padding: '0.5rem' }}>{a.topic}</td>
                                                    <td style={{ padding: '0.5rem', textAlign: 'center', fontWeight: 600 }}>{a.selectedOption || '-'}</td>
                                                    <td style={{ padding: '0.5rem', textAlign: 'center', fontWeight: 600 }}>{a.correctOption}</td>
                                                    <td style={{ padding: '0.5rem', textAlign: 'center' }}>
                                                        {a.isCorrect ? <span style={{ color: '#10b981' }}>✓</span> : <span style={{ color: '#ef4444' }}>✗</span>}
                                                    </td>
                                                    <td style={{ padding: '0.5rem', textAlign: 'right', fontFamily: 'monospace', color: (a.timeSpentMs || 0) > 60000 ? '#ef4444' : 'var(--text-secondary)' }}>
                                                        {a.timeSpentMs ? `${Math.round(a.timeSpentMs / 1000)}s` : '-'}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}

                        </div>{/* End left column */}

                        {/* Right sidebar: Recommendations & Actions */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', position: 'sticky', top: '80px' }}>
                        {/* Recomendaciones */}
                        {recommendations.temasPorPrioridad && (
                            <div className="card" style={{ padding: '1.5rem' }}>
                                <h2 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '1rem' }}>
                                    📚 Plan de Estudio
                                </h2>

                                {recommendations.planDeEstudio && (
                                    <div style={{ marginBottom: '1rem', padding: '0.75rem', borderRadius: 'var(--radius-sm)', background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.15)' }}>
                                        <div style={{ fontWeight: 600, fontSize: '0.85rem', marginBottom: '0.25rem' }}>
                                            {recommendations.planDeEstudio.metaPrincipal}
                                        </div>
                                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                            Duracion estimada: {recommendations.planDeEstudio.duracionEstimada}
                                        </div>
                                    </div>
                                )}

                                {['alta', 'media', 'baja'].map(prioridad => {
                                    const temas = recommendations.temasPorPrioridad?.[prioridad] || [];
                                    if (temas.length === 0) return null;
                                    const colors = { alta: '#ef4444', media: '#f59e0b', baja: '#10b981' };
                                    const labels = { alta: '🔴 Alta Prioridad', media: '🟡 Media Prioridad', baja: '🟢 Baja Prioridad' };

                                    return (
                                        <div key={prioridad} style={{ marginBottom: '1rem' }}>
                                            <h4 style={{ fontSize: '0.85rem', fontWeight: 700, marginBottom: '0.5rem', color: colors[prioridad] }}>
                                                {labels[prioridad]}
                                            </h4>
                                            {temas.map((t, i) => (
                                                <div key={i} style={{ padding: '0.5rem 0.75rem', marginBottom: '0.5rem', borderRadius: 'var(--radius-sm)', borderLeft: `3px solid ${colors[prioridad]}`, background: 'var(--bg-input)' }}>
                                                    <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>{t.tema}</div>
                                                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{t.razon}</div>
                                                    {t.ejerciciosRecomendados && (
                                                        <ul style={{ margin: '0.25rem 0 0 1rem', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                                                            {t.ejerciciosRecomendados.map((ej, j) => (
                                                                <li key={j}>{ej}</li>
                                                            ))}
                                                        </ul>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    );
                                })}

                                {recommendations.consejos && recommendations.consejos.length > 0 && (
                                    <div style={{ marginTop: '0.5rem', padding: '0.75rem', borderRadius: 'var(--radius-sm)', background: 'rgba(255,105,0,0.08)', border: '1px solid rgba(255,105,0,0.15)' }}>
                                        <div style={{ fontWeight: 600, fontSize: '0.85rem', marginBottom: '0.5rem' }}>💡 Consejos</div>
                                        <ul style={{ margin: 0, paddingLeft: '1rem', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                                            {recommendations.consejos.map((c, i) => (
                                                <li key={i} style={{ marginBottom: '0.25rem' }}>{c}</li>
                                            ))}
                                        </ul>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Acciones */}
                        <div className="card" style={{ padding: '1.25rem' }}>
                            <h4 style={{ fontSize: '0.9rem', fontWeight: 700, marginBottom: '0.75rem' }}>🚀 Acciones</h4>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                <Link href="/tutor" className="btn btn-primary" style={{ width: '100%' }}>
                                    Ir al Tutor
                                </Link>
                                <Link href="/dashboard" className="btn btn-secondary" style={{ width: '100%' }}>
                                    Dashboard
                                </Link>
                                <button className="btn btn-primary" onClick={handleRetake} style={{ width: '100%', background: 'linear-gradient(135deg, #10b981, #059669)' }}>
                                    📈 Repetir Diagnóstico
                                </button>
                            </div>
                        </div>

                        {/* Math decorative */}
                        <div className="card" style={{ padding: '1rem', textAlign: 'center', background: 'linear-gradient(145deg, rgba(99,102,241,0.06) 0%, var(--bg-card) 100%)', borderColor: 'rgba(99,102,241,0.15)' }}>
                            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontFamily: 'monospace', lineHeight: 2 }}>
                                ∫₀^∞ e^(-x²) dx = √π/2<br />
                                a² + b² = c²<br />
                                Σ(n=1→∞) 1/n² = π²/6<br />
                                f'(x) = lim(h→0) [f(x+h)−f(x)]/h
                            </div>
                        </div>

                        </div>{/* End right sidebar */}
                    </div>
                </main>
            </div>
        );
    }

    return null;
}


