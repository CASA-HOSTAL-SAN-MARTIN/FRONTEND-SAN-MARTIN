import axios from 'axios';
import { expireStoredSession, getStoredToken } from '../auth/authStorage';
import type {
  Aspirante,
  AspirantePayload,
  ApplicantOnboardingStatus,
  CompleteApplicantProfilePayload,
  Asignacion,
  AsignacionActivaEstudiante,
  Cama,
  CamaEstado,
  EntradaListaEspera,
  HistorialAsignacion,
  Solicitud,
  SolicitudPayload,
  SolicitudEstado,
} from '../types';
import type { Contrato, ContratoPayload } from '../types/contratos';
import type { EstadoPago, Pago, PagoPayload, TipoPago } from '../types/pagos';
import type { EstadoTicketMantenimiento, TicketMantenimiento } from '../types/mantenimiento';
import type {
  Beca,
  BecaPayload,
  ConciliacionBecaPayload,
  EstadoBeca,
  GiroBecaPayload,
} from '../types/becas';
import type { CheckIn, CheckInPayload, EstadoItemInventario } from '../types/checkin';
import type {
  CategoriaIncidente,
  EstadoIncidente,
  GravedadIncidente,
  Incidente,
  IncidentePayload,
} from '../types/convivencia';
import type { ReporteDano, ReporteDanoPayload } from '../types/reportes-danos';
import type { CheckOut, CheckOutComparacion, CheckOutPayload } from '../types/check-out';

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:3000',
});

apiClient.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError(error) && error.response?.status === 401 && getStoredToken()) {
      expireStoredSession();
    }
    return Promise.reject(error);
  },
);

export async function createSolicitud(payload: SolicitudPayload) {
  const { data } = await apiClient.post<Solicitud & { confirmationEmailSent: boolean }>(
    '/api/solicitudes',
    payload,
  );
  return data;
}

export type PublicSolicitudStatus = Pick<Solicitud, 'radicado' | 'estado' | 'createdAt'>;

export async function checkPublicSolicitudStatus(radicado: string, correo: string) {
  const { data } = await apiClient.post<PublicSolicitudStatus>(
    '/api/solicitudes/consultar-estado',
    { radicado, correo },
  );
  return data;
}

export async function getMySolicitud() {
  const { data } = await apiClient.get<Solicitud>('/api/solicitudes/mia');
  return data;
}

export async function getApplicantOnboardingStatus() {
  const { data } = await apiClient.get<ApplicantOnboardingStatus>('/api/aspirante/me');
  return data;
}

export async function completeApplicantProfile(payload: CompleteApplicantProfilePayload) {
  const { data } = await apiClient.post<ApplicantOnboardingStatus>(
    '/api/aspirante/perfil',
    payload,
  );
  return data;
}

export async function getSolicitud(id: string) {
  const { data } = await apiClient.get<Solicitud>(
    `/api/solicitudes/${encodeURIComponent(id)}`,
  );
  return data;
}

export async function getSolicitudes() {
  const { data } = await apiClient.get<Solicitud[]>('/api/solicitudes');
  return data;
}

export async function updateSolicitudEstado(id: string, estado: SolicitudEstado) {
  const { data } = await apiClient.patch<Solicitud & { accountSetupEmailSent?: boolean }>(
    `/api/solicitudes/${encodeURIComponent(id)}/estado`,
    { estado },
  );
  return data;
}

export async function retireSolicitud(id: string, motivo: string) {
  const { data } = await apiClient.post<Solicitud>(
    `/api/solicitudes/${encodeURIComponent(id)}/baja`,
    { motivo },
  );
  return data;
}

export async function deleteSolicitud(id: string) {
  await apiClient.delete(`/api/solicitudes/${encodeURIComponent(id)}`);
}

export async function requestPasswordRecovery(identificador: string) {
  const { data } = await apiClient.post<{ message: string }>(
    '/api/auth/password/recovery',
    { identificador },
  );
  return data;
}

export async function setPassword(token: string, contrasena: string) {
  const { data } = await apiClient.post<{ message: string }>(
    '/api/auth/password/setup',
    { token, contrasena },
  );
  return data;
}

type CamaApiRecord = {
  id: string;
  estado: string;
  habitacion: string | { id: string; numero: number };
  piso?: number;
  numero?: number | string;
  motivoBloqueo?: string | null;
};

function normalizeCamaEstado(estado: string): CamaEstado {
  const normalized = estado.toLocaleLowerCase('es');
  if (normalized === 'ocupado' || normalized === 'ocupada') return 'ocupada';
  if (normalized === 'bloqueado' || normalized === 'bloqueada') return 'bloqueada';
  if (normalized === 'disponible') return 'disponible';
  throw new Error(`El servidor devolvió un estado de cama no válido: ${estado}.`);
}

export async function getCamas() {
  const { data } = await apiClient.get<CamaApiRecord[]>('/api/camas');
  const bedsByRoom = new Map<string, number>();

  return data.map((cama): Cama => {
    const roomNumber = typeof cama.habitacion === 'object'
      ? cama.habitacion.numero
      : Number(cama.habitacion);
    if (!Number.isInteger(roomNumber) || roomNumber < 1 || roomNumber > 24) {
      throw new Error(`El servidor devolvió una habitación no válida para la cama ${cama.id}.`);
    }

    const habitacion = String(roomNumber);
    const bedNumber = (bedsByRoom.get(habitacion) ?? 0) + 1;
    bedsByRoom.set(habitacion, bedNumber);

    return {
      id: cama.id,
      // The 24 numbered rooms span three floors, with eight rooms per floor.
      piso: cama.piso ?? Math.ceil(roomNumber / 8),
      habitacion,
      numero: String(cama.numero ?? bedNumber),
      estado: normalizeCamaEstado(cama.estado),
      motivoBloqueo: cama.motivoBloqueo,
    };
  });
}

export async function createAsignacion(payload: { estudianteId: string; camaId: string }) {
  const { data } = await apiClient.post<Asignacion>('/api/asignaciones', payload);
  return data;
}

export async function getHistorialCama(camaId: string) {
  const { data } = await apiClient.get<HistorialAsignacion[]>(
    `/api/camas/${encodeURIComponent(camaId)}/historial`,
  );
  return data;
}

export async function getAsignacionActivaEstudiante(estudianteId: string) {
  const { data } = await apiClient.get<AsignacionActivaEstudiante>(
    `/api/asignaciones/estudiante/${encodeURIComponent(estudianteId)}/activa`,
  );
  return data;
}

function contratoRequestBody(payload: ContratoPayload, documento?: File) {
  if (!documento) return payload;

  const formData = new FormData();
  formData.append('residente', JSON.stringify(payload.residente));
  formData.append('fechaInicio', payload.fechaInicio);
  if (payload.fechaFin) formData.append('fechaFin', payload.fechaFin);
  formData.append('documento', documento);
  return formData;
}

export async function getContratos() {
  const { data } = await apiClient.get<Contrato[] | { data?: Contrato[] }>('/api/contratos');
  if (Array.isArray(data)) return data;
  return Array.isArray(data.data) ? data.data : [];
}

export async function getContrato(id: string) {
  const { data } = await apiClient.get<Contrato>(
    `/api/contratos/${encodeURIComponent(id)}`,
  );
  return data;
}

export async function createContrato(payload: ContratoPayload, documento?: File) {
  const { data } = await apiClient.post<Contrato>(
    '/api/contratos',
    contratoRequestBody(payload, documento),
  );
  return data;
}

export async function updateContrato(id: string, payload: ContratoPayload, documento?: File) {
  const { data } = await apiClient.put<Contrato>(
    `/api/contratos/${encodeURIComponent(id)}`,
    contratoRequestBody(payload, documento),
  );
  return data;
}

function pagoRequestBody(payload: PagoPayload, comprobante?: File) {
  if (!comprobante) return payload;

  const formData = new FormData();
  formData.append('tipoPago', payload.tipoPago);
  formData.append('residenteNombre', payload.residenteNombre);
  formData.append('numeroDocumento', payload.numeroDocumento);
  if (payload.residenteId) formData.append('residenteId', payload.residenteId);
  if (payload.contratoId) formData.append('contratoId', payload.contratoId);
  formData.append('monto', String(payload.monto));
  formData.append('fechaPago', payload.fechaPago);
  if (payload.periodo) formData.append('periodo', payload.periodo);
  formData.append('metodoPago', payload.metodoPago);
  formData.append('referencia', payload.referencia);
  if (payload.bancoEntidad) formData.append('bancoEntidad', payload.bancoEntidad);
  if (payload.observaciones) formData.append('observaciones', payload.observaciones);
  formData.append('comprobante', comprobante);
  return formData;
}

export async function getPagos(params?: {
  tipoPago?: TipoPago;
  estado?: EstadoPago;
  numeroDocumento?: string;
}) {
  const { data } = await apiClient.get<Pago[] | { data?: Pago[] }>('/api/pagos', { params });
  if (Array.isArray(data)) return data;
  return Array.isArray(data.data) ? data.data : [];
}

export async function getPago(id: string) {
  const { data } = await apiClient.get<Pago>(`/api/pagos/${encodeURIComponent(id)}`);
  return data;
}

export async function createPago(payload: PagoPayload, comprobante?: File) {
  const { data } = await apiClient.post<Pago>(
    '/api/pagos',
    pagoRequestBody(payload, comprobante),
  );
  return data;
}

export async function verificarPago(id: string, verificadoPor?: string) {
  const { data } = await apiClient.patch<Pago>(
    `/api/pagos/${encodeURIComponent(id)}/verificar`,
    { verificadoPor },
  );
  return data;
}

export async function rechazarPago(id: string, motivo: string, verificadoPor?: string) {
  const { data } = await apiClient.patch<Pago>(
    `/api/pagos/${encodeURIComponent(id)}/rechazar`,
    { motivo, verificadoPor },
  );
  return data;
}

export async function getEstadosCuenta(params?: {
  estadoMora?: import('../types/estado-cuenta').EstadoMora;
  search?: string;
}) {
  const { data } = await apiClient.get<
    | import('../types/estado-cuenta').EstadoCuentaResidente[]
    | { data?: import('../types/estado-cuenta').EstadoCuentaResidente[] }
  >('/api/estados-cuenta', { params });
  if (Array.isArray(data)) return data;
  return Array.isArray(data.data) ? data.data : [];
}

export async function getEstadoCuentaByDocumento(numeroDocumento: string) {
  const { data } = await apiClient.get<import('../types/estado-cuenta').EstadoCuentaResidente>(
    `/api/estados-cuenta/documento/${encodeURIComponent(numeroDocumento)}`,
  );
  return data;
}

export async function getEstadoCuenta(id: string) {
  const { data } = await apiClient.get<import('../types/estado-cuenta').EstadoCuentaResidente>(
    `/api/estados-cuenta/${encodeURIComponent(id)}`,
  );
  return data;
}

export async function registrarAcuerdoPago(
  residenteId: string,
  payload: {
    fechaCompromiso: string;
    montoCompromiso: number;
    observaciones: string;
    registradoPor?: string;
  },
) {
  const { data } = await apiClient.post<import('../types/estado-cuenta').AcuerdoPago>(
    `/api/estados-cuenta/${encodeURIComponent(residenteId)}/acuerdos-pago`,
    payload,
  );
  return data;
}

export async function getResumenCartera() {
  const { data } = await apiClient.get<import('../types/estado-cuenta').ResumenCartera>(
    '/api/estados-cuenta/resumen-cartera',
  );
  return data;
}

export async function login(
  credentials: import('../types/auth').LoginCredentials,
): Promise<import('../types/auth').AuthResponse> {
  const { data } = await apiClient.post<import('../types/auth').AuthResponse>(
    '/api/auth/login',
    credentials,
  );
  return data;
}

export async function logout(): Promise<void> {
  try {
    await apiClient.post('/api/auth/logout');
  } catch {
    // Si la API falla o está offline, el logout local continúa
  }
}

export async function getPerfil(): Promise<import('../types/auth').User> {
  const { data } = await apiClient.get<import('../types/auth').User>('/api/auth/me');
  return data;
}

export async function createUsuario(payload: import('../types/usuarios').CreateUsuarioPayload) {
  const { data } = await apiClient.post<import('../types/usuarios').UsuarioCreado>(
    '/api/usuarios',
    payload,
  );
  return data;
}

export async function createAspirante(payload: AspirantePayload) {
  const { data } = await apiClient.post<Aspirante>('/api/aspirantes', payload);
  return data;
}

export async function getAspirantes(includeRetired = false) {
  const { data } = await apiClient.get<Aspirante[]>('/api/aspirantes', {
    params: includeRetired ? { incluirBaja: true } : undefined,
  });
  return data;
}

export async function getAspirante(id: string) {
  const { data } = await apiClient.get<Aspirante>(
    `/api/aspirantes/${encodeURIComponent(id)}`,
  );
  return data;
}

