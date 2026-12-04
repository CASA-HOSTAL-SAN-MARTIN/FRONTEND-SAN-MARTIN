import type { UserRole } from '../types';

export const roleAccess = {
  admin: ['ADMIN_SISTEMA', 'COORDINACION_BIENESTAR', 'ADMIN_FUNDACION'] satisfies UserRole[],
  reception: ['MONITORA', 'PORTERIA'] satisfies UserRole[],
  residents: ['ASPIRANTE_RESIDENTE', 'ACUDIENTE'] satisfies UserRole[],
  beds: ['ADMIN_SISTEMA', 'COORDINACION_BIENESTAR', 'ADMIN_FUNDACION', 'MONITORA', 'PORTERIA', 'TECNICO_MANTENIMIENTO'] satisfies UserRole[],
  informes: ['ADMIN_SISTEMA', 'COORDINACION_BIENESTAR', 'ADMIN_FUNDACION', 'MONITORA', 'TECNICO_MANTENIMIENTO', 'CONTABILIDAD'] satisfies UserRole[],
  aspirants: ['ADMIN_SISTEMA', 'COORDINACION_BIENESTAR', 'ADMIN_FUNDACION'] satisfies UserRole[],
  waitlist: ['ADMIN_SISTEMA', 'COORDINACION_BIENESTAR', 'ADMIN_FUNDACION', 'MONITORA'] satisfies UserRole[],
  contracts: ['ADMIN_SISTEMA', 'ADMIN_FUNDACION', 'CONTABILIDAD'] satisfies UserRole[],
  maintenance: ['ADMIN_SISTEMA', 'COORDINACION_BIENESTAR', 'ADMIN_FUNDACION', 'MONITORA', 'TECNICO_MANTENIMIENTO'] satisfies UserRole[],
  solicitudes: ['ADMIN_SISTEMA', 'COORDINACION_BIENESTAR'] satisfies UserRole[],
  becas: ['ADMIN_SISTEMA', 'ADMIN_FUNDACION', 'CONTABILIDAD', 'COORDINACION_BIENESTAR'] satisfies UserRole[],
  cartera: ['ADMIN_SISTEMA', 'COORDINACION_BIENESTAR', 'ADMIN_FUNDACION', 'CONTABILIDAD'] satisfies UserRole[],
  damageReports: ['ASPIRANTE_RESIDENTE', 'MONITORA'] satisfies UserRole[],
  checkOut: ['ADMIN_SISTEMA', 'COORDINACION_BIENESTAR', 'ADMIN_FUNDACION', 'MONITORA'] satisfies UserRole[],
  checkin: ['ADMIN_SISTEMA', 'COORDINACION_BIENESTAR', 'MONITORA'] satisfies UserRole[],
  incidentes: ['ADMIN_SISTEMA', 'COORDINACION_BIENESTAR', 'MONITORA'] satisfies UserRole[],
  users: ['ADMIN_SISTEMA'] satisfies UserRole[],
} as const;

export function defaultPathForRole(roles: UserRole[]) {
  if (roles.some((role) => roleAccess.admin.some((adminRole) => adminRole === role))) return '/panel';
  if (roles.includes('ASPIRANTE_RESIDENTE')) return '/mi-solicitud';
  if (roles.some((role) => roleAccess.solicitudes.some((staffRole) => staffRole === role))) return '/solicitudes';
  if (roles.includes('CONTABILIDAD')) return '/contratos';
  if (roles.some((role) => roleAccess.beds.some((bedRole) => bedRole === role))) return '/camas';
  return '/panel';
}
