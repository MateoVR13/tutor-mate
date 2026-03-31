'use client';
import Link from 'next/link';
import Image from 'next/image';
import { useSession, signOut } from 'next-auth/react';

/**
 * Shared Navbar component used across all pages.
 * @param {string} activePage - 'dashboard' | 'tutor' | 'mensajes' | 'diagnostic' | 'analytics'
 * @param {number} [unreadMessages] - Number of unread messages badge
 */
export default function Navbar({ activePage, unreadMessages = 0 }) {
    const { data: session } = useSession();

    const isAdmin = session?.user?.role === 'admin';
    const isTeacher = session?.user?.role === 'teacher';

    return (
        <nav className="navbar">
            <Link href="/dashboard" className="navbar-brand">
                <Image
                    src="/img/logo.png"
                    alt="YedaTech"
                    width={32}
                    height={32}
                    className="navbar-logo-img"
                />
                <Image
                    src="/img/logo_text.png"
                    alt="YedaTech"
                    width={110}
                    height={26}
                    className="navbar-title-img"
                />
            </Link>
            <div className="navbar-nav">
                <Link href="/dashboard" className={`nav-link ${activePage === 'dashboard' ? 'active' : ''}`}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
                    Dashboard
                </Link>
                <Link href="/tutor" className={`nav-link ${activePage === 'tutor' ? 'active' : ''}`}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                    Tutor
                </Link>
                <Link href="/mensajes" className={`nav-link ${activePage === 'mensajes' ? 'active' : ''}`} style={{ position: 'relative' }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
                    Mensajes
                    {unreadMessages > 0 && (
                        <span className="dm-nav-badge">{unreadMessages}</span>
                    )}
                </Link>
                <Link href="/diagnostic" className={`nav-link ${activePage === 'diagnostic' ? 'active' : ''}`}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
                    Diagnóstico
                </Link>
                <Link href="/analytics" className={`nav-link ${activePage === 'analytics' ? 'active' : ''}`}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
                    Analítica
                </Link>
            </div>
            <div className="nav-user">
                <div className="nav-user-info">
                    <div className="nav-user-name">{session?.user?.name}</div>
                    <div className="nav-user-level">
                        {session?.user?.schoolGrade ? `Grado ${session.user.schoolGrade}° • ` : ''}Nivel {session?.user?.currentLevel || 1}
                    </div>
                </div>
                <button className="btn-logout" onClick={() => signOut({ callbackUrl: '/' })}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
                    Salir
                </button>
            </div>
        </nav>
    );
}
