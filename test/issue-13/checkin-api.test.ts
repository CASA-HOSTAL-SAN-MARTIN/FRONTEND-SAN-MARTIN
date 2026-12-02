import { AxiosHeaders, type AxiosAdapter } from 'axios';
import { afterEach, describe, expect, it } from 'vitest';
import { apiClient, getCheckIns, uploadEvidenciasCheckIn } from '../../src/api/client';

const originalAdapter = apiClient.defaults.adapter;

afterEach(() => {
  apiClient.defaults.adapter = originalAdapter;
});

describe('Check-in API response normalization', () => {
  it('maps backend inventory and evidence fields to the Check-in UI contract', async () => {
    const adapter: AxiosAdapter = async (config) => ({
      data: [{
        id: 'check-in-1',
        estudianteId: 'resident-1',
        habitacionId: '203',
        camaId: null,
        fechaIngreso: '2026-03-02T10:00:00.000Z',
        firma: 'Laura Gómez',
        creadoPor: 'ADMIN_SISTEMA',
        observaciones: 'Recibida en buen estado',
        createdAt: '2026-03-02T10:00:00.000Z',
        elementos: [{
          id: 'item-1',
          ambiente: 'Habitación',
          nombre: 'Cama',
          estado: 'bueno',
          observaciones: 'Sin daños',
        }],
        evidencias: [{
          id: 'evidence-1',
          url: 'https://example.test/room.jpg',
          nombreArchivo: 'room.jpg',
          descripcion: 'Habitación',
        }],
      }],
      status: 200,
      statusText: 'OK',
      headers: new AxiosHeaders(),
      config,
    });
    apiClient.defaults.adapter = adapter;

    await expect(getCheckIns()).resolves.toMatchObject([{
      habitacion: '203',
      camaId: undefined,
      items: [{
        id: 'item-1',
        ambiente: 'Habitación',
        elemento: 'Cama',
        estado: 'bueno',
        observacion: 'Sin daños',
      }],
      evidencias: [{
        id: 'evidence-1',
        nombre: 'room.jpg',
        ambiente: 'Habitación',
        url: 'https://example.test/room.jpg',
      }],
      observacionesGenerales: 'Recibida en buen estado',
    }]);
  });

  it('maps uploaded evidence file names to the UI contract', async () => {
    const adapter: AxiosAdapter = async (config) => ({
      data: [{
        id: 'evidence-1',
        url: 'https://example.test/room.jpg',
        nombreArchivo: 'room.jpg',
        descripcion: 'Habitación',
      }],
      status: 200,
      statusText: 'OK',
      headers: new AxiosHeaders(),
      config,
    });
    apiClient.defaults.adapter = adapter;

    await expect(uploadEvidenciasCheckIn('check-in-1', [
      new File(['photo'], 'room.jpg', { type: 'image/jpeg' }),
    ])).resolves.toEqual([{
      id: 'evidence-1',
      url: 'https://example.test/room.jpg',
      nombre: 'room.jpg',
      ambiente: 'Habitación',
    }]);
  });

  it('surfaces an invalid list response instead of treating it as empty', async () => {
    const adapter: AxiosAdapter = async (config) => ({
      data: { unexpected: true },
      status: 200,
      statusText: 'OK',
      headers: new AxiosHeaders(),
      config,
    });
    apiClient.defaults.adapter = adapter;

    await expect(getCheckIns()).rejects.toThrow(
      'La API devolvió una respuesta inválida al listar los check-ins.',
    );
  });
});
