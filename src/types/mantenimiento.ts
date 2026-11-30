export type EstadoTicketMantenimiento = 'pendiente' | 'en_proceso' | 'solucionado';

export type TicketMantenimiento = {
  id: string;
  ubicacion: string;
  descripcion: string;
  prioridad: string;
  estado: string;
};
