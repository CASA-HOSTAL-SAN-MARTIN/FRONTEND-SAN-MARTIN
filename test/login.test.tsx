import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { requestPasswordRecovery } from '../src/api/client';
import { useAuth } from '../src/auth/useAuth';
import { LoginPage } from '../src/pages/LoginPage';

vi.mock('../src/api/client', () => ({
  requestPasswordRecovery: vi.fn(),
}));

vi.mock('../src/auth/useAuth', () => ({
  useAuth: vi.fn(),
}));

function renderLogin() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/panel" element={<div>Panel Administrativo</div>} />
        <Route path="/solicitudes" element={<div>Panel Solicitudes</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('LoginPage', () => {
  const loginMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(useAuth).mockReturnValue({
      isAuthenticated: false,
      user: null,
      login: loginMock,
      logout: vi.fn(),
    } as unknown as ReturnType<typeof useAuth>);
  });

  it('muestra el formulario limpio sin botones de acceso rápido ni footer externo', () => {
    renderLogin();

    expect(screen.getByRole('heading', { name: 'Qué bueno verte.' })).toBeInTheDocument();
    expect(screen.getByLabelText('Documento o correo electrónico')).toBeRequired();
    expect(screen.getByLabelText('Contraseña')).toBeRequired();
    expect(screen.getByRole('button', { name: /iniciar sesión/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Enviar enlace' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /volver a la página principal/i })).toHaveAttribute('href', '/');

    expect(screen.queryByText(/acceso rápido de prueba/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/cuentas demo/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/sistema seguro de acceso y gestión/i)).not.toBeInTheDocument();
  });

  it('envía las credenciales ingresadas al sistema de autenticación', async () => {
    loginMock.mockResolvedValue({
      id: 'u1',
      nombre: 'Patricia',
      email: 'bienestar@casasanmartin.edu.co',
      roles: ['COORDINACION_BIENESTAR'],
    });

    renderLogin();
    fireEvent.change(screen.getByLabelText('Documento o correo electrónico'), {
      target: { value: ' bienestar@casasanmartin.edu.co ' },
    });
    fireEvent.change(screen.getByLabelText('Contraseña'), {
      target: { value: 'Secret2026*' },
    });
    fireEvent.submit(screen.getByRole('button', { name: /iniciar sesión/i }).closest('form')!);

    await waitFor(() => {
      expect(loginMock).toHaveBeenCalledWith('bienestar@casasanmartin.edu.co', 'Secret2026*');
    });
    expect(await screen.findByText('Panel Administrativo')).toBeInTheDocument();
  });

  it('solicita recuperación de contraseña cuando hay identificador ingresado', async () => {
    vi.mocked(requestPasswordRecovery).mockResolvedValue({
      message: 'Si la cuenta existe, enviaremos un enlace de recuperación.',
    });

    renderLogin();
    fireEvent.change(screen.getByLabelText('Documento o correo electrónico'), {
      target: { value: 'residente@utp.edu.co' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar enlace' }));

    await waitFor(() => {
      expect(requestPasswordRecovery).toHaveBeenCalledWith('residente@utp.edu.co');
    });
    expect(await screen.findByRole('status')).toHaveTextContent(/enviaremos un enlace/i);
  });
});
