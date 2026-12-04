import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createAspirante,
  deleteAspirante,
  getAspirantes,
  retireAspirante,
  updateAspirante,
} from '../../src/api/client';
import { AspirantesPage } from '../../src/pages/AspirantesPage';
import type { Aspirante } from '../../src/types';

vi.mock('../../src/api/client', () => ({
  createAspirante: vi.fn(),
  deleteAspirante: vi.fn(),
  getAspirantes: vi.fn(),
  retireAspirante: vi.fn(),
  updateAspirante: vi.fn(),
}));

vi.mock('../../src/auth/useAuth', () => ({
  useAuth: () => ({
    user: localStorage.getItem('userRole') ? { roles: [localStorage.getItem('userRole')] } : null,
  }),
}));

const mockAspiranteMenor: Aspirante = {
  id: 'd9b1c7a4-3fa0-48e2-9b21-123456789abc',
  nombreCompleto: 'Carlos Rodríguez',
  numDoc: 'TI-1098765432',
  programa: 'Tecnología en Desarrollo de Software',
  promedio: 4.5,
  edad: 17,
  esMenorDeEdad: true,
  activo: true,
};


function renderPage() {
  return render(
    <MemoryRouter>
      <AspirantesPage />
    </MemoryRouter>,
  );
}

function fillRequiredPersonalData(nombre = 'Carlos Rodríguez', doc = 'TI-1098765432', edad = '17') {
  fireEvent.change(screen.getByLabelText('Nombre completo *'), { target: { value: nombre } });
  fireEvent.change(screen.getByLabelText('Número de documento *'), { target: { value: doc } });
  fireEvent.change(screen.getByLabelText('Edad *'), { target: { value: edad } });
}

function fillRequiredAcademicData(programa = 'Tecnología en Desarrollo de Software', promedio = '4.5') {
  fireEvent.change(screen.getByLabelText('Programa académico *'), { target: { value: programa } });
  fireEvent.change(screen.getByLabelText('Promedio académico acumulado *'), { target: { value: promedio } });
}

describe('Issue 2 - Registro y Edición de Datos del Aspirante', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(createAspirante).mockResolvedValue(mockAspiranteMenor);
    vi.mocked(deleteAspirante).mockResolvedValue(undefined);
    vi.mocked(getAspirantes).mockResolvedValue([mockAspiranteMenor]);
    vi.mocked(retireAspirante).mockResolvedValue(undefined);
    vi.mocked(updateAspirante).mockResolvedValue({
      ...mockAspiranteMenor,
      nombreCompleto: 'Carlos Rodríguez Actualizado',
      promedio: 4.8,
    });
  });

  it('mantiene clara la función del módulo sin avisos ni controles de borrador', () => {
    renderPage();

    expect(screen.getByRole('heading', { name: 'Gestión de aspirantes' })).toBeInTheDocument();
    expect(screen.getByText(/Registra la ficha de una persona aspirante/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Ir al formulario/i })).toBeInTheDocument();
    expect(screen.queryByText(/¿Cuál es la diferencia\?/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Guardar borrador|Guardar avance|Cargar borrador/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument();
  });

  it('organiza el formulario en secciones técnicas (personales, académicos, socioeconómicos) y exige campos requeridos', () => {
    renderPage();

    expect(screen.getByText('1. Datos Personales')).toBeInTheDocument();
    expect(screen.getByText('2. Datos Académicos')).toBeInTheDocument();
    expect(screen.getByText('3. Información Socioeconómica')).toBeInTheDocument();

    expect(screen.getByLabelText('Nombre completo *')).toBeRequired();
    expect(screen.getByLabelText('Número de documento *')).toBeRequired();
    expect(screen.getByLabelText('Edad *')).toBeRequired();
    expect(screen.getByLabelText('Programa académico *')).toBeRequired();
    expect(screen.getByLabelText('Promedio académico acumulado *')).toBeRequired();
  });

  it('detecta en tiempo real cuando el aspirante es menor de 18 años y emite la alerta correspondiente', () => {
    renderPage();

    // Iniciar con aspirante de 17 años
    fireEvent.change(screen.getByLabelText('Edad *'), { target: { value: '17' } });

    expect(
      screen.getByText(/Aspirante menor de 18 años detectado/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/requieren autorización firmada por su acudiente/i),
    ).toBeInTheDocument();

    // Cambiar a mayor de 18 años
    fireEvent.change(screen.getByLabelText('Edad *'), { target: { value: '19' } });
    expect(screen.getByText(/Mayor de edad \(≥ 18\)/i)).toBeInTheDocument();
    expect(screen.queryByText(/Aspirante menor de 18 años detectado/i)).not.toBeInTheDocument();
  });

  it('registra un aspirante mediante POST /api/aspirantes y muestra el identificador', async () => {
    renderPage();

    fillRequiredPersonalData('Carlos Rodríguez', 'TI-1098765432', '17');
    fillRequiredAcademicData('Tecnología en Desarrollo de Software', '4.5');

    fireEvent.submit(screen.getByRole('button', { name: 'Registrar aspirante' }).closest('form')!);

    await waitFor(() => {
      expect(createAspirante).toHaveBeenCalledWith({
        nombreCompleto: 'Carlos Rodríguez',
        numDoc: 'TI-1098765432',
        edad: 17,
        programa: 'Tecnología en Desarrollo de Software',
        promedio: 4.5,
      });
    });

    expect(await screen.findByText('¡Aspirante registrado con éxito!')).toBeInTheDocument();
    expect(screen.getByText(mockAspiranteMenor.id)).toBeInTheDocument();
  });

  it('busca fichas por documento, abre su información y permite editarlas', async () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /Directorio de aspirantes/i }));
    await screen.findByText(mockAspiranteMenor.nombreCompleto);
    fireEvent.change(screen.getByLabelText('Buscar ficha'), {
      target: { value: mockAspiranteMenor.numDoc },
    });

    expect(screen.getByText(`Documento: ${mockAspiranteMenor.numDoc}`)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Información' }));
    expect(screen.getByRole('heading', { name: 'Carlos Rodríguez' })).toBeInTheDocument();
    expect(screen.getByText('Menor de edad')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Editar ficha de Carlos Rodríguez' }));

    expect(screen.getByLabelText('Nombre completo *')).toHaveValue(mockAspiranteMenor.nombreCompleto);
    expect(screen.getByLabelText('Promedio académico acumulado *')).toHaveValue(4.5);

    fireEvent.change(screen.getByLabelText('Nombre completo *'), {
      target: { value: 'Carlos Rodríguez Actualizado' },
    });
    fireEvent.change(screen.getByLabelText('Promedio académico acumulado *'), {
      target: { value: '4.8' },
    });

    fireEvent.submit(screen.getByRole('button', { name: 'Guardar cambios' }).closest('form')!);

    await waitFor(() => {
      expect(updateAspirante).toHaveBeenCalledWith(mockAspiranteMenor.id, {
        nombreCompleto: 'Carlos Rodríguez Actualizado',
        numDoc: mockAspiranteMenor.numDoc,
        edad: mockAspiranteMenor.edad,
        programa: mockAspiranteMenor.programa,
        promedio: 4.8,
      });
    });

    expect(
      await screen.findByText('Información del aspirante actualizada correctamente.'),
    ).toBeInTheDocument();
  });

  it('muestra los promedios históricos desconocidos sin inventar un valor', async () => {
    vi.mocked(getAspirantes).mockResolvedValue([{ ...mockAspiranteMenor, promedio: null }]);
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /Directorio de aspirantes/i }));
    await screen.findByText(mockAspiranteMenor.nombreCompleto);
    fireEvent.click(screen.getByRole('button', { name: 'Información' }));

    expect(screen.getByText('No registrado')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Editar ficha de Carlos Rodríguez' }));
    expect(screen.getByLabelText('Promedio académico acumulado *')).toHaveValue(null);
  });

  it('registra en el historial de modificaciones los cambios tras una edición', async () => {
    renderPage();

    fireEvent.click(screen.getByRole('button', { name: /Directorio de aspirantes/i }));
    await screen.findByText(mockAspiranteMenor.nombreCompleto);
    fireEvent.click(screen.getByRole('button', { name: 'Editar ficha de Carlos Rodríguez' }));

    // Cambiar promedio
    fireEvent.change(screen.getByLabelText('Promedio académico acumulado *'), {
      target: { value: '4.8' },
    });
    fireEvent.submit(screen.getByRole('button', { name: 'Guardar cambios' }).closest('form')!);

    await screen.findByText('Información del aspirante actualizada correctamente.');

    // Verificar pestaña de historial
    const historyTab = screen.getByRole('button', { name: /Historial de cambios/i });
    expect(historyTab).toBeInTheDocument();
    fireEvent.click(historyTab);

    expect(screen.getByText('Promedio académico')).toBeInTheDocument();
    expect(screen.getByText('4.5')).toBeInTheDocument();
    expect(screen.getByText('4.8')).toBeInTheDocument();
  });

  it('informa errores de la API de manera clara', async () => {
    vi.mocked(createAspirante).mockRejectedValue({
      isAxiosError: true,
      response: { data: { message: 'El documento ya se encuentra registrado' } },
    });

    renderPage();
    fillRequiredPersonalData();
    fillRequiredAcademicData();

    fireEvent.submit(screen.getByRole('button', { name: 'Registrar aspirante' }).closest('form')!);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'El documento ya se encuentra registrado',
    );
  });

  it('lets an administrator retire an applicant with a reason', async () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: /Directorio de aspirantes/i }));
    await screen.findByText(mockAspiranteMenor.nombreCompleto);
    fireEvent.click(screen.getByRole('button', {
      name: `Dar de baja a ${mockAspiranteMenor.nombreCompleto}`,
    }));
    fireEvent.change(screen.getByLabelText('Motivo de la baja *'), {
      target: { value: 'La persona desistió del proceso.' },
    });
    fireEvent.submit(screen.getByRole('button', { name: 'Confirmar baja' }).closest('form')!);

    await waitFor(() => {
      expect(retireAspirante).toHaveBeenCalledWith(
        mockAspiranteMenor.id,
        'La persona desistió del proceso.',
      );
    });
    expect(await screen.findByRole('status')).toHaveTextContent(/dada de baja/);
    expect(screen.getByText(mockAspiranteMenor.nombreCompleto)).toBeInTheDocument();
    expect(screen.getByText('Inactiva')).toBeInTheDocument();
  });

  it('lets an administrator permanently delete a retired applicant after confirmation', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    localStorage.setItem('userRole', 'ADMIN_SISTEMA');
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: /Directorio de aspirantes/i }));
    await screen.findByText(mockAspiranteMenor.nombreCompleto);
    fireEvent.click(screen.getByRole('button', {
      name: `Dar de baja a ${mockAspiranteMenor.nombreCompleto}`,
    }));
    fireEvent.change(screen.getByLabelText('Motivo de la baja *'), {
      target: { value: 'La persona desistió del proceso.' },
    });
    fireEvent.submit(screen.getByRole('button', { name: 'Confirmar baja' }).closest('form')!);
    await screen.findByText('Inactiva');

    fireEvent.click(screen.getByRole('button', {
      name: `Eliminar permanentemente ficha de ${mockAspiranteMenor.nombreCompleto}`,
    }));

    await waitFor(() => {
      expect(deleteAspirante).toHaveBeenCalledWith(mockAspiranteMenor.id);
    });
    expect(await screen.findByRole('status')).toHaveTextContent(/eliminó permanentemente/);
    expect(screen.queryByText(mockAspiranteMenor.nombreCompleto)).not.toBeInTheDocument();
  });
});
