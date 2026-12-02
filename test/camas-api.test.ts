import { AxiosHeaders, type AxiosAdapter } from 'axios';
import { afterEach, describe, expect, it } from 'vitest';
import { apiClient, getCamas } from '../src/api/client';

const originalAdapter = apiClient.defaults.adapter;

describe('getCamas', () => {
  afterEach(() => {
    apiClient.defaults.adapter = originalAdapter;
  });

  it('normaliza la habitación relacionada que entrega la API', async () => {
    const adapter: AxiosAdapter = async (config) => ({
      data: [
        { id: 'cama-01', estado: 'ocupado', habitacion: { id: 'habitacion-01', numero: 1 } },
        { id: 'cama-02', estado: 'disponible', habitacion: { id: 'habitacion-01', numero: 1 } },
        { id: 'cama-03', estado: 'bloqueado', habitacion: { id: 'habitacion-09', numero: 9 } },
      ],
      status: 200,
      statusText: 'OK',
      headers: new AxiosHeaders(),
      config,
    });
    apiClient.defaults.adapter = adapter;

    await expect(getCamas()).resolves.toEqual([
      {
        id: 'cama-01',
        piso: 1,
        habitacion: '1',
        numero: '1',
        estado: 'ocupada',
        motivoBloqueo: undefined,
      },
      {
        id: 'cama-02',
        piso: 1,
        habitacion: '1',
        numero: '2',
        estado: 'disponible',
        motivoBloqueo: undefined,
      },
      {
        id: 'cama-03',
        piso: 2,
        habitacion: '9',
        numero: '1',
        estado: 'bloqueada',
        motivoBloqueo: undefined,
      },
    ]);
  });
});
