import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createIncidente, getIncidentes, getIncidentesResidente } from '../../src/api/client';
import { ConvivenciaPage } from '../../src/pages/ConvivenciaPage';
import type { Incidente } from '../../src/types/convivencia';

vi.mock('../../src/api/client', () => ({
  getIncidentes: vi.fn(),
  getIncidente: vi.fn(),
  createIncidente: vi.fn(),
  getIncidentesResidente: vi.fn(),
}));

const mockIncidentes: Incidente[] = [
  {
    id: 'INC-001',
    categoria: 'ruido',
    gravedad: 'leve',
    fecha: '2026-02-05',
    hora: '22:30',
    lugar: 'Habitación 203',
    descripcion: 'Música a alto volumen después de la hora permitida de silencio.',
    implicados: [{ nombre: 'Carlos Mario Restrepo', numeroDocumento: '1088345678', rol: 'residente' }],
    estado: 'registrado',
    fechaRegistro: '2026-02-05T22:45:00Z',
  },
  {
    id: 'INC-002',
    categoria: 'dano_bienes',
    gravedad: 'muy_grave',
    fecha: '2026-02-08',
    lugar: 'Zona común de estudio',
    descripcion: 'Daño a la puerta del salón de estudio.',
    implicados: [{ nombre: 'Mariana López Gómez', numeroDocumento: '1004567890', rol: 'residente' }],
    sancion: 'Reposición del daño y llamado de atención escrito.',
    estado: 'sancionado',
    fechaRegistro: '2026-02-08T15:00:00Z',
  },
  {
    id: 'INC-003',
    categoria: 'visitas',
    gravedad: 'grave',
    fecha: '2026-02-10',
    lugar: 'Portería principal',
    descripcion: 'Ingreso de visitante sin registro previo en portería.',
    implicados: [{ nombre: 'Andrés Felipe Morales', numeroDocumento: '1099887766', rol: 'visitante' }],
    estado: 'en_revision',
    fechaRegistro: '2026-02-10T19:20:00Z',
  },
];

function renderPage() {
  return render(
    <MemoryRouter>
      <ConvivenciaPage />
    </MemoryRouter>,
  );
}

