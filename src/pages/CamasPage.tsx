import { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import { createAsignacion, getCamas } from '../api/client';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorAlert } from '../components/ui/ErrorAlert';
import { Spinner } from '../components/ui/Spinner';
import { useAuth } from '../auth/useAuth';
import type { Asignacion, Cama, CamaEstado, UserRole } from '../types';

type PisoFilter = 'todos' | '1' | '2' | '3';

const stateLabels: Record<CamaEstado, string> = {
  disponible: 'Disponible',
  ocupada: 'Ocupada',
  bloqueada: 'Bloqueada',
};
const assignmentRoles: UserRole[] = ['ADMIN_SISTEMA', 'COORDINACION_BIENESTAR', 'ADMIN_FUNDACION'];

function normalizeState(value: string): CamaEstado {
  const normalized = value.toLowerCase().replace(/[\s-]/g, '_');
  if (normalized === 'ocupada' || normalized === 'bloqueada') return normalized;
  return 'disponible';
}

function getApiError(error: unknown) {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message;
    if (Array.isArray(message)) return message.join('. ');
    if (typeof message === 'string') return message;
  }
  return 'No fue posible consultar el estado de las camas. Inténtalo nuevamente.';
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [studentId, setStudentId] = useState('');
  const [selectedBedId, setSelectedBedId] = useState('');
  const [pendingAssignment, setPendingAssignment] = useState<{ studentId: string; bed: Cama } | null>(null);
  const [assignment, setAssignment] = useState<Asignacion | null>(null);
  const [assignmentLoading, setAssignmentLoading] = useState(false);

  const loadCamas = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const data = await getCamas();
      setCamas(data.map((cama) => ({ ...cama, estado: normalizeState(cama.estado) })));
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
    () => selectedFloor === 'todos' ? camas : camas.filter((cama) => String(cama.piso) === selectedFloor),
    [camas, selectedFloor],
  );
  const availableCamas = useMemo(() => camas.filter((cama) => cama.estado === 'disponible'), [camas]);
  const { user } = useAuth();
  const canAssign = user?.roles.some((role) => assignmentRoles.includes(role)) ?? false;
  const floors = useMemo(() => [1, 2, 3].map((piso) => ({
    piso,
    rooms: groupByRoom(filteredCamas.filter((cama) => cama.piso === piso)),
  })).filter(({ rooms }) => Object.keys(rooms).length > 0), [filteredCamas]);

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

  return (
    <main className="app-shell">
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

      <section className="hero beds-hero">
        <p className="eyebrow">Disponibilidad</p>
        <h2>Consulta el estado de cada cama</h2>
        <p>Visualiza rápidamente las camas disponibles, ocupadas y bloqueadas por piso y habitación.</p>
      </section>

      <section className="board-toolbar" aria-label="Filtros del tablero">
        <div>
          <label htmlFor="floor-filter">Filtrar por piso</label>
          <select id="floor-filter" value={selectedFloor} onChange={(event) => setSelectedFloor(event.target.value as PisoFilter)}>
            <option value="todos">Todos los pisos</option>
            <option value="1">Piso 1</option>
            <option value="2">Piso 2</option>
            <option value="3">Piso 3</option>
          </select>
        </div>
        <div className="toolbar-right">
          <div className="legend" aria-label="Leyenda de estados">
            {(Object.keys(stateLabels) as CamaEstado[]).map((state) => <span key={state}><i className={`bed-dot ${state}`} />{stateLabels[state]}</span>)}
          </div>
          <button className="secondary-button" disabled={loading} onClick={() => void loadCamas()}>{loading ? 'Actualizando...' : 'Actualizar'}</button>
        </div>
      </section>

      {lastUpdated && !loading && <p className="updated-at">Última actualización: {lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>}
      {error && <div className="alert error" role="alert">{error}</div>}
      {loadError && <ErrorAlert message={loadError} onRetry={() => void loadCamas()} retrying={loading} />}
      {canAssign ? (
        <section className="assignment-card">
          <div className="section-heading">
            <div><p className="eyebrow">Gestión autorizada</p><h3>Asignar una cama</h3></div>
          </div>
          <form className="assignment-form" onSubmit={requestAssignment}>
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
        <section className="floor-section" key={piso}>
          <div className="floor-heading"><h3>Piso {piso}</h3><span>{Object.keys(rooms).length} habitaciones</span></div>
          <div className="rooms-grid">
            {Object.entries(rooms).map(([room, roomBeds]) => (
              <article className="room-card" key={room}>
                <h4>Habitación {room}</h4>
                <div className="beds-grid">
                  {roomBeds.map((cama) => (
                    <div className={`bed-card ${cama.estado}`} key={cama.id}>
                      <span className="bed-number">Cama {cama.numero}</span>
                      <strong>{stateLabels[cama.estado]}</strong>
                      {cama.estado === 'bloqueada' && cama.motivoBloqueo && <span className="block-reason">Motivo: {cama.motivoBloqueo}</span>}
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
    </main>
  );
}