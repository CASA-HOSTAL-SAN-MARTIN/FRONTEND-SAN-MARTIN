import { type FormEvent, useMemo, useState } from 'react';
import axios from 'axios';
import { createCheckIn, getCheckIn, uploadEvidenciasCheckIn } from '../api/client';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorAlert } from '../components/ui/ErrorAlert';
import { Spinner } from '../components/ui/Spinner';
import type { CheckIn, EstadoItemInventario, ItemInventario, UserRole } from '../types';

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
  'COORDINACION_BIENESTAR',
  'MONITORA',
  'ASPIRANTE_RESIDENTE',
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
    `Estudiante: ${checkIn.estudianteId}`,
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

  // Resultado del registro
  const [createdCheckIn, setCreatedCheckIn] = useState<CheckIn | null>(null);

  // Búsqueda / consulta
  const [searchId, setSearchId] = useState('');
  const [consulta, setConsulta] = useState<CheckIn | null>(null);
  const [consultado, setConsultado] = useState(false);
  const [loadingConsulta, setLoadingConsulta] = useState(false);

  const currentRole = (typeof window !== 'undefined' ? localStorage.getItem('userRole') : null) as UserRole | null;
  const canRegister = currentRole !== null && authorizedRoles.includes(currentRole);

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
      <header className="topbar">
        <div>
          <p className="eyebrow">Casa Estudiantil San Martín</p>
          <h1>Check-in e inventario inicial de habitaciones</h1>
        </div>
      </header>

      <section className="hero">
        <p className="eyebrow">Ingreso de residentes</p>
        <h2>Registra el estado inicial de la habitación</h2>
        <p>
          Diligencia la lista de verificación, adjunta evidencia fotográfica y firma digital, y consulta el inventario
          inicial registrado al momento del ingreso.
        </p>
      </section>

      {notice && (
        <div className="report-success" role="status">
          {notice}
          {pendingEvidenceUpload && (
            <button className="secondary-button" disabled={retryingEvidence} onClick={() => void retryEvidenceUpload()} type="button">
              {retryingEvidence ? 'Subiendo fotos…' : 'Reintentar carga de fotos'}
            </button>
          )}
        </div>
      )}
      {error && <ErrorAlert message={error} />}

      <nav className="tabs" aria-label="Secciones de check-in">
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
        <section className="card checkin-form-card" aria-labelledby="checkin-form-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Nuevo inventario</p>
              <h3 id="checkin-form-title">Inventario inicial de la habitación</h3>
            </div>
            <span className="required-note">Los campos marcados con * son obligatorios</span>
          </div>

          <form className="form-grid checkin-form" noValidate onSubmit={(event) => void handleRegistrar(event)}>
            <label>
              Estudiante (identificación) *
              <input
                autoComplete="off"
                onChange={(event) => setEstudianteId(event.target.value)}
                required
                value={estudianteId}
              />
            </label>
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

            <div className="full-width">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Lista de verificación</p>
                  <h3>Elementos de la habitación</h3>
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

              <div className="checkin-items-editor">
                {items.map((item, index) => (
                  <div className="checkin-item-row" key={item.id}>
                    <label>
                      Ambiente
                      <input
                        aria-label={`Ambiente del ítem ${index + 1}`}
                        onChange={(event) => updateItem(item.id, 'ambiente', event.target.value)}
                        value={item.ambiente}
                      />
                    </label>
                    <label>
                      Elemento
                      <input
                        aria-label={`Elemento del ítem ${index + 1}`}
                        onChange={(event) => updateItem(item.id, 'elemento', event.target.value)}
                        value={item.elemento}
                      />
                    </label>
                    <label>
                      Estado
                      <select
                        aria-label={`Estado del ítem ${index + 1}`}
                        onChange={(event) => updateItem(item.id, 'estado', event.target.value)}
                        value={item.estado}
                      >
                        {ESTADO_OPTIONS.map((option) => (
                          <option key={option} value={option}>{ESTADO_ITEM_LABELS[option]}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Observación
                      <input
                        aria-label={`Observación del ítem ${index + 1}`}
                        onChange={(event) => updateItem(item.id, 'observacion', event.target.value)}
                        value={item.observacion ?? ''}
                      />
                    </label>
                    <button
                      className="action-btn-reject checkin-item-remove"
                      disabled={items.length <= 1}
                      onClick={() => removeItem(item.id)}
                      type="button"
                      aria-label={`Eliminar ítem ${index + 1}`}
                    >
                      Quitar
                    </button>
                  </div>
                ))}
              </div>
              <p className="muted">Elementos en la lista: {totalItems}</p>
            </div>

            <div className="full-width">
              <p className="eyebrow">Evidencia fotográfica</p>
              <label className="checkin-fullwidth">
                Fotos por ítem o ambiente
                <input
                  accept="image/*"
                  key={fileInputKey}
                  multiple
                  onChange={(event) => handleFilesChange(event.target.files)}
                  type="file"
                />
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
                        className="action-btn-reject"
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

            <button className="primary-button full-width" disabled={submitting || Boolean(pendingEvidenceUpload)} type="submit">
              {submitting ? 'Registrando check-in...' : pendingEvidenceUpload ? 'Completa la carga de evidencia' : 'Registrar check-in'}
            </button>
          </form>
        </section>
      )}

      {activeTab === 'consulta' && (
        <section className="card" aria-labelledby="checkin-consulta-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Consulta</p>
              <h3 id="checkin-consulta-title">Consultar un check-in registrado</h3>
            </div>
          </div>

          <form className="form-grid checkin-form" noValidate onSubmit={(event) => void handleConsultar(event)}>
            <label className="full-width">
              ID o radicado del check-in *
              <input
                autoComplete="off"
                onChange={(event) => setSearchId(event.target.value)}
                required
                value={searchId}
              />
            </label>
            <button className="primary-button full-width" disabled={loadingConsulta} type="submit">
              {loadingConsulta ? 'Consultando...' : 'Consultar'}
            </button>
          </form>

          {loadingConsulta && <Spinner label="Consultando check-in..." />}

          {!loadingConsulta && consultado && !consulta && (
            <EmptyState
              title="No encontramos el check-in"
              description={`No existe un registro de check-in con la identificación "${searchId}".`}
            />
          )}

          {!loadingConsulta && consulta && (
            <div className="report-list-section">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Resultado</p>
                  <h3>Check-in #{consulta.numero ?? consulta.id}</h3>
                </div>
              </div>

              <div className="checkin-detail-grid">
                <div>
                  <span className="checkin-detail-label">Estudiante</span>
                  <strong>{consulta.estudianteId}</strong>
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

              <div className="table-wrap" style={{ marginTop: '18px' }}>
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
            </div>
          )}
        </section>
      )}

      {resumenDisponible && (
        <section className="checkin-summary-block report-list-section" aria-labelledby="checkin-summary-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Documento</p>
              <h3 id="checkin-summary-title">Resumen descargable del check-in</h3>
            </div>
          </div>
          <div className="checkin-summary-actions">
            <button
              className="primary-button"
              onClick={() => descargarResumen(resumenDisponible)}
              type="button"
            >
              Descargar resumen
            </button>
          </div>
        </section>
      )}
    </main>
  );
}
