import { type FormEvent, useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import {
  completeApplicantProfile,
  getApplicantOnboardingStatus,
} from '../api/client';
import { ErrorAlert } from '../components/ui/ErrorAlert';
import { Spinner } from '../components/ui/Spinner';
import type { ApplicantOnboardingStatus } from '../types';

const estadoLabels: Record<ApplicantOnboardingStatus['solicitud']['estado'], string> = {
  pendiente: 'Pendiente',
  en_revision: 'En revisión',
  aprobada: 'Aprobada',
  rechazada: 'Rechazada',
  cancelada: 'Cancelada',
};

function getApiError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message;
    if (Array.isArray(message)) return message.join('. ');
    if (typeof message === 'string') return message;
    if (!error.response) return 'No fue posible conectar con el servidor. Inténtalo nuevamente.';
  }
  return 'No fue posible procesar la solicitud. Inténtalo nuevamente.';
}

export function MiSolicitudPage() {
  const [status, setStatus] = useState<ApplicantOnboardingStatus | null>(null);
  const [edad, setEdad] = useState('');
  const [promedio, setPromedio] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setStatus(await getApplicantOnboardingStatus());
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const ageValue = Number(edad);
    const averageValue = Number(promedio);
    if (!Number.isInteger(ageValue) || ageValue < 1 || ageValue > 120) {
      setError('Ingresa una edad válida entre 1 y 120 años.');
      return;
    }
    if (!Number.isFinite(averageValue) || averageValue < 0 || averageValue > 5) {
      setError('Ingresa un promedio válido entre 0.0 y 5.0.');
      return;
    }

    setSubmitting(true);
    try {
      setStatus(await completeApplicantProfile({ edad: ageValue, promedio: averageValue }));
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  const solicitud = status?.solicitud;
  const waiting = Boolean(
    status?.aspirante && !status.asignacion && status.listaEspera?.estado === 'pendiente',
  );
  const applicationName = solicitud
    ? `${solicitud.nombres} ${solicitud.apellidos}`
    : '';

  return (
    <main className="app-shell applicant-process-page">
      <section className="admin-requests-hero applicant-process-hero">
        <div>
          <p className="admin-requests-kicker"><span aria-hidden="true" /> PORTAL DEL ASPIRANTE</p>
          <h2>Tu proceso de alojamiento</h2>
          <p>
            Completa tu perfil para incorporarte a la lista de espera y consultar el avance de tu cupo.
          </p>
        </div>
        <aside className="admin-requests-total">
          <span>Radicado de solicitud</span>
          <strong>{solicitud?.radicado ?? 'Cargando...'}</strong>
        </aside>
      </section>

      {loading && <Spinner label="Cargando el estado de tu proceso..." />}
      {error && <ErrorAlert message={error} onRetry={() => void load()} retrying={loading} />}

      {!loading && !error && status && solicitud && (
        <>
          <section className="applicant-process-summary">
            <article>
              <span className="applicant-summary-mark" aria-hidden="true">01</span>
              <div>
                <p className="eyebrow">Solicitud de cupo</p>
                <h3>{estadoLabels[solicitud.estado]}</h3>
                <p>Radicado {solicitud.radicado} · {new Date(solicitud.createdAt).toLocaleDateString('es-CO')}</p>
              </div>
            </article>
            <article>
              <span className="applicant-summary-mark" aria-hidden="true">02</span>
              <div>
                <p className="eyebrow">Perfil del aspirante</p>
                <h3>{status.aspirante ? 'Completo' : 'Pendiente'}</h3>
                <p>{status.aspirante ? 'Tus datos ya están registrados.' : 'Completa los datos académicos y personales.'}</p>
              </div>
            </article>
            <article>
              <span className="applicant-summary-mark" aria-hidden="true">03</span>
              <div>
                <p className="eyebrow">Habitación</p>
                <h3>{status.asignacion ? `Asignada · ${status.asignacion.habitacionNumero}` : 'Por asignar'}</h3>
                <p>{status.asignacion ? 'Bienestar coordinará contigo el ingreso.' : 'Te avisaremos cuando haya una asignación.'}</p>
              </div>
            </article>
          </section>

          {!status.aspirante && solicitud.estado === 'aprobada' && (
            <section className="card applicant-profile-card" aria-labelledby="applicant-profile-title">
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Siguiente paso</p>
                  <h3 id="applicant-profile-title">Completa tu perfil</h3>
                  <p className="muted">
                    Tus datos de identidad vienen de la solicitud aprobada. Solo falta la información necesaria para crear tu ficha.
                  </p>
                </div>
                <span className="applicant-profile-step">Perfil requerido</span>
              </div>

              <dl className="applicant-readonly-details">
                <div><dt>Nombre</dt><dd>{applicationName}</dd></div>
                <div><dt>Documento</dt><dd>{solicitud.numeroDocumento}</dd></div>
                <div><dt>Correo</dt><dd>{solicitud.correo}</dd></div>
                <div><dt>Programa</dt><dd>{solicitud.programaAcademico}</dd></div>
                <div><dt>Universidad</dt><dd>{solicitud.universidad}</dd></div>
              </dl>

              <form className="form-grid applicant-profile-form" onSubmit={(event) => void handleSubmit(event)}>
                <label>
                  Edad *
                  <input
                    autoComplete="bday-year"
                    max="120"
                    min="1"
                    onChange={(event) => setEdad(event.target.value)}
                    required
                    type="number"
                    value={edad}
                  />
                </label>
                <label>
                  Promedio académico (0.0 a 5.0) *
                  <input
                    max="5"
                    min="0"
                    onChange={(event) => setPromedio(event.target.value)}
                    required
                    step="0.01"
                    type="number"
                    value={promedio}
                  />
                </label>
                <p className="applicant-form-note full-width">
                  Al guardar, tu ficha se registra en Aspirantes y quedas automáticamente en la lista de espera.
                </p>
                <button className="primary-button full-width" disabled={submitting} type="submit">
                  {submitting ? 'Guardando perfil...' : 'Guardar y entrar a lista de espera'}
                </button>
              </form>
            </section>
          )}

          {status.aspirante && (
            <section className="applicant-next-step">
              <div className={status.asignacion ? 'applicant-wait-card assigned' : 'applicant-wait-card'} role="status">
                <span className="applicant-wait-icon" aria-hidden="true">{status.asignacion ? '✓' : '…'}</span>
                <div>
                  <p className="eyebrow">{status.asignacion ? 'Asignación confirmada' : 'Perfil completo'}</p>
                  <h3>
                    {status.asignacion
                      ? `Tu habitación ${status.asignacion.habitacionNumero} está asignada`
                      : waiting
                        ? 'Estás en lista de espera'
                        : status.listaEspera?.estado === 'retirado'
                          ? 'Tu registro fue retirado de la lista'
                          : 'Estamos actualizando tu asignación'}
                  </h3>
                  <p>
                    {status.asignacion
                      ? `El equipo de Bienestar coordinará contigo el check-in. Asignación registrada el ${new Date(status.asignacion.fechaAsignacion).toLocaleDateString('es-CO')}.`
                      : waiting
                        ? 'Espera a que se te asigne una habitación. Los módulos de check-in y reporte de daños estarán disponibles cuando corresponda.'
                        : 'Si necesitas ayuda con tu estado, comunícate con Bienestar Universitario.'}
                  </p>
                  <small>Identificador de aspirante: {status.aspirante.id}</small>
                </div>
              </div>

              <div className="applicant-resident-modules">
                <article className={status.asignacion ? 'applicant-resident-module available' : 'applicant-resident-module'}>
                  <span aria-hidden="true">01</span>
                  <div>
                    <h4>Check-in</h4>
                    <p>El registro de ingreso lo coordina el personal de la residencia.</p>
                  </div>
                  <span className="applicant-module-state">{status.asignacion ? 'Coordinará Bienestar' : 'Espera asignación'}</span>
                </article>
                {status.asignacion ? (
                  <Link className="applicant-resident-module available" to="/reportes-danos">
                    <span aria-hidden="true">02</span>
                    <div><h4>Reportar daño</h4><p>Informa una novedad de tu habitación asignada.</p></div>
                    <span className="applicant-module-state">Disponible</span>
                  </Link>
                ) : (
                  <article className="applicant-resident-module">
                    <span aria-hidden="true">02</span>
                    <div><h4>Reportar daño</h4><p>Este módulo se habilitará después de la asignación de habitación.</p></div>
                    <span className="applicant-module-state">Espera asignación</span>
                  </article>
                )}
              </div>
            </section>
          )}

          <section className="applicant-application-footnote">
            <div>
              <p className="eyebrow">Datos de tu solicitud</p>
              <strong>{applicationName}</strong>
              <span>{solicitud.programaAcademico} · {solicitud.universidad}</span>
            </div>
            <button className="secondary-button" onClick={() => void load()} type="button" disabled={loading}>
              Actualizar estado
            </button>
          </section>
        </>
      )}
    </main>
  );
}
