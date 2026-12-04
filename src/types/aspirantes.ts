export type AspirantePayload = {
  nombreCompleto: string;
  numDoc: string;
  programa: string;
  promedio: number;
  edad: number;
};

export type AspiranteSocioeconomico = {
  estrato?: number | string;
  ciudadOrigen?: string;
  ingresosFamiliares?: string;
  tieneBeca?: boolean;
  observaciones?: string;
};

export type Aspirante = Omit<AspirantePayload, 'promedio'> & {
  id: string;
  promedio: number | null;
  esMenorDeEdad: boolean;
  activo: boolean;
  socioeconomico?: AspiranteSocioeconomico;
  createdAt?: string;
  updatedAt?: string;
};

export type AspiranteAuditEntry = {
  id: string;
  timestamp: string;
  usuario?: string;
  campo: string;
  valorAnterior: string | number | null;
  valorNuevo: string | number | null;
};

export type ApplicantOnboardingStatus = {
  solicitud: {
    id: string;
    radicado: string;
    estado: 'pendiente' | 'en_revision' | 'aprobada' | 'rechazada' | 'cancelada';
    nombres: string;
    apellidos: string;
    numeroDocumento: string;
    correo: string;
    telefono: string;
    programaAcademico: string;
    universidad: string;
    createdAt: string;
  };
  aspirante: Aspirante | null;
  listaEspera: {
    id: string;
    estado: 'pendiente' | 'asignado' | 'retirado';
    createdAt: string;
  } | null;
  asignacion: {
    camaId: string;
    habitacionNumero: number;
    fechaAsignacion: string;
  } | null;
};

export type CompleteApplicantProfilePayload = {
  edad: number;
  promedio: number;
};
