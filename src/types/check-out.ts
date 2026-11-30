export type ElementoInventario = {
  id?: string;
  nombre: string;
  estado: string;
  cantidad?: number | null;
  observaciones?: string | null;
};

export type CheckIn = {
  id: string;
  estudianteId?: string;
  habitacionId?: string;
  fechaIngreso?: string;
  observaciones?: string | null;
  elementos?: ElementoInventario[];
  evidencias?: Array<{ id?: string; url?: string; nombre?: string }>;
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
  habitacionId?: string;
  fechaSalida?: string;
  observaciones?: string | null;
  firmaSalida?: string | null;
  elementos?: ElementoInventario[];
  evidencias?: Array<{ id?: string; url?: string; nombre?: string }>;
  deposito?: DepositoInfo | null;
  createdAt?: string;
  updatedAt?: string;
};

export type CheckOutComparacion = {
  id?: string;
  checkInId?: string;
  checkOutId?: string;
  checkIn?: CheckIn | null;
  checkOut?: CheckOut | null;
  elementos?: ElementoComparacion[];
  diferencias?: ElementoComparacion[];
  observaciones?: string | null;
  deposito?: DepositoInfo | null;
};
