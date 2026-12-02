import { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import { createAsignacion, getCamas, getHistorialCama } from '../api/client';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorAlert } from '../components/ui/ErrorAlert';
import { Spinner } from '../components/ui/Spinner';
import { useAuth } from '../auth/useAuth';
import type { Asignacion, Cama, CamaEstado, HistorialAsignacion, UserRole } from '../types';

type PisoFilter = 'todos' | '1' | '2' | '3';
type EstadoFilter = 'todos' | CamaEstado;

const stateLabels: Record<CamaEstado, string> = {
  disponible: 'Disponible',
  ocupada: 'Ocupada',
  bloqueada: 'Bloqueada',
};
const assignmentRoles: UserRole[] = ['ADMIN_SISTEMA', 'COORDINACION_BIENESTAR', 'ADMIN_FUNDACION'];

function getApiError(error: unknown, fallback = 'No fue posible consultar el estado de las camas. Inténtalo nuevamente.') {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message;
    if (Array.isArray(message)) return message.join('. ');
    if (typeof message === 'string') return message;
  }
  return error instanceof Error ? `${fallback} ${error.message}` : fallback;
}

function formatAssignmentDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('es-CO');
}

function groupByRoom(camas: Cama[]) {
  return camas.reduce<Record<string, Cama[]>>((rooms, cama) => {
    const room = rooms[cama.habitacion] ?? [];
    room.push(cama);
    rooms[cama.habitacion] = room;
    return rooms;
  }, {});
}

