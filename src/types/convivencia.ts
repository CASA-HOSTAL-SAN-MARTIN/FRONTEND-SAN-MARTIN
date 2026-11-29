export type CategoriaIncidente =
  | 'convivencia'
  | 'dano_bienes'
  | 'ruido'
  | 'visitas'
  | 'agresion'
  | 'otro';

export type GravedadIncidente = 'leve' | 'grave' | 'muy_grave';

export type EstadoIncidente = 'registrado' | 'en_revision' | 'sancionado' | 'cerrado';

export type RolImplicado = 'residente' | 'visitante' | 'personal';

export type Implicado = {
  nombre: string;
  numeroDocumento: string;
  rol: RolImplicado;
};

export type IncidentePayload = {
  categoria: CategoriaIncidente;
  gravedad: GravedadIncidente;
  fecha: string; // YYYY-MM-DD
  hora?: string; // HH:mm
  lugar: string;
  descripcion: string;
  implicados: Implicado[];
  sancion?: string;
  evidenciaNombre?: string;
  reportadoPor?: string;
};

export type MovimientoIncidente = {
  id: string;
  estado: EstadoIncidente;
  fecha: string;
  detalle: string;
  responsable?: string | null;
};

export type Incidente = IncidentePayload & {
  id: string;
  estado: EstadoIncidente;
  fechaRegistro: string;
  evidenciaUrl?: string | null;
  historial?: MovimientoIncidente[];
};
