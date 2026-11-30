export type PrioridadReporteDano = 'baja' | 'media' | 'alta';

export type ReporteDanoPayload = {
  habitacion: string;
  descripcion: string;
  prioridad: PrioridadReporteDano;
  motivoSinEvidencia?: string;
};

export type ReporteDano = ReporteDanoPayload & {
  id: string;
  numeroReporte?: string | number;
  estado: string;
  fechaRegistro?: string;
  createdAt?: string;
  evidenciaUrl?: string | null;
};
