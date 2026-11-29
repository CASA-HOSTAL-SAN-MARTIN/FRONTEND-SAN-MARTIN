import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { conciliarBeca, createBeca, getBecas, registrarGiroBeca } from '../../src/api/client';
import { BecasPage } from '../../src/pages/BecasPage';
import type { Beca } from '../../src/types/becas';

vi.mock('../../src/api/client', () => ({
  getBecas: vi.fn(),
  getBeca: vi.fn(),
  createBeca: vi.fn(),
  updateBeca: vi.fn(),
  registrarGiroBeca: vi.fn(),
  conciliarBeca: vi.fn(),
}));

const mockBecas: Beca[] = [
  {
    id: 'BEC-001',
    estudianteNombre: 'Laura Sofía Ramírez',
    numeroDocumento: '1088345678',
    programaAcademico: 'Ingeniería de Sistemas',
    universidad: 'Universidad Tecnológica del Otún',
    entidadOtorgante: 'Universidad Tecnológica del Otún',
    tipoBeca: 'alojamiento',
    porcentajeCobertura: 100,
    montoMensual: 350000,
    fechaInicio: '2026-02-01',
    estado: 'pendiente',
    fechaRegistro: '2026-02-01T10:00:00Z',
    historial: [
      {
        id: 'MOV-1',
        tipo: 'registro',
        fecha: '2026-02-01',
        detalle: 'Registro inicial de la beca',
        responsable: 'CONTABILIDAD',
      },
    ],
  },
  {
    id: 'BEC-002',
    estudianteNombre: 'Carlos Andrés Peña',
    numeroDocumento: '1004567890',
    programaAcademico: 'Administración',
    universidad: 'Universidad Tecnológica del Otún',
    entidadOtorgante: 'Universidad Tecnológica del Otún',
    tipoBeca: 'manutencion',
    porcentajeCobertura: 50,
    montoMensual: 180000,
    fechaInicio: '2026-02-01',
    estado: 'girada',
    fechaRegistro: '2026-02-02T09:00:00Z',
    fechaGiro: '2026-02-05',
    valorGirado: 180000,
    referenciaGiro: 'GIR-2026-0045',
    bancoEntidadGiro: 'Banco Agrario',
    historial: [
      {
        id: 'MOV-2',
        tipo: 'registro',
        fecha: '2026-02-02',
        detalle: 'Registro inicial de la beca',
        responsable: 'CONTABILIDAD',
      },
      {
        id: 'MOV-3',
        tipo: 'giro',
        fecha: '2026-02-05',
        detalle: 'Giro recibido por $ 180.000 · Ref. GIR-2026-0045',
        responsable: 'TESORERIA',
      },
    ],
  },
  {
    id: 'BEC-003',
    estudianteNombre: 'Valentina Gómez Ríos',
    numeroDocumento: '1099887766',
    programaAcademico: 'Derecho',
    universidad: 'Universidad Tecnológica del Otún',
    entidadOtorgante: 'Universidad Tecnológica del Otún',
    tipoBeca: 'integral',
    porcentajeCobertura: 100,
    montoMensual: 400000,
    fechaInicio: '2026-02-01',
    estado: 'conciliada',
    fechaRegistro: '2026-02-03T11:00:00Z',
    fechaGiro: '2026-02-06',
    valorGirado: 400000,
    referenciaGiro: 'GIR-2026-0050',
    bancoEntidadGiro: 'Bancolombia',
    fechaConciliacion: '2026-02-07',
    referenciaExtracto: 'EXT-998877',
    valorConciliado: 400000,
    conciliadoPor: 'CONTABILIDAD',
    historial: [
      {
        id: 'MOV-4',
        tipo: 'registro',
        fecha: '2026-02-03',
        detalle: 'Registro inicial de la beca',
        responsable: 'CONTABILIDAD',
      },
      {
        id: 'MOV-5',
        tipo: 'giro',
        fecha: '2026-02-06',
        detalle: 'Giro recibido por $ 400.000 · Ref. GIR-2026-0050',
        responsable: 'TESORERIA',
      },
      {
        id: 'MOV-6',
        tipo: 'conciliacion',
        fecha: '2026-02-07',
        detalle: 'Conciliado con extracto EXT-998877',
        responsable: 'CONTABILIDAD',
      },
    ],
  },
];

