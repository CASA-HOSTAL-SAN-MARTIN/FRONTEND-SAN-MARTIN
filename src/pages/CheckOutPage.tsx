import { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { createCheckOut, getCheckIn, getCheckIns, getCheckOutComparacion } from '../api/client';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorAlert } from '../components/ui/ErrorAlert';
import { Spinner } from '../components/ui/Spinner';
import type {
  CheckInResumen,
  CheckOutComparacion,
  ElementoComparacion,
  ElementoInventario,
} from '../types/check-out';

type ElementoSalida = {
  nombre: string;
  estado: string;
  cantidad: string;
  observaciones: string;
};

function getErrorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message;
    if (Array.isArray(message)) return message.join('. ');
    if (typeof message === 'string') return message;
  }
  return 'No fue posible completar la solicitud. Inténtalo nuevamente.';
}

function formatDate(value?: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('es-CO');
}

function formatMoney(value?: number | null, currency = 'COP') {
  if (typeof value !== 'number' || Number.isNaN(value)) return '—';
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(value);
}

function checkInLabel(checkIn: CheckInResumen) {
  const habitacionValue = checkIn.habitacionId ?? checkIn.habitacion;
  const habitacion = habitacionValue ? `Hab. ${habitacionValue}` : 'Habitación';
  const nombre = checkIn.estudianteNombre?.trim();
  const documento = checkIn.estudianteDocumento?.trim();
  const estudiante = nombre
    ? `${nombre}${documento ? ` · Doc. ${documento}` : ''}`
    : checkIn.estudianteId
      ? `Est. ${checkIn.estudianteId}`
      : 'Estudiante';
  return `${habitacion} · ${estudiante} · ${formatDate(checkIn.fechaIngreso)}`;
}

function normalizeElementos(elementos?: ElementoInventario[], items?: CheckInResumen['items']): ElementoSalida[] {
  const source = Array.isArray(elementos) && elementos.length > 0
    ? elementos
    : Array.isArray(items)
      ? items.map((item) => ({
          nombre: item.nombre ?? item.elemento ?? '',
          estado: item.estado ?? 'bueno',
          cantidad: item.cantidad ?? 1,
          observaciones: item.observacion ?? item.observaciones ?? '',
        }))
      : [];

  if (source.length === 0) {
    return [{ nombre: '', estado: 'bueno', cantidad: '1', observaciones: '' }];
  }
  return source.map((elemento) => ({
    nombre: elemento.nombre ?? '',
    estado: elemento.estado ?? 'bueno',
    cantidad: String(elemento.cantidad ?? 1),
    observaciones: '',
  }));
}

function comparisonRows(comparacion: CheckOutComparacion | null): ElementoComparacion[] {
  if (!comparacion) return [];
  if (Array.isArray(comparacion.elementos) && comparacion.elementos.length > 0) return comparacion.elementos;
  if (Array.isArray(comparacion.diferencias)) return comparacion.diferencias;
  return [];
}

