import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { checkPublicSolicitudStatus } from '../src/api/client';
import { ConsultarCupoPage } from '../src/pages/ConsultarCupoPage';

vi.mock('../src/api/client', () => ({
  checkPublicSolicitudStatus: vi.fn(),
}));

function renderPage(initialEntries = ['/consultar-cupo']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <ConsultarCupoPage />
    </MemoryRouter>,
  );
}

describe('ConsultarCupoPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('muestra la identidad visual, los espacios destacados y el formulario limpio sin botón de ejemplo', () => {
    renderPage();

    expect(screen.getByText('Casa Estudiantil')).toBeInTheDocument();
    expect(screen.getByText('ZONAS DE ESTUDIO')).toBeInTheDocument();
    expect(screen.getByText('COCINA COMUNITARIA')).toBeInTheDocument();
    expect(screen.getByText('ZONAS COMUNES')).toBeInTheDocument();
    expect(screen.getByText('SEGUIMIENTO DE ADMISIONES')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Consulta tu solicitud' })).toBeInTheDocument();
    expect(screen.getByLabelText('Radicado')).toBeRequired();
    expect(screen.getByLabelText('Correo electrónico')).toBeRequired();
    expect(screen.queryByRole('button', { name: 'Probar ejemplo' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /volver a la residencia/i })).toHaveAttribute('href', '/');
  });

  it('precarga el radicado cuando viene en la URL', () => {
    renderPage(['/consultar-cupo?radicado=SM-2026-5A4D93BC1F']);

    expect(screen.getByLabelText('Radicado')).toHaveValue('SM-2026-5A4D93BC1F');
  });

  it('consulta el estado real en la API y muestra el resultado devuelto', async () => {
    vi.mocked(checkPublicSolicitudStatus).mockResolvedValue({
      radicado: 'SM-2026-ABCDEF1234',
      estado: 'aprobada',
      createdAt: '2026-03-10T12:00:00.000Z',
    });

    renderPage();
    fireEvent.change(screen.getByLabelText('Radicado'), { target: { value: ' SM-2026-ABCDEF1234 ' } });
    fireEvent.change(screen.getByLabelText('Correo electrónico'), { target: { value: ' estudiante@utp.edu.co ' } });
    fireEvent.submit(screen.getByRole('button', { name: /consultar estado/i }).closest('form')!);

    await waitFor(() => {
      expect(checkPublicSolicitudStatus).toHaveBeenCalledWith('SM-2026-ABCDEF1234', 'estudiante@utp.edu.co');
    });
    expect(await screen.findByText('Aprobada')).toBeInTheDocument();
    expect(screen.getByText(/instrucciones para configurar tu acceso/i)).toBeInTheDocument();
  });

  it('muestra un mensaje claro cuando la API responde 404', async () => {
    vi.mocked(checkPublicSolicitudStatus).mockRejectedValue({
      isAxiosError: true,
      response: { status: 404 },
    });

    renderPage();
    fireEvent.change(screen.getByLabelText('Radicado'), { target: { value: 'SM-2026-0000000000' } });
    fireEvent.change(screen.getByLabelText('Correo electrónico'), { target: { value: 'noexiste@utp.edu.co' } });
    fireEvent.submit(screen.getByRole('button', { name: /consultar estado/i }).closest('form')!);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No encontramos una solicitud con ese radicado y correo. Revísalos e inténtalo de nuevo.',
    );
  });
});
