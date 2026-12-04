export type EstadoItemInventario = 'bueno' | 'regular' | 'malo' | 'no_aplica';

export type ItemInventario = {
  id: string;
  ambiente: string;
  elemento: string;
  estado: EstadoItemInventario;
  observacion?: string;
};

export type CheckInPayload = {
  estudianteId: string;
  habitacion: string;
  camaId?: string;
  fechaIngreso: string;
  items: ItemInventario[];
  observacionesGenerales?: string;
  firma: string;
  creadoPor?: string;
};

export type EvidenciaCheckIn = {
  id?: string;
  nombre: string;
  ambiente?: string;
  url?: string | null;
};

export type CheckIn = Omit<CheckInPayload, 'items'> & {
  id: string;
  numero?: string | number;
  estado?: string;
  estudianteNombre?: string | null;
  estudianteDocumento?: string | null;
  estudiantePrograma?: string | null;
  items: ItemInventario[];
  evidencias?: EvidenciaCheckIn[];
  fechaRegistro?: string;
  createdAt?: string;
};
