import axios from 'axios';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { getCamas, getContratos, getListaEspera, getSolicitudes } from '../api/client';
import { useAuth } from '../auth/useAuth';
import { roleAccess } from '../auth/roleAccess';
import type { Cama, Contrato, EntradaListaEspera, Solicitud, UserRole } from '../types';

const modules: { to: string; title: string; description: string; roles: readonly UserRole[] }[] = [
  { to: '/mi-solicitud', title: 'Mi solicitud', description: 'Consulta el estado y los datos de tu solicitud de cupo.', roles: roleAccess.residents },
  { to: '/solicitudes', title: 'Solicitudes de cupo', description: 'Revisa las solicitudes y actualiza su estado.', roles: roleAccess.solicitudes },
  { to: '/aspirantes', title: 'Aspirantes', description: 'Registrar y revisar información de aspirantes.', roles: roleAccess.aspirants },
  { to: '/lista-espera', title: 'Lista de espera', description: 'Consultar y gestionar aspirantes en espera.', roles: roleAccess.waitlist },
  { to: '/camas', title: 'Camas', description: 'Consultar ocupación y realizar asignaciones permitidas.', roles: roleAccess.beds },
  { to: '/contratos', title: 'Contratos', description: 'Consultar y administrar contratos y residentes.', roles: roleAccess.contracts },
];

type DashboardSnapshot = {
  camas: Cama[] | null;
  solicitudes: Solicitud[];
  contratos: Contrato[];
  listaEspera: EntradaListaEspera[];
};

function getDashboardError(error: unknown) {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message;
    if (Array.isArray(message)) return message.join('. ');
    if (typeof message === 'string') return message;
    if (!error.response) return 'No fue posible conectar con el servidor.';
  }
  return error instanceof Error ? error.message : 'No fue posible cargar algunos datos.';
}

function normalizeBedState(state: string) {
  const normalized = state.toLocaleLowerCase('es');
  if (normalized === 'ocupado' || normalized === 'ocupada') return 'ocupada';
  if (normalized === 'bloqueado' || normalized === 'bloqueada') return 'bloqueada';
  return 'disponible';
}

function formatRequestDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Fecha no disponible'
    : date.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
}

