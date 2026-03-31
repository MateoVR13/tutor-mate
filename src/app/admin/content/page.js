'use client';
import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

const STATUS_MAP = {
    processing: { label: 'Procesando...', color: '#f59e0b', icon: '⏳' },
    analyzing: { label: 'Analizando IA', color: '#3b82f6', icon: '🤖' },
    ready: { label: 'Listo', color: '#22c55e', icon: '✅' },
    error: { label: 'Error', color: '#ef4444', icon: '❌' },
};

export default function TeacherContentPage() {
    const router = useRouter();
    const fileInputRef = useRef(null);
    const [contents, setContents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);
    const [showUpload, setShowUpload] = useState(false);
    const [gradeFilter, setGradeFilter] = useState('all');
    const [error, setError] = useState('');
    const [successMsg, setSuccessMsg] = useState('');

    // Upload form state
    const [formTitle, setFormTitle] = useState('');
    const [formTopic, setFormTopic] = useState('');
    const [formDescription, setFormDescription] = useState('');
    const [formGrade, setFormGrade] = useState('11');
    const [formFile, setFormFile] = useState(null);

    const getToken = () => sessionStorage.getItem('adminToken');

    useEffect(() => {
        const token = getToken();
        if (!token) { router.push('/admin'); return; }
        fetchContents();
        // Poll para actualizar status
        const interval = setInterval(fetchContents, 8000);
        return () => clearInterval(interval);
    }, [router, gradeFilter]);

    const fetchContents = async () => {
        try {
            const res = await fetch(`/api/teacher/content?grade=${gradeFilter}`, {
                headers: { Authorization: 'Bearer ' + getToken() },
            });
            if (res.status === 401) { router.push('/admin'); return; }
            const data = await res.json();
            setContents(data.contents || []);
        } catch { setError('Error al cargar contenidos'); }
        finally { setLoading(false); }
    };

    const handleUpload = async (e) => {
        e.preventDefault();
        if (!formFile) { setError('Selecciona un archivo'); return; }
        if (!formTitle.trim()) { setError('Ingresa un título'); return; }

        setUploading(true);
        setError('');

        const fd = new FormData();
        fd.append('file', formFile);
        fd.append('title', formTitle);
        fd.append('topic', formTopic || 'General');
        fd.append('description', formDescription);
        fd.append('schoolGrade', formGrade);

        try {
            const res = await fetch('/api/teacher/content', {
                method: 'POST',
                headers: { Authorization: 'Bearer ' + getToken() },
                body: fd,
            });
            const data = await res.json();
            if (data.success) {
                setSuccessMsg('✅ Archivo subido. El análisis IA está en proceso...');
                setShowUpload(false);
                setFormTitle(''); setFormTopic(''); setFormDescription(''); setFormFile(null);
                fetchContents();
                setTimeout(() => setSuccessMsg(''), 5000);
            } else {
                setError(data.error || 'Error al subir');
            }
        } catch (err) {
            setError('Error de conexión');
        } finally {
            setUploading(false);
        }
    };

    const handleDelete = async (id) => {
        if (!confirm('¿Eliminar este contenido y todas sus preguntas?')) return;
        try {
            await fetch(`/api/teacher/content/${id}`, {
                method: 'DELETE',
                headers: { Authorization: 'Bearer ' + getToken() },
            });
            fetchContents();
        } catch { setError('Error al eliminar'); }
    };

    const formatDate = (d) => new Date(d).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' });
    const formatSize = (bytes) => bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;

    return (
        <div className="app-container" style={{ maxWidth: 1200, margin: '0 auto', padding: '2rem 1rem' }}>
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
                <div>
                    <Link href="/admin/dashboard" style={{ color: 'var(--primary)', fontSize: '0.85rem', textDecoration: 'none', marginBottom: '0.5rem', display: 'block' }}>← Panel Admin</Link>
                    <h1 style={{ fontSize: '1.8rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        📚 Contenido del Profesor
                    </h1>
                    <p style={{ color: 'var(--text-secondary)', marginTop: '0.3rem' }}>
                        Sube material educativo y la IA generará preguntas automáticamente
                    </p>
                </div>
                <button
                    className="btn btn-primary"
                    onClick={() => setShowUpload(!showUpload)}
                    style={{ padding: '0.75rem 1.5rem', fontSize: '1rem' }}
                >
                    {showUpload ? '✕ Cerrar' : '⬆ Subir Contenido'}
                </button>
            </div>

            {/* Messages */}
            {error && <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', borderRadius: 12, padding: '1rem', marginBottom: '1rem', color: '#ef4444' }}>{error}</div>}
            {successMsg && <div style={{ background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.3)', borderRadius: 12, padding: '1rem', marginBottom: '1rem', color: '#22c55e' }}>{successMsg}</div>}

            {/* Upload Form */}
            {showUpload && (
                <div className="card" style={{ padding: '2rem', marginBottom: '2rem', border: '2px dashed var(--primary)', borderRadius: 16 }}>
                    <h2 style={{ fontSize: '1.2rem', marginBottom: '1.5rem' }}>📤 Subir Nuevo Contenido</h2>
                    <form onSubmit={handleUpload}>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                            <div className="input-group">
                                <label className="input-label">Título *</label>
                                <input className="input" value={formTitle} onChange={e => setFormTitle(e.target.value)} placeholder="Ej: Límites y Continuidad" required />
                            </div>
                            <div className="input-group">
                                <label className="input-label">Tema</label>
                                <input className="input" value={formTopic} onChange={e => setFormTopic(e.target.value)} placeholder="Ej: Cálculo Diferencial" />
                            </div>
                            <div className="input-group">
                                <label className="input-label">Grado</label>
                                <select className="input" value={formGrade} onChange={e => setFormGrade(e.target.value)}>
                                    {[6,7,8,9,10,11].map(g => <option key={g} value={g}>{g}°</option>)}
                                </select>
                            </div>
                            <div className="input-group">
                                <label className="input-label">Archivo (PDF, Word) *</label>
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept=".pdf,.docx,.doc,.txt"
                                    onChange={e => setFormFile(e.target.files[0])}
                                    style={{ padding: '0.5rem' }}
                                    className="input"
                                />
                            </div>
                        </div>
                        <div className="input-group" style={{ marginTop: '1rem' }}>
                            <label className="input-label">Descripción (opcional)</label>
                            <textarea className="input" value={formDescription} onChange={e => setFormDescription(e.target.value)} rows={2} placeholder="Breve descripción del contenido..." />
                        </div>
                        {formFile && (
                            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
                                📎 {formFile.name} ({formatSize(formFile.size)})
                            </p>
                        )}
                        <button className="btn btn-primary" type="submit" disabled={uploading} style={{ marginTop: '1rem', width: '100%', padding: '0.75rem' }}>
                            {uploading ? '⏳ Subiendo y procesando...' : '🚀 Subir y Analizar con IA'}
                        </button>
                    </form>
                </div>
            )}

            {/* Filters */}
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
                {['all', '6', '7', '8', '9', '10', '11'].map(g => (
                    <button
                        key={g}
                        className={`btn ${gradeFilter === g ? 'btn-primary' : ''}`}
                        onClick={() => setGradeFilter(g)}
                        style={{ padding: '0.4rem 1rem', fontSize: '0.85rem', borderRadius: 20, border: gradeFilter !== g ? '1px solid var(--border)' : 'none' }}
                    >
                        {g === 'all' ? 'Todos' : `${g}°`}
                    </button>
                ))}
            </div>

            {/* Content List */}
            {loading ? (
                <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>
                    <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>⏳</div>
                    Cargando contenidos...
                </div>
            ) : contents.length === 0 ? (
                <div className="card" style={{ textAlign: 'center', padding: '4rem 2rem' }}>
                    <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>📚</div>
                    <h3 style={{ marginBottom: '0.5rem' }}>No hay contenidos</h3>
                    <p style={{ color: 'var(--text-secondary)' }}>
                        Sube tu primer archivo educativo para que la IA genere preguntas automáticamente.
                    </p>
                </div>
            ) : (
                <div style={{ display: 'grid', gap: '1rem' }}>
                    {contents.map(content => {
                        const status = STATUS_MAP[content.status] || STATUS_MAP.processing;
                        return (
                            <div key={content.id} className="card" style={{ padding: '1.5rem', display: 'grid', gridTemplateColumns: '1fr auto', gap: '1rem', alignItems: 'center' }}>
                                <div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
                                        <h3 style={{ fontSize: '1.1rem', fontWeight: 600 }}>{content.title}</h3>
                                        <span style={{
                                            display: 'inline-flex', alignItems: 'center', gap: '0.3rem',
                                            padding: '0.2rem 0.6rem', borderRadius: 20, fontSize: '0.75rem',
                                            background: `${status.color}22`, color: status.color, fontWeight: 600,
                                        }}>
                                            {status.icon} {status.label}
                                        </span>
                                    </div>
                                    <div style={{ display: 'flex', gap: '1rem', fontSize: '0.85rem', color: 'var(--text-secondary)', flexWrap: 'wrap' }}>
                                        <span>📐 {content.topic}</span>
                                        <span>🎓 {content.schoolGrade}°</span>
                                        <span>📝 {content._count?.questions || 0} preguntas</span>
                                        <span>👥 {content._count?.results || 0} resultados</span>
                                        <span>📅 {formatDate(content.createdAt)}</span>
                                        <span>📦 {formatSize(content.fileSize)}</span>
                                    </div>
                                    {content.description && <p style={{ fontSize: '0.85rem', marginTop: '0.5rem', color: 'var(--text-secondary)' }}>{content.description}</p>}
                                </div>
                                <div style={{ display: 'flex', gap: '0.5rem' }}>
                                    {content.status === 'ready' && (
                                        <Link
                                            href={`/admin/content/${content.id}`}
                                            className="btn btn-primary"
                                            style={{ padding: '0.5rem 1rem', fontSize: '0.85rem', textDecoration: 'none' }}
                                        >
                                            📋 Gestionar
                                        </Link>
                                    )}
                                    <button
                                        className="btn"
                                        onClick={() => handleDelete(content.id)}
                                        style={{ padding: '0.5rem 1rem', fontSize: '0.85rem', color: '#ef4444', border: '1px solid rgba(239,68,68,0.3)' }}
                                    >
                                        🗑
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
