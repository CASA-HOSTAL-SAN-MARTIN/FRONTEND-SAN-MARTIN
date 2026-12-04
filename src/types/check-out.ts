export type ElementoInventario = {
  id?: string;
  nombre: string;
  estado: string;
  cantidad?: number | null;
  observaciones?: string | null;
};

export type CheckInResumen = {
  id: string;
  estudianteId?: string;
  estudianteNombre?: string | null;
  estudianteDocumento?: string | null;
  estudiantePrograma?: string | null;
  habitacionId?: string;
  habitacion?: string;
  fechaIngreso?: string;
  observaciones?: string | null;
  observacionesGenerales?: string | null;
  elementos?: ElementoInventario[];
  items?: Array<{ nombre?: string; elemento?: string; estado?: string; cantidad?: number; observacion?: string; observaciones?: string }>;
  evidencias?: Array<{ id?: string; url?: string | null; nombre?: string }>;
  createdAt?: string;
  updatedAt?: string;
};

export type ElementoComparacion = {
  nombre: string;
  estadoInicial?: string | null;
  estadoFinal?: string | null;
  cantidadInicial?: number | null;
  cantidadFinal?: number | null;
  observacionesInicial?: string | null;
  observacionesFinal?: string | null;
  diferencia?: string | null;
  tieneDiferencia?: boolean;
  danoDetectado?: boolean;
};

export type DepositoInfo = {
  monto?: number | null;
  moneda?: string | null;
  retencion?: number | null;
  montoRetenido?: number | null;
  montoDevolver?: number | null;
  estado?: string | null;
  motivo?: string | null;
  observaciones?: string | null;
};

export type CheckOutPayload = {
  checkInId: string;
  fechaSalida: string;
  observaciones?: string;
  firmaSalida?: string;
  elementos: Array<{
    nombre: string;
    estado: string;
    cantidad?: number;
    observaciones?: string;
  }>;
};

export type CheckOut = {
  id: string;
  checkInId?: string;
  estudianteId?: string;
  estudianteNombre?: string | null;
  estudianteDocumento?: string | null;
  habitacionId?: string;
  fechaSalida?: string;
  observaciones?: string | null;
  firmaSalida?: string | null;
  elementos?: ElementoInventario[];
  evidencias?: Array<{ id?: string; url?: string | null; nombre?: string }>;
  deposito?: DepositoInfo | null;
  createdAt?: string;
  updatedAt?: string;
};

export type CheckOutComparacion = {
  id?: string;
  checkInId?: string;
  checkOutId?: string;
  checkIn?: CheckInResumen | null;
  checkOut?: CheckOut | null;
  elementos?: ElementoComparacion[];
  diferencias?: ElementoComparacion[];
  observaciones?: string | null;
  deposito?: DepositoInfo | null;
};
