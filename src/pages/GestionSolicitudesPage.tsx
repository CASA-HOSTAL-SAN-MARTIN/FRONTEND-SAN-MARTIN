import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { deleteSolicitud, getSolicitudes, retireSolicitud, updateSolicitudEstado } from '../api/client';
import { useAuth } from '../auth/useAuth';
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

function getRequestError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message;
    if (Array.isArray(message)) return message.join('. ');
    if (typeof message === 'string') return message;
    if (!error.response) return 'No fue posible conectar con el servidor.';
  }
  return 'No se pudo procesar la solicitud. Inténtalo nuevamente.';
}

export function GestionSolicitudesPage() {
  const { user } = useAuth();
  const canDeletePermanently = user?.roles.includes('ADMIN_SISTEMA') ?? false;
  const [solicitudes, setSolicitudes] = useState<Solicitud[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [activeFilter, setActiveFilter] = useState<SolicitudFilter>('pendientes');
  const [search, setSearch] = useState('');
  const [expandedSolicitudId, setExpandedSolicitudId] = useState<string | null>(null);
  const [retirementId, setRetirementId] = useState<string | null>(null);
  const [retirementReason, setRetirementReason] = useState('');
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

  async function retireApplication(solicitud: Solicitud) {
    const motivo = retirementReason.trim();
    if (motivo.length < 5) {
      setError('Escribe un motivo de al menos 5 caracteres para dar de baja la solicitud.');
      return;
    }

    setUpdatingId(solicitud.id);
    setError('');
    setNotice('');
    try {
      const updated = await retireSolicitud(solicitud.id, motivo);
      setSolicitudes((current) => current.map((item) => item.id === updated.id ? updated : item));
      setRetirementId(null);
      setRetirementReason('');
      setExpandedSolicitudId(null);
      setNotice(`Solicitud de ${solicitud.nombres} ${solicitud.apellidos} dada de baja. Se conservó su historial.`);
    } catch (requestError) {
      setError(getRequestError(requestError));
    } finally {
      setUpdatingId('');
    }
  }

  async function permanentlyDeleteApplication(solicitud: Solicitud) {
    const confirmed = window.confirm(
      `¿Eliminar permanentemente la solicitud de ${solicitud.nombres} ${solicitud.apellidos}? Esta acción no se puede deshacer. Si existe historial de alojamiento o pagos, el servidor bloqueará la eliminación.`,
    );
    if (!confirmed) return;

    setUpdatingId(solicitud.id);
    setError('');
    setNotice('');
    try {
      await deleteSolicitud(solicitud.id);
      setSolicitudes((current) => current.filter((item) => item.id !== solicitud.id));
      setExpandedSolicitudId(null);
      setNotice('La solicitud y los datos de acceso vinculados se eliminaron permanentemente.');
    } catch (requestError) {
      setError(getRequestError(requestError));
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
                  {solicitud.estado === 'cancelada' && solicitud.motivoCancelacion && (
                    <p className="retirement-record">
                      <strong>Motivo de baja:</strong> {solicitud.motivoCancelacion}
                    </p>
                  )}
                  <div className="request-actions admin-request-actions">
                    {solicitud.estado === 'pendiente' && <button className="primary-button" disabled={updatingId === solicitud.id} onClick={() => void changeStatus(solicitud, 'en_revision')}>{updatingId === solicitud.id ? 'Guardando…' : 'Iniciar revisión'}</button>}
                    {solicitud.estado === 'en_revision' && <>
                      <button className="primary-button" disabled={updatingId === solicitud.id} onClick={() => void changeStatus(solicitud, 'aprobada')}>{updatingId === solicitud.id ? 'Guardando…' : 'Aprobar solicitud'}</button>
                      <button className="secondary-button" disabled={updatingId === solicitud.id} onClick={() => void changeStatus(solicitud, 'rechazada')}>Rechazar</button>
                    </>}
                    {solicitud.estado === 'aprobada' && retirementId !== solicitud.id && (
                      <button
                        className="secondary-button retirement-trigger"
                        disabled={updatingId === solicitud.id}
                        onClick={() => {
                          setRetirementId(solicitud.id);
                          setRetirementReason('');
                        }}
                        type="button"
                      >
                        Dar de baja
                      </button>
                    )}
                    {canDeletePermanently && ['aprobada', 'rechazada', 'cancelada'].includes(solicitud.estado) && (
                      <button
                        aria-label={`Eliminar permanentemente solicitud de ${solicitud.nombres} ${solicitud.apellidos}`}
                        className="retirement-trigger"
                        disabled={updatingId === solicitud.id}
                        onClick={() => void permanentlyDeleteApplication(solicitud)}
                        type="button"
                      >
                        {updatingId === solicitud.id ? 'Eliminando…' : 'Eliminar permanentemente'}
                      </button>
                    )}
                    {!['pendiente', 'en_revision'].includes(solicitud.estado) && <span className="admin-request-finished">Proceso actualizado</span>}
                  </div>
                  {retirementId === solicitud.id && (
                    <form
                      className="retirement-form"
                      onSubmit={(event) => {
                        event.preventDefault();
                        void retireApplication(solicitud);
                      }}
                    >
                      <p>Se conservará el registro. Si ya tiene habitación asignada, primero debe registrarse su salida.</p>
                      <label htmlFor={`solicitud-baja-${solicitud.id}`}>Motivo de la baja *</label>
                      <textarea
                        id={`solicitud-baja-${solicitud.id}`}
                        maxLength={500}
                        minLength={5}
                        onChange={(event) => setRetirementReason(event.target.value)}
                        required
                        rows={3}
                        value={retirementReason}
                      />
                      <div className="retirement-form-actions">
                        <button className="retirement-trigger" disabled={updatingId === solicitud.id} type="submit">
                          {updatingId === solicitud.id ? 'Procesando…' : 'Confirmar baja'}
                        </button>
                        <button
                          className="secondary-button"
                          disabled={updatingId === solicitud.id}
                          onClick={() => setRetirementId(null)}
                          type="button"
                        >
                          Cancelar
                        </button>
                      </div>
                    </form>
                  )}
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
