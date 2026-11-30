import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getInformeConvivencia,
  getInformeMantenimiento,
  getInformeOcupacion,
  getInformePagos,
} from '../../src/api/client';
import { InformesPage } from '../../src/pages/InformesPage';

vi.mock('../../src/api/client', () => ({
  getInformeConvivencia: vi.fn(),
  getInformeMantenimiento: vi.fn(),
  getInformeOcupacion: vi.fn(),
  getInformePagos: vi.fn(),
}));

const occupancy = [
  { id: 'occ-1', fecha: '2026-04-02', piso: 1, estado: 'ocupado', residente: 'Ana Pérez', camasOcupadas: 14 },
  { id: 'occ-2', fecha: '2026-04-10', piso: 2, estado: 'pendiente', residente: 'Carlos Ruiz', camasOcupadas: 18 },
];

function renderPage() {
  return render(<MemoryRouter><InformesPage /></MemoryRouter>);
}

describe('Dashboard de informes (Issue 16)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getInformeOcupacion).mockResolvedValue(occupancy);
    vi.mocked(getInformePagos).mockResolvedValue([{ id: 'pay-1', totalPagado: 120000 }]);
    vi.mocked(getInformeConvivencia).mockResolvedValue([{ id: 'case-1', estado: 'abierto' }]);
    vi.mocked(getInformeMantenimiento).mockResolvedValue([{ id: 'ticket-1', estado: 'pendiente' }]);
  });

  it('carga los cuatro informes y muestra totales derivados de los resultados', async () => {
    renderPage();
    const occupancyReport = screen.getByRole('region', { name: 'Ocupación' });
    expect(await within(occupancyReport).findByText('Total en resultados: 2')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Pagos' })).toHaveTextContent('120000');
    expect(getInformeOcupacion).toHaveBeenCalledTimes(1);
    expect(getInformePagos).toHaveBeenCalledTimes(1);
    expect(getInformeConvivencia).toHaveBeenCalledTimes(1);
    expect(getInformeMantenimiento).toHaveBeenCalledTimes(1);
  });

  it('combina fecha, piso, estado y residente al filtrar los datos recibidos', async () => {
    renderPage();
    const occupancyReport = screen.getByRole('region', { name: 'Ocupación' });
    await within(occupancyReport).findByText('Carlos Ruiz');

    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2026-04-05' } });
    fireEvent.change(screen.getByLabelText('Piso'), { target: { value: '2' } });
    fireEvent.change(screen.getByLabelText('Estado'), { target: { value: 'pendiente' } });
    fireEvent.change(screen.getByLabelText('Residente'), { target: { value: 'carlos' } });

    expect(within(occupancyReport).getByText('Carlos Ruiz')).toBeInTheDocument();
    expect(within(occupancyReport).queryByText('Ana Pérez')).not.toBeInTheDocument();
    expect(within(occupancyReport).getByText('Total en resultados: 1')).toBeInTheDocument();
  });

  it('presenta errores por informe y permite recargar', async () => {
    vi.mocked(getInformePagos).mockRejectedValueOnce(new Error('API unavailable'));
    renderPage();
    const paymentsReport = screen.getByRole('region', { name: 'Pagos' });
    expect(await within(paymentsReport).findByRole('alert')).toHaveTextContent('No fue posible cargar este informe');
    expect(within(paymentsReport).getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });
});
