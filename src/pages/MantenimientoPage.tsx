import { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { getTicketsMantenimiento, updateTicketMantenimiento } from '../api/client';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorAlert } from '../components/ui/ErrorAlert';
import { Spinner } from '../components/ui/Spinner';
import type { EstadoTicketMantenimiento, TicketMantenimiento } from '../types/mantenimiento';

type StatusFilter = 'todos' | EstadoTicketMantenimiento;

const statusLabels: Record<EstadoTicketMantenimiento, string> = {
  pendiente: 'Pendiente',
  en_proceso: 'En Proceso',
  solucionado: 'Resuelto',
};

function normalizeStatus(value: string): EstadoTicketMantenimiento {
  const normalized = value.toLowerCase().replace(/[\s-]/g, '_');
  if (normalized === 'en_proceso') return 'en_proceso';
  if (normalized === 'solucionado' || normalized === 'resuelto') return 'solucionado';
  return 'pendiente';
}

function getErrorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message;
    if (Array.isArray(message)) return message.join('. ');
    if (typeof message === 'string') return message;
  }
  return 'No fue posible completar la solicitud. Inténtalo nuevamente.';
}

function ticketKey(ticket: TicketMantenimiento) {
  return String(ticket.id);
}

export function MantenimientoPage() {
  const [tickets, setTickets] = useState<TicketMantenimiento[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('todos');
  const [priorityFilter, setPriorityFilter] = useState('todos');
  const [searchTerm, setSearchTerm] = useState('');
  const [draftStatuses, setDraftStatuses] = useState<Record<string, EstadoTicketMantenimiento>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [updatingTicketId, setUpdatingTicketId] = useState<string | null>(null);

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      setTickets(await getTicketsMantenimiento());
    } catch (error) {
      setLoadError(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTickets();
  }, [loadTickets]);

  const priorities = useMemo(
    () => [...new Set(tickets.map((ticket) => ticket.prioridad).filter(Boolean))].sort(),
    [tickets],
  );
  const filteredTickets = useMemo(
    () => tickets.filter((ticket) => (
      (statusFilter === 'todos' || normalizeStatus(ticket.estado) === statusFilter)
      && (priorityFilter === 'todos' || ticket.prioridad.toLowerCase() === priorityFilter.toLowerCase())
      && (!searchTerm.trim() || `${ticket.id} ${ticket.ubicacion} ${ticket.descripcion}`.toLocaleLowerCase('es').includes(searchTerm.trim().toLocaleLowerCase('es')))
    )),
    [priorityFilter, searchTerm, statusFilter, tickets],
  );
  const hasFilters = statusFilter !== 'todos' || priorityFilter !== 'todos' || searchTerm.trim().length > 0;

  function clearFilters() {
    setStatusFilter('todos');
    setPriorityFilter('todos');
    setSearchTerm('');
  }

  async function saveStatus(ticket: TicketMantenimiento) {
    const id = ticketKey(ticket);
    const nextStatus = draftStatuses[id] ?? normalizeStatus(ticket.estado);
    if (nextStatus === normalizeStatus(ticket.estado)) return;

    setActionError('');
    setSuccessMessage('');
    setUpdatingTicketId(id);
    try {
      const updated = await updateTicketMantenimiento(id, nextStatus);
      setTickets((current) => current.map((item) => (
        ticketKey(item) === id
          ? { ...item, estado: updated.estado || nextStatus }
          : item
      )));
      setDraftStatuses((current) => {
        const next = { ...current };
        delete next[id];
        return next;
      });
      setSuccessMessage(`Ticket #${id} actualizado a ${statusLabels[nextStatus]}.`);
    } catch (error) {
      setActionError(getErrorMessage(error));
      setDraftStatuses((current) => {
        const next = { ...current };
        delete next[id];
        return next;
      });
    } finally {
      setUpdatingTicketId(null);
    }
  }

  return (
    <main className="app-shell maintenance-page">
      <header className="topbar">
        <div>
          <p className="eyebrow">Casa Estudiantil San Martín</p>
          <h1>Tickets de mantenimiento</h1>
        </div>
      </header>
      <section className="hero">
        <p className="eyebrow">Atención de novedades</p>
        <h2>Bandeja de mantenimiento</h2>
        <p>Consulta las solicitudes y actualiza su estado durante el proceso de atención.</p>
      </section>

      <section className="board-toolbar maintenance-filters" aria-label="Filtros de tickets">
        <label>
          Filtrar por estado
          <select onChange={(event) => setStatusFilter(event.target.value as StatusFilter)} value={statusFilter}>
            <option value="todos">Todos los estados</option>
            {Object.entries(statusLabels).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </label>
        <label>
          Filtrar por prioridad
          <select onChange={(event) => setPriorityFilter(event.target.value)} value={priorityFilter}>
            <option value="todos">Todas las prioridades</option>
            {priorities.map((priority) => (
              <option key={priority} value={priority}>{priority}</option>
            ))}
          </select>
        </label>
        <label>
          Buscar ticket
          <input onChange={(event) => setSearchTerm(event.target.value)} placeholder="ID, ubicación o descripción" value={searchTerm} />
        </label>
        <div className="maintenance-filter-actions">
          {hasFilters && <button className="link-button" onClick={clearFilters} type="button">Limpiar filtros</button>}
          <button className="secondary-button" disabled={loading} onClick={() => void loadTickets()} type="button">
            {loading ? 'Actualizando...' : 'Actualizar'}
          </button>
        </div>
      </section>

      {!loading && !loadError && <p className="admin-result-count" aria-live="polite">{filteredTickets.length} {filteredTickets.length === 1 ? 'ticket visible' : 'tickets visibles'}</p>}
      {actionError && <ErrorAlert message={actionError} />}
      {successMessage && <p className="maintenance-success" role="status">{successMessage}</p>}
      {loading && <Spinner label="Cargando tickets de mantenimiento..." />}
      {loadError && <ErrorAlert message={loadError} onRetry={() => void loadTickets()} retrying={loading} />}
      {!loading && !loadError && filteredTickets.length === 0 && (
        <EmptyState
          title={tickets.length === 0 ? 'No hay tickets registrados' : 'Sin tickets con esos filtros'}
          description={tickets.length === 0 ? 'Las solicitudes de mantenimiento aparecerán aquí.' : 'Prueba con otro estado o prioridad.'}
        />
      )}
      {!loading && !loadError && filteredTickets.length > 0 && (
        <div className="table-wrap maintenance-table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Ubicación</th>
                <th>Descripción</th>
                <th>Prioridad</th>
                <th>Estado actual</th>
                <th>Actualizar estado</th>
              </tr>
            </thead>
            <tbody>
              {filteredTickets.map((ticket) => {
                const id = ticketKey(ticket);
                const currentStatus = normalizeStatus(ticket.estado);
                const selectedStatus = draftStatuses[id] ?? currentStatus;
                const updating = updatingTicketId === id;
                return (
                  <tr key={id}>
                    <td>#{id}</td>
                    <td>{ticket.ubicacion}</td>
                    <td>{ticket.descripcion}</td>
                    <td>{ticket.prioridad}</td>
                    <td><span className={`status maintenance-status-${currentStatus}`}>{statusLabels[currentStatus]}</span></td>
                    <td className="maintenance-update-cell">
                      <select
                        aria-label={`Nuevo estado para ticket ${id}`}
                        disabled={updating}
                        onChange={(event) => setDraftStatuses((current) => ({
                          ...current,
                          [id]: event.target.value as EstadoTicketMantenimiento,
                        }))}
                        value={selectedStatus}
                      >
                        {Object.entries(statusLabels).map(([value, label]) => (
                          <option key={value} value={value}>{label}</option>
                        ))}
                      </select>
                      <button
                        className="primary-button"
                        disabled={updating || selectedStatus === currentStatus}
                        onClick={() => void saveStatus(ticket)}
                        type="button"
                      >
                        {updating ? 'Guardando...' : 'Guardar'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
