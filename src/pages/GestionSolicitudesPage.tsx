import { useCallback, useEffect, useState } from 'react';
import { getSolicitudes, updateSolicitudEstado } from '../api/client';
import type { Solicitud, SolicitudEstado } from '../types';

const estadoLabels: Record<SolicitudEstado, string> = {
  pendiente: 'Pendiente',
  en_revision: 'En revisión',
  aprobada: 'Aprobada',
  rechazada: 'Rechazada',
  cancelada: 'Cancelada',
};

type SolicitudFilter = 'pendientes' | 'en_revision' | 'aprobadas' | 'archivadas';

const solicitudFilters: { id: SolicitudFilter; label: string }[] = [
  { id: 'pendientes', label: 'Pendientes' },
  { id: 'en_revision', label: 'En revisión' },
  { id: 'aprobadas', label: 'Aprobadas' },
  { id: 'archivadas', label: 'Archivadas' },
];

export function GestionSolicitudesPage() {
  const [solicitudes, setSolicitudes] = useState<Solicitud[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [activeFilter, setActiveFilter] = useState<SolicitudFilter>('pendientes');
  const [search, setSearch] = useState('');
  const [expandedSolicitudId, setExpandedSolicitudId] = useState<string | null>(null);
  const pendingCount = solicitudes.filter((solicitud) => solicitud.estado === 'pendiente').length;
  const reviewCount = solicitudes.filter((solicitud) => solicitud.estado === 'en_revision').length;
  const approvedCount = solicitudes.filter((solicitud) => solicitud.estado === 'aprobada').length;
  const archivedCount = solicitudes.filter((solicitud) =>
    solicitud.estado === 'rechazada' || solicitud.estado === 'cancelada',
  ).length;
  const normalizedSearch = search.trim().toLocaleLowerCase('es');
  const visibleSolicitudes = solicitudes.filter((solicitud) => {
    const matchesFilter = activeFilter === 'pendientes'
      ? solicitud.estado === 'pendiente'
      : activeFilter === 'en_revision'
        ? solicitud.estado === 'en_revision'
        : activeFilter === 'aprobadas'
          ? solicitud.estado === 'aprobada'
          : solicitud.estado === 'rechazada' || solicitud.estado === 'cancelada';
    const searchable = [
      solicitud.nombres,
      solicitud.apellidos,
      solicitud.numeroDocumento,
      solicitud.correo,
      solicitud.radicado,
    ].join(' ').toLocaleLowerCase('es');
    return matchesFilter && searchable.includes(normalizedSearch);
  });
  const filterCounts: Record<SolicitudFilter, number> = {
    pendientes: pendingCount,
    en_revision: reviewCount,
    aprobadas: approvedCount,
    archivadas: archivedCount,
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setSolicitudes(await getSolicitudes());
    } catch {
      setError('No fue posible cargar las solicitudes. Verifica tus permisos o conexión.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function changeStatus(solicitud: Solicitud, estado: SolicitudEstado) {
    setUpdatingId(solicitud.id);
    setError('');
    setNotice('');
    try {
      const updated = await updateSolicitudEstado(solicitud.id, estado);
      setSolicitudes((current) => current.map((item) => item.id === updated.id ? updated : item));
      setExpandedSolicitudId(null);
      if (estado === 'aprobada') {
        setNotice(updated.accountSetupEmailSent
          ? `Solicitud aprobada. Enviamos las instrucciones de acceso a ${solicitud.correo}.`
          : 'Solicitud aprobada, pero no fue posible enviar las instrucciones. Verifica la configuración de correo y usa recuperación de contraseña para reenviar el enlace.');
      }
    } catch {
      setError('No se pudo actualizar el estado. La solicitud pudo cambiar desde otra sesión; recarga e inténtalo de nuevo.');
    } finally {
      setUpdatingId('');
    }
  }

  return (
    <main className="app-shell admin-requests-page">
      <section className="admin-requests-hero">
        <div>
          <p className="admin-requests-kicker"><span aria-hidden="true" /> ADMISIONES</p>
          <h2>Revisión de solicitudes</h2>
          <p>Gestiona las postulaciones y acompaña cada proceso de ingreso.</p>
        </div>
        <div className="admin-requests-total">
          <span>Solicitudes recibidas</span>
          <strong>{loading ? '—' : solicitudes.length}</strong>
          <button className="admin-requests-refresh" disabled={loading} onClick={() => void load()} type="button">
            {loading ? 'Actualizando…' : '↻ Actualizar lista'}
          </button>
        </div>
      </section>

      {error && <div className="alert error" role="alert">{error}</div>}
      {notice && <div className="alert success" role="status">{notice}</div>}

      <section className="admin-request-metrics" aria-label="Resumen de solicitudes">
        <article><span>Total registradas</span><strong>{loading ? '—' : solicitudes.length}</strong><small>Solicitudes recibidas</small></article>
        <article className="metric-pending"><span>Pendientes</span><strong>{loading ? '—' : pendingCount}</strong><small>Por iniciar revisión</small></article>
        <article className="metric-review"><span>En revisión</span><strong>{loading ? '—' : reviewCount}</strong><small>En proceso de evaluación</small></article>
        <article className="metric-approved"><span>Aprobadas</span><strong>{loading ? '—' : approvedCount}</strong><small>Con cupo aprobado</small></article>
      </section>

      <section className="admin-request-section" aria-label="Solicitudes recibidas">
        <div className="admin-request-section-heading">
          <div><p>BUZÓN DE ADMISIÓN</p><h3>{solicitudFilters.find((filter) => filter.id === activeFilter)?.label}</h3></div>
          {!loading && <span>{visibleSolicitudes.length} {visibleSolicitudes.length === 1 ? 'registro' : 'registros'}</span>}
        </div>
        <nav className="admin-request-filters" aria-label="Filtrar solicitudes">
          {solicitudFilters.map((filter) => (
            <button
              aria-pressed={activeFilter === filter.id}
              className={activeFilter === filter.id ? 'admin-request-filter active' : 'admin-request-filter'}
              key={filter.id}
              onClick={() => {
                setActiveFilter(filter.id);
                setExpandedSolicitudId(null);
              }}
              type="button"
            >
              {filter.label} <span>{loading ? '—' : filterCounts[filter.id]}</span>
            </button>
          ))}
        </nav>
        <label className="admin-request-search">
          Buscar solicitud
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Nombre, documento, correo o radicado"
          />
        </label>
        {loading ? <div className="admin-request-empty" role="status">Cargando solicitudes…</div> : (
        <div className="request-list admin-request-list">
          {visibleSolicitudes.length === 0 && (
            <div className="admin-request-empty">
              <span aria-hidden="true">✓</span>
              <strong>{normalizedSearch ? 'No encontramos resultados' : activeFilter === 'pendientes' ? 'Todo al día' : 'No hay registros en esta sección'}</strong>
              <p>
                {normalizedSearch
                  ? 'Prueba con otro nombre, documento, correo o radicado.'
                  : activeFilter === 'pendientes'
                    ? 'Aún no hay solicitudes pendientes por revisar.'
                    : activeFilter === 'aprobadas'
                      ? 'Las solicitudes aparecerán aquí cuando sean aprobadas.'
                      : activeFilter === 'en_revision'
                        ? 'No hay solicitudes en revisión en este momento.'
                        : 'Las solicitudes rechazadas o canceladas aparecerán aquí.'}
              </p>
            </div>
          )}
          {visibleSolicitudes.map((solicitud) => {
            const isExpanded = expandedSolicitudId === solicitud.id;
            const detailsId = `solicitud-info-${solicitud.id}`;
            return (
              <article className="card request-card admin-request-card" key={solicitud.id}>
                <div className="admin-request-card-heading">
                  <div>
                    <span className="admin-request-radicado">RADICADO · {solicitud.radicado}</span>
                    <h3>{solicitud.nombres} {solicitud.apellidos}</h3>
                  </div>
                  <div className="admin-request-card-tools">
                    <span className={`status status-${solicitud.estado}`}>{estadoLabels[solicitud.estado]}</span>
                    <button
                      aria-controls={detailsId}
                      aria-expanded={isExpanded}
                      aria-label={`${isExpanded ? 'Ocultar' : 'Ver'} información de ${solicitud.nombres} ${solicitud.apellidos}`}
                      className="admin-request-info-toggle"
                      onClick={() => setExpandedSolicitudId(isExpanded ? null : solicitud.id)}
                      type="button"
                    >
                      {isExpanded ? 'Ocultar información' : 'Ver información'}
                    </button>
                  </div>
                </div>
                <div className="admin-request-expanded" hidden={!isExpanded} id={detailsId}>
                  <dl className="admin-request-details">
                    <div><dt>Documento</dt><dd>{solicitud.numeroDocumento}</dd></div>
                    <div><dt>Correo</dt><dd>{solicitud.correo}</dd></div>
                    <div><dt>Teléfono</dt><dd>{solicitud.telefono}</dd></div>
                    <div><dt>Programa académico</dt><dd>{solicitud.programaAcademico}</dd></div>
                    <div><dt>Universidad</dt><dd>{solicitud.universidad}</dd></div>
                  </dl>
                  <div className="request-actions admin-request-actions">
                    {solicitud.estado === 'pendiente' && <button className="primary-button" disabled={updatingId === solicitud.id} onClick={() => void changeStatus(solicitud, 'en_revision')}>{updatingId === solicitud.id ? 'Guardando…' : 'Iniciar revisión'}</button>}
                    {solicitud.estado === 'en_revision' && <>
                      <button className="primary-button" disabled={updatingId === solicitud.id} onClick={() => void changeStatus(solicitud, 'aprobada')}>{updatingId === solicitud.id ? 'Guardando…' : 'Aprobar solicitud'}</button>
                      <button className="secondary-button" disabled={updatingId === solicitud.id} onClick={() => void changeStatus(solicitud, 'rechazada')}>Rechazar</button>
                    </>}
                    {!['pendiente', 'en_revision'].includes(solicitud.estado) && <span className="admin-request-finished">Proceso actualizado</span>}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
        )}
      </section>
    </main>
  );
}