function AdminDashboard({ roles, displayName }: { roles: UserRole[]; displayName: string }) {
  const canViewApplications = roleAccess.solicitudes.some((role) => roles.includes(role));
  const canViewContracts = roleAccess.contracts.some((role) => roles.includes(role));
  const [snapshot, setSnapshot] = useState<DashboardSnapshot>({
    camas: null,
    solicitudes: [],
    contratos: [],
    listaEspera: [],
  });
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setErrors([]);

    const request = <T,>(promise: Promise<T>) =>
      promise.then((data) => ({ data })).catch((error: unknown) => ({ error }));

    const [bedsResult, applicationsResult, contractsResult, waitlistResult] = await Promise.all([
      request(getCamas()),
      canViewApplications ? request(getSolicitudes()) : Promise.resolve(null),
      canViewContracts ? request(getContratos()) : Promise.resolve(null),
      canViewApplications ? request(getListaEspera()) : Promise.resolve(null),
    ]);

    const nextSnapshot: DashboardSnapshot = {
      camas: 'data' in bedsResult ? bedsResult.data : null,
      solicitudes: applicationsResult && 'data' in applicationsResult ? applicationsResult.data : [],
      contratos: contractsResult && 'data' in contractsResult ? contractsResult.data : [],
      listaEspera: waitlistResult && 'data' in waitlistResult ? waitlistResult.data : [],
    };
    const nextErrors = [
      !('data' in bedsResult) ? `Camas: ${getDashboardError(bedsResult.error)}` : '',
      applicationsResult && !('data' in applicationsResult)
        ? `Solicitudes: ${getDashboardError(applicationsResult.error)}`
        : '',
      contractsResult && !('data' in contractsResult)
        ? `Contratos: ${getDashboardError(contractsResult.error)}`
        : '',
      waitlistResult && !('data' in waitlistResult)
        ? `Lista de espera: ${getDashboardError(waitlistResult.error)}`
        : '',
    ].filter(Boolean);

    setSnapshot(nextSnapshot);
    setErrors(nextErrors);
    setLoading(false);
  }, [canViewApplications, canViewContracts]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const bedSummary = useMemo(() => {
    const camas = snapshot.camas ?? [];
    const occupied = camas.filter((bed) => normalizeBedState(bed.estado) === 'ocupada').length;
    const available = camas.filter((bed) => normalizeBedState(bed.estado) === 'disponible').length;
    const blocked = camas.length - occupied - available;
    const occupancy = camas.length ? Math.round((occupied / camas.length) * 100) : 0;
    return { occupied, available, blocked, occupancy, total: camas.length };
  }, [snapshot.camas]);

  const pendingRequests = snapshot.solicitudes.filter(
    (request) => request.estado === 'pendiente' || request.estado === 'en_revision',
  ).length;
  const pendingWaitlist = snapshot.listaEspera.filter((entry) => entry.estado === 'pendiente').length;
  const bedsUnavailable = !loading && snapshot.camas === null;
  const recentRequests = [...snapshot.solicitudes]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 4);

  return (
    <main className="app-shell admin-dashboard">
      <section className="admin-welcome">
        <div>
          <p className="admin-dashboard-eyebrow">RESUMEN GENERAL</p>
          <h2>Bienvenido, {displayName}</h2>
          <p>Este es el estado actual de la residencia. Aquí puedes revisar la operación y entrar rápidamente a cada módulo.</p>
        </div>
        <div className="admin-welcome-badge" aria-hidden="true"><span>SM</span></div>
      </section>

      {errors.length > 0 && (
        <div className="admin-dashboard-alert" role="alert">
          <strong>No se pudieron cargar todos los datos.</strong>
          <span>{errors.join(' ')}</span>
          <button type="button" onClick={() => void loadDashboard()}>Intentar de nuevo</button>
        </div>
      )}

      <section className="admin-stat-grid" aria-label="Indicadores generales">
        <article className="admin-stat-card stat-green">
          <span className="admin-stat-label">Camas registradas</span>
          <strong>{loading || bedsUnavailable ? '—' : bedSummary.total}</strong>
          <span className="admin-stat-note">Capacidad total de la residencia</span>
          <span className="admin-stat-icon" aria-hidden="true">C</span>
        </article>
        <article className="admin-stat-card stat-blue">
          <span className="admin-stat-label">Camas ocupadas</span>
          <strong>{loading || bedsUnavailable ? '—' : bedSummary.occupied}</strong>
          <span className="admin-stat-note">
            {loading ? 'Consultando ocupación' : bedsUnavailable ? 'No disponible' : `${bedSummary.occupancy}% de ocupación`}
          </span>
          <span className="admin-stat-icon" aria-hidden="true">O</span>
        </article>
        <article className="admin-stat-card stat-amber">
          <span className="admin-stat-label">Camas disponibles</span>
          <strong>{loading || bedsUnavailable ? '—' : bedSummary.available}</strong>
          <span className="admin-stat-note">{bedsUnavailable ? 'No disponible' : 'Listas para asignación'}</span>
          <span className="admin-stat-icon" aria-hidden="true">D</span>
        </article>
        <article className="admin-stat-card stat-violet">
          <span className="admin-stat-label">{canViewApplications ? 'Solicitudes por revisar' : 'Contratos registrados'}</span>
          <strong>
            {loading ? '—' : canViewApplications ? pendingRequests : snapshot.contratos.length}
          </strong>
          <span className="admin-stat-note">
            {canViewApplications
              ? 'Pendientes y en revisión'
              : 'Residentes con contrato'}
          </span>
          <span className="admin-stat-icon" aria-hidden="true">{canViewApplications ? 'S' : 'R'}</span>
        </article>
      </section>

      <section className="admin-insights-grid">
        <article className="admin-panel occupancy-panel">
          <div className="admin-panel-heading">
            <div><p>ALOJAMIENTO</p><h3>Ocupación de camas</h3></div>
            <Link to="/camas">Ver camas <span aria-hidden="true">→</span></Link>
          </div>
          <div className="occupancy-content">
            <div
              className="occupancy-ring"
              role="img"
              aria-label={bedsUnavailable ? 'Ocupación no disponible' : `${bedSummary.occupancy}% de ocupación`}
              style={{ '--occupancy': `${bedsUnavailable ? 0 : bedSummary.occupancy}%` } as React.CSSProperties}
            >
              <div><strong>{loading || bedsUnavailable ? '—' : `${bedSummary.occupancy}%`}</strong><span>ocupación</span></div>
            </div>
            <div className="occupancy-legend">
              <div><span className="legend-dot occupied-dot" />Ocupadas<strong>{loading || bedsUnavailable ? '—' : bedSummary.occupied}</strong></div>
              <div><span className="legend-dot available-dot" />Disponibles<strong>{loading || bedsUnavailable ? '—' : bedSummary.available}</strong></div>
              <div><span className="legend-dot blocked-dot" />Bloqueadas<strong>{loading || bedsUnavailable ? '—' : bedSummary.blocked}</strong></div>
            </div>
          </div>
          <div className="occupancy-track" aria-hidden="true">
            <span style={{ width: `${bedsUnavailable ? 0 : bedSummary.occupancy}%` }} />
          </div>
          <p className="occupancy-caption">
            {loading
              ? 'Actualizando datos de alojamiento…'
              : bedsUnavailable
                ? 'No fue posible consultar los datos de alojamiento.'
                : `${bedSummary.occupied} de ${bedSummary.total} camas están ocupadas.`}
          </p>
        </article>

        <article className="admin-panel activity-panel">
          <div className="admin-panel-heading">
            <div><p>{canViewApplications ? 'ADMISIONES' : 'RESIDENCIA'}</p><h3>{canViewApplications ? 'Solicitudes recientes' : 'Accesos de gestión'}</h3></div>
            <Link to={canViewApplications ? '/solicitudes' : '/contratos'}>
              {canViewApplications ? 'Ver solicitudes' : 'Ver contratos'} <span aria-hidden="true">→</span>
            </Link>
          </div>
          {canViewApplications ? (
            <div className="recent-request-list">
              {loading ? <p className="admin-dashboard-empty">Cargando solicitudes…</p> : recentRequests.length ? (
                recentRequests.map((request) => (
                  <div className="recent-request" key={request.id}>
                    <span className={`request-state-dot state-${request.estado}`} aria-hidden="true" />
                    <span className="recent-request-main">
                      <strong>{request.nombres} {request.apellidos}</strong>
                      <small>{request.radicado}</small>
                    </span>
                    <span className={`request-state-label state-${request.estado}`}>
                      {request.estado === 'en_revision'
                        ? 'En revisión'
                        : `${request.estado.charAt(0).toLocaleUpperCase('es')}${request.estado.slice(1)}`}
                    </span>
                    <time>{formatRequestDate(request.createdAt)}</time>
                  </div>
                ))
              ) : <p className="admin-dashboard-empty">Todavía no hay solicitudes registradas.</p>}
            </div>
          ) : (
            <div className="admin-access-list">
              <Link to="/contratos"><span>01</span><strong>Gestión de contratos</strong><span aria-hidden="true">→</span></Link>
              <Link to="/camas"><span>02</span><strong>Inventario de camas</strong><span aria-hidden="true">→</span></Link>
              <p>{loading ? 'Consultando información…' : `${snapshot.contratos.length} contratos registrados en el sistema.`}</p>
            </div>
          )}
          {canViewApplications && !loading && (
            <Link className="waitlist-summary" to="/lista-espera">
              <span>Personas en lista de espera</span><strong>{pendingWaitlist}</strong><span aria-hidden="true">→</span>
            </Link>
          )}
        </article>
      </section>

      <section className="admin-quick-access">
        <div className="admin-panel-heading">
          <div><p>AHORRA TIEMPO</p><h3>Accesos rápidos</h3></div>
        </div>
        <div className="admin-quick-grid">
          {[
            { to: '/solicitudes', label: 'Revisar solicitudes', roles: roleAccess.solicitudes },
            { to: '/aspirantes', label: 'Gestionar aspirantes', roles: roleAccess.aspirants },
            { to: '/camas', label: 'Ver camas', roles: roleAccess.beds },
            { to: '/mantenimiento', label: 'Mantenimiento', roles: roleAccess.maintenance },
            { to: '/informes', label: 'Consultar informes', roles: roleAccess.informes },
          ].filter((item) => item.roles.some((role) => roles.includes(role))).map((item) => (
            <Link to={item.to} key={item.to}><span aria-hidden="true">↗</span>{item.label}</Link>
          ))}
        </div>
      </section>
    </main>
  );
}

export function RoleDashboard() {
  const { user } = useAuth();
  const userRoles = user?.roles ?? [];
  const availableModules = modules.filter((module) => module.roles.some((role) => userRoles.includes(role)));
  const displayName = user?.nombreCompleto ?? user?.nombre ?? 'Usuario';

  if (roleAccess.admin.some((role) => userRoles.includes(role))) {
    return <AdminDashboard roles={userRoles} displayName={displayName} />;
  }

  return (
    <main className="app-shell role-dashboard">
      <section className="card" aria-labelledby="dashboard-title">
        <p className="eyebrow">Panel de acceso</p>
        <h1 id="dashboard-title">Hola, {displayName}</h1>
        <p className="muted">Accede a los módulos habilitados para tu cuenta.</p>
      </section>
      {availableModules.length ? (
        <section className="role-module-grid" aria-label="Módulos disponibles">
          {availableModules.map((module) => (
            <Link className="role-module-card" key={module.to} to={module.to}>
              <h2>{module.title}</h2>
              <p>{module.description}</p>
              <span aria-hidden="true">→</span>
            </Link>
          ))}
        </section>
      ) : (
        <section className="card" role="status">
          <h2>Tu cuenta está activa</h2>
          <p className="muted">Los servicios de residente todavía no están disponibles en esta plataforma.</p>
          <Link className="header-link" to="/solicitar-cupo">Consultar estado de solicitud</Link>
        </section>
      )}
    </main>
  );
}
