import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createCheckIn,
  getAsignacionActivaEstudiante,
  getCheckIn,
  uploadEvidenciasCheckIn,
} from '../../src/api/client';
import { CheckInPage } from '../../src/pages/CheckInPage';
import type { CheckIn } from '../../src/types/checkin';

vi.mock('../../src/api/client', () => ({
  createCheckIn: vi.fn(),
  getAsignacionActivaEstudiante: vi.fn(),
  getCheckIn: vi.fn(),
  uploadEvidenciasCheckIn: vi.fn(),
}));

const checkInCreado: CheckIn = {
  id: 'CHK-500',
  numero: 500,
  estudianteId: '1023456789',
  habitacion: '203',
  camaId: 'A-1',
  fechaIngreso: '2026-03-02',
  items: [
    { id: 'it-1', ambiente: 'Habitación', elemento: 'Cama', estado: 'bueno' },
    { id: 'it-2', ambiente: 'Baño', elemento: 'Ducha', estado: 'regular', observacion: 'Mínimo desgaste' },
  ],
  observacionesGenerales: 'Habitación recibida en buen estado general.',
  firma: 'Laura Gómez',
  creadoPor: 'COORDINACION_BIENESTAR',
  estado: 'registrado',
  fechaRegistro: '2026-03-02T10:00:00Z',
};

function renderPage() {
  return render(
    <MemoryRouter>
      <CheckInPage />
    </MemoryRouter>,
  );
}

function file(name: string) {
  return new File(['foto'], name, { type: 'image/png' });
}

function completarFormulario() {
  fireEvent.change(screen.getByLabelText(/estudiante \(identificación\) \*/i), {
    target: { value: '1023456789' },
  });
  fireEvent.change(screen.getByLabelText(/^habitación \*/i), { target: { value: '203' } });
  fireEvent.change(screen.getByLabelText(/fecha de ingreso \*/i), { target: { value: '2026-03-02' } });
  fireEvent.change(screen.getByLabelText(/ambiente del ítem 1/i), { target: { value: 'Habitación' } });
  fireEvent.change(screen.getByLabelText(/elemento del ítem 1/i), { target: { value: 'Cama' } });
}

