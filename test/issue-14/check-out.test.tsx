import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createCheckOut,
  getCheckIn,
  getCheckIns,
  getCheckOutComparacion,
} from '../../src/api/client';
import { CheckOutPage } from '../../src/pages/CheckOutPage';
import type { CheckIn, CheckOut, CheckOutComparacion } from '../../src/types/check-out';

vi.mock('../../src/api/client', () => ({
  createCheckOut: vi.fn(),
  getCheckIn: vi.fn(),
  getCheckIns: vi.fn(),
  getCheckOutComparacion: vi.fn(),
}));

const checkIns: CheckIn[] = [
  {
    id: 'checkin-1',
    estudianteId: 'est-1',
    habitacionId: 'hab-101',
    fechaIngreso: '2026-11-01T10:00:00.000Z',
    elementos: [
      { nombre: 'Cama', estado: 'bueno', cantidad: 1 },
      { nombre: 'Escritorio', estado: 'bueno', cantidad: 1 },
    ],
  },
];

const checkOut: CheckOut = {
  id: 'checkout-1',
  checkInId: 'checkin-1',
  fechaSalida: '2026-11-30T15:00:00.000Z',
  firmaSalida: 'Ana Firma',
};

const comparacion: CheckOutComparacion = {
  checkOutId: 'checkout-1',
  checkInId: 'checkin-1',
  elementos: [
    {
      nombre: 'Cama',
      estadoInicial: 'bueno',
      estadoFinal: 'bueno',
      tieneDiferencia: false,
      diferencia: 'Sin diferencia',
    },
    {
      nombre: 'Escritorio',
      estadoInicial: 'bueno',
      estadoFinal: 'dañado',
      tieneDiferencia: true,
      diferencia: 'Daño reportado',
      observacionesFinal: 'Rayón en la superficie',
    },
  ],
  deposito: {
    estado: 'Retención parcial',
    monto: 300000,
    retencion: 50000,
    montoDevolver: 250000,
    moneda: 'COP',
    motivo: 'Daño en escritorio',
  },
};

function renderPage() {
  return render(
    <MemoryRouter>
      <CheckOutPage />
    </MemoryRouter>,
  );
}

describe('Check-out e inventario comparativo (Issue 14)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCheckIns).mockResolvedValue(checkIns);
    vi.mocked(getCheckIn).mockResolvedValue(checkIns[0]);
    vi.mocked(createCheckOut).mockResolvedValue(checkOut);
    vi.mocked(getCheckOutComparacion).mockResolvedValue(comparacion);
  });

  it('permite seleccionar un check-in y muestra el detalle asociado', async () => {
    renderPage();

    const select = await screen.findByLabelText(/Check-in asociado/i);
    fireEvent.change(select, { target: { value: 'checkin-1' } });

    await waitFor(() => {
      expect(getCheckIn).toHaveBeenCalledWith('checkin-1');
    });

    expect(await screen.findByText('Check-in seleccionado')).toBeInTheDocument();
    expect(screen.getByText(/Hab\. hab-101/)).toBeInTheDocument();
  });

  it('registra check-out, muestra diferencias y retención de depósito', async () => {
    renderPage();

    fireEvent.change(await screen.findByLabelText(/Check-in asociado/i), {
      target: { value: 'checkin-1' },
    });
    await screen.findByText('Check-in seleccionado');

    fireEvent.change(screen.getByLabelText(/Firma de salida/i), {
      target: { value: 'Ana Firma' },
    });

    fireEvent.change(screen.getByLabelText('Estado elemento 2'), {
      target: { value: 'dañado' },
    });
    fireEvent.change(screen.getByLabelText('Observaciones elemento 2'), {
      target: { value: 'Rayón en la superficie' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Registrar check-out/i }));

    await waitFor(() => {
      expect(createCheckOut).toHaveBeenCalled();
    });

    expect(createCheckOut).toHaveBeenCalledWith(
      expect.objectContaining({
        checkInId: 'checkin-1',
        firmaSalida: 'Ana Firma',
        elementos: expect.arrayContaining([
          expect.objectContaining({ nombre: 'Cama' }),
          expect.objectContaining({ nombre: 'Escritorio', estado: 'dañado' }),
        ]),
      }),
      undefined,
    );

    expect(await screen.findByText(/Check-out #checkout-1 registrado correctamente/i)).toBeInTheDocument();
    expect(await screen.findByText('Inventario inicial vs. salida')).toBeInTheDocument();
    expect(await screen.findByText('Daño reportado')).toBeInTheDocument();
    expect(screen.getByText(/Retención parcial/)).toBeInTheDocument();
    expect(screen.getByText(/Daño en escritorio/)).toBeInTheDocument();
  });

  it('solicita firma de salida antes de enviar', async () => {
    renderPage();

    fireEvent.change(await screen.findByLabelText(/Check-in asociado/i), {
      target: { value: 'checkin-1' },
    });
    await screen.findByText('Check-in seleccionado');

    fireEvent.click(screen.getByRole('button', { name: /Registrar check-out/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('La firma de salida es obligatoria.');
    expect(createCheckOut).not.toHaveBeenCalled();
  });
});