export async function updateAspirante(id: string, payload: AspirantePayload) {
  const { data } = await apiClient.put<Aspirante>(
    `/api/aspirantes/${encodeURIComponent(id)}`,
    payload,
  );
  return data;
}

export async function retireAspirante(id: string, motivo: string) {
  await apiClient.post<void>(
    `/api/aspirantes/${encodeURIComponent(id)}/baja`,
    { motivo },
  );
}

export async function deleteAspirante(id: string) {
  await apiClient.delete(`/api/aspirantes/${encodeURIComponent(id)}`);
}

export async function getListaEspera() {
  const { data } = await apiClient.get<EntradaListaEspera[]>('/api/lista-espera');
  return data;
}

export async function createEntradaListaEspera(payload: Partial<EntradaListaEspera>) {
  const { data } = await apiClient.post<EntradaListaEspera>('/api/lista-espera', payload);
  return data;
}

export async function updateEntradaListaEspera(
  id: string,
  payload: Partial<EntradaListaEspera>,
) {
  const { data } = await apiClient.patch<EntradaListaEspera>(
    `/api/lista-espera/${encodeURIComponent(id)}`,
    payload,
  );
  return data;
}

function incidenteRequestBody(payload: IncidentePayload, evidencia?: File) {
  if (!evidencia) return payload;

  const formData = new FormData();
  formData.append('categoria', payload.categoria);
  formData.append('gravedad', payload.gravedad);
  formData.append('fecha', payload.fecha);
  if (payload.hora) formData.append('hora', payload.hora);
  formData.append('lugar', payload.lugar);
  formData.append('descripcion', payload.descripcion);
  formData.append('implicados', JSON.stringify(payload.implicados));
  if (payload.sancion) formData.append('sancion', payload.sancion);
  if (payload.reportadoPor) formData.append('reportadoPor', payload.reportadoPor);
  formData.append('evidencia', evidencia);
  return formData;
}

export async function getIncidentes(params?: {
  categoria?: CategoriaIncidente;
  gravedad?: GravedadIncidente;
  estado?: EstadoIncidente;
}) {
  const { data } = await apiClient.get<Incidente[] | { data?: Incidente[] }>('/api/incidentes', {
    params,
  });
  if (Array.isArray(data)) return data;
  return Array.isArray(data.data) ? data.data : [];
}

export async function getIncidente(id: string) {
  const { data } = await apiClient.get<Incidente>(`/api/incidentes/${encodeURIComponent(id)}`);
  return data;
}

export async function createIncidente(payload: IncidentePayload, evidencia?: File) {
  const { data } = await apiClient.post<Incidente>(
    '/api/incidentes',
    incidenteRequestBody(payload, evidencia),
  );
  return data;
}

export async function getInformeOcupacion() {
  const { data } = await apiClient.get<unknown>('/api/informes/ocupacion');
  return data;
}

export async function getInformePagos() {
  const { data } = await apiClient.get<unknown>('/api/informes/pagos');
  return data;
}

export async function getInformeConvivencia() {
  const { data } = await apiClient.get<unknown>('/api/informes/convivencia');
  return data;
}

export async function getInformeMantenimiento() {
  const { data } = await apiClient.get<unknown>('/api/informes/mantenimiento');
  return data;
}

export async function getIncidentesResidente(residenteId: string) {
  const { data } = await apiClient.get<Incidente[] | { data?: Incidente[] }>(
    `/api/residentes/${encodeURIComponent(residenteId)}/incidentes`,
  );
  if (Array.isArray(data)) return data;
  return Array.isArray(data.data) ? data.data : [];
}

function reporteDanoRequestBody(payload: ReporteDanoPayload, evidencia?: File) {
  const formData = new FormData();
  formData.append('habitacion', payload.habitacion);
  formData.append('descripcion', payload.descripcion);
  formData.append('prioridad', payload.prioridad);
  if (payload.motivoSinEvidencia) {
    formData.append('motivoSinEvidencia', payload.motivoSinEvidencia);
  }
  if (evidencia) formData.append('evidencia', evidencia);
  return formData;
}

type ReporteDanoApiResponse = Omit<ReporteDano, 'habitacion'> & {
  habitacion?: string;
  ubicacion?: string;
};

function normalizeReporteDano(report: ReporteDanoApiResponse): ReporteDano {
  const habitacion = report.habitacion ?? report.ubicacion;
  if (!habitacion) throw new Error('La API devolvió un reporte de daño sin habitación.');
  return { ...report, habitacion };
}