export function CamasPage() {
  const [camas, setCamas] = useState<Cama[]>([]);
  const [selectedFloor, setSelectedFloor] = useState<PisoFilter>('todos');
  const [selectedState, setSelectedState] = useState<EstadoFilter>('todos');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [studentId, setStudentId] = useState('');
  const [selectedBedId, setSelectedBedId] = useState('');
  const [pendingAssignment, setPendingAssignment] = useState<{ studentId: string; bed: Cama } | null>(null);
  const [assignment, setAssignment] = useState<Asignacion | null>(null);
  const [assignmentLoading, setAssignmentLoading] = useState(false);
  const [historyBed, setHistoryBed] = useState<Cama | null>(null);
  const [history, setHistory] = useState<HistorialAsignacion[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');

  const loadCamas = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const data = await getCamas();
      setCamas(data);
      setLastUpdated(new Date());
    } catch (requestError) {
      setLoadError(getApiError(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCamas();
  }, [loadCamas]);

  const filteredCamas = useMemo(
    () => camas.filter((cama) => {
      if (selectedFloor !== 'todos' && String(cama.piso) !== selectedFloor) return false;
      if (selectedState !== 'todos' && cama.estado !== selectedState) return false;
      const query = searchTerm.trim().toLocaleLowerCase('es');
      return !query || `${cama.habitacion} ${cama.numero} ${cama.id}`.toLocaleLowerCase('es').includes(query);
    }),
    [camas, searchTerm, selectedFloor, selectedState],
  );
  const availableCamas = useMemo(() => camas.filter((cama) => cama.estado === 'disponible'), [camas]);
  const occupiedCamas = useMemo(() => camas.filter((cama) => cama.estado === 'ocupada'), [camas]);
  const blockedCamas = useMemo(() => camas.filter((cama) => cama.estado === 'bloqueada'), [camas]);
  const { user } = useAuth();
  const canAssign = user?.roles.some((role) => assignmentRoles.includes(role)) ?? false;
  const floors = useMemo(() => [1, 2, 3].map((piso) => ({
    piso,
    rooms: groupByRoom(filteredCamas.filter((cama) => cama.piso === piso)),
  })).filter(({ rooms }) => Object.keys(rooms).length > 0), [filteredCamas]);
  const hasFilters = selectedFloor !== 'todos' || selectedState !== 'todos' || searchTerm.trim().length > 0;

  function clearFilters() {
    setSelectedFloor('todos');
    setSelectedState('todos');
    setSearchTerm('');
  }

  function requestAssignment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setAssignment(null);
    const bed = availableCamas.find((cama) => cama.id === selectedBedId);
    if (bed && studentId.trim()) setPendingAssignment({ studentId: studentId.trim(), bed });
  }

  async function confirmAssignment() {
    if (!pendingAssignment) return;
    setAssignmentLoading(true);
    setError('');
    try {
      const created = await createAsignacion({
        estudianteId: pendingAssignment.studentId,
        camaId: pendingAssignment.bed.id,
      });
      setAssignment(created);
      setCamas((current) => current.map((cama) => cama.id === pendingAssignment.bed.id ? { ...cama, estado: 'ocupada' } : cama));
      setPendingAssignment(null);
      setStudentId('');
      setSelectedBedId('');
    } catch (requestError) {
      setPendingAssignment(null);
      setError(getApiError(requestError));
    } finally {
      setAssignmentLoading(false);
    }
  }

  async function openBedHistory(bed: Cama) {
    setHistoryBed(bed);
    setHistory([]);
    setHistoryError('');
    setHistoryLoading(true);
    try {
      const data = await getHistorialCama(bed.id);
      setHistory([...data].sort(
        (a, b) => new Date(b.fechaAsignacion).getTime() - new Date(a.fechaAsignacion).getTime(),
      ));
    } catch (requestError) {
      setHistoryError(getApiError(requestError, 'No fue posible consultar el historial. Inténtalo nuevamente.'));
    } finally {
      setHistoryLoading(false);
    }
  }

  return (
    <main className="app-shell beds-page">
      <header className="topbar">
        <div>
          <p className="eyebrow">Casa Estudiantil San Martín</p>
          <h1>Estado de camas</h1>
        </div>
        <div className="header-actions">
          <Link className="header-link" to="/">Solicitudes</Link>
          <Link className="header-link" to="/contratos">Contratos</Link>
          <Link className="header-link" to="/pagos">Pagos</Link>
          <Link className="header-link" to="/estado-cuenta">Estado de Cuenta</Link>
          <span className="header-mark">CS</span>
        </div>
      </header>

      <section className="admin-requests-hero beds-page-hero">
        <div>
          <p className="admin-requests-kicker"><span aria-hidden="true" /> DISPONIBILIDAD</p>
          <h2>Consulta el estado de cada cama</h2>
          <p>Encuentra habitaciones disponibles y revisa la ocupación de cada piso desde un solo lugar.</p>
        </div>
        <aside className="admin-requests-total beds-hero-summary" aria-label="Resumen de camas">
          <span>Inventario general</span>
          <strong>{loading ? '—' : `${camas.length} camas`}</strong>
          <small>
            {loading
              ? 'Actualizando disponibilidad'
              : `${availableCamas.length} disponibles · ${occupiedCamas.length} ocupadas · ${blockedCamas.length} bloqueadas`}
          </small>
        </aside>
      </section>

      <section className="board-toolbar beds-toolbar" aria-label="Filtros del tablero">
        <div className="beds-toolbar-filter">
          <label htmlFor="floor-filter">Filtrar por piso</label>
          <select id="floor-filter" value={selectedFloor} onChange={(event) => setSelectedFloor(event.target.value as PisoFilter)}>
            <option value="todos">Todos los pisos</option>
            <option value="1">Piso 1</option>
            <option value="2">Piso 2</option>
            <option value="3">Piso 3</option>
          </select>
        </div>
        <div className="beds-toolbar-filter">
          <label htmlFor="bed-state-filter">Filtrar por estado</label>
          <select id="bed-state-filter" value={selectedState} onChange={(event) => setSelectedState(event.target.value as EstadoFilter)}>
            <option value="todos">Todos los estados</option>
            {(Object.keys(stateLabels) as CamaEstado[]).map((state) => (
              <option key={state} value={state}>{stateLabels[state]}</option>
            ))}
          </select>
        </div>
        <label className="bed-search" htmlFor="bed-search">Buscar habitación o cama
          <input id="bed-search" onChange={(event) => setSearchTerm(event.target.value)} placeholder="Ej. 101 o cama A" value={searchTerm} />
        </label>
        <div className="toolbar-right beds-toolbar-actions">
          <div className="legend" aria-label="Leyenda de estados">
            {(Object.keys(stateLabels) as CamaEstado[]).map((state) => <span key={state}><i className={`bed-dot ${state}`} />{stateLabels[state]}</span>)}
          </div>
          {hasFilters && <button className="secondary-button" onClick={clearFilters} type="button">Limpiar filtros</button>}
          <button className="secondary-button beds-refresh-button" disabled={loading} onClick={() => void loadCamas()} type="button">{loading ? 'Actualizando...' : 'Actualizar'}</button>
        </div>
      </section>

      <div className="beds-board-meta">
        {!loading && !loadError && <p className="admin-result-count" aria-live="polite">{filteredCamas.length} {filteredCamas.length === 1 ? 'cama visible' : 'camas visibles'}</p>}
        {lastUpdated && !loading && <p className="updated-at">Última actualización: {lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>}
      </div>
      {error && <div className="alert error" role="alert">{error}</div>}
      {loadError && <ErrorAlert message={loadError} onRetry={() => void loadCamas()} retrying={loading} />}
      {canAssign ? (
        <section className="assignment-card beds-assignment-card">
          <div className="section-heading">
            <div>
              <p className="eyebrow">GESTIÓN AUTORIZADA</p>
              <h3>Asignar una cama</h3>
              <p className="beds-assignment-intro">Vincula un estudiante con una cama disponible.</p>
            </div>
          </div>
          <form className="assignment-form beds-assignment-form" onSubmit={requestAssignment}>
            <label>Identificador del estudiante *
              <input required value={studentId} onChange={(event) => setStudentId(event.target.value)} placeholder="Ej. estudiante-123" />
            </label>
            <label>Cama disponible *
              <select required value={selectedBedId} onChange={(event) => setSelectedBedId(event.target.value)}>
                <option value="">Selecciona una cama</option>
                {availableCamas.map((cama) => <option key={cama.id} value={cama.id}>Piso {cama.piso} · Hab. {cama.habitacion} · Cama {cama.numero}</option>)}
              </select>
            </label>
            <button className="primary-button" disabled={assignmentLoading || availableCamas.length === 0} type="submit">Iniciar asignación</button>
          </form>
          {assignment && <div className="assignment-success" role="status"><strong>Asignación confirmada</strong><span>Estudiante: {assignment.estudianteId}</span><span>Cama: {assignment.camaId}</span>{assignment.realizadoPor && <span>Realizada por: {assignment.realizadoPor}</span>}</div>}
        </section>
      ) : <div className="locked assignment-locked">La asignación de camas está disponible únicamente para personal autorizado.</div>}
      {loading && <Spinner label="Cargando estado de camas..." />}
      {!loading && !loadError && !error && filteredCamas.length === 0 && <EmptyState title="No hay camas para mostrar" description="Prueba con otro piso o actualiza la información." />}
      {!loading && !loadError && !error && floors.map(({ piso, rooms }) => (
        <section className="floor-section beds-floor-section" key={piso}>
          <div className="floor-heading beds-floor-heading">
            <div>
              <p className="beds-floor-kicker">ALOJAMIENTO</p>
              <h3>Piso {piso}</h3>
            </div>
            <span className="beds-floor-count">{Object.keys(rooms).length} {Object.keys(rooms).length === 1 ? 'habitación' : 'habitaciones'}</span>
          </div>
          <div className="rooms-grid">
            {Object.entries(rooms).map(([room, roomBeds]) => (
              <article className="room-card beds-room-card" key={room}>
                <div className="beds-room-heading">
                  <h4>Habitación {room}</h4>
                  <span>{roomBeds.length} {roomBeds.length === 1 ? 'cama' : 'camas'}</span>
                </div>
                <div className="beds-grid">
                  {roomBeds.map((cama) => (
                    <div className={`bed-card beds-bed-card ${cama.estado}`} key={cama.id}>
                      <span className="bed-number">Cama {cama.numero}</span>
                      <strong>{stateLabels[cama.estado]}</strong>
                      {cama.estado === 'bloqueada' && cama.motivoBloqueo && <span className="block-reason">Motivo: {cama.motivoBloqueo}</span>}
                      <button className="link-button bed-history-button" onClick={() => void openBedHistory(cama)} type="button">
                        Ver historial
                      </button>
                    </div>
                  ))}
                  {pendingAssignment && <div className="modal-backdrop"><section className="confirmation-modal" role="dialog" aria-modal="true" aria-labelledby="assignment-confirmation-title">
                    <p className="eyebrow">Confirmar operación</p>
                    <h3 id="assignment-confirmation-title">¿Confirmar asignación de cama?</h3>
                    <p>Se asignará la cama {pendingAssignment.bed.numero} de la habitación {pendingAssignment.bed.habitacion} al estudiante <strong>{pendingAssignment.studentId}</strong>.</p>
                    <div className="modal-actions"><button className="secondary-button" disabled={assignmentLoading} onClick={() => setPendingAssignment(null)}>Cancelar</button><button className="primary-button" disabled={assignmentLoading} onClick={() => void confirmAssignment()}>{assignmentLoading ? 'Confirmando...' : 'Confirmar asignación'}</button></div>
                  </section></div>}
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}
      {historyBed && (
        <div className="modal-backdrop">
          <section
            className="confirmation-modal history-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="bed-history-title"
          >
            <div className="section-heading">
              <div>
                <p className="eyebrow">Asignaciones</p>
                <h3 id="bed-history-title">
                  Historial · Habitación {historyBed.habitacion} · Cama {historyBed.numero}
                </h3>
              </div>
              <button
                className="secondary-button"
                onClick={() => setHistoryBed(null)}
                type="button"
              >
                Cerrar
              </button>
            </div>
            {historyLoading && <Spinner label="Cargando historial de asignaciones..." />}
            {historyError && <ErrorAlert message={historyError} />}
            {!historyLoading && !historyError && history.length === 0 && (
              <EmptyState
                title="Sin historial de asignaciones"
                description="Esta cama todavía no tiene asignaciones registradas."
              />
            )}
            {!historyLoading && !historyError && history.length > 0 && (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Estudiante</th>
                      <th>Fecha de asignación</th>
                      <th>Fecha de finalización</th>
                      <th>Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((item) => (
                      <tr key={item.id}>
                        <td>{item.estudianteId}</td>
                        <td>{formatAssignmentDate(item.fechaAsignacion)}</td>
                        <td>{item.fechaFinalizacion ? formatAssignmentDate(item.fechaFinalizacion) : '—'}</td>
                        <td>
                          <span className={`status history-status ${item.fechaFinalizacion ? 'history-status-previous' : 'history-status-active'}`}>
                            {item.fechaFinalizacion ? 'Anterior' : 'Activa'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
}