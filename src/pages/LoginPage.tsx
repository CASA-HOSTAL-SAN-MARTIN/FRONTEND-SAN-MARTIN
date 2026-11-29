import { type FormEvent, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { defaultPathForRole } from '../auth/roleAccess';
import { requestPasswordRecovery } from '../api/client';
import type { UserRole } from '../types';

type LoginLocationState = { from?: { pathname?: string } };

// Cuentas demo para evaluación — requieren estar registradas en el backend.
const DEMO_USERS: { label: string; email: string; pass: string; rol: UserRole; nombre: string }[] = [
  {
    label: 'Coordinación de Bienestar',
    email: 'bienestar@casasanmartin.edu.co',
    pass: 'Bienestar2026*',
    rol: 'COORDINACION_BIENESTAR',
    nombre: 'Patricia Rincón',
  },
  {
    label: 'Administración Fundación',
    email: 'administracion@fundacionsanmartin.org',
    pass: 'Fundacion2026*',
    rol: 'ADMIN_FUNDACION',
    nombre: 'Jorge Medina',
  },
  {
    label: 'Contabilidad',
    email: 'contabilidad@fundacionsanmartin.org',
    pass: 'Contabilidad2026*',
    rol: 'CONTABILIDAD',
    nombre: 'Yolanda Contadora',
  },
  {
    label: 'Monitora de Convivencia',
    email: 'monitora@casasanmartin.edu.co',
    pass: 'Monitora2026*',
    rol: 'MONITORA',
    nombre: 'Camila Restrepo',
  },
  {
    label: 'Aspirante / Residente',
    email: 'residente@utp.edu.co',
    pass: 'Residente2026*',
    rol: 'ASPIRANTE_RESIDENTE',
    nombre: 'Santiago Morales',
  },
];

export function LoginPage() {
  const [documentNumber, setDocumentNumber] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [recoveryMessage, setRecoveryMessage] = useState('');
  const [recoveryLoading, setRecoveryLoading] = useState(false);
  const { isAuthenticated, login, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  if (isAuthenticated && user) return <Navigate to={defaultPathForRole(user.roles)} replace />;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setRecoveryMessage('');
    setSubmitting(true);
    try {
      const loggedUser = await login(documentNumber.trim(), password);
      const requestedPath = (location.state as LoginLocationState | null)?.from?.pathname;
      navigate(
        requestedPath && requestedPath !== '/login'
          ? requestedPath
          : defaultPathForRole(loggedUser.roles),
        { replace: true },
      );
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : 'No fue posible iniciar sesión. Inténtalo de nuevo.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDemoLogin(demo: (typeof DEMO_USERS)[number]) {
    setError('');
    setRecoveryMessage('');
    setSubmitting(true);
    try {
      const loggedUser = await login(demo.email, demo.pass);
      navigate(defaultPathForRole(loggedUser.roles), { replace: true });
    } catch {
      setError(
        'No se pudo iniciar sesión con la cuenta demo. Verifica que el backend tenga estos usuarios registrados.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRecovery() {
    setError('');
    setRecoveryMessage('');
    if (!documentNumber.trim()) {
      setError('Escribe tu número de documento o correo en el campo superior para recuperar la contraseña.');
      return;
    }
    setRecoveryLoading(true);
    try {
      const response = await requestPasswordRecovery(documentNumber.trim());
      setRecoveryMessage(response.message);
    } catch {
      setError('No fue posible solicitar la recuperación. Verifica tu conexión e inténtalo de nuevo.');
    } finally {
      setRecoveryLoading(false);
    }
  }

  return (
    <main className="login-page">
      <aside className="login-visual">
        <Link className="brand login-brand" to="/" aria-label="Volver al inicio">
          <span className="brand-symbol">CS</span>
          <span className="brand-copy"><strong>Casa Estudiantil</strong><small>San Martín · Pereira</small></span>
        </Link>
        <div className="login-visual-copy">
          <p className="photo-eyebrow">ALOJAMIENTO UNIVERSITARIO · PEREIRA</p>
          <h1>Tu espacio<br />para crecer.</h1>
          <p>Una residencia pensada para acompañarte durante tu vida universitaria.</p>
        </div>
      </aside>
      <section className="login-panel">
        <section className="login-card" aria-labelledby="login-title">
          <p className="public-eyebrow"><span /> ACCESO A LA PLATAFORMA</p>
          <h2 id="login-title">Qué bueno verte.</h2>
          <p className="login-description">Ingresa con las credenciales que te fueron asignadas. Tus permisos dependen de tu cuenta.</p>
          {error && <div className="alert error login-auth-error" role="alert">{error}</div>}
          {recoveryMessage && <div className="alert login-notice" role="status">{recoveryMessage}</div>}
          <form onSubmit={handleSubmit}>
            <label>Documento o correo electrónico
              <input required autoComplete="username" value={documentNumber} onChange={(event) => setDocumentNumber(event.target.value)} placeholder="Tu documento o correo" />
            </label>
            <label>Contraseña
              <input required type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Ingresa tu contraseña" />
            </label>
            <button className="apply-button login-submit" disabled={submitting} type="submit">
              {submitting ? 'Validando...' : 'Iniciar sesión'} <span aria-hidden="true">→</span>
            </button>
          </form>
          <p className="login-help">
            <span>¿Olvidaste tu contraseña?</span>{' '}
            <button type="button" disabled={recoveryLoading} onClick={() => void handleRecovery()}>
              {recoveryLoading ? 'Enviando…' : 'Enviar enlace'}
            </button>
          </p>

          <div className="demo-accounts-section">
            <p className="public-eyebrow"><span /> ACCESO RÁPIDO DE PRUEBA</p>
            <p className="login-description">Cuentas demo para evaluar permisos de navegación por rol.</p>
            <div className="demo-buttons-grid">
              {DEMO_USERS.map((demo) => (
                <button
                  key={demo.rol}
                  type="button"
                  className="demo-btn"
                  disabled={submitting}
                  onClick={() => void handleDemoLogin(demo)}
                  title={`Acceder como ${demo.nombre}`}
                  aria-label={`Acceder como ${demo.nombre}`}
                >
                  <strong>{demo.label}</strong>
                  <span>{demo.nombre}</span>
                </button>
              ))}
            </div>
          </div>

          <Link className="login-back" to="/">← Volver a la página principal</Link>
        </section>
        <footer className="site-footer">
          Casa Estudiantil San Martín <span>•</span> Sistema Seguro de Acceso y Gestión
        </footer>
      </section>
    </main>
  );
}