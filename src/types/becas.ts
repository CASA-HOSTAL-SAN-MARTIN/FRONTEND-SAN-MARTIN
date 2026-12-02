export type EstadoBeca = 'pendiente' | 'girada' | 'conciliada';

export type TipoBeca = 'alojamiento' | 'manutencion' | 'integral';

export type BecaPayload = {
  estudianteNombre: string;
  numeroDocumento: string;
  estudianteId?: string;
  programaAcademico?: string;
  universidad?: string;
  entidadOtorgante: string;
  tipoBeca: TipoBeca;
  porcentajeCobertura?: number;
  montoMensual: number;
  fechaInicio: string; // YYYY-MM-DD
  fechaFin?: string; // YYYY-MM-DD
  observaciones?: string;
};

export type GiroBecaPayload = {
  fechaGiro: string;
  valorGirado: number;
  referenciaGiro: string;
  bancoEntidad?: string;
  observaciones?: string;
};

export type ConciliacionBecaPayload = {
  fechaConciliacion: string;
  referenciaExtracto: string;
  valorConciliado: number;
  observaciones?: string;
};

export type TipoMovimientoBeca = 'registro' | 'giro' | 'conciliacion';

export type MovimientoBeca = {
  id: string;
  tipo: TipoMovimientoBeca;
  fecha: string;
  detalle: string;
  responsable?: string | null;
};

export type Beca = Omit<
  BecaPayload,
  | 'estudianteNombre'
  | 'numeroDocumento'
  | 'estudianteId'
  | 'programaAcademico'
  | 'universidad'
  | 'entidadOtorgante'
  | 'porcentajeCobertura'
  | 'fechaInicio'
  | 'fechaFin'
  | 'observaciones'
> & {
  id: string;
  estudianteNombre: string | null;
  numeroDocumento: string | null;
  estudianteId?: string | null;
  programaAcademico?: string | null;
  universidad?: string | null;
  residenteId?: string | null;
  entidadFinanciadora?: string | null;
  entidadOtorgante: string | null;
  porcentajeCobertura?: number | null;
  fechaInicio: string | null;
  fechaFin?: string | null;
  observaciones?: string | null;
  estado: EstadoBeca;
  registradoPor?: string | null;
  fechaRegistro: string;
  fechaGiro?: string | null;
  valorGirado?: number | null;
  referenciaGiro?: string | null;
  bancoEntidadGiro?: string | null;
  observacionesGiro?: string | null;
  fechaConciliacion?: string | null;
  referenciaExtracto?: string | null;
  valorConciliado?: number | null;
  observacionesConciliacion?: string | null;
  conciliadoPor?: string | null;
  historial: MovimientoBeca[];
};

export type ResumenBecas = {
  totalBecas: number;
  pendientes: number;
  giradas: number;
  conciliadas: number;
  montoGirado: number;
  montoConciliado: number;
};
