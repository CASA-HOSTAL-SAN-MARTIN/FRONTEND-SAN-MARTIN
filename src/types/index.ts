export type UserRole =
  | 'ADMIN_SISTEMA'
  | 'COORDINACION_BIENESTAR'
  | 'ADMIN_FUNDACION'
  | 'MONITORA'
  | 'TECNICO_MANTENIMIENTO'
  | 'PORTERIA'
  | 'CONTABILIDAD'
  | 'ASPIRANTE_RESIDENTE'
  | 'ACUDIENTE';

export type SolicitudEstado = 'pendiente' | 'en_revision' | 'aprobada' | 'rechazada' | 'cancelada';

export type SolicitudPayload = {
  nombres: string;
  apellidos: string;
  numeroDocumento: string;
  correo: string;
  telefono: string;
  programaAcademico: string;
  universidad: string;
};

export type Solicitud = SolicitudPayload & {
  id: string;
  radicado: string;
  estado: SolicitudEstado;
  motivoCancelacion?: string | null;
  fechaCancelacion?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CamaEstado = 'disponible' | 'ocupada' | 'bloqueada';

export type Cama = {
  id: string;
  piso: number;
  habitacion: string;
  numero: string;
  estado: CamaEstado;
  motivoBloqueo?: string | null;
};

export type Asignacion = {
  id: string;
  estudianteId: string;
  camaId: string;
  cama?: Cama;
  realizadoPor?: string | null;
};

export type HistorialAsignacion = {
  id: string;
  estudianteId: string;
  camaId: string;
  fechaAsignacion: string;
  fechaFinalizacion: string | null;
};

export * from './aspirantes';
export * from './auth';
export * from './becas';
export * from './check-out';
export * from './checkin';
export * from './convivencia';
export * from './contratos';
export * from './estado-cuenta';
export * from './lista-espera';
export * from './mantenimiento';
export * from './pagos';
export * from './reportes-danos';