describe('Interfaz de Registro y Consulta de Convivencia e Incidentes (Issue-15)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.setItem('userRole', 'COORDINACION_BIENESTAR');
    vi.mocked(getIncidentes).mockResolvedValue(mockIncidentes);
    vi.mocked(createIncidente).mockResolvedValue({
      id: 'INC-900',
      categoria: 'ruido',
      gravedad: 'grave',
      fecha: '2026-03-01',
      hora: '21:00',
      lugar: 'Bloque A - Cocina',
      descripcion: 'Conflicto entre residentes por el uso de la cocina comunitaria.',
      implicados: [{ nombre: 'Valentina Cardona', numeroDocumento: '1012345678', rol: 'residente' }],
      estado: 'registrado',
      fechaRegistro: '2026-03-01T21:10:00Z',
    });
    vi.mocked(getIncidentesResidente).mockResolvedValue([
      {
        id: 'INC-050',
        categoria: 'agresion',
        gravedad: 'grave',
        fecha: '2026-01-20',
        lugar: 'Pasillo piso 2',
        descripcion: 'Discusión acalorada entre dos residentes.',
        implicados: [{ nombre: 'Carlos Mario Restrepo', numeroDocumento: '1088345678', rol: 'residente' }],
        sancion: 'Compromiso de convivencia firmado.',
        estado: 'cerrado',
        fechaRegistro: '2026-01-20T18:00:00Z',
      },
    ]);
  });

  it('renderiza el encabezado institucional, hero y las métricas KPI', async () => {
    renderPage();

    expect(screen.getByText('CASA ESTUDIANTIL')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Registro y Consulta de Convivencia e Incidentes' }),
    ).toBeInTheDocument();

    expect(screen.getByText('Incidentes Registrados')).toBeInTheDocument();
    expect(screen.getByText('Casos Graves / Muy Graves')).toBeInTheDocument();
    expect(screen.getByText('Casos Abiertos')).toBeInTheDocument();
    expect(screen.getByText('Casos Cerrados')).toBeInTheDocument();

    await waitFor(() => {
      expect(getIncidentes).toHaveBeenCalledTimes(1);
    });
  });

  it('permite alternar entre las pestañas de registro, historial y consulta', async () => {
    renderPage();

    expect(screen.getByRole('button', { name: /registrar incidente de convivencia/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /historial general de incidentes/i }));
    expect(await screen.findByLabelText(/buscar por lugar, descripción o implicado:/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /consulta por residente/i }));
    expect(screen.getByLabelText(/identificación del residente \*/i)).toBeInTheDocument();
  });

  it('valida que el lugar y la descripción sean obligatorios antes de registrar', async () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /registrar incidente de convivencia/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Debes indicar el lugar donde ocurrió el incidente.',
    );
    expect(createIncidente).not.toHaveBeenCalled();
  });

  it('exige al menos un implicado con nombre y documento válidos', async () => {
    renderPage();

    fireEvent.change(screen.getByLabelText(/lugar del incidente \*/i), {
      target: { value: 'Bloque A - Cocina' },
    });
    fireEvent.change(screen.getByLabelText(/descripción de los hechos \*/i), {
      target: { value: 'Conflicto entre residentes por el uso de la cocina comunitaria.' },
    });

    fireEvent.click(screen.getByRole('button', { name: /registrar incidente de convivencia/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Debes registrar al menos un implicado con nombre y número de documento.',
    );
    expect(createIncidente).not.toHaveBeenCalled();
  });

  it('registra exitosamente un incidente con implicados y evidencia adjunta', async () => {
    renderPage();

    fireEvent.change(screen.getByLabelText(/categoría del incidente \*/i), {
      target: { value: 'ruido' },
    });
    fireEvent.change(screen.getByLabelText(/^gravedad \*/i), {
      target: { value: 'grave' },
    });
    fireEvent.change(screen.getByLabelText(/fecha del incidente \*/i), {
      target: { value: '2026-03-01' },
    });
    fireEvent.change(screen.getByLabelText(/hora del incidente \(opcional\)/i), {
      target: { value: '21:00' },
    });
    fireEvent.change(screen.getByLabelText(/lugar del incidente \*/i), {
      target: { value: 'Bloque A - Cocina' },
    });
    fireEvent.change(screen.getByLabelText(/descripción de los hechos \*/i), {
      target: { value: 'Conflicto entre residentes por el uso de la cocina comunitaria.' },
    });
    fireEvent.change(screen.getByLabelText(/nombre completo \*/i), {
      target: { value: 'Valentina Cardona' },
    });
    fireEvent.change(screen.getByLabelText(/número de documento \*/i), {
      target: { value: '1012345678' },
    });
    fireEvent.change(screen.getByLabelText(/sanción o medida aplicada \(opcional\)/i), {
      target: { value: 'Llamado de atención verbal.' },
    });

    const file = new File(['evidencia'], 'evidencia_incidente.png', { type: 'image/png' });
    const fileInput = screen.getByLabelText(/seleccionar evidencia/i);
    fireEvent.change(fileInput, { target: { files: [file] } });
    expect(screen.getByText('evidencia_incidente.png')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /registrar incidente de convivencia/i }));

    await waitFor(() => {
      expect(createIncidente).toHaveBeenCalledWith(
        expect.objectContaining({
          categoria: 'ruido',
          gravedad: 'grave',
          fecha: '2026-03-01',
          lugar: 'Bloque A - Cocina',
          descripcion: 'Conflicto entre residentes por el uso de la cocina comunitaria.',
          sancion: 'Llamado de atención verbal.',
          implicados: [
            { nombre: 'Valentina Cardona', numeroDocumento: '1012345678', rol: 'residente' },
          ],
        }),
        file,
      );
    });

    expect(await screen.findByRole('status')).toHaveTextContent(/incidente registrado exitosamente/i);
  });

  it('muestra el historial general y permite filtrar por gravedad', async () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /historial general de incidentes/i }));
    expect(await screen.findByText('Habitación 203')).toBeInTheDocument();
    expect(screen.getByText('Zona común de estudio')).toBeInTheDocument();
    expect(screen.getByText('Portería principal')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/^gravedad:/i), { target: { value: 'leve' } });

    expect(screen.getByText('Habitación 203')).toBeInTheDocument();
    expect(screen.queryByText('Zona común de estudio')).not.toBeInTheDocument();
  });

  it('filtra los incidentes por estado', async () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /historial general de incidentes/i }));
    await screen.findByText('Portería principal');

    fireEvent.change(screen.getByLabelText(/^estado:/i), { target: { value: 'en_revision' } });

    expect(screen.getByText('Portería principal')).toBeInTheDocument();
    expect(screen.queryByText('Habitación 203')).not.toBeInTheDocument();
  });

  it('permite buscar por lugar o por implicado', async () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /historial general de incidentes/i }));
    await screen.findByText('Habitación 203');

    fireEvent.change(screen.getByLabelText(/buscar por lugar, descripción o implicado:/i), {
      target: { value: '1088345678' },
    });

    expect(screen.getByText('Habitación 203')).toBeInTheDocument();
    expect(screen.queryByText('Zona común de estudio')).not.toBeInTheDocument();
  });

  it('abre y cierra el modal de detalle de un incidente', async () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /historial general de incidentes/i }));
    await screen.findByText('Habitación 203');

    fireEvent.click(screen.getAllByRole('button', { name: 'Detalle' })[0]);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Radicado #INC-001')).toBeInTheDocument();
    expect(
      screen.getByText('Música a alto volumen después de la hora permitida de silencio.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Carlos Mario Restrepo')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar detalle' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('consulta el historial de incidentes de un residente por su identificación', async () => {
    renderPage();
    await waitFor(() => expect(getIncidentes).toHaveBeenCalled());

    fireEvent.click(screen.getByRole('button', { name: /consulta por residente/i }));

    fireEvent.change(screen.getByLabelText(/identificación del residente \*/i), {
      target: { value: '1088345678' },
    });
    fireEvent.click(screen.getByRole('button', { name: /consultar historial/i }));

    await waitFor(() => {
      expect(getIncidentesResidente).toHaveBeenCalledWith('1088345678');
    });

    expect(
      await screen.findByText('Historial de convivencia para residente: 1088345678'),
    ).toBeInTheDocument();
    expect(screen.getByText('Discusión acalorada entre dos residentes.')).toBeInTheDocument();
  });
});
