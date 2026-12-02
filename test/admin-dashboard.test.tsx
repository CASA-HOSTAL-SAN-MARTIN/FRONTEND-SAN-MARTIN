import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getCamas, getContratos, getListaEspera, getSolicitudes } from '../src/api/client';
import { useAuth } from '../src/auth/useAuth';
import { defaultPathForRole } from '../src/auth/roleAccess';
import { HomePage } from '../src/pages/HomePage';
import { RoleDashboard } from '../src/pages/RoleDashboard';

vi.mock('../src/api/client', () => ({
  getCamas: vi.fn(),
  getContratos: vi.fn(),
  getListaEspera: vi.fn(),
  getSolicitudes: vi.fn(),
}));

vi.mock('../src/auth/useAuth', () => ({
  useAuth: vi.fn(),
}));

describe('Dashboard administrativo', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuth).mockReturnValue({
      user: { nombreCompleto: 'Ana López', roles: ['ADMIN_SISTEMA'] },
    } as unknown as ReturnType<typeof useAuth>);
    vi.mocked(getCamas).mockResolvedValue([
      { id: '1', piso: 1, habitacion: '101', numero: '1', estado: 'ocupada' },
      { id: '2', piso: 1, habitacion: '101', numero: '2', estado: 'disponible' },
      { id: '3', piso: 1, habitacion: '102', numero: '1', estado: 'bloqueada' },
    ]);
    vi.mocked(getSolicitudes).mockResolvedValue([
      {
        id: 's1',
        nombres: 'Luis',
        apellidos: 'Pérez',
        numeroDocumento: '100',
        correo: 'luis@example.com',
        telefono: '3000000000',
        programaAcademico: 'Ingeniería',
        universidad: 'Universidad',
        radicado: 'SM-2026-001',
        estado: 'pendiente',
        createdAt: '2026-11-30T12:00:00.000Z',
        updatedAt: '2026-11-30T12:00:00.000Z',
      },
    ]);
    vi.mocked(getContratos).mockResolvedValue([]);
    vi.mocked(getListaEspera).mockResolvedValue([]);
  });

  it('envía a los administradores al panel y presenta indicadores reales', async () => {
    expect(defaultPathForRole(['ADMIN_SISTEMA'])).toBe('/panel');

    render(
      <MemoryRouter>
        <RoleDashboard />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: 'Bienvenido, Ana López' })).toBeInTheDocument();
    expect(within(screen.getByText('Camas registradas').closest('article')!).getByText('3')).toBeInTheDocument();
    expect(within(screen.getByText('Camas ocupadas').closest('article')!).getByText('1')).toBeInTheDocument();
    expect(within(screen.getByText('Camas disponibles').closest('article')!).getByText('1')).toBeInTheDocument();
    expect(within(screen.getByText('Solicitudes por revisar').closest('article')!).getByText('1')).toBeInTheDocument();
    expect(screen.getByText('Luis Pérez')).toBeInTheDocument();
  });

  it('no muestra ceros como si fueran datos válidos cuando falla la consulta de camas', async () => {
    vi.mocked(getCamas).mockRejectedValue(new Error('Internal server error'));

    render(
      <MemoryRouter>
        <RoleDashboard />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('Camas: Internal server error');
    expect(within(screen.getByText('Camas registradas').closest('article')!).getByText('—')).toBeInTheDocument();
    expect(within(screen.getByText('Camas ocupadas').closest('article')!).getByText('—')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Ocupación no disponible' })).toBeInTheDocument();
  });

  it('lleva al administrador al panel al entrar por /inicio', async () => {
    render(
      <MemoryRouter initialEntries={['/inicio']}>
        <Routes>
          <Route path="/inicio" element={<HomePage />} />
          <Route path="/panel" element={<p>Dashboard accesible</p>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText('Dashboard accesible')).toBeInTheDocument();
  });
});
