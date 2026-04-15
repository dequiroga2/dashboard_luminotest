'use client';

import Image from 'next/image';
import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '../components/auth-provider';
import { useTheme } from '../components/theme-provider';
import styles from './login.module.css';

function sanitizeNextPath(rawPath) {
  if (!rawPath || typeof rawPath !== 'string') return '/insights';
  if (!rawPath.startsWith('/') || rawPath.startsWith('//')) return '/insights';

  try {
    const parsed = new URL(rawPath, 'http://localhost');
    if (parsed.origin !== 'http://localhost') return '/insights';
    if (parsed.pathname === '/login') return '/insights';
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return '/insights';
  }
}

function LoginPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading, login } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const nextPath = sanitizeNextPath(searchParams.get('next'));
  const darkModeActive = isDark;

  useEffect(() => {
    if (!loading && user) {
      router.replace(nextPath);
    }
  }, [loading, nextPath, router, user]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setErrorMsg('');

    try {
      await login(email, password);
      router.replace(nextPath);
    } catch (error) {
      setErrorMsg(error.message || 'No se pudo iniciar sesion');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', color: 'var(--text-muted)', fontWeight: 600 }}>
        Cargando...
      </div>
    );
  }

  return (
    <div className={styles.loginPage}>
      <div className={styles.loginShell}>
        <section className={styles.heroPanel}>
          <div className={styles.heroTop}>
            <div className={styles.logoStack}>
              <Image
                src="/logo_luminotest_negro.svg"
                alt="LUMINOTEST"
                width={220}
                height={52}
                className={`${styles.logo} ${darkModeActive ? styles.logoHidden : styles.logoVisible}`}
                priority
              />
              <Image
                src="/logo_luminotest.svg"
                alt="LUMINOTEST"
                width={220}
                height={52}
                className={`${styles.logo} ${darkModeActive ? styles.logoVisible : styles.logoHidden}`}
                priority
              />
            </div>
            <button
              type="button"
              className={styles.themeToggle}
              onClick={toggleTheme}
              aria-label={darkModeActive ? 'Activar tema claro' : 'Activar tema oscuro'}
              title={darkModeActive ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
            >
              {darkModeActive ? '☀' : '☾'}
            </button>
          </div>

          <span className={styles.badge}>DASHBOARD ADMINISTRATIVO</span>
          <h1 className={styles.heroTitle}>Control de catalogos, cotizaciones y operaciones LUMINOTEST</h1>
          <p className={styles.heroCopy}>
            Una entrada segura para gestionar procesos internos con trazabilidad y permisos por equipo.
          </p>
        </section>

        <section className={styles.formPanel}>
          <div className={styles.formWrap}>
            <h2 className={styles.formTitle}>Iniciar sesion</h2>
            <p className={styles.formSubtitle}>Ingresa con tu usuario autorizado para acceder al dashboard.</p>

            <form onSubmit={handleSubmit} className={styles.formGrid}>
              <label className={styles.field}>
                <span className={styles.label}>Correo</span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className={styles.input}
                />
              </label>

              <label className={styles.field}>
                <span className={styles.label}>Contrasena</span>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className={styles.input}
                />
              </label>

              {errorMsg && <div className={styles.errorBox}>{errorMsg}</div>}

              <button type="submit" disabled={submitting} className={styles.loginButton}>
                {submitting ? 'Ingresando...' : 'Entrar al dashboard'}
              </button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={(
        <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', color: 'var(--text-muted)', fontWeight: 600 }}>
          Cargando...
        </div>
      )}
    >
      <LoginPageInner />
    </Suspense>
  );
}
