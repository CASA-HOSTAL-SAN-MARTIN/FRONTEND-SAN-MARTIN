import type { UserRole } from './index';

export type CreateUsuarioPayload = {
  correo: string;
  contrasena: string;
  numeroDocumento?: string;
  roles: UserRole[];
};

export type UsuarioCreado = {
  id: string;
  correo: string;
  roles: UserRole[];
  activo: boolean;
};
