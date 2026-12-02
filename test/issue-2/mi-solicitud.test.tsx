import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  completeApplicantProfile,
  getApplicantOnboardingStatus,
} from '../../src/api/client';
import { MiSolicitudPage } from '../../src/pages/MiSolicitudPage';
import type { ApplicantOnboardingStatus } from '../../src/types';

vi.mock('../../src/api/client', () => ({
  completeApplicantProfile: vi.fn(),
  getApplicantOnboardingStatus: vi.fn(),
}));

const approvedStatus: ApplicantOnboardingStatus = {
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
};

const waitingStatus: ApplicantOnboardingStatus = {
  ...approvedStatus,
  aspirante: {
    id: 'aspirant-1',
    nombreCompleto: 'María Gómez',
    numDoc: 'CC-123456789',
    programa: 'Ingeniería de Sistemas',
    promedio: 4.2,
    edad: 19,
    esMenorDeEdad: false,
  },
  listaEspera: {
    id: 'entry-1',
    estado: 'pendiente',
    createdAt: '2026-02-02T10:00:00.000Z',
  },
};

function renderPage() {
  return render(<MemoryRouter><MiSolicitudPage /></MemoryRouter>);
}

describe('Applicant onboarding', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getApplicantOnboardingStatus).mockResolvedValue(approvedStatus);
    vi.mocked(completeApplicantProfile).mockResolvedValue(waitingStatus);
  });

  it('creates a profile and shows the applicant as waiting for a room', async () => {
    renderPage();
    await screen.findByRole('heading', { name: 'Completa tu perfil' });

    fireEvent.change(screen.getByLabelText('Edad *'), { target: { value: '19' } });
    fireEvent.change(screen.getByLabelText('Promedio académico (0.0 a 5.0) *'), {
      target: { value: '4.2' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar y entrar a lista de espera' }));

    await waitFor(() => {
      expect(completeApplicantProfile).toHaveBeenCalledWith({ edad: 19, promedio: 4.2 });
    });
    expect(await screen.findByRole('heading', { name: 'Estás en lista de espera' })).toBeInTheDocument();
    expect(screen.getAllByText('Espera asignación')).toHaveLength(2);
  });
});