export function CheckOutPage() {
  const [checkIns, setCheckIns] = useState<CheckInResumen[]>([]);
  const [loadingCheckIns, setLoadingCheckIns] = useState(true);
  const [checkInsError, setCheckInsError] = useState('');
  const [selectedCheckInId, setSelectedCheckInId] = useState('');
  const [selectedCheckIn, setSelectedCheckIn] = useState<CheckInResumen | null>(null);
  const [loadingCheckIn, setLoadingCheckIn] = useState(false);
  const [checkInError, setCheckInError] = useState('');

  const [fechaSalida, setFechaSalida] = useState(() => new Date().toISOString().slice(0, 16));
  const [observaciones, setObservaciones] = useState('');
  const [firmaSalida, setFirmaSalida] = useState('');
  const [evidencia, setEvidencia] = useState<File | undefined>();
  const [fileInputKey, setFileInputKey] = useState(0);
  const [elementos, setElementos] = useState<ElementoSalida[]>([
    { nombre: '', estado: 'bueno', cantidad: '1', observaciones: '' },
  ]);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [comparacion, setComparacion] = useState<CheckOutComparacion | null>(null);
  const [loadingComparacion, setLoadingComparacion] = useState(false);

  const loadCheckIns = useCallback(async () => {
    setLoadingCheckIns(true);
    setCheckInsError('');
    try {
      setCheckIns(await getCheckIns());
    } catch (error) {
      setCheckInsError(getErrorMessage(error));
    } finally {
      setLoadingCheckIns(false);
    }
  }, []);

  useEffect(() => {
    void loadCheckIns();
  }, [loadCheckIns]);

  useEffect(() => {
    if (!selectedCheckInId) {
      setSelectedCheckIn(null);
      setCheckInError('');
      return;
    }

    const fromList = checkIns.find((item) => item.id === selectedCheckInId) ?? null;
    const fromListResumen = fromList as CheckInResumen | null;
    setSelectedCheckIn(fromListResumen);
    setElementos(normalizeElementos(fromListResumen?.elementos, fromListResumen?.items));
    setComparacion(null);
    setSuccessMessage('');

    let active = true;
    setLoadingCheckIn(true);
    setCheckInError('');
    void getCheckIn(selectedCheckInId)
      .then((detail) => {
        if (!active) return;
        const detailResumen = detail as unknown as CheckInResumen;
        setSelectedCheckIn(detailResumen);
        setElementos(normalizeElementos(detailResumen.elementos, detailResumen.items));
      })
      .catch((error) => {
        if (!active) return;
        setCheckInError(getErrorMessage(error));
      })
      .finally(() => {
        if (active) setLoadingCheckIn(false);
      });

    return () => {
      active = false;
    };
  }, [checkIns, selectedCheckInId]);

  const diferencias = useMemo(() => comparisonRows(comparacion), [comparacion]);
  const deposito = comparacion?.deposito ?? comparacion?.checkOut?.deposito ?? null;

  function updateElemento(index: number, field: keyof ElementoSalida, value: string) {
    setElementos((current) =>
      current.map((item, itemIndex) => (itemIndex === index ? { ...item, [field]: value } : item)),
    );
  }

  function addElemento() {
    setElementos((current) => [...current, { nombre: '', estado: 'bueno', cantidad: '1', observaciones: '' }]);
  }

  function removeElemento(index: number) {
    setElementos((current) => (current.length === 1 ? current : current.filter((_, i) => i !== index)));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError('');
    setSuccessMessage('');

    if (!selectedCheckInId) {
      setSubmitError('Debes seleccionar el check-in asociado.');
      return;
    }
    if (!fechaSalida) {
      setSubmitError('Debes indicar la fecha de salida.');
      return;
    }
    if (!firmaSalida.trim()) {
      setSubmitError('La firma de salida es obligatoria.');
      return;
    }

    const normalizedElementos = elementos
      .map((item) => ({
        nombre: item.nombre.trim(),
        estado: item.estado.trim(),
        cantidad: Number(item.cantidad || '1'),
        observaciones: item.observaciones.trim(),
      }))
      .filter((item) => item.nombre || item.observaciones);

    if (normalizedElementos.length === 0) {
      setSubmitError('Debes registrar al menos un elemento en el inventario de salida.');
      return;
    }
    if (normalizedElementos.some((item) => !item.nombre || !item.estado)) {
      setSubmitError('Cada elemento debe tener nombre y estado.');
      return;
    }
    if (normalizedElementos.some((item) => !Number.isInteger(item.cantidad) || item.cantidad < 1)) {
      setSubmitError('La cantidad de cada elemento debe ser un número mayor o igual a 1.');
      return;
    }

    setSubmitting(true);
    try {
      const checkOut = await createCheckOut(
        {
          checkInId: selectedCheckInId,
          fechaSalida: new Date(fechaSalida).toISOString(),
          observaciones: observaciones.trim() || undefined,
          firmaSalida: firmaSalida.trim(),
          elementos: normalizedElementos.map((item) => ({
            nombre: item.nombre,
            estado: item.estado,
            cantidad: item.cantidad,
            ...(item.observaciones ? { observaciones: item.observaciones } : {}),
          })),
        },
        evidencia,
      );

      setSuccessMessage(`Check-out #${checkOut.id} registrado correctamente.`);
      setEvidencia(undefined);
      setFileInputKey((key) => key + 1);

      setLoadingComparacion(true);
      try {
        const comp = await getCheckOutComparacion(checkOut.id);
        setComparacion(comp);
      } catch (error) {
        setComparacion({
          checkOutId: checkOut.id,
          checkInId: selectedCheckInId,
          checkOut,
          checkIn: selectedCheckIn,
          observaciones: 'La comparación no pudo cargarse automáticamente. Intenta consultar el registro más tarde.',
          deposito: checkOut.deposito ?? null,
        });
        setCheckInError(getErrorMessage(error));
      } finally {
        setLoadingComparacion(false);
      }
    } catch (error) {
      setSubmitError(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="app-shell checkout-page">
      <section className="admin-requests-hero checkout-hero">
        <div>
          <p className="admin-requests-kicker"><span aria-hidden="true" /> ALOJAMIENTO Y OPERACIÓN</p>
          <h2>Inventario de salida</h2>
          <p>Selecciona el check-in, registra el estado de la habitación y deja constancia de la salida del residente.</p>
        </div>
        <aside className="admin-requests-total checkout-hero-action">
          <span>En este módulo puedes</span>
          <strong>Registrar un check-out</strong>
          <small>Inventario, firma y comparación del depósito.</small>
        </aside>
      </section>

      <section className="card report-form-card checkout-form-card" aria-labelledby="checkout-form-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">REGISTRO DE SALIDA</p>
            <h3 id="checkout-form-title">Información de salida</h3>
            <p className="checkout-form-intro">Completa los datos y revisa el inventario antes de guardar.</p>
          </div>
          <button className="secondary-button" disabled={loadingCheckIns} onClick={() => void loadCheckIns()} type="button">
            {loadingCheckIns ? 'Actualizando...' : 'Actualizar check-ins'}
          </button>
        </div>

        {loadingCheckIns && <Spinner label="Cargando check-ins..." />}
        {checkInsError && <ErrorAlert message={checkInsError} onRetry={() => void loadCheckIns()} retrying={loadingCheckIns} />}

        <form className="form-grid report-form checkout-form" noValidate onSubmit={(event) => void handleSubmit(event)}>
          <label className="full-width checkout-checkin-field">
            Check-in asociado *
            <select onChange={(event) => setSelectedCheckInId(event.target.value)} required value={selectedCheckInId}>
              <option value="">Selecciona un check-in</option>
              {checkIns.map((checkIn) => (
                <option key={checkIn.id} value={checkIn.id}>
                  {checkInLabel(checkIn)}
                </option>
              ))}
            </select>
          </label>

          {!loadingCheckIns && !checkInsError && checkIns.length === 0 && (
            <div className="full-width">
              <EmptyState
                title="No hay check-ins disponibles"
                description="Cuando exista un check-in registrado, podrás seleccionarlo para realizar el check-out."
              />
            </div>
          )}

          {loadingCheckIn && <div className="full-width"><Spinner label="Cargando detalle del check-in..." /></div>}
          {checkInError && <div className="full-width"><ErrorAlert message={checkInError} /></div>}

          {selectedCheckIn && (
            <div className="full-width checkout-selected-summary">
              <p className="eyebrow">Check-in seleccionado</p>
              <dl className="checkout-selected-details">
                <div><dt>Identificador</dt><dd>{selectedCheckIn.id}</dd></div>
                <div><dt>Habitación</dt><dd>{selectedCheckIn.habitacionId ?? selectedCheckIn.habitacion ?? '—'}</dd></div>
                <div>
                  <dt>Estudiante</dt>
                  <dd>
                    {selectedCheckIn.estudianteNombre?.trim() || selectedCheckIn.estudianteId || '—'}
                    {selectedCheckIn.estudianteDocumento?.trim()
                      ? ` · Doc. ${selectedCheckIn.estudianteDocumento.trim()}`
                      : ''}
                  </dd>
                </div>
                <div><dt>Fecha de ingreso</dt><dd>{formatDate(selectedCheckIn.fechaIngreso)}</dd></div>
              </dl>
            </div>
          )}

          <label>
            Fecha de salida *
            <input
              onChange={(event) => setFechaSalida(event.target.value)}
              required
              type="datetime-local"
              value={fechaSalida}
            />
          </label>

          <label>
            Firma de salida *
            <input
              maxLength={120}
              onChange={(event) => setFirmaSalida(event.target.value)}
              placeholder="Nombre de quien firma"
              required
              value={firmaSalida}
            />
          </label>

          <label className="full-width">
            Observaciones
            <textarea onChange={(event) => setObservaciones(event.target.value)} rows={3} value={observaciones} />
          </label>

          <label className="full-width">
            Evidencia fotográfica
            <input
              accept="image/*"
              key={fileInputKey}
              onChange={(event) => setEvidencia(event.target.files?.[0])}
              type="file"
            />
            {evidencia && <span className="muted">{evidencia.name}</span>}
          </label>

          <div className="full-width checkout-inventory">
            <div className="section-heading checkout-inventory-heading">
              <div>
                <p className="eyebrow">INVENTARIO</p>
                <h4>Estado de elementos</h4>
              </div>
              <button className="secondary-button" onClick={addElemento} type="button">Agregar elemento</button>
            </div>

            <div className="table-wrap checkout-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Elemento</th>
                    <th>Estado salida</th>
                    <th>Cantidad</th>
                    <th>Observaciones</th>
                    <th>Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {elementos.map((elemento, index) => (
                    <tr key={`${index}-${elemento.nombre}`}>
                      <td>
                        <input
                          aria-label={`Nombre elemento ${index + 1}`}
                          onChange={(event) => updateElemento(index, 'nombre', event.target.value)}
                          value={elemento.nombre}
                        />
                      </td>
                      <td>
                        <select
                          aria-label={`Estado elemento ${index + 1}`}
                          onChange={(event) => updateElemento(index, 'estado', event.target.value)}
                          value={elemento.estado}
                        >
                          <option value="bueno">Bueno</option>
                          <option value="regular">Regular</option>
                          <option value="malo">Malo</option>
                          <option value="faltante">Faltante</option>
                          <option value="dañado">Dañado</option>
                        </select>
                      </td>
                      <td>
                        <input
                          aria-label={`Cantidad elemento ${index + 1}`}
                          min={1}
                          onChange={(event) => updateElemento(index, 'cantidad', event.target.value)}
                          type="number"
                          value={elemento.cantidad}
                        />
                      </td>
                      <td>
                        <input
                          aria-label={`Observaciones elemento ${index + 1}`}
                          onChange={(event) => updateElemento(index, 'observaciones', event.target.value)}
                          value={elemento.observaciones}
                        />
                      </td>
                      <td>
                        <button className="secondary-button" disabled={elementos.length === 1} onClick={() => removeElemento(index)} type="button">
                          Quitar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {submitError && <div className="full-width"><ErrorAlert message={submitError} /></div>}
          {successMessage && <p className="report-success full-width" role="status">{successMessage}</p>}

          <div className="full-width checkout-form-actions">
            <p>Al registrar, se guardará el inventario y se generará la comparación de salida.</p>
            <button className="primary-button" disabled={submitting} type="submit">
              {submitting ? 'Registrando check-out...' : 'Registrar check-out'}
            </button>
          </div>
        </form>
      </section>

      <section className="report-list-section checkout-comparison" aria-labelledby="comparison-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">RESULTADO DEL PROCESO</p>
            <h3 id="comparison-title">Inventario inicial vs. salida</h3>
          </div>
        </div>

        {loadingComparacion && <Spinner label="Cargando comparación..." />}
        {!loadingComparacion && !comparacion && (
          <EmptyState
            title="Sin comparación registrada"
            description="Registra un check-out para ver las diferencias entre el inventario inicial y el de salida."
          />
        )}

        {!loadingComparacion && comparacion && (
          <>
            {comparacion.observaciones && <p className="muted">{comparacion.observaciones}</p>}

            {diferencias.length > 0 ? (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Elemento</th>
                      <th>Estado inicial</th>
                      <th>Estado salida</th>
                      <th>Diferencia</th>
                      <th>Observaciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {diferencias.map((item, index) => {
                      const hasDiff = item.tieneDiferencia ?? item.danoDetectado ?? (item.estadoInicial !== undefined && item.estadoFinal !== undefined && item.estadoInicial !== item.estadoFinal);
                      return (
                        <tr key={`${item.nombre}-${index}`}>
                          <td>{item.nombre}</td>
                          <td>{item.estadoInicial ?? '—'}</td>
                          <td>{item.estadoFinal ?? '—'}</td>
                          <td>{item.diferencia ?? (hasDiff ? 'Con diferencia' : 'Sin diferencia')}</td>
                          <td>{item.observacionesFinal ?? item.observacionesInicial ?? '—'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState
                title="Sin diferencias reportadas"
                description="La API no devolvió diferencias detalladas para este check-out."
              />
            )}

            <div className="checkout-deposit-card">
              <p className="eyebrow">RESUMEN DEL DEPÓSITO</p>
              {deposito ? (
                <div className="checkout-deposit-details">
                  <p><strong>Estado:</strong> {deposito.estado ?? '—'}</p>
                  <p><strong>Monto:</strong> {formatMoney(deposito.monto, deposito.moneda ?? 'COP')}</p>
                  <p><strong>Retención:</strong> {formatMoney(deposito.retencion ?? deposito.montoRetenido, deposito.moneda ?? 'COP')}</p>
                  <p><strong>A devolver:</strong> {formatMoney(deposito.montoDevolver, deposito.moneda ?? 'COP')}</p>
                  <p className="full-width"><strong>Motivo/observaciones:</strong> {deposito.motivo ?? deposito.observaciones ?? '—'}</p>
                </div>
              ) : (
                <p className="muted">La API no proporcionó información de retención del depósito para este check-out.</p>
              )}
            </div>
          </>
        )}
      </section>
    </main>
  );
}
