import type { ReactNode } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { Spinner } from '../components/ui/Spinner';
import { useAuth } from './useAuth';
import type { UserRole } from '../types';

export type ProtectedRouteProps = {
  children: ReactNode;
  /** Roles permitidos (API de develop) */
  roles?: UserRole[];
  /** Alias mantenido desde la feature para compatibilidad */
  allowedRoles?: UserRole[];
  redirectTo?: string;
  isAuthenticated?: boolean;
};

export function ProtectedRoute({
  children,
  roles,
  allowedRoles,
  redirectTo = '/login',
  isAuthenticated: propIsAuthenticated,
}: ProtectedRouteProps) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  const requiredRoles = roles ?? allowedRoles;

  if (isLoading) {
    return <Spinner label="Verificando tu sesión..." />;
  }

  const authenticated = propIsAuthenticated ?? Boolean(user);

  if (!authenticated) {
    return <Navigate to={redirectTo} replace state={{ from: location }} />;
  }

  if (requiredRoles && requiredRoles.length > 0) {
    const userRoles = user?.roles ?? [];
    const isAuthorized = requiredRoles.some((role) => userRoles.includes(role));

    if (!isAuthorized) {
      return (
        <main className="app-shell auth-denied-page">
          <header className="topbar">
            <Link className="brand" to="/">
              <span className="brand-seal">SM</span>
              <span className="brand-name">
                CASA ESTUDIANTIL<strong>SAN MARTÍN</strong>
              </span>
            </Link>
          </header>

          <section className="card narrow auth-denied-card" role="alert">
            <div className="auth-denied-icon">🚫</div>
            <p className="eyebrow text-red-600">Acceso no autorizado</p>
            <h3>Acceso restringido por rol</h3>
            <p className="muted mt-2">
              Tu perfil actual (
              <strong>{userRoles.join(', ') || 'Sin rol asignado'}</strong>) no cuenta con los
              permisos necesarios para acceder a este módulo.
            </p>

            <div className="auth-denied-actions mt-6">
              <Link to="/inicio" className="primary-button">
                Ir al inicio
              </Link>
              <Link to="/" className="secondary-button">
                Solicitudes
              </Link>
            </div>
          </section>
        </main>
      );
    }
  }

  return <>{children}</>;
}