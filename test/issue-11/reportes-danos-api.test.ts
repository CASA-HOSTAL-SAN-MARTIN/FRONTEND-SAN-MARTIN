import { AxiosHeaders, type AxiosAdapter } from 'axios';
import { afterEach, describe, expect, it } from 'vitest';
import { apiClient, createReporteDano, getReportesDanos } from '../../src/api/client';

const originalAdapter = apiClient.defaults.adapter;

afterEach(() => {
  apiClient.defaults.adapter = originalAdapter;
});

describe('Reportes de daños API', () => {
  it('maps maintenance ticket locations to the damage-report contract', async () => {
    const adapter: AxiosAdapter = async (config) => {
      expect(config.url).toBe('/api/reportes-danos/tickets');
      return {
        data: [{
          id: 'ticket-1',
          ubicacion: '204',
          descripcion: 'La ducha no tiene presión de agua.',
          prioridad: 'alta',
          estado: 'pendiente',
          createdAt: '2026-04-04T10:00:00.000Z',
        }],
        status: 200,
        statusText: 'OK',
        headers: new AxiosHeaders(),
        config,
      };
    };
    apiClient.defaults.adapter = adapter;

    await expect(getReportesDanos()).resolves.toMatchObject([{
      id: 'ticket-1',
      habitacion: '204',
      descripcion: 'La ducha no tiene presión de agua.',
      prioridad: 'alta',
      estado: 'pendiente',
    }]);
  });

  it('normalizes the ticket returned after creating a report', async () => {
    const adapter: AxiosAdapter = async (config) => {
      expect(config.url).toBe('/api/reportes-danos/tickets');
      return {
        data: {
          id: 'ticket-2',
          ubicacion: '205',
          descripcion: 'La ventana no cierra correctamente.',
          prioridad: 'media',
          estado: 'pendiente',
        },
        status: 201,
        statusText: 'Created',
        headers: new AxiosHeaders(),
        config,
      };
    };
    apiClient.defaults.adapter = adapter;

    await expect(createReporteDano({
      habitacion: '205',
      descripcion: 'La ventana no cierra correctamente.',
      prioridad: 'media',
      motivoSinEvidencia: 'No pude tomar una foto.',
    })).resolves.toMatchObject({
      id: 'ticket-2',
      habitacion: '205',
      estado: 'pendiente',
    });
  });
});