describe('Interfaz de Check-in e Inventario Inicial de Habitaciones (Issue-13)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.setItem('userRole', 'COORDINACION_BIENESTAR');
    vi.mocked(createCheckIn).mockResolvedValue(checkInCreado);
    vi.mocked(uploadEvidenciasCheckIn).mockResolvedValue([]);
    vi.mocked(getCheckIn).mockResolvedValue(checkInCreado);
  });

  it('renderiza el encabezado, el hero y la lista de verificación', () => {
    renderPage();

    expect(screen.getByText('Casa Estudiantil San Martín')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Registra el estado inicial de la habitación' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Inventario inicial de la habitación')).toBeInTheDocument();
    expect(screen.getByLabelText(/ambiente del ítem 1/i)).toBeInTheDocument();
  });

  it('autocompleta habitación y cama desde la asignación activa del estudiante', async () => {
    vi.mocked(getAsignacionActivaEstudiante).mockResolvedValueOnce({
      estudiante: {
        id: '883f61bb-3372-4c4d-bcb4-14257504b9b6',
        nombreCompleto: 'Laura Gómez',
        numDoc: '1023456789',
        programa: 'Ingeniería de Sistemas',
      },
      asignacion: {
        id: 'asignacion-1',
        fechaAsignacion: '2026-03-01T10:00:00.000Z',
      },
      cama: {
        id: 'cama-101-b',
        numero: 2,
        habitacion: { id: 'hab-101', numero: 101 },
      },
    });

    renderPage();

    fireEvent.change(screen.getByLabelText(/estudiante \(identificación\) \*/i), {
      target: { value: '883f61bb-3372-4c4d-bcb4-14257504b9b6' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Buscar asignación' }));

    await waitFor(() => {
      expect(getAsignacionActivaEstudiante).toHaveBeenCalledWith(
        '883f61bb-3372-4c4d-bcb4-14257504b9b6',
      );
    });

    expect(await screen.findByText('Laura Gómez')).toBeInTheDocument();
    expect(screen.getByLabelText(/^habitación \*/i)).toHaveValue('101');
    expect(screen.getByLabelText(/cama \(opcional\)/i)).toHaveValue('cama-101-b');
    expect(screen.getByText('Habitación 101')).toBeInTheDocument();
    expect(screen.getByText('Cama 2')).toBeInTheDocument();
  });

  it('carga una lista de verificación estándar de la habitación', () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: 'Cargar lista estándar' }));

    expect(screen.getByLabelText(/elemento del ítem 1/i)).toHaveValue('Cama');
    expect(screen.getByLabelText(/elemento del ítem 3/i)).toHaveValue('Closet');
    expect(screen.getByText(/Elementos en la lista: 7/)).toBeInTheDocument();
  });

  it('exige la evidencia fotográfica mínima antes de cerrar el check-in', async () => {
    renderPage();

    completarFormulario();
    fireEvent.change(screen.getByLabelText(/firma digital \(nombre completo\) \*/i), {
      target: { value: 'Laura Gómez' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Registrar check-in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se puede cerrar el check-in sin la evidencia mínima',
    );
    expect(createCheckIn).not.toHaveBeenCalled();
  });

  it('exige la firma digital obligatoria', async () => {
    renderPage();

    completarFormulario();
    fireEvent.change(screen.getByLabelText(/fotos por ítem o ambiente/i), {
      target: { files: [file('hab-203.png')] },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Registrar check-in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('La firma es obligatoria');
    expect(createCheckIn).not.toHaveBeenCalled();
  });

  it('registra un check-in con inventario, evidencia y firma', async () => {
    renderPage();

    completarFormulario();
    fireEvent.change(screen.getByLabelText(/cama \(opcional\)/i), { target: { value: 'A-1' } });
    fireEvent.change(screen.getByLabelText(/firma digital \(nombre completo\) \*/i), {
      target: { value: 'Laura Gómez' },
    });
    fireEvent.change(screen.getByLabelText(/fotos por ítem o ambiente/i), {
      target: { files: [file('hab-203.png')] },
    });
    expect(screen.getByText('hab-203.png')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Registrar check-in' }));

    await waitFor(() => {
      expect(createCheckIn).toHaveBeenCalledWith(
        expect.objectContaining({
          estudianteId: '1023456789',
          habitacion: '203',
          camaId: 'A-1',
          fechaIngreso: '2026-03-02',
          firma: 'Laura Gómez',
          items: [
            expect.objectContaining({ ambiente: 'Habitación', elemento: 'Cama', estado: 'bueno' }),
          ],
        }),
      );
    });

    await waitFor(() => {
      expect(uploadEvidenciasCheckIn).toHaveBeenCalledWith('CHK-500', [
        expect.objectContaining({ name: 'hab-203.png' }),
      ]);
    });

    expect(await screen.findByRole('status')).toHaveTextContent('Check-in #500 registrado correctamente.');
    expect(screen.getByRole('button', { name: 'Descargar resumen' })).toBeInTheDocument();
  });

  it('permite agregar y quitar ítems de la lista de verificación', () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: '+ Añadir ítem' }));
    expect(screen.getByLabelText(/elemento del ítem 2/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Eliminar ítem 2' }));
    expect(screen.queryByLabelText(/elemento del ítem 2/i)).not.toBeInTheDocument();
  });

  it('consulta un check-in registrado y muestra su inventario', async () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: 'Consulta de check-in' }));
    fireEvent.change(screen.getByLabelText(/id o radicado del check-in \*/i), {
      target: { value: 'CHK-500' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Consultar' }));

    await waitFor(() => {
      expect(getCheckIn).toHaveBeenCalledWith('CHK-500');
    });

    expect(await screen.findByRole('heading', { name: 'Check-in #500' })).toBeInTheDocument();
    expect(screen.getByText('Mínimo desgaste')).toBeInTheDocument();
    expect(screen.getByText('Laura Gómez')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Descargar resumen' })).toBeInTheDocument();
  });

  it('muestra un estado vacío cuando el check-in no existe', async () => {
    vi.mocked(getCheckIn).mockRejectedValueOnce(new Error('no encontrado'));
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: 'Consulta de check-in' }));
    fireEvent.change(screen.getByLabelText(/id o radicado del check-in \*/i), {
      target: { value: 'NO-EXISTE' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Consultar' }));

    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });
});