export async function getReportesDanos() {
  const { data } = await apiClient.get<ReporteDanoApiResponse[] | { data?: ReporteDanoApiResponse[] }>(
    '/api/reportes-danos/tickets',
  );
  if (Array.isArray(data)) return data.map(normalizeReporteDano);
  if (Array.isArray(data.data)) return data.data.map(normalizeReporteDano);
  throw new Error('La API devolvió una respuesta inválida al listar los reportes de daños.');
}

export async function createReporteDano(payload: ReporteDanoPayload, evidencia?: File) {
  const { data } = await apiClient.post<ReporteDanoApiResponse>(
    '/api/reportes-danos/tickets',
    reporteDanoRequestBody(payload, evidencia),
  );
  return normalizeReporteDano(data);
}

export async function getBecas(params?: {
  estado?: EstadoBeca;
  numeroDocumento?: string;
}) {
  const { data } = await apiClient.get<Beca[] | { data?: Beca[] }>('/api/becas', { params });
  if (Array.isArray(data)) return data;
  return Array.isArray(data.data) ? data.data : [];
}

export async function getBeca(id: string) {
  const { data } = await apiClient.get<Beca>(`/api/becas/${encodeURIComponent(id)}`);
  return data;
}

export async function createBeca(payload: BecaPayload) {
  const { data } = await apiClient.post<Beca>('/api/becas', payload);
  return data;
}

export async function updateBeca(
  id: string,
  payload: Partial<BecaPayload> & {
    estado?: EstadoBeca;
    fechaGiro?: string;
    valorGirado?: number;
    referenciaGiro?: string;
    bancoEntidadGiro?: string;
    observacionesGiro?: string;
    fechaConciliacion?: string;
    referenciaExtracto?: string;
    valorConciliado?: number;
    observacionesConciliacion?: string;
    conciliadoPor?: string;
  },
) {
  const { data } = await apiClient.put<Beca>(`/api/becas/${encodeURIComponent(id)}`, payload);
  return data;
}

export async function registrarGiroBeca(id: string, payload: GiroBecaPayload) {
  return updateBeca(id, {
    estado: 'girada',
    fechaGiro: payload.fechaGiro,
    valorGirado: payload.valorGirado,
    referenciaGiro: payload.referenciaGiro,
    bancoEntidadGiro: payload.bancoEntidad,
    observacionesGiro: payload.observaciones,
  });
}

export async function conciliarBeca(
  id: string,
  payload: ConciliacionBecaPayload,
  conciliadoPor?: string,
) {
  return updateBeca(id, {
    estado: 'conciliada',
    fechaConciliacion: payload.fechaConciliacion,
    referenciaExtracto: payload.referenciaExtracto,
    valorConciliado: payload.valorConciliado,
    observacionesConciliacion: payload.observaciones,
    conciliadoPor,
  });
}

export async function getTicketsMantenimiento() {
  const { data } = await apiClient.get<
    TicketMantenimiento[] | { data?: TicketMantenimiento[] }
  >('/api/mantenimiento');
  if (Array.isArray(data)) return data;
  return Array.isArray(data.data) ? data.data : [];
}

export async function updateTicketMantenimiento(
  id: string,
  estado: EstadoTicketMantenimiento,
) {
  const { data } = await apiClient.patch<TicketMantenimiento>(
    `/api/mantenimiento/tickets/${encodeURIComponent(id)}`,
    { estado },
  );
  return data;
}

type CheckInApiItem = {
  id: string;
  ambiente?: string | null;
  nombre?: string;
  elemento?: string;
  estado: string;
  observaciones?: string | null;
  observacion?: string | null;
};

type CheckInApiEvidence = {
  id?: string;
  url?: string | null;
  nombre?: string;
  nombreArchivo?: string | null;
  ambiente?: string;
  descripcion?: string | null;
};

type CheckInApiResponse = {
  id: string;
  estudianteId: string;
  habitacion?: string;
  habitacionId?: string;
  camaId?: string | null;
  fechaIngreso: string;
  items?: CheckIn['items'];
  elementos?: CheckInApiItem[];
  evidencias?: CheckInApiEvidence[];
  observacionesGenerales?: string | null;
  observaciones?: string | null;
  firma?: string | null;
  creadoPor?: string | null;
  fechaRegistro?: string;
  createdAt?: string;
};

