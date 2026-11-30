import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getTicketsMantenimiento, updateTicketMantenimiento } from '../../src/api/client';
import { MantenimientoPage } from '../../src/pages/MantenimientoPage';
import type { TicketMantenimiento } from '../../src/types/mantenimiento';

vi.mock('../../src/api/client', () => ({
  getTicketsMantenimiento: vi.fn(),
  updateTicketMantenimiento: vi.fn(),
}));

const tickets: TicketMantenimiento[] = [
  {
    id: 'T-101',
    ubicacion: 'Habitación 204',
    descripcion: 'La ducha presenta una fuga.',
    prioridad: 'alta',
    estado: 'pendiente',
  },
  {
    id: 'T-102',
    ubicacion: 'Pasillo piso 2',
    descripcion: 'La luminaria no enciende.',
    prioridad: 'baja',
    estado: 'en_proceso',
  },
];

function renderPage() {
  return render(<MemoryRouter><MantenimientoPage /></MemoryRouter>);
}

describe('Bandeja de mantenimiento (Issue 12)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getTicketsMantenimiento).mockResolvedValue(tickets);
    vi.mocked(updateTicketMantenimiento).mockImplementation(async (id, estado) => ({
      ...tickets.find((ticket) => ticket.id === id)!,
      estado,
    }));
  });

  it('muestra tickets y combina filtros de estado y prioridad', async () => {
    renderPage();
    expect(await screen.findByText('Habitación 204')).toBeInTheDocument();
    expect(screen.getByText('Pasillo piso 2')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Filtrar por estado'), { target: { value: 'pendiente' } });
    fireEvent.change(screen.getByLabelText('Filtrar por prioridad'), { target: { value: 'alta' } });

    expect(screen.getByText('Habitación 204')).toBeInTheDocument();
    expect(screen.queryByText('Pasillo piso 2')).not.toBeInTheDocument();
  });

  it('actualiza el estado usando el endpoint de tickets y refleja la respuesta', async () => {
    renderPage();
    await screen.findByText('Habitación 204');
    fireEvent.change(screen.getByLabelText('Nuevo estado para ticket T-101'), {
      target: { value: 'en_proceso' },
    });
    fireEvent.click(screen.getAllByRole('button', { name: 'Guardar' })[0]);

    await waitFor(() => {
      expect(updateTicketMantenimiento).toHaveBeenCalledWith('T-101', 'en_proceso');
    });
    expect(await screen.findByRole('status')).toHaveTextContent('actualizado a En Proceso');
    expect(screen.getAllByText('En Proceso').length).toBeGreaterThan(0);
  });

  it('conserva el estado anterior si la actualización falla', async () => {
    vi.mocked(updateTicketMantenimiento).mockRejectedValueOnce(new Error('API unavailable'));
    renderPage();
    await screen.findByText('Habitación 204');
    fireEvent.change(screen.getByLabelText('Nuevo estado para ticket T-101'), {
      target: { value: 'solucionado' },
    });
    fireEvent.click(screen.getAllByRole('button', { name: 'Guardar' })[0]);

    expect(await screen.findByRole('alert')).toHaveTextContent('No fue posible completar');
    expect(screen.getByLabelText('Nuevo estado para ticket T-101')).toHaveValue('pendiente');
    expect(screen.getByRole('row', { name: /T-101/ })).toHaveTextContent('Pendiente');
  });
});
