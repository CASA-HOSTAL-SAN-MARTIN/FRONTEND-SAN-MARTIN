import type { ReactNode } from 'react';
import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/useAuth';
import { roleAccess } from '../auth/roleAccess';

const moduleLinks = [
  { to: '/solicitar-cupo', label: 'Solicitudes' },
  { to: '/aspirantes', label: 'Aspirantes', roles: roleAccess.aspirants },
  { to: '/lista-espera', label: 'Lista de espera', roles: roleAccess.waitlist },
  { to: '/camas', label: 'Camas', roles: roleAccess.beds },
  { to: '/check-in', label: 'Check-in', roles: roleAccess.checkin },
  { to: '/mantenimiento', label: 'Mantenimiento', roles: roleAccess.maintenance },
  { to: '/check-out', label: 'Check-out', roles: roleAccess.checkOut },
  { to: '/contratos', label: 'Contratos', roles: roleAccess.contracts },
  { to: '/informes', label: 'Informes', roles: roleAccess.informes },
  { to: '/becas', label: 'Becas', roles: roleAccess.becas },
  { to: '/reportes-danos', label: 'Reportar daño', roles: roleAccess.damageReports },
  { to: '/convivencia', label: 'Convivencia', roles: roleAccess.incidentes },
];

const adminLinks = [
  { to: '/panel', label: 'Inicio' },
  { to: '/solicitudes', label: 'Solicitudes', roles: roleAccess.solicitudes },
  { to: '/pagos', label: 'Pagos', roles: roleAccess.admin },
  { to: '/estado-cuenta', label: 'Estado de Cuenta', roles: roleAccess.cartera },
  ...moduleLinks.filter(({ to }) => to !== '/solicitar-cupo'),
  { to: '/usuarios', label: 'Usuarios', roles: roleAccess.users },
];

const adminNavGroups: { label: string; paths: string[] }[] = [
  { label: 'General', paths: ['/panel'] },
  { label: 'Admisiones', paths: ['/solicitudes', '/aspirantes', '/lista-espera'] },
  { label: 'Alojamiento y operación', paths: ['/camas', '/check-in', '/mantenimiento', '/check-out', '/contratos'] },
  { label: 'Finanzas e informes', paths: ['/pagos', '/estado-cuenta', '/informes', '/becas'] },
  { label: 'Convivencia', paths: ['/convivencia'] },
  { label: 'Administración', paths: ['/usuarios'] },
];

export function MainLayout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);
  const isApplicant = user?.roles.includes('ASPIRANTE_RESIDENTE') ?? false;
  const visibleLinks = isApplicant
    ? [{ to: '/mi-solicitud', label: 'Mi proceso' }]
    : moduleLinks.filter((item) => !item.roles || item.roles.some((role) => user?.roles.includes(role)));
  const isAdmin = roleAccess.admin.some((role) => user?.roles.includes(role));
  const visibleAdminLinks = adminLinks.filter(
    (item) => !item.roles || item.roles.some((role) => user?.roles.includes(role)),
  );
  const visibleAdminGroups = adminNavGroups
    .map(({ label, paths }) => ({
      label,
      links: visibleAdminLinks.filter((item) => paths.includes(item.to)),
    }))
    .filter((group) => group.links.length > 0);
  const displayName = user?.nombreCompleto ?? user?.nombre ?? 'Administrador';

  async function handleLogout() {
    setLoggingOut(true);
    await logout();
    navigate('/login', { replace: true });
  }

  if (isAdmin) {
    return (
      <div className="main-layout admin-layout">
        <aside className="admin-sidebar">
          <Link className="admin-sidebar-brand" to="/panel" aria-label="Casa Estudiantil, panel administrativo">
            <span className="admin-brand-mark" aria-hidden="true">SM</span>
            <span><strong>Casa Estudiantil</strong><small>San Martín · Pereira</small></span>
          </Link>
          <p className="admin-sidebar-label">MENÚ PRINCIPAL</p>
          <nav className="admin-sidebar-nav" aria-label="Navegación administrativa">
            {visibleAdminGroups.map(({ label: groupLabel, links }) => (
              <div className="admin-nav-group" key={groupLabel}>
                <p className="admin-nav-group-label">{groupLabel}</p>
                {links.map(({ to, label }) => (
                  <NavLink
                    className={({ isActive }) => isActive ? 'admin-nav-link active' : 'admin-nav-link'}
                    end
                    key={to}
                    to={to}
                  >
                    <span className="admin-nav-mark" aria-hidden="true">{label.slice(0, 1)}</span>
                    {label}
                  </NavLink>
                ))}
              </div>
            ))}
          </nav>
          <div className="admin-sidebar-footer">
            <span>Formando tu futuro</span>
            <small>Un hogar para crecer y aprender.</small>
          </div>
        </aside>
        <div className="admin-main">
          <header className="admin-topbar">
            <div>
              <p>CASA ESTUDIANTIL · SAN MARTÍN</p>
              <h1>Panel administrativo</h1>
            </div>
            <div className="admin-user">
              <span className="admin-user-avatar" aria-hidden="true">
                {displayName.slice(0, 1).toLocaleUpperCase('es')}
              </span>
              <span className="admin-user-name">{displayName}</span>
              <button className="module-logout" disabled={loggingOut} onClick={() => void handleLogout()} type="button">
                {loggingOut ? 'Saliendo...' : 'Cerrar sesión'}
              </button>
            </div>
          </header>
          <div className="main-layout-content">{children}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="main-layout">
      <header className="module-navigation-wrap">
        <nav className="module-navigation" aria-label="Navegación de módulos">
          <Link className="module-brand" to="/" aria-label="Casa Estudiantil, página principal">
            <span className="brand-seal" aria-hidden="true">SM</span>
            <span>Casa Estudiantil</span>
          </Link>
          <div className="module-navigation-links">
            {visibleLinks.map(({ to, label }) => (
              <NavLink
                className={({ isActive }) => isActive ? 'module-link active' : 'module-link'}
                end
                key={to}
                to={to}
              >
                {label}
              </NavLink>
            ))}
          </div>
          <button className="module-logout" disabled={loggingOut} onClick={() => void handleLogout()} type="button">
            {loggingOut ? 'Saliendo...' : 'Cerrar sesión'}
          </button>
        </nav>
      </header>
      <div className="main-layout-content">{children}</div>
    </div>
  );
}