function normalizeCheckIn(data: CheckInApiResponse): CheckIn {
  const habitacion = data.habitacion ?? data.habitacionId;
  if (!habitacion) throw new Error('La API devolvió un check-in sin habitación.');

  const isInventoryState = (state: string): state is EstadoItemInventario =>
    state === 'bueno' || state === 'regular' || state === 'malo' || state === 'no_aplica';
  const items = data.items ?? (data.elementos ?? []).map((item) => {
    const nombre = item.elemento ?? item.nombre;
    if (!nombre) throw new Error('La API devolvió un elemento de inventario sin nombre.');
    if (!isInventoryState(item.estado)) {
      throw new Error(`La API devolvió un estado de inventario desconocido: ${item.estado}.`);
    }
    return {
      id: item.id,
      ambiente: item.ambiente ?? '',
      elemento: nombre,
      estado: item.estado,
      observacion: item.observacion ?? item.observaciones ?? undefined,
    };
  });

  return {
    ...data,
    habitacion,
    camaId: data.camaId ?? undefined,
    items,
    evidencias: (data.evidencias ?? []).map((evidence) => ({
      id: evidence.id,
      url: evidence.url,
      nombre: evidence.nombre ?? evidence.nombreArchivo ?? evidence.url ?? 'Evidencia fotográfica',
      ambiente: evidence.ambiente ?? evidence.descripcion ?? undefined,
    })),
    observacionesGenerales: data.observacionesGenerales ?? data.observaciones ?? undefined,
    firma: data.firma ?? '',
    creadoPor: data.creadoPor ?? undefined,
    fechaRegistro: data.fechaRegistro ?? data.createdAt,
  };
}

export async function getCheckIns() {
  const { data } = await apiClient.get<CheckInApiResponse[] | { data?: CheckInApiResponse[] }>('/api/check-in');
  if (Array.isArray(data)) return data.map(normalizeCheckIn);
  if (Array.isArray(data.data)) return data.data.map(normalizeCheckIn);
  throw new Error('La API devolvió una respuesta inválida al listar los check-ins.');
}

export async function createCheckIn(payload: CheckInPayload) {
  const { data } = await apiClient.post<CheckInApiResponse>('/api/check-in', payload);
  return normalizeCheckIn(data);
}

export async function getCheckIn(id: string) {
  const { data } = await apiClient.get<CheckInApiResponse>(`/api/check-in/${encodeURIComponent(id)}`);
  return normalizeCheckIn(data);
}

export async function uploadEvidenciasCheckIn(id: string, files: File[]) {
  const formData = new FormData();
  files.forEach((file) => formData.append('evidencias', file));
  const { data } = await apiClient.post<CheckInApiEvidence[]>(
    `/api/check-in/${encodeURIComponent(id)}/evidencias`,
    formData,
  );
  return data.map((evidence) => ({
    id: evidence.id,
    url: evidence.url,
    nombre: evidence.nombre ?? evidence.nombreArchivo ?? evidence.url ?? 'Evidencia fotográfica',
    ambiente: evidence.ambiente ?? evidence.descripcion ?? undefined,
  }));
}

function checkOutRequestBody(payload: CheckOutPayload, evidencia?: File, firmaSalidaFile?: File) {
  if (!evidencia && !firmaSalidaFile) return payload;

  const formData = new FormData();
  formData.append('checkInId', payload.checkInId);
  formData.append('fechaSalida', payload.fechaSalida);
  if (payload.observaciones) formData.append('observaciones', payload.observaciones);
  if (payload.firmaSalida) formData.append('firmaSalida', payload.firmaSalida);
  formData.append('elementos', JSON.stringify(payload.elementos));
  if (evidencia) formData.append('evidencia', evidencia);
  if (firmaSalidaFile) formData.append('firmaSalidaFile', firmaSalidaFile);
  return formData;
}

export async function createCheckOut(
  payload: CheckOutPayload,
  evidencia?: File,
  firmaSalidaFile?: File,
) {
  const { data } = await apiClient.post<CheckOut>(
    '/api/check-out',
    checkOutRequestBody(payload, evidencia, firmaSalidaFile),
  );
  return data;
}

export async function getCheckOut(id: string) {
  const { data } = await apiClient.get<CheckOut>(`/api/check-out/${encodeURIComponent(id)}`);
  return data;
}

export async function getCheckOutComparacion(id: string) {
  const { data } = await apiClient.get<CheckOutComparacion>(
    `/api/check-out/${encodeURIComponent(id)}/comparacion`,
  );
  return data;
}