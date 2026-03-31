'use client';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import styles from './page.module.css';

export default function Home() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const heroRef = useRef(null);

  useEffect(() => {
    if (status === 'authenticated') {
      router.push('/dashboard');
    }
  }, [status, router]);

  /* Parallax mouse glow */
  useEffect(() => {
    const handleMouseMove = (e) => {
      if (heroRef.current) {
        const rect = heroRef.current.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * 100;
        const y = ((e.clientY - rect.top) / rect.height) * 100;
        heroRef.current.style.setProperty('--glow-x', `${x}%`);
        heroRef.current.style.setProperty('--glow-y', `${y}%`);
      }
    };
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  if (status === 'loading') {
    return (
      <div className="loading-container">
        <div className="loading-spinner"></div>
        <p className="loading-text">Cargando...</p>
      </div>
    );
  }

  return (
    <div className={styles.landing} ref={heroRef}>
      {/* Floating particles */}
      <div className={styles.particles}>
        {[...Array(6)].map((_, i) => (
          <span key={i} className={styles.particle} style={{ '--i': i }} />
        ))}
      </div>

      {/* Hero Section */}
      <section className={styles.hero}>
        <div className={styles.heroContent}>
          <div className={styles.logoWrapper}>
            <Image
              src="/img/logo.png"
              alt="YedaTech Logo"
              width={100}
              height={100}
              className={styles.logoImage}
              priority
            />
          </div>

          <div className={styles.logoTextWrapper}>
            <Image
              src="/img/logo_text.png"
              alt="YedaTech"
              width={280}
              height={60}
              className={styles.logoTextImage}
              priority
            />
          </div>

          <p className={styles.tagline}>Tutor de Matemáticas con IA</p>

          <p className={styles.description}>
            Aprende matemáticas con un tutor inteligente que te guía a descubrir las respuestas por ti mismo, usando el <strong>método socrático</strong>.
          </p>

          <div className={styles.ctaGroup}>
            <Link href="/login" className={styles.ctaPrimary}>
              <span>Iniciar Sesión</span>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12h14M12 5l7 7-7 7"/>
              </svg>
            </Link>
            <Link href="/register" className={styles.ctaSecondary}>
              Crear Cuenta
            </Link>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className={styles.features}>
        <div className={styles.featuresGrid}>
          <div className={styles.featureCard} style={{'--delay': '0.1s'}}>
            <div className={styles.featureIconWrap}>
              <svg className={styles.featureIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2z"/>
                <path d="M12 16v.01M12 8a2.5 2.5 0 0 1 0 5"/>
              </svg>
            </div>
            <h3 className={styles.featureTitle}>Método Socrático</h3>
            <p className={styles.featureDesc}>Preguntas estratégicas que te guían al razonamiento profundo</p>
          </div>

          <div className={styles.featureCard} style={{'--delay': '0.25s'}}>
            <div className={styles.featureIconWrap}>
              <svg className={styles.featureIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
              </svg>
            </div>
            <h3 className={styles.featureTitle}>Adaptativo</h3>
            <p className={styles.featureDesc}>Se ajusta a tu nivel de comprensión en tiempo real</p>
          </div>

          <div className={styles.featureCard} style={{'--delay': '0.4s'}}>
            <div className={styles.featureIconWrap}>
              <svg className={styles.featureIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <circle cx="12" cy="12" r="10"/>
                <circle cx="12" cy="12" r="6"/>
                <circle cx="12" cy="12" r="2"/>
              </svg>
            </div>
            <h3 className={styles.featureTitle}>Personalizado</h3>
            <p className={styles.featureDesc}>Diagnóstico inteligente y seguimiento individual</p>
          </div>
        </div>
      </section>

      {/* Bottom accent */}
      <footer className={styles.footer}>
        <p>Potenciado por Inteligencia Artificial &bull; YedaTech LATAM</p>
      </footer>
    </div>
  );
}
