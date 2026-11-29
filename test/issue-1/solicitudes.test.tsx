import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { createSolicitud, getSolicitudes } from '../../src/api/client';
import { useAuth } from '../../src/auth/useAuth';
import { SolicitudesPage } from '../../src/pages/SolicitudesPage';

vi.mock('../../src/api/client', () => ({
  createSolicitud: vi.fn(),
  getSolicitudes: vi.fn(),
}));

vi.mock('../../src/auth/useAuth', () => ({
  useAuth: vi.fn(),
}));

const createdSolicitud = {
  id: 'a7d6c3e1-2db0-4dc5-9cc3-123456789abc',
  radicado: 'RAD-2026-0001',
  nombres: 'María',
  apellidos: 'Gómez',
  numeroDocumento: 'CC-123456789',
  correo: 'maria@example.com',
  telefono: '3001234567',
  programaAcademico: 'Ingeniería de Sistemas',
  universidad: 'Universidad del Otún',
  estado: 'pendiente' as const,
  createdAt: '2026-01-01T10:00:00.000Z',
  updatedAt: '2026-01-01T10:00:00.000Z',
};

/** Respuesta exacta que produce la página (`receipt.radicado` + `receipt.emailSent`). */
const createResponse = {
  radicado: createdSolicitud.radicado,
  confirmationEmailSent: true,
};

function fillRequiredFields() {
  fireEvent.change(screen.getByLabelText('Nombres *'), { target: { value: 'María' } });
  fireEvent.change(screen.getByLabelText('Apellidos *'), { target: { value: 'Gómez' } });
  fireEvent.change(screen.getByLabelText('Número de documento *'), { target: { value: 'CC-123456789' } });
  fireEvent.change(screen.getByLabelText('Correo electrónico *'), { target: { value: 'maria@example.com' } });
  fireEvent.change(screen.getByLabelText('Teléfono *'), { target: { value: '3001234567' } });
  fireEvent.change(screen.getByLabelText('Programa académico *'), { target: { value: 'Ingeniería de Sistemas' } });
  fireEvent.change(screen.getByLabelText('Universidad *'), { target: { value: 'Universidad del Otún' } });
}

function renderPage() {
  return render(<MemoryRouter><SolicitudesPage /></MemoryRouter>);
}

function mockAnonymousSession() {
  vi.mocked(useAuth).mockReturnValue({
    user: null,
    isAuthenticated: false,
    login: vi.fn(),
    logout: vi.fn(),
  } as unknown as ReturnType<typeof useAuth>);
}

describe('Solicitud de cupo', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAnonymousSession();
    vi.mocked(createSolicitud).mockResolvedValue(createResponse);
  });

  it('marca como obligatorios los campos definidos por la API', () => {
    renderPage();
    expect(screen.getByLabelText('Nombres *')).toBeRequired();
    expect(screen.getByLabelText('Apellidos *')).toBeRequired();
    expect(screen.getByLabelText('Número de documento *')).toBeRequired();
    expect(screen.getByLabelText('Correo electrónico *')).toBeRequired();
    expect(screen.getByLabelText('Teléfono *')).toBeRequired();
    expect(screen.getByLabelText('Programa académico *')).toBeRequired();
    expect(screen.getByLabelText('Universidad *')).toBeRequired();
  });

  it('envía la solicitud y muestra el radicado devuelto por la API', async () => {
    renderPage();
    fillRequiredFields();
    fireEvent.submit(screen.getByRole('button', { name: 'Enviar solicitud' }).closest('form')!);

    await waitFor(() => expect(createSolicitud).toHaveBeenCalledWith({
      nombres: 'María',
      apellidos: 'Gómez',
      numeroDocumento: 'CC-123456789',
      correo: 'maria@example.com',
      telefono: '3001234567',
      programaAcademico: 'Ingeniería de Sistemas',
      universidad: 'Universidad del Otún',
    }));
    expect(await screen.findByText('¡Solicitud recibida!')).toBeInTheDocument();
    // El recibo usa `receipt.radicado`, no `createdSolicitud.id`.
    expect(screen.getByText(createdSolicitud.radicado)).toBeInTheDocument();
    expect(screen.getByText(/También enviamos el radicado al correo/i)).toBeInTheDocument();
  });

  it('muestra errores devueltos por la API', async () => {
    vi.mocked(createSolicitud).mockRejectedValue({
      response: { data: { message: 'Ya existe una solicitud registrada' } },
      isAxiosError: true,
    });
    renderPage();
    fillRequiredFields();
    fireEvent.submit(screen.getByRole('button', { name: 'Enviar solicitud' }).closest('form')!);

    expect(await screen.findByRole('alert')).toHaveTextContent('Ya existe una solicitud registrada');
  });

  it('presenta solo el formulario público y delega el seguimiento a /consultar-cupo', () => {
    renderPage();
    expect(screen.getByRole('button', { name: 'Enviar solicitud' })).toBeInTheDocument();
    // No hay botón inline de consulta (era el tab de Feature/issue-8).
    expect(screen.queryByRole('button', { name: 'Consultar estado' })).not.toBeInTheDocument();
    // El seguimiento se hace por link a la ruta dedicada.
    const followup = screen.getByRole('link', { name: /consultar estado con mi radicado/i });
    expect(followup).toHaveAttribute('href', '/consultar-cupo');
  });

  it('oculta el panel autorizado a roles no autorizados', () => {
    renderPage();
    expect(screen.queryByText('Panel autorizado · Solicitudes registradas')).not.toBeInTheDocument();
    expect(getSolicitudes).not.toHaveBeenCalled();
  });

  it('muestra el panel autorizado y consulta el listado para roles autorizados', async () => {
    vi.mocked(useAuth).mockReturnValue({
      user: { id: 'u1', nombre: 'Admin', email: 'admin@test.com', roles: ['ADMIN_SISTEMA'] },
      isAuthenticated: true,
      login: vi.fn(),
      logout: vi.fn(),
    } as unknown as ReturnType<typeof useAuth>);
    vi.mocked(getSolicitudes).mockResolvedValue([createdSolicitud]);

    renderPage();
    expect(screen.getByText('Panel autorizado · Solicitudes registradas')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cargar listado' }));

    await waitFor(() => expect(getSolicitudes).toHaveBeenCalled());
    expect(await screen.findByText('María Gómez')).toBeInTheDocument();
  });
});