import { Link } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { defaultPathForRole } from '../auth/roleAccess';

export function NotFoundPage() {
  const { isAuthenticated, user } = useAuth();
  return (
    <main className="not-found-page">
      <p className="eyebrow">Casa Estudiantil San Martín</p>
      <p className="not-found-code" aria-hidden="true">404</p>
      <h1>No encontramos esta página</h1>
      <p>La dirección puede haber cambiado o no existir.</p>
      <div className="not-found-actions">
        <Link className="primary-button" to="/">Volver al inicio</Link>
        {isAuthenticated && user ? (
          <Link className="header-link" to={defaultPathForRole(user.roles)}>Ir a mi panel</Link>
        ) : (
          <Link className="header-link" to="/solicitar-cupo">Ir a solicitudes</Link>
        )}
      </div>
    </main>
  );
}