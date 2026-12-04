import { type FormEvent, useContext, useMemo, useState } from 'react';
import axios from 'axios';
import {
  createCheckIn,
  getAsignacionActivaEstudiante,
  getCheckIn,
  uploadEvidenciasCheckIn,
} from '../api/client';
import { AuthContext } from '../auth/context';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorAlert } from '../components/ui/ErrorAlert';
import { Spinner } from '../components/ui/Spinner';
import type {
  AsignacionActivaEstudiante,
  CheckIn,
  EstadoItemInventario,
  ItemInventario,
  UserRole,
} from '../types';

const ESTADO_ITEM_LABELS: Record<EstadoItemInventario, string> = {
  bueno: 'Bueno',
  regular: 'Regular',
  malo: 'Malo',
  no_aplica: 'No aplica',
};

const ESTADO_OPTIONS = Object.keys(ESTADO_ITEM_LABELS) as EstadoItemInventario[];

const EVIDENCIA_MINIMA = 1;

const authorizedRoles: UserRole[] = [
  'ADMIN_SISTEMA',
  'ADMIN_FUNDACION',
  'COORDINACION_BIENESTAR',
  'MONITORA',
];

const LISTA_ESTANDAR: { ambiente: string; elemento: string }[] = [
  { ambiente: 'Habitación', elemento: 'Cama' },
  { ambiente: 'Habitación', elemento: 'Colchón' },
  { ambiente: 'Habitación', elemento: 'Closet' },
  { ambiente: 'Habitación', elemento: 'Ventana' },
  { ambiente: 'Baño', elemento: 'Ducha' },
  { ambiente: 'Baño', elemento: 'Sanitario' },
  { ambiente: 'Baño', elemento: 'Lavamanos' },
];

type EvidenciaLocal = {
  id: string;
  archivo: File;
  ambiente: string;
};

type PendingEvidenceUpload = {
  checkInId: string;
  checkInNumber: string | number;
  files: File[];
};

function estudianteLabel(checkIn: {
  estudianteNombre?: string | null;
  estudianteDocumento?: string | null;
  estudianteId?: string | null;
}) {
  const nombre = checkIn.estudianteNombre?.trim();
  const documento = checkIn.estudianteDocumento?.trim();
  if (nombre) return documento ? `${nombre} · Doc. ${documento}` : nombre;
  return checkIn.estudianteId || '—';
}

function makeId() {
  return `id-${Math.random().toString(36).slice(2, 10)}`;
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function newItem(): ItemInventario {
  return { id: makeId(), ambiente: '', elemento: '', estado: 'bueno', observacion: '' };
}

function getApiError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message;
    if (Array.isArray(message)) return message.join('. ');
    if (typeof message === 'string') return message;
    if (!error.response) {
      return 'No fue posible conectar con el servidor. Verifica que la API esté disponible.';
    }
  }
  return 'No fue posible completar la solicitud. Inténtalo nuevamente.';
}

function formatDate(value?: string | null): string {
  if (!value) return '—';
  const clean = value.slice(0, 10);
  const date = new Date(`${clean}T12:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('es-CO');
}

function resumenTexto(checkIn: CheckIn): string {
  const lineas = [
    'CASA ESTUDIANTIL SAN MARTÍN',
    'RESUMEN DE CHECK-IN E INVENTARIO INICIAL',
    '================================================',
    `Radicado: #${checkIn.numero ?? checkIn.id}`,
    `Estudiante: ${estudianteLabel(checkIn)}`,
    `Habitación: ${checkIn.habitacion}`,
    `Cama: ${checkIn.camaId || 'No asignada'}`,
    `Fecha de ingreso: ${formatDate(checkIn.fechaIngreso)}`,
    `Registrado: ${formatDate(checkIn.fechaRegistro ?? checkIn.createdAt)}`,
    '',
    'LISTA DE VERIFICACIÓN:',
    ...checkIn.items.map(
      (item, index) =>
        `${index + 1}. [${item.ambiente}] ${item.elemento} — ${ESTADO_ITEM_LABELS[item.estado]}${
          item.observacion ? ` (${item.observacion})` : ''
        }`,
    ),
    '',
    `Evidencias fotográficas: ${checkIn.evidencias?.length ?? 0}`,
    ...(checkIn.evidencias ?? []).map(
      (evidencia, index) => `${index + 1}. ${evidencia.nombre} (${evidencia.ambiente || 'General'})`,
    ),
    '',
    `Observaciones generales: ${checkIn.observacionesGenerales || 'Sin observaciones'}`,
    `Firma digital: ${checkIn.firma}`,
  ];
  return lineas.join('\n');
}

function descargarResumen(checkIn: CheckIn) {
  const contenido = resumenTexto(checkIn);
  const blob = new Blob([contenido], { type: 'text/plain;charset=utf-8' });
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return;
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = `check-in-${checkIn.numero ?? checkIn.id}.txt`;
  document.body.appendChild(enlace);
  enlace.click();
  document.body.removeChild(enlace);
  URL.revokeObjectURL(url);
}

export function CheckInPage() {
  const [activeTab, setActiveTab] = useState<'registro' | 'consulta'>('registro');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [pendingEvidenceUpload, setPendingEvidenceUpload] = useState<PendingEvidenceUpload | null>(null);
  const [retryingEvidence, setRetryingEvidence] = useState(false);

  // Datos generales del check-in
  const [estudianteId, setEstudianteId] = useState('');
  const [habitacion, setHabitacion] = useState('');
  const [camaId, setCamaId] = useState('');
  const [fechaIngreso, setFechaIngreso] = useState(todayISO());
  const [observacionesGenerales, setObservacionesGenerales] = useState('');
  const [firma, setFirma] = useState('');
  const [items, setItems] = useState<ItemInventario[]>([newItem()]);
  const [evidencias, setEvidencias] = useState<EvidenciaLocal[]>([]);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [asignacionActiva, setAsignacionActiva] = useState<AsignacionActivaEstudiante | null>(null);
  const [buscandoAsignacion, setBuscandoAsignacion] = useState(false);
  const [asignacionError, setAsignacionError] = useState('');

  // Resultado del registro
  const [createdCheckIn, setCreatedCheckIn] = useState<CheckIn | null>(null);

  // Búsqueda / consulta
  const [searchId, setSearchId] = useState('');
  const [consulta, setConsulta] = useState<CheckIn | null>(null);
  const [consultado, setConsultado] = useState(false);
  const [loadingConsulta, setLoadingConsulta] = useState(false);

  const auth = useContext(AuthContext);
  const sessionRoles = auth?.user?.roles ?? [];
  const legacyRole = (typeof window !== 'undefined' ? localStorage.getItem('userRole') : null) as UserRole | null;
  const effectiveRoles: UserRole[] = sessionRoles.length > 0 ? sessionRoles : legacyRole ? [legacyRole] : [];
  const currentRole = effectiveRoles[0] ?? null;
  const canRegister = effectiveRoles.some((role) => authorizedRoles.includes(role));

  const evidenciaMinimaAlcanzada = evidencias.length >= EVIDENCIA_MINIMA;

  const totalItems = useMemo(() => items.filter((item) => item.elemento.trim()).length, [items]);

  function updateItem(id: string, field: keyof ItemInventario, value: string) {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item)),
    );
  }

  function addItem() {
    setItems((prev) => [...prev, newItem()]);
  }

  function removeItem(id: string) {
    setItems((prev) => (prev.length <= 1 ? prev : prev.filter((item) => item.id !== id)));
  }

  function cargarListaEstandar() {
    setItems(LISTA_ESTANDAR.map(({ ambiente, elemento }) => ({
      id: makeId(),
      ambiente,
      elemento,
      estado: 'bueno' as EstadoItemInventario,
      observacion: '',
    })));
  }

  async function buscarAsignacion() {
    const identificador = estudianteId.trim();
    if (!identificador) {
      setAsignacionError('Ingresa el identificador (UUID) o documento del estudiante.');
      return;
    }

    setBuscandoAsignacion(true);
    setAsignacionError('');
    setAsignacionActiva(null);
    try {
      const asignacion = await getAsignacionActivaEstudiante(identificador);
      setAsignacionActiva(asignacion);
      setEstudianteId(asignacion.estudiante.id);
      setHabitacion(String(asignacion.cama.habitacion.numero));
      setCamaId(asignacion.cama.id);
    } catch (requestError) {
      setAsignacionError(getApiError(requestError));
    } finally {
      setBuscandoAsignacion(false);
    }
  }

  function handleEstudianteChange(value: string) {
    setEstudianteId(value);
    setAsignacionError('');
    if (asignacionActiva) {
      setAsignacionActiva(null);
      setHabitacion('');
      setCamaId('');
    }
  }

  function handleFilesChange(files: FileList | null) {
    if (!files) return;
    const nuevas: EvidenciaLocal[] = Array.from(files).map((archivo) => ({
      id: makeId(),
      archivo,
      ambiente: 'General',
    }));
    setEvidencias((prev) => [...prev, ...nuevas]);
  }

  function removeEvidencia(id: string) {
    setEvidencias((prev) => prev.filter((evidencia) => evidencia.id !== id));
  }

  function resetForm() {
    setEstudianteId('');
    setHabitacion('');
    setCamaId('');
    setFechaIngreso(todayISO());
    setObservacionesGenerales('');
    setFirma('');
    setItems([newItem()]);
    setEvidencias([]);
    setFileInputKey((key) => key + 1);
    setAsignacionActiva(null);
    setAsignacionError('');
    setBuscandoAsignacion(false);
  }

  async function handleRegistrar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice('');
    setError('');

    if (!canRegister) {
      setError('Tu rol no tiene permisos para registrar check-in de habitaciones.');
      return;
    }
    if (!estudianteId.trim()) {
      setError('Debes indicar la identificación del estudiante.');
      return;
    }
    if (!habitacion.trim()) {
      setError('Debes indicar la habitación.');
      return;
    }
    if (!fechaIngreso.trim()) {
      setError('Debes indicar la fecha de ingreso.');
      return;
    }

    const itemsValidos = items
      .filter((item) => item.ambiente.trim() || item.elemento.trim())
      .map((item) => ({
        id: item.id,
        ambiente: item.ambiente.trim(),
        elemento: item.elemento.trim(),
        estado: item.estado,
        observacion: item.observacion?.trim() || undefined,
      }));

    if (itemsValidos.length === 0) {
      setError('Agrega al menos un elemento a la lista de verificación de la habitación.');
      return;
    }
    if (itemsValidos.some((item) => !item.ambiente || !item.elemento)) {
      setError('Completa el ambiente y el elemento de cada ítem de la lista de verificación.');
      return;
    }
    if (firma.trim().length < 3) {
      setError('La firma es obligatoria para cerrar el check-in (mínimo 3 caracteres).');
      return;
    }
    if (!evidenciaMinimaAlcanzada) {
      setError('No se puede cerrar el check-in sin la evidencia mínima: adjunta al menos una fotografía.');
      return;
    }

    setSubmitting(true);
    try {
      const creado = await createCheckIn({
        estudianteId: estudianteId.trim(),
        habitacion: habitacion.trim(),
        camaId: camaId.trim() || undefined,
        fechaIngreso,
        items: itemsValidos,
        observacionesGenerales: observacionesGenerales.trim() || undefined,
        firma: firma.trim(),
        creadoPor: currentRole ?? undefined,
      });

      const evidenceFiles = evidencias.map((evidencia) => evidencia.archivo);
      let evidenceUploadFailed = false;
      let evidenceUploadError = '';
      let uploadedEvidence = creado.evidencias ?? [];
      try {
        uploadedEvidence = await uploadEvidenciasCheckIn(creado.id, evidenceFiles);
        setPendingEvidenceUpload(null);
      } catch (requestError) {
        evidenceUploadFailed = true;
        evidenceUploadError = getApiError(requestError);
        setPendingEvidenceUpload({
          checkInId: creado.id,
          checkInNumber: creado.numero ?? creado.id,
          files: evidenceFiles,
        });
      }

      setCreatedCheckIn({ ...creado, evidencias: uploadedEvidence });
      setNotice(evidenceUploadFailed
        ? `Check-in #${creado.numero ?? creado.id} registrado; falta guardar la evidencia fotográfica.`
        : `Check-in #${creado.numero ?? creado.id} registrado correctamente.`);
      if (evidenceUploadFailed) {
        setError(`El registro se guardó, pero no se pudieron subir las fotos. Puedes reintentar sin crear otro check-in. ${evidenceUploadError}`);
      }
      resetForm();
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  async function retryEvidenceUpload() {
    if (!pendingEvidenceUpload) return;
    setRetryingEvidence(true);
    setError('');
    try {
      const uploadedEvidence = await uploadEvidenciasCheckIn(
        pendingEvidenceUpload.checkInId,
        pendingEvidenceUpload.files,
      );
      setCreatedCheckIn((current) => current?.id === pendingEvidenceUpload.checkInId
        ? { ...current, evidencias: [...(current.evidencias ?? []), ...uploadedEvidence] }
        : current);
      setNotice(`Evidencias del check-in #${pendingEvidenceUpload.checkInNumber} guardadas correctamente.`);
      setPendingEvidenceUpload(null);
    } catch (requestError) {
      setError(`No se pudieron subir las fotos. ${getApiError(requestError)}`);
    } finally {
      setRetryingEvidence(false);
    }
  }

  async function handleConsultar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice('');
    setError('');
    setConsultado(true);
    setConsulta(null);

    const id = searchId.trim();
    if (!id) return;

    setLoadingConsulta(true);
    try {
      setConsulta(await getCheckIn(id));
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setLoadingConsulta(false);
    }
  }

  const resumenDisponible = createdCheckIn ?? consulta;

  return (
    <main className="app-shell checkin-page">
      <section className="admin-requests-hero checkin-hero">
        <div>
          <p className="admin-requests-kicker"><span aria-hidden="true" /> ALOJAMIENTO Y OPERACIÓN</p>
          <h2>Registra el estado inicial de la habitación</h2>
          <p>
            <strong>Casa Estudiantil San Martín</strong> · Diligencia la lista de verificación, adjunta la evidencia
            fotográfica y firma digital para cerrar el ingreso.
          </p>
        </div>
        <aside className="admin-requests-total checkin-hero-action">
          <span>En este módulo puedes</span>
          <strong>Registrar un check-in</strong>
          <small>Inventario, evidencia y firma digital.</small>
        </aside>
      </section>

      {notice && (
        <div className="report-success checkin-notice" role="status">
          <span>{notice}</span>
          {pendingEvidenceUpload && (
            <button className="secondary-button" disabled={retryingEvidence} onClick={() => void retryEvidenceUpload()} type="button">
              {retryingEvidence ? 'Subiendo fotos…' : 'Reintentar carga de fotos'}
            </button>
          )}
        </div>
      )}
      {error && <ErrorAlert message={error} />}

      <nav className="tabs checkin-tabs" aria-label="Secciones de check-in">
        <button
          className={`tab ${activeTab === 'registro' ? 'active' : ''}`}
          type="button"
          onClick={() => { setActiveTab('registro'); setError(''); }}
        >
          Registro de check-in
        </button>
        <button
          className={`tab ${activeTab === 'consulta' ? 'active' : ''}`}
          type="button"
          onClick={() => { setActiveTab('consulta'); setError(''); }}
        >
          Consulta de check-in
        </button>
      </nav>

      {activeTab === 'registro' && (
        <section className="card report-form-card checkin-form-card" aria-labelledby="checkin-form-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">REGISTRO DE INGRESO</p>
              <h3 id="checkin-form-title">Inventario inicial de la habitación</h3>
              <p className="checkin-form-intro">
                Completa los datos, revisa el inventario y adjunta la evidencia antes de guardar.
              </p>
            </div>
            <span className="checkin-required-note">Los campos marcados con * son obligatorios</span>
          </div>

          <form className="form-grid report-form checkin-form" noValidate onSubmit={(event) => void handleRegistrar(event)}>
            <div className="full-width checkin-section">
              <div className="checkin-section-heading">
                <p className="eyebrow">DATOS GENERALES</p>
                <h4>Información del ingreso</h4>
              </div>
              <div className="checkin-student-lookup">
                <label>
                  Estudiante (identificación) *
                  <input
                    autoComplete="off"
                    onChange={(event) => handleEstudianteChange(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        void buscarAsignacion();
                      }
                    }}
                    placeholder="UUID del estudiante o número de documento"
                    required
                    value={estudianteId}
                  />
                </label>
                <button
                  className="secondary-button checkin-lookup-button"
                  disabled={buscandoAsignacion || !estudianteId.trim()}
                  onClick={() => void buscarAsignacion()}
                  type="button"
                >
                  {buscandoAsignacion ? 'Buscando…' : 'Buscar asignación'}
                </button>
              </div>
              <p className="checkin-lookup-hint">
                Busca al estudiante para completar la habitación y la cama con la asignación activa de Camas.
              </p>

              {asignacionError && (
                <p className="checkin-lookup-error" role="alert">{asignacionError}</p>
              )}

              {asignacionActiva && (
                <div className="checkin-assignment-card" role="status">
                  <div className="checkin-assignment-main">
                    <p className="eyebrow">ASIGNACIÓN ACTIVA</p>
                    <strong>{asignacionActiva.estudiante.nombreCompleto}</strong>
                    <span>
                      Documento {asignacionActiva.estudiante.numDoc} · {asignacionActiva.estudiante.programa}
                    </span>
                  </div>
                  <div className="checkin-assignment-tags">
                    <span>Habitación {asignacionActiva.cama.habitacion.numero}</span>
                    <span>Cama {asignacionActiva.cama.numero}</span>
                  </div>
                </div>
              )}

              <div className="form-grid checkin-inline-grid">
                <label>
                  Habitación *
                  <input
                    autoComplete="off"
                    onChange={(event) => setHabitacion(event.target.value)}
                    required
                    value={habitacion}
                  />
                </label>
                <label>
                  Cama (opcional)
                  <input
                    autoComplete="off"
                    onChange={(event) => setCamaId(event.target.value)}
                    value={camaId}
                  />
                </label>
                <label>
                  Fecha de ingreso *
                  <input
                    onChange={(event) => setFechaIngreso(event.target.value)}
                    required
                    type="date"
                    value={fechaIngreso}
                  />
                </label>
              </div>
            </div>

            <div className="full-width checkin-section">
              <div className="section-heading checkout-inventory-heading">
                <div>
                  <p className="eyebrow">INVENTARIO INICIAL</p>
                  <h4>Elementos de la habitación</h4>
                </div>
                <div className="checkin-summary-actions">
                  <button className="secondary-button" type="button" onClick={cargarListaEstandar}>
                    Cargar lista estándar
                  </button>
                  <button className="secondary-button" type="button" onClick={addItem}>
                    + Añadir ítem
                  </button>
                </div>
              </div>

              <div className="table-wrap checkin-table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Ambiente</th>
                      <th>Elemento</th>
                      <th>Estado</th>
                      <th>Observación</th>
                      <th>Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item, index) => (
                      <tr key={item.id}>
                        <td className="checkin-index">{index + 1}</td>
                        <td>
                          <input
                            aria-label={`Ambiente del ítem ${index + 1}`}
                            onChange={(event) => updateItem(item.id, 'ambiente', event.target.value)}
                            value={item.ambiente}
                          />
                        </td>
                        <td>
                          <input
                            aria-label={`Elemento del ítem ${index + 1}`}
                            onChange={(event) => updateItem(item.id, 'elemento', event.target.value)}
                            value={item.elemento}
                          />
                        </td>
                        <td>
                          <select
                            aria-label={`Estado del ítem ${index + 1}`}
                            onChange={(event) => updateItem(item.id, 'estado', event.target.value)}
                            value={item.estado}
                          >
                            {ESTADO_OPTIONS.map((option) => (
                              <option key={option} value={option}>{ESTADO_ITEM_LABELS[option]}</option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <input
                            aria-label={`Observación del ítem ${index + 1}`}
                            onChange={(event) => updateItem(item.id, 'observacion', event.target.value)}
                            value={item.observacion ?? ''}
                          />
                        </td>
                        <td>
                          <button
                            className="secondary-button"
                            disabled={items.length <= 1}
                            onClick={() => removeItem(item.id)}
                            type="button"
                            aria-label={`Eliminar ítem ${index + 1}`}
                          >
                            Quitar
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="muted checkin-items-count">Elementos en la lista: {totalItems}</p>
            </div>

            <div className="full-width checkin-section">
              <div className="section-heading checkout-inventory-heading">
                <div>
                  <p className="eyebrow">EVIDENCIA FOTOGRÁFICA</p>
                  <h4>Fotos del estado inicial</h4>
                </div>
                <span className={`checkin-evidence-status ${evidenciaMinimaAlcanzada ? 'ok' : 'pending'}`}>
                  {evidencias.length} de {EVIDENCIA_MINIMA} mínima
                </span>
              </div>

              <label className="checkin-fullwidth">
                Fotos por ítem o ambiente
                <input
                  accept="image/*"
                  key={fileInputKey}
                  multiple
                  onChange={(event) => handleFilesChange(event.target.files)}
                  type="file"
                />
                <span className="muted">Puedes seleccionar varias imágenes a la vez.</span>
              </label>

              {evidencias.length > 0 && (
                <div className="checkin-evidencias-list">
                  {evidencias.map((evidencia, index) => (
                    <div className="checkin-evidencia-row" key={evidencia.id}>
                      <p className="checkin-file-name">{evidencia.archivo.name}</p>
                      <label>
                        Ítem o ambiente
                        <input
                          aria-label={`Ambiente de la evidencia ${index + 1}`}
                          onChange={(event) =>
                            setEvidencias((prev) =>
                              prev.map((item) =>
                                item.id === evidencia.id ? { ...item, ambiente: event.target.value } : item,
                              ),
                            )
                          }
                          value={evidencia.ambiente}
                        />
                      </label>
                      <button
                        className="secondary-button"
                        onClick={() => removeEvidencia(evidencia.id)}
                        type="button"
                        aria-label={`Quitar evidencia ${index + 1}`}
                      >
                        Quitar
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {!evidenciaMinimaAlcanzada && (
                <p className="checkin-min-evidence-hint">
                  No se puede cerrar el check-in sin la evidencia mínima: adjunta al menos {EVIDENCIA_MINIMA} fotografía.
                </p>
              )}
            </div>

            <div className="full-width checkin-section">
              <div className="checkin-section-heading">
                <p className="eyebrow">OBSERVACIONES Y FIRMA</p>
                <h4>Cierre del registro</h4>
              </div>
              <div className="form-grid checkin-close-grid">
                <label className="full-width">
                  Observaciones generales
                  <textarea
                    onChange={(event) => setObservacionesGenerales(event.target.value)}
                    rows={3}
                    value={observacionesGenerales}
                  />
                </label>

                <div className="full-width checkin-signature-box">
                  <label>
                    Firma digital (nombre completo) *
                    <input
                      autoComplete="off"
                      onChange={(event) => setFirma(event.target.value)}
                      required
                      value={firma}
                    />
                  </label>
                  <span className="checkin-signature-preview" aria-label="Vista previa de la firma">
                    {firma || '—'}
                  </span>
                </div>
              </div>
            </div>

            <div className="full-width checkin-form-actions">
              <p>Al registrar, se guardará el inventario inicial y la evidencia del ingreso.</p>
              <button className="primary-button" disabled={submitting || Boolean(pendingEvidenceUpload)} type="submit">
                {submitting ? 'Registrando check-in...' : pendingEvidenceUpload ? 'Completa la carga de evidencia' : 'Registrar check-in'}
              </button>
            </div>
          </form>
        </section>
      )}

      {activeTab === 'consulta' && (
        <section className="card report-form-card checkin-consulta-card" aria-labelledby="checkin-consulta-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">CONSULTA DE REGISTROS</p>
              <h3 id="checkin-consulta-title">Consultar un check-in registrado</h3>
              <p className="checkin-form-intro">
                Ingresa el ID o radicado para revisar el inventario y la evidencia del ingreso.
              </p>
            </div>
          </div>

          <form className="form-grid report-form checkin-form checkin-search-form" noValidate onSubmit={(event) => void handleConsultar(event)}>
            <label className="full-width">
              ID o radicado del check-in *
              <input
                autoComplete="off"
                onChange={(event) => setSearchId(event.target.value)}
                required
                value={searchId}
              />
            </label>
            <div className="full-width checkin-search-actions">
              <button className="primary-button" disabled={loadingConsulta} type="submit">
                {loadingConsulta ? 'Consultando...' : 'Consultar'}
              </button>
            </div>
          </form>

          {loadingConsulta && <Spinner label="Consultando check-in..." />}

          {!loadingConsulta && consultado && !consulta && (
            <EmptyState
              title="No encontramos el check-in"
              description={`No existe un registro de check-in con la identificación "${searchId}".`}
            />
          )}

          {!loadingConsulta && consulta && (
            <div className="report-list-section checkin-result">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">RESULTADO</p>
                  <h3>Check-in #{consulta.numero ?? consulta.id}</h3>
                </div>
              </div>

              <div className="checkin-detail-grid">
                <div>
                  <span className="checkin-detail-label">Estudiante</span>
                  <strong>{estudianteLabel(consulta)}</strong>
                </div>
                <div>
                  <span className="checkin-detail-label">Habitación</span>
                  <span>{consulta.habitacion}</span>
                </div>
                <div>
                  <span className="checkin-detail-label">Cama</span>
                  <span>{consulta.camaId || 'No asignada'}</span>
                </div>
                <div>
                  <span className="checkin-detail-label">Fecha de ingreso</span>
                  <span>{formatDate(consulta.fechaIngreso)}</span>
                </div>
                <div>
                  <span className="checkin-detail-label">Firma digital</span>
                  <span>{consulta.firma}</span>
                </div>
                <div>
                  <span className="checkin-detail-label">Registrado</span>
                  <span>{formatDate(consulta.fechaRegistro ?? consulta.createdAt)}</span>
                </div>
              </div>

              <div className="table-wrap checkin-table-wrap" style={{ marginTop: '18px' }}>
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Ambiente</th>
                      <th>Elemento</th>
                      <th>Estado</th>
                      <th>Observación</th>
                    </tr>
                  </thead>
                  <tbody>
                    {consulta.items.map((item, index) => (
                      <tr key={item.id}>
                        <td>{index + 1}</td>
                        <td>{item.ambiente}</td>
                        <td>{item.elemento}</td>
                        <td>
                          <span className={`estado-item-badge estado-${item.estado}`}>
                            {ESTADO_ITEM_LABELS[item.estado]}
                          </span>
                        </td>
                        <td>{item.observacion || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {(consulta.evidencias?.length ?? 0) > 0 && (
                <div className="checkin-result-evidence">
                  <p className="eyebrow">EVIDENCIAS DEL INGRESO</p>
                  <ul>
                    {(consulta.evidencias ?? []).map((evidencia, index) => (
                      <li key={`${evidencia.nombre}-${index}`}>
                        <strong>{evidencia.nombre}</strong>
                        <span>{evidencia.ambiente || 'General'}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {resumenDisponible && (
        <section className="checkin-summary-block report-list-section" aria-labelledby="checkin-summary-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">DOCUMENTO DE SOPORTE</p>
              <h3 id="checkin-summary-title">Resumen descargable del check-in</h3>
              <p className="checkin-form-intro">
                Descarga el inventario inicial, las observaciones y las evidencias registradas.
              </p>
            </div>
            <button
              className="primary-button"
              onClick={() => descargarResumen(resumenDisponible)}
              type="button"
            >
              Descargar resumen
            </button>
          </div>
          <div className="checkin-detail-grid">
            <div>
              <span className="checkin-detail-label">Radicado</span>
              <strong>#{resumenDisponible.numero ?? resumenDisponible.id}</strong>
            </div>
            <div>
              <span className="checkin-detail-label">Estudiante</span>
              <span>{estudianteLabel(resumenDisponible)}</span>
            </div>
            <div>
              <span className="checkin-detail-label">Habitación</span>
              <span>{resumenDisponible.habitacion}</span>
            </div>
            <div>
              <span className="checkin-detail-label">Fecha de ingreso</span>
              <span>{formatDate(resumenDisponible.fechaIngreso)}</span>
            </div>
            <div>
              <span className="checkin-detail-label">Elementos registrados</span>
              <span>{resumenDisponible.items.length}</span>
            </div>
            <div>
              <span className="checkin-detail-label">Evidencias</span>
              <span>{resumenDisponible.evidencias?.length ?? 0}</span>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}
