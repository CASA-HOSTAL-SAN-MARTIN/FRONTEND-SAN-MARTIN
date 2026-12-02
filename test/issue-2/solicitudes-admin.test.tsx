import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getSolicitudes, retireSolicitud } from '../../src/api/client';
import { GestionSolicitudesPage } from '../../src/pages/GestionSolicitudesPage';
import type { Solicitud } from '../../src/types';

vi.mock('../../src/api/client', () => ({
  getSolicitudes: vi.fn(),
  retireSolicitud: vi.fn(),
  updateSolicitudEstado: vi.fn(),
}));

const pendingRequest: Solicitud = {
  id: 'a7d6c3e1-2db0-4dc5-9cc3-123456789abc',
  radicado: 'SM-2026-PENDIENTE',
  nombres: 'Ana',
  apellidos: 'Pendiente',
  numeroDocumento: '100001',
  correo: 'ana@example.com',
  telefono: '3000000001',
  programaAcademico: 'Ingeniería',
  universidad: 'Universidad del Otún',
  estado: 'pendiente',
  createdAt: '2026-01-01T10:00:00.000Z',
  updatedAt: '2026-01-01T10:00:00.000Z',
};

const approvedRequest: Solicitud = {
  ...pendingRequest,
  id: 'b6f2e7fb-1d9a-4d7d-9bc5-1a15e72f21cb',
  radicado: 'SM-2026-APROBADA',
  nombres: 'Carlos',
  apellidos: 'Aprobado',
  numeroDocumento: '100002',
  correo: 'carlos@example.com',
  estado: 'aprobada',
};

describe('GestionSolicitudesPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getSolicitudes).mockResolvedValue([pendingRequest, approvedRequest]);
    vi.mocked(retireSolicitud).mockResolvedValue({
      ...approvedRequest,
      estado: 'cancelada',
      motivoCancelacion: 'La persona desistió del proceso.',
    });
  });

  it('mantiene aprobadas fuera de la bandeja pendiente y las muestra en su filtro', async () => {
    render(<GestionSolicitudesPage />);

    expect(await screen.findByRole('heading', { name: 'Ana Pendiente' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Carlos Aprobado' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Aprobadas/ }));

    expect(await screen.findByRole('heading', { name: 'Carlos Aprobado' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Ana Pendiente' })).not.toBeInTheDocument();
  });

  it('filtra solicitudes por radicado en la sección seleccionada', async () => {
    render(<GestionSolicitudesPage />);

    await screen.findByRole('heading', { name: 'Ana Pendiente' });
    fireEvent.change(screen.getByLabelText('Buscar solicitud'), {
      target: { value: 'SM-2026-PENDIENTE' },
    });

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Ana Pendiente' })).toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: 'Carlos Aprobado' })).not.toBeInTheDocument();
    });
  });

  it('mantiene cada solicitud compacta y despliega los datos al pulsar información', async () => {
    render(<GestionSolicitudesPage />);

    await screen.findByRole('heading', { name: 'Ana Pendiente' });
    expect(screen.getByText('ana@example.com')).not.toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Ver información de Ana Pendiente' }));
    expect(screen.getByText('ana@example.com')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Ocultar información de Ana Pendiente' }));
    expect(screen.getByText('ana@example.com')).not.toBeVisible();
  });

  it('lets an administrator retire an approved request with a recorded reason', async () => {
    render(<GestionSolicitudesPage />);
    fireEvent.click(await screen.findByRole('button', { name: /Aprobadas/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Ver información de Carlos Aprobado' }));
    fireEvent.click(screen.getByRole('button', { name: 'Dar de baja' }));
    fireEvent.change(screen.getByLabelText('Motivo de la baja *'), {
      target: { value: 'La persona desistió del proceso.' },
    });
    fireEvent.submit(screen.getByRole('button', { name: 'Confirmar baja' }).closest('form')!);

    await waitFor(() => {
      expect(retireSolicitud).toHaveBeenCalledWith(
        approvedRequest.id,
        'La persona desistió del proceso.',
      );
    });
    expect(await screen.findByRole('status')).toHaveTextContent(/dada de baja/);
    expect(screen.queryByRole('heading', { name: 'Carlos Aprobado' })).not.toBeInTheDocument();
  });
});