function renderPage() {
  return render(
    <MemoryRouter>
      <BecasPage />
    </MemoryRouter>,
  );
}

describe('Interfaz de Registro y Conciliación de Becas de Alojamiento (Issue-10)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.setItem('userRole', 'CONTABILIDAD');
    vi.mocked(getBecas).mockResolvedValue(mockBecas);
    vi.mocked(createBeca).mockResolvedValue({
      id: 'BEC-999',
      estudianteNombre: 'Nuevo Estudiante',
      numeroDocumento: '1012345678',
      entidadOtorgante: 'Universidad Tecnológica del Otún',
      tipoBeca: 'alojamiento',
      montoMensual: 350000,
      fechaInicio: '2026-02-10',
      estado: 'pendiente',
      fechaRegistro: '2026-02-10T12:00:00Z',
      historial: [],
    });
    vi.mocked(registrarGiroBeca).mockResolvedValue({
      ...mockBecas[0],
      estado: 'girada',
      fechaGiro: '2026-02-12',
      valorGirado: 350000,
      referenciaGiro: 'GIR-2026-0099',
    });
    vi.mocked(conciliarBeca).mockResolvedValue({
      ...mockBecas[1],
      estado: 'conciliada',
      referenciaExtracto: 'EXT-445566',
      valorConciliado: 180000,
    });
  });

  it('renderiza el encabezado institucional, hero y las métricas KPI', async () => {
    renderPage();

    expect(screen.getByText('CASA ESTUDIANTIL')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Registro y Conciliación de Becas de Alojamiento' }),
    ).toBeInTheDocument();

    // Comprobar KPIs
    expect(screen.getByText('Becas Registradas')).toBeInTheDocument();
    expect(screen.getByText('Pendientes de Giro')).toBeInTheDocument();
    expect(screen.getByText('Giradas por Conciliar')).toBeInTheDocument();
    expect(screen.getByText('Becas Conciliadas')).toBeInTheDocument();

    await waitFor(() => {
      expect(getBecas).toHaveBeenCalledTimes(1);
    });
  });

  it('valida que el valor mensual sea mayor a cero antes de registrar', async () => {
    renderPage();

    fireEvent.change(screen.getByLabelText(/nombre completo del estudiante/i), {
      target: { value: 'Nuevo Estudiante' },
    });
    fireEvent.change(screen.getByLabelText(/número de documento/i), {
      target: { value: '1012345678' },
    });
    fireEvent.change(screen.getByLabelText(/valor mensual/i), {
      target: { value: '0' },
    });

    fireEvent.click(screen.getByRole('button', { name: /registrar nueva beca/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'El valor mensual de la beca debe ser un número mayor a cero.',
    );
    expect(createBeca).not.toHaveBeenCalled();
  });

  it('registra exitosamente una beca identificando al estudiante y redirige al listado', async () => {
    renderPage();

    fireEvent.change(screen.getByLabelText(/nombre completo del estudiante/i), {
      target: { value: 'Nuevo Estudiante' },
    });
    fireEvent.change(screen.getByLabelText(/número de documento/i), {
      target: { value: '1012345678' },
    });
    fireEvent.change(screen.getByLabelText(/valor mensual/i), {
      target: { value: '350000' },
    });
    fireEvent.change(screen.getByLabelText(/tipo de beca/i), {
      target: { value: 'alojamiento' },
    });

    fireEvent.click(screen.getByRole('button', { name: /registrar nueva beca/i }));

    await waitFor(() => {
      expect(createBeca).toHaveBeenCalledWith(
        expect.objectContaining({
          estudianteNombre: 'Nuevo Estudiante',
          numeroDocumento: '1012345678',
          tipoBeca: 'alojamiento',
          montoMensual: 350000,
        }),
      );
    });

    expect(await screen.findByRole('status')).toHaveTextContent(/beca registrada exitosamente/i);
    // Cambió a la pestaña de listado
    expect(await screen.findByText('Laura Sofía Ramírez')).toBeInTheDocument();
  });

  it('lista las becas y permite filtrar por tipo y por estado', async () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /listado general/i }));

    expect(await screen.findByText('Laura Sofía Ramírez')).toBeInTheDocument();
    expect(screen.getByText('Carlos Andrés Peña')).toBeInTheDocument();
    expect(screen.getByText('Valentina Gómez Ríos')).toBeInTheDocument();

    // Filtrar por tipo de beca (manutención)
    fireEvent.change(screen.getByLabelText(/tipo de beca:/i), {
      target: { value: 'manutencion' },
    });
    expect(screen.getByText('Carlos Andrés Peña')).toBeInTheDocument();
    expect(screen.queryByText('Laura Sofía Ramírez')).not.toBeInTheDocument();

    // Restablecer y filtrar por estado pendiente
    fireEvent.change(screen.getByLabelText(/tipo de beca:/i), {
      target: { value: 'todos' },
    });
    fireEvent.change(screen.getByLabelText(/estado:/i), {
      target: { value: 'pendiente' },
    });
    expect(screen.getByText('Laura Sofía Ramírez')).toBeInTheDocument();
    expect(screen.queryByText('Carlos Andrés Peña')).not.toBeInTheDocument();
  });

  it('permite buscar por nombre o número de documento', async () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /listado general/i }));
    await screen.findByText('Laura Sofía Ramírez');

    fireEvent.change(screen.getByLabelText(/buscar estudiante o entidad:/i), {
      target: { value: '1099887766' },
    });

    expect(screen.getByText('Valentina Gómez Ríos')).toBeInTheDocument();
    expect(screen.queryByText('Laura Sofía Ramírez')).not.toBeInTheDocument();
  });

  it('abre el detalle de la beca y muestra el historial de conciliación y la condición de mora', async () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /listado general/i }));
    await screen.findByText('Laura Sofía Ramírez');

    const detailButtons = screen.getAllByRole('button', { name: 'Detalle' });
    fireEvent.click(detailButtons[0]);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Beca #BEC-001')).toBeInTheDocument();
    // Una beca no girada no genera mora
    expect(screen.getByText('Protegido de mora')).toBeInTheDocument();
    expect(screen.getByText('Registro inicial de la beca')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '✕' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('permite al rol autorizado registrar el giro de una beca pendiente', async () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /listado general/i }));
    await screen.findByText('Laura Sofía Ramírez');

    fireEvent.click(screen.getByRole('button', { name: 'Registrar giro' }));

    expect(screen.getByText('Registrar Giro de la Beca')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/referencia del giro/i), {
      target: { value: 'GIR-2026-0099' },
    });

    fireEvent.click(screen.getByRole('button', { name: /confirmar giro/i }));

    await waitFor(() => {
      expect(registrarGiroBeca).toHaveBeenCalledWith(
        'BEC-001',
        expect.objectContaining({
          valorGirado: 350000,
          referenciaGiro: 'GIR-2026-0099',
        }),
      );
    });

    expect(await screen.findByRole('status')).toHaveTextContent(/giro de la beca fue registrado/i);
  });

  it('permite conciliar el giro de una beca ya girada contra el extracto bancario', async () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /listado general/i }));
    await screen.findByText('Carlos Andrés Peña');

    fireEvent.click(screen.getByRole('button', { name: 'Conciliar' }));

    expect(screen.getByText('Conciliar Giro de la Beca')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/referencia del extracto/i), {
      target: { value: 'EXT-445566' },
    });

    fireEvent.click(screen.getByRole('button', { name: /confirmar conciliación/i }));

    await waitFor(() => {
      expect(conciliarBeca).toHaveBeenCalledWith(
        'BEC-002',
        expect.objectContaining({
          referenciaExtracto: 'EXT-445566',
          valorConciliado: 180000,
        }),
        'CONTABILIDAD',
      );
    });

    expect(await screen.findByRole('status')).toHaveTextContent(/fue conciliado exitosamente/i);
  });

  it('permite consultar becas por número de documento en la pestaña de consulta', async () => {
    renderPage();
    await waitFor(() => expect(getBecas).toHaveBeenCalled());

    fireEvent.click(screen.getByRole('button', { name: /consultar por documento/i }));

    fireEvent.change(screen.getByLabelText(/número de documento del estudiante/i), {
      target: { value: '1088345678' },
    });

    fireEvent.click(screen.getByRole('button', { name: /consultar historial/i }));

    expect(
      await screen.findByText('Historial de becas para documento: 1088345678'),
    ).toBeInTheDocument();
    expect(screen.getByText('Laura Sofía Ramírez')).toBeInTheDocument();
  });
});
