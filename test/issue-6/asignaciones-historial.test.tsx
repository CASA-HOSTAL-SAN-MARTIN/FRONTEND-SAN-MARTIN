import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getCamas, getHistorialCama } from '../../src/api/client';
import { CamasPage } from '../../src/pages/CamasPage';

vi.mock('../../src/api/client', () => ({
  createAsignacion: vi.fn(),
  getCamas: vi.fn(),
  getHistorialCama: vi.fn(),
}));

vi.mock('../../src/auth/useAuth', () => ({
  useAuth: () => ({ user: null, isAuthenticated: false, login: vi.fn(), logout: vi.fn() }),
}));

const camas = [
  { id: 'bed-1', piso: 1, habitacion: '101', numero: 'A', estado: 'ocupada' as const },
  { id: 'bed-2', piso: 1, habitacion: '101', numero: 'B', estado: 'disponible' as const },
];

function renderPage() {
  return render(<MemoryRouter><CamasPage /></MemoryRouter>);
}

describe('Historial de asignaciones por cama (Issue 6)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCamas).mockResolvedValue(camas);
    vi.mocked(getHistorialCama).mockResolvedValue([]);
  });

  it('consulta el historial ordenado y distingue la asignación activa', async () => {
    vi.mocked(getHistorialCama).mockResolvedValue([
      {
        id: 'assignment-old',
        estudianteId: 'student-old',
        camaId: 'bed-1',
        fechaAsignacion: '2024-01-01T10:00:00Z',
        fechaFinalizacion: '2024-12-01T10:00:00Z',
      },
      {
        id: 'assignment-current',
        estudianteId: 'student-current',
        camaId: 'bed-1',
        fechaAsignacion: '2025-01-01T10:00:00Z',
        fechaFinalizacion: null,
      },
    ]);
    renderPage();
    await screen.findByText('Habitación 101');

    fireEvent.click(screen.getAllByRole('button', { name: 'Ver historial' })[0]);

    expect(await screen.findByRole('dialog')).toHaveTextContent('Historial');
    expect(getHistorialCama).toHaveBeenCalledWith('bed-1');
    const rows = screen.getAllByRole('row');
    expect(rows[1]).toHaveTextContent('student-current');
    expect(rows[1]).toHaveTextContent('Activa');
    expect(rows[2]).toHaveTextContent('student-old');
    expect(rows[2]).toHaveTextContent('Anterior');
  });

  it('presenta estado vacío y error del historial', async () => {
    renderPage();
    await screen.findByText('Habitación 101');
    fireEvent.click(screen.getAllByRole('button', { name: 'Ver historial' })[0]);
    expect(await screen.findByText('Sin historial de asignaciones')).toBeInTheDocument();

    vi.mocked(getHistorialCama).mockRejectedValueOnce(new Error('API unavailable'));
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    fireEvent.click(screen.getAllByRole('button', { name: 'Ver historial' })[0]);
    expect(await screen.findByRole('alert')).toHaveTextContent('No fue posible consultar el historial');
  });
});
