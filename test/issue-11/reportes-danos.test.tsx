import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createReporteDano,
  getApplicantOnboardingStatus,
  getReportesDanos,
} from '../../src/api/client';
import { ReportesDanosPage } from '../../src/pages/ReportesDanosPage';
import type { ReporteDano } from '../../src/types/reportes-danos';

vi.mock('../../src/api/client', () => ({
  createReporteDano: vi.fn(),
  getApplicantOnboardingStatus: vi.fn(),
  getReportesDanos: vi.fn(),
}));

const existingReport: ReporteDano = {
  id: 'rep-12',
  numeroReporte: 'R-2026-12',
  habitacion: '204',
  descripcion: 'La llave del lavamanos presenta una fuga constante.',
  prioridad: 'alta',
  estado: 'pendiente',
  fechaRegistro: '2026-04-04',
};

function renderPage() {
  return render(<MemoryRouter><ReportesDanosPage /></MemoryRouter>);
}

describe('Reportes de daños y novedades (Issue 11)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.removeItem('userRole');
    vi.mocked(getReportesDanos).mockResolvedValue([existingReport]);
    vi.mocked(createReporteDano).mockResolvedValue({
      ...existingReport,
      id: 'rep-13',
      numeroReporte: 'R-2026-13',
    });
  });

  it('lista reportes y valida la descripción mínima', async () => {
    renderPage();
    expect(await screen.findByText('#R-2026-12')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Habitación *'), { target: { value: '204' } });
    fireEvent.change(screen.getByLabelText(/Descripción \*/i), { target: { value: 'corto' } });
    fireEvent.change(screen.getByLabelText(/Motivo por el que no adjuntas/i), {
      target: { value: 'No tengo cámara disponible.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar reporte' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('al menos 10 caracteres');
    expect(createReporteDano).not.toHaveBeenCalled();
  });

  it('registra una novedad sin foto con motivo y confirma el número del reporte', async () => {
    renderPage();
    await screen.findByText('#R-2026-12');
    fireEvent.change(screen.getByLabelText('Habitación *'), { target: { value: '204' } });
    fireEvent.change(screen.getByLabelText(/Descripción \*/i), {
      target: { value: 'La ducha no tiene presión de agua.' },
    });
    fireEvent.change(screen.getByLabelText('Prioridad *'), { target: { value: 'alta' } });
    fireEvent.change(screen.getByLabelText(/Motivo por el que no adjuntas/i), {
      target: { value: 'No pude tomar una foto.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar reporte' }));

    await waitFor(() => {
      expect(createReporteDano).toHaveBeenCalledWith(
        {
          habitacion: '204',
          descripcion: 'La ducha no tiene presión de agua.',
          prioridad: 'alta',
          motivoSinEvidencia: 'No pude tomar una foto.',
        },
        undefined,
      );
    });
    expect(await screen.findByRole('status')).toHaveTextContent('R-2026-13');
    expect(getReportesDanos).toHaveBeenCalledTimes(2);
  });

  it('envía evidencia fotográfica y conserva el formulario si la API falla', async () => {
    vi.mocked(createReporteDano).mockRejectedValueOnce(new Error('API unavailable'));
    renderPage();
    await screen.findByText('#R-2026-12');
    fireEvent.change(screen.getByLabelText('Habitación *'), { target: { value: '204' } });
    fireEvent.change(screen.getByLabelText(/Descripción \*/i), {
      target: { value: 'Una ventana no cierra correctamente.' },
    });
    const file = new File(['image'], 'ventana.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText('Evidencia fotográfica'), { target: { files: [file] } });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar reporte' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('No fue posible completar');
    expect(screen.getByLabelText('Habitación *')).toHaveValue('204');
    expect(createReporteDano).toHaveBeenCalledWith(
      expect.objectContaining({ habitacion: '204', prioridad: 'media' }),
      file,
    );
  });

  it('blocks applicants from damage reports until a room is assigned', async () => {
    localStorage.setItem('userRole', 'ASPIRANTE_RESIDENTE');
    vi.mocked(getApplicantOnboardingStatus).mockResolvedValue({
      solicitud: {
        id: 'request-1',
        radicado: 'SM-2026-1234567890',
        estado: 'aprobada',
        nombres: 'María',
        apellidos: 'Gómez',
        numeroDocumento: 'CC-123456789',
        correo: 'maria@example.test',
        telefono: '3001234567',
        programaAcademico: 'Ingeniería de Sistemas',
        universidad: 'Universidad del Otún',
        createdAt: '2026-02-01T10:00:00.000Z',
      },
      aspirante: null,
      listaEspera: null,
      asignacion: null,
    });

    renderPage();

    expect(await screen.findByRole('heading', { name: 'Espera a que se te asigne una habitación' })).toBeInTheDocument();
    expect(getReportesDanos).not.toHaveBeenCalled();
    expect(createReporteDano).not.toHaveBeenCalled();
  });
});
