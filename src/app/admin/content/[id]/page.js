'use client';
import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { GaugeChart, DonutChart, BarChart, HorizontalBarChart, ProgressRing } from '@/components/Charts';
import MathText from '@/components/MathText';

export default function ContentDetailPage() {
    const router = useRouter();
    const { id } = useParams();
    const [content, setContent] = useState(null);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('preguntas');
    const [report, setReport] = useState(null);
    const [loadingReport, setLoadingReport] = useState(false);
    const [editingQ, setEditingQ] = useState(null);
    const [regenerating, setRegenerating] = useState(false);
    const [showRegenConfirm, setShowRegenConfirm] = useState(false);

    const getToken = () => sessionStorage.getItem('adminToken');

    useEffect(() => {
        const token = getToken();
        if (!token) { router.push('/admin'); return; }
        fetchContent();
    }, [id, router]);

    const fetchContent = async () => {
        try {
            const res = await fetch(`/api/teacher/content/${id}`, {
                headers: { Authorization: 'Bearer ' + getToken() },
            });
            if (res.status === 401) { router.push('/admin'); return; }
            const data = await res.json();
            setContent(data.content);
        } catch { }
        finally { setLoading(false); }
    };

    const handleAction = async (action, body = {}) => {
        await fetch(`/api/teacher/content/${id}`, {
            method: 'PATCH',
            headers: { Authorization: 'Bearer ' + getToken(), 'Content-Type': 'application/json' },
            body: JSON.stringify({ action, ...body }),
        });
        fetchContent();
    };

    const fetchReport = async () => {
        setLoadingReport(true);
        try {
            const res = await fetch(`/api/teacher/content/${id}/report`, {
                headers: { Authorization: 'Bearer ' + getToken() },
            });
            const data = await res.json();
            setReport(data.report);
        } catch { }
        finally { setLoadingReport(false); }
    };

    const handleRegenerate = async () => {
        setShowRegenConfirm(false);
        setRegenerating(true);
        try {
            await fetch(`/api/teacher/content/${id}`, {
                method: 'PATCH',
                headers: { Authorization: 'Bearer ' + getToken(), 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'regenerate_questions' }),
            });
            // Polling para esperar que el pipeline termine
            const poll = setInterval(async () => {
                const res = await fetch(`/api/teacher/content/${id}`, {
                    headers: { Authorization: 'Bearer ' + getToken() },
                });
                const data = await res.json();
                if (data.content?.status === 'ready' || data.content?.status === 'error') {
                    clearInterval(poll);
                    setContent(data.content);
                    setRegenerating(false);
                }
            }, 3000);
        } catch {
            setRegenerating(false);
        }
    };

    if (loading) return <div className="app-container" style={{ textAlign: 'center', padding: '4rem' }}>⏳ Cargando...</div>;
    if (!content) return <div className="app-container" style={{ textAlign: 'center', padding: '4rem' }}>❌ Contenido no encontrado</div>;

    const concepts = content.keyConcepts;
    const mainTopic = concepts?.temaPrincipal;
    const approvedCount = content.questions.filter(q => q.isApproved).length;
    const totalResults = content.results.length;
    const uniqueStudents = new Set(content.results.map(r => r.userId)).size;

    // Calcular stats de resultados
    const avgPercentage = totalResults > 0
        ? Math.round(content.results.reduce((s, r) => s + r.percentage, 0) / totalResults)
        : 0;

    const tabs = [
        { id: 'preguntas', label: `📝 Preguntas (${content.questions.length})`, count: content.questions.length },
        { id: 'conceptos', label: '🧠 Conceptos', count: (concepts?.conceptosClave || []).length },
        { id: 'resultados', label: `📊 Resultados (${totalResults})`, count: totalResults },
        { id: 'reporte', label: '📋 Reporte IA', count: 0 },
    ];

    return (
        <div className="app-container" style={{ maxWidth: 1200, margin: '0 auto', padding: '2rem 1rem' }}>
            {/* Header */}
            <Link href="/admin/content" style={{ color: 'var(--primary)', fontSize: '0.85rem', textDecoration: 'none' }}>← Volver a Contenidos</Link>
            <h1 style={{ fontSize: '1.6rem', fontWeight: 700, marginTop: '0.5rem' }}>{content.title}</h1>
            <div style={{ display: 'flex', gap: '1rem', fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '0.3rem', flexWrap: 'wrap' }}>
                <span>📐 {content.topic}</span>
                <span>🎓 {content.schoolGrade}°</span>
                <span>✅ {approvedCount}/{content.questions.length} aprobadas</span>
                <span>👥 {uniqueStudents} estudiantes</span>
                <span>📊 Promedio: {avgPercentage}%</span>
                {mainTopic && <span style={{ padding: '0.15rem 0.6rem', borderRadius: 12, background: 'rgba(255,105,0,0.15)', color: 'var(--primary)', fontWeight: 600 }}>🎯 {mainTopic}</span>}
            </div>

            {/* KPI Cards */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '1rem', margin: '1.5rem 0' }}>
                {[
                    { icon: '📝', value: content.questions.length, label: 'Preguntas' },
                    { icon: '✅', value: approvedCount, label: 'Aprobadas', color: '#22c55e' },
                    { icon: '👥', value: uniqueStudents, label: 'Estudiantes' },
                    { icon: '📊', value: `${avgPercentage}%`, label: 'Promedio', color: avgPercentage >= 60 ? '#22c55e' : '#ef4444' },
                ].map((kpi, i) => (
                    <div key={i} className="card" style={{ padding: '1rem', textAlign: 'center' }}>
                        <div style={{ fontSize: '1.5rem' }}>{kpi.icon}</div>
                        <div style={{ fontSize: '1.5rem', fontWeight: 700, color: kpi.color || 'var(--primary)' }}>{kpi.value}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{kpi.label}</div>
                    </div>
                ))}
            </div>

            {/* Tabs */}
            <div style={{ display: 'flex', gap: '0.25rem', marginBottom: '1.5rem', borderBottom: '2px solid var(--border)', paddingBottom: '0' }}>
                {tabs.map(tab => (
                    <button key={tab.id} onClick={() => { setActiveTab(tab.id); if (tab.id === 'reporte' && !report) fetchReport(); }}
                        style={{
                            padding: '0.75rem 1.25rem', border: 'none', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 600,
                            background: activeTab === tab.id ? 'var(--primary)' : 'transparent',
                            color: activeTab === tab.id ? '#fff' : 'var(--text-secondary)',
                            borderRadius: '8px 8px 0 0',
                        }}>
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* Tab: Preguntas */}
            {activeTab === 'preguntas' && (
                <div>
                    {/* Barra de acciones */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                        <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                            Revisa, aprueba o edita las preguntas generadas por la IA.
                        </p>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                            <button className="btn" onClick={() => setShowRegenConfirm(true)} disabled={regenerating}
                                style={{ fontSize: '0.85rem', padding: '0.4rem 1rem', color: '#f59e0b', border: '1px solid #f59e0b44', opacity: regenerating ? 0.5 : 1 }}>
                                {regenerating ? '⏳ Regenerando...' : '🔄 Regenerar Preguntas IA'}
                            </button>
                            <button className="btn btn-primary" onClick={() => handleAction('approve_all')} style={{ fontSize: '0.85rem', padding: '0.4rem 1rem' }}>
                                ✅ Aprobar Todas
                            </button>
                        </div>
                    </div>

                    {/* Modal de confirmación de regeneración */}
                    {showRegenConfirm && (
                        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
                            <div className="card" style={{ padding: '2rem', maxWidth: 450, textAlign: 'center' }}>
                                <div style={{ fontSize: '2.5rem', marginBottom: '0.75rem' }}>🔄</div>
                                <h3 style={{ marginBottom: '0.75rem' }}>¿Regenerar Preguntas IA?</h3>
                                <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem', lineHeight: 1.5 }}>
                                    Se eliminarán <strong>todas las preguntas generadas por IA</strong> y se crearán nuevas basadas en el documento.
                                    Las preguntas <strong style={{ color: '#3b82f6' }}>manuales</strong> se conservarán.
                                </p>
                                <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center' }}>
                                    <button className="btn" onClick={() => setShowRegenConfirm(false)}
                                        style={{ padding: '0.5rem 1.5rem', border: '1px solid var(--border)' }}>Cancelar</button>
                                    <button className="btn btn-primary" onClick={handleRegenerate}
                                        style={{ padding: '0.5rem 1.5rem', background: '#f59e0b' }}>🔄 Sí, Regenerar</button>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Estado de regeneración */}
                    {regenerating && (
                        <div className="card" style={{ padding: '2rem', textAlign: 'center', marginBottom: '1rem', border: '1px solid #f59e0b44' }}>
                            <div style={{ fontSize: '2rem', marginBottom: '0.5rem', animation: 'spin 2s linear infinite' }}>🔄</div>
                            <p style={{ fontWeight: 600 }}>Regenerando preguntas con IA...</p>
                            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>Analizando documento → Generando nuevas preguntas → Validando calidad</p>
                        </div>
                    )}

                    {/* Lista de preguntas con LaTeX */}
                    <div style={{ display: 'grid', gap: '0.75rem' }}>
                        {content.questions.map((q, i) => (
                            <div key={q.id} className="card" style={{
                                padding: '1.25rem',
                                borderLeft: `4px solid ${q.isApproved ? '#22c55e' : q.isManual ? '#3b82f6' : '#f59e0b'}`,
                            }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                                    <div style={{ flex: 1 }}>
                                        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem', flexWrap: 'wrap' }}>
                                            <span style={{ fontSize: '0.7rem', padding: '0.15rem 0.5rem', borderRadius: 10, background: 'rgba(255,255,255,0.1)', color: 'var(--text-secondary)' }}>
                                                #{i + 1}
                                            </span>
                                            <span style={{ fontSize: '0.7rem', padding: '0.15rem 0.5rem', borderRadius: 10, background: q.difficulty === 'facil' ? '#22c55e33' : q.difficulty === 'dificil' ? '#ef444433' : '#f59e0b33', color: q.difficulty === 'facil' ? '#22c55e' : q.difficulty === 'dificil' ? '#ef4444' : '#f59e0b' }}>
                                                {q.difficulty}
                                            </span>
                                            {q.isManual && <span style={{ fontSize: '0.7rem', padding: '0.15rem 0.5rem', borderRadius: 10, background: '#3b82f633', color: '#3b82f6' }}>Manual</span>}
                                            {q.isApproved && <span style={{ fontSize: '0.7rem', padding: '0.15rem 0.5rem', borderRadius: 10, background: '#22c55e33', color: '#22c55e' }}>✓ Aprobada</span>}
                                            {q.conceptRelated && <span style={{ fontSize: '0.65rem', padding: '0.15rem 0.5rem', borderRadius: 10, background: 'rgba(168,85,247,0.15)', color: '#a855f7' }}>📌 {q.conceptRelated}</span>}
                                        </div>
                                        {/* LaTeX rendered question text */}
                                        <div style={{ fontSize: '0.95rem', lineHeight: 1.6 }}>
                                            <MathText text={q.text} />
                                        </div>
                                    </div>
                                </div>
                                {/* LaTeX rendered options */}
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginBottom: '0.75rem' }}>
                                    {Object.entries(q.options).map(([key, val]) => (
                                        <div key={key} style={{
                                            padding: '0.5rem 0.75rem', borderRadius: 8, fontSize: '0.85rem',
                                            border: key === q.correctOption ? '2px solid #22c55e' : '1px solid var(--border)',
                                            background: key === q.correctOption ? 'rgba(34,197,94,0.1)' : 'transparent',
                                        }}>
                                            <strong>{key})</strong> <MathText text={val} />
                                        </div>
                                    ))}
                                </div>
                                {/* LaTeX rendered explanation */}
                                {q.explanation && (
                                    <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontStyle: 'italic', marginBottom: '0.5rem' }}>
                                        💡 <MathText text={q.explanation} />
                                    </div>
                                )}
                                <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                                    {!q.isApproved && (
                                        <button className="btn" onClick={() => handleAction('approve_question', { questionId: q.id })}
                                            style={{ padding: '0.3rem 0.75rem', fontSize: '0.8rem', color: '#22c55e', border: '1px solid #22c55e44' }}>
                                            ✅ Aprobar
                                        </button>
                                    )}
                                    <button className="btn" onClick={() => handleAction('reject_question', { questionId: q.id })}
                                        style={{ padding: '0.3rem 0.75rem', fontSize: '0.8rem', color: '#ef4444', border: '1px solid #ef444444' }}>
                                        🗑 Eliminar
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Tab: Conceptos */}
            {activeTab === 'conceptos' && concepts && (
                <div>
                    {concepts.resumenContenido && (
                        <div className="card" style={{ padding: '1.5rem', marginBottom: '1rem' }}>
                            <h3 style={{ marginBottom: '0.5rem' }}>📄 Resumen del Documento</h3>
                            <p style={{ color: 'var(--text-secondary)', lineHeight: 1.6 }}>{concepts.resumenContenido}</p>
                            <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem', flexWrap: 'wrap' }}>
                                <span style={{ padding: '0.25rem 0.75rem', borderRadius: 20, background: 'rgba(255,105,0,0.15)', color: 'var(--primary)', fontSize: '0.8rem' }}>
                                    📊 Complejidad: {concepts.nivelComplejidad}
                                </span>
                                <span style={{ padding: '0.25rem 0.75rem', borderRadius: 20, background: 'rgba(59,130,246,0.15)', color: '#3b82f6', fontSize: '0.8rem' }}>
                                    🎯 Grado: {concepts.gradoRecomendado}°
                                </span>
                                {(concepts.formulasIdentificadas || []).length > 0 && (
                                    <span style={{ padding: '0.25rem 0.75rem', borderRadius: 20, background: 'rgba(168,85,247,0.15)', color: '#a855f7', fontSize: '0.8rem' }}>
                                        📐 {(concepts.formulasIdentificadas || []).length} fórmulas
                                    </span>
                                )}
                                {(concepts.ejemplosResueltos || []).length > 0 && (
                                    <span style={{ padding: '0.25rem 0.75rem', borderRadius: 20, background: 'rgba(34,197,94,0.15)', color: '#22c55e', fontSize: '0.8rem' }}>
                                        📝 {(concepts.ejemplosResueltos || []).length} ejemplos
                                    </span>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Conceptos Clave */}
                    <h3 style={{ marginBottom: '0.75rem' }}>🧠 Conceptos Clave ({(concepts.conceptosClave || []).length})</h3>
                    <div style={{ display: 'grid', gap: '0.75rem', marginBottom: '1.5rem' }}>
                        {(concepts.conceptosClave || []).map((c, i) => (
                            <div key={i} className="card" style={{ padding: '1rem', borderLeft: `3px solid ${c.importancia === 'alta' ? '#ef4444' : c.importancia === 'media' ? '#f59e0b' : '#22c55e'}` }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.3rem' }}>
                                    <strong>{c.nombre}</strong>
                                    <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>{c.pensamientoMEN}</span>
                                </div>
                                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{c.descripcion}</p>
                                {(c.formulasRelacionadas || []).length > 0 && (
                                    <div style={{ marginTop: '0.5rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                                        {c.formulasRelacionadas.map((f, j) => (
                                            <span key={j} style={{ padding: '0.2rem 0.5rem', borderRadius: 6, background: 'rgba(168,85,247,0.1)', color: '#a855f7', fontSize: '0.8rem' }}><MathText text={f} /></span>
                                        ))}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>

                    {/* Fórmulas Identificadas */}
                    {(concepts.formulasIdentificadas || []).length > 0 && (
                        <>
                            <h3 style={{ marginBottom: '0.75rem' }}>📐 Fórmulas del Documento ({concepts.formulasIdentificadas.length})</h3>
                            <div style={{ display: 'grid', gap: '0.75rem', marginBottom: '1.5rem' }}>
                                {concepts.formulasIdentificadas.map((f, i) => (
                                    <div key={i} className="card" style={{ padding: '1rem', borderLeft: '3px solid #a855f7' }}>
                                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.3rem' }}>
                                            <strong>{f.nombre || `Fórmula ${i + 1}`}</strong>
                                        </div>
                                        <div style={{ display: 'block', padding: '0.5rem', borderRadius: 8, background: 'rgba(168,85,247,0.08)', color: '#c084fc', fontSize: '0.9rem', marginBottom: '0.5rem' }}>
                                            <MathText text={f.formula} />
                                        </div>
                                        {f.contexto && <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>📌 {f.contexto}</p>}
                                        {f.variables && typeof f.variables === 'object' && (
                                            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.3rem' }}>
                                                Variables: {Object.entries(f.variables).map(([k, v]) => `${k} = ${v}`).join(' • ')}
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </>
                    )}

                    {/* Ejemplos Resueltos */}
                    {(concepts.ejemplosResueltos || []).length > 0 && (
                        <>
                            <h3 style={{ marginBottom: '0.75rem' }}>📝 Ejemplos Resueltos ({concepts.ejemplosResueltos.length})</h3>
                            <div style={{ display: 'grid', gap: '0.75rem', marginBottom: '1.5rem' }}>
                                {concepts.ejemplosResueltos.map((e, i) => (
                                    <div key={i} className="card" style={{ padding: '1rem', borderLeft: '3px solid #22c55e' }}>
                                        <strong style={{ fontSize: '0.9rem' }}>Ejemplo {i + 1}</strong>
                                        <div style={{ fontSize: '0.85rem', marginTop: '0.3rem' }}><MathText text={e.enunciado} /></div>
                                        {e.procedimiento && (
                                            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.5rem', padding: '0.5rem', background: 'rgba(34,197,94,0.06)', borderRadius: 8 }}>
                                                🔧 <MathText text={e.procedimiento} />
                                            </div>
                                        )}
                                        {e.resultado && (
                                            <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#22c55e', marginTop: '0.3rem' }}>
                                                ✅ Resultado: <MathText text={e.resultado} />
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </>
                    )}

                    {/* Procedimientos Matemáticos */}
                    {(concepts.procedimientosMatematicos || []).length > 0 && (
                        <>
                            <h3 style={{ marginBottom: '0.75rem' }}>🔧 Procedimientos ({concepts.procedimientosMatematicos.length})</h3>
                            <div style={{ display: 'grid', gap: '0.75rem', marginBottom: '1.5rem' }}>
                                {concepts.procedimientosMatematicos.map((p, i) => (
                                    <div key={i} className="card" style={{ padding: '1rem', borderLeft: '3px solid #3b82f6' }}>
                                        <strong>{p.nombre}</strong>
                                        {p.aplicaA && <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginLeft: '0.5rem' }}>({p.aplicaA})</span>}
                                        <div style={{ marginTop: '0.5rem' }}>
                                            {(p.pasos || []).map((paso, j) => (
                                                <div key={j} style={{ fontSize: '0.8rem', padding: '0.3rem 0', display: 'flex', gap: '0.5rem', color: 'var(--text-secondary)' }}>
                                                    <span style={{ color: '#3b82f6', fontWeight: 600, minWidth: '1.5rem' }}>{j + 1}.</span>
                                                    <span><MathText text={paso} /></span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </>
                    )}
                </div>
            )}

            {/* Tab: Resultados */}
            {activeTab === 'resultados' && (
                <div>
                    {totalResults === 0 ? (
                        <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
                            <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>📊</div>
                            <p style={{ color: 'var(--text-secondary)' }}>Aún no hay resultados de estudiantes.</p>
                        </div>
                    ) : (
                        <>
                            {/* Charts */}
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.5rem' }}>
                                <div className="card" style={{ padding: '1.5rem' }}>
                                    <h4 style={{ marginBottom: '0.5rem' }}>Precisión Promedio</h4>
                                    <GaugeChart value={avgPercentage} label="% Promedio" />
                                </div>
                                <div className="card" style={{ padding: '1.5rem' }}>
                                    <h4 style={{ marginBottom: '0.5rem' }}>Distribución</h4>
                                    <DonutChart
                                        data={[
                                            { label: 'Aprobados (≥60%)', value: content.results.filter(r => r.percentage >= 60).length },
                                            { label: 'Reprobados (<60%)', value: content.results.filter(r => r.percentage < 60).length },
                                        ]}
                                        colors={['#22c55e', '#ef4444']}
                                    />
                                </div>
                            </div>
                            {/* Table */}
                            <div className="card" style={{ padding: '1.5rem', overflowX: 'auto' }}>
                                <h4 style={{ marginBottom: '1rem' }}>Resultados por Estudiante</h4>
                                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                                    <thead>
                                        <tr style={{ borderBottom: '2px solid var(--border)' }}>
                                            <th style={{ padding: '0.75rem', textAlign: 'left' }}>Estudiante</th>
                                            <th style={{ padding: '0.75rem', textAlign: 'center' }}>Intento</th>
                                            <th style={{ padding: '0.75rem', textAlign: 'center' }}>Score</th>
                                            <th style={{ padding: '0.75rem', textAlign: 'center' }}>%</th>
                                            <th style={{ padding: '0.75rem', textAlign: 'right' }}>Fecha</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {content.results.map(r => (
                                            <tr key={r.id} style={{ borderBottom: '1px solid var(--border)' }}>
                                                <td style={{ padding: '0.75rem' }}>{r.user?.fullName || r.user?.username}</td>
                                                <td style={{ padding: '0.75rem', textAlign: 'center' }}>#{r.attemptNumber}</td>
                                                <td style={{ padding: '0.75rem', textAlign: 'center' }}>{r.score}/{r.totalQuestions}</td>
                                                <td style={{ padding: '0.75rem', textAlign: 'center', color: r.percentage >= 60 ? '#22c55e' : '#ef4444', fontWeight: 600 }}>
                                                    {Math.round(r.percentage)}%
                                                </td>
                                                <td style={{ padding: '0.75rem', textAlign: 'right', color: 'var(--text-secondary)' }}>
                                                    {new Date(r.completedAt).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </>
                    )}
                </div>
            )}

            {/* Tab: Reporte IA */}
            {activeTab === 'reporte' && (
                <div>
                    {loadingReport ? (
                        <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
                            <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>🤖</div>
                            <p>Generando reporte con IA...</p>
                        </div>
                    ) : !report ? (
                        <div className="card" style={{ textAlign: 'center', padding: '3rem' }}>
                            <div style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>📋</div>
                            <p style={{ color: 'var(--text-secondary)', marginBottom: '1rem' }}>Necesitas al menos 1 resultado de estudiante.</p>
                            <button className="btn btn-primary" onClick={fetchReport}>Generar Reporte</button>
                        </div>
                    ) : (
                        <div style={{ display: 'grid', gap: '1rem' }}>
                            <div className="card" style={{ padding: '1.5rem' }}>
                                <h3 style={{ marginBottom: '0.75rem' }}>📋 Diagnóstico Grupal</h3>
                                <p style={{ lineHeight: 1.7, color: 'var(--text-secondary)' }}>{report.resumenEjecutivo}</p>
                            </div>
                            {(report.recomendacionesPedagogicas || []).length > 0 && (
                                <div className="card" style={{ padding: '1.5rem' }}>
                                    <h3 style={{ marginBottom: '0.75rem' }}>🎯 Recomendaciones Pedagógicas</h3>
                                    {report.recomendacionesPedagogicas.map((r, i) => (
                                        <div key={i} style={{ padding: '0.75rem', borderLeft: `3px solid ${r.prioridad === 'alta' ? '#ef4444' : r.prioridad === 'media' ? '#f59e0b' : '#22c55e'}`, marginBottom: '0.75rem', background: 'rgba(255,255,255,0.03)', borderRadius: '0 8px 8px 0' }}>
                                            <p style={{ fontWeight: 600, marginBottom: '0.3rem' }}>{r.recomendacion}</p>
                                            {r.estrategiaSugerida && <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>💡 {r.estrategiaSugerida}</p>}
                                        </div>
                                    ))}
                                </div>
                            )}
                            {(report.alertasDocente || []).length > 0 && (
                                <div className="card" style={{ padding: '1.5rem', borderLeft: '4px solid #ef4444' }}>
                                    <h3 style={{ marginBottom: '0.75rem', color: '#ef4444' }}>⚠️ Alertas</h3>
                                    {report.alertasDocente.map((a, i) => <p key={i} style={{ marginBottom: '0.5rem' }}>• {a}</p>)}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
