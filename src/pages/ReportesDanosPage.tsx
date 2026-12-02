import { type FormEvent, useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import {
  createReporteDano,
  getApplicantOnboardingStatus,
  getReportesDanos,
} from '../api/client';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorAlert } from '../components/ui/ErrorAlert';
import { Spinner } from '../components/ui/Spinner';
import type { ApplicantOnboardingStatus } from '../types';
import type { PrioridadReporteDano, ReporteDano } from '../types/reportes-danos';

const minimumDescriptionLength = 10;

function getErrorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message;
    if (Array.isArray(message)) return message.join('. ');
    if (typeof message === 'string') return message;
  }
  return 'No fue posible completar la solicitud. Inténtalo nuevamente.';
}

function reportNumber(report: ReporteDano) {
  return report.numeroReporte ?? report.id;
}

export function ReportesDanosPage() {
  const isApplicant =
    typeof window !== 'undefined' &&
    window.localStorage.getItem('userRole') === 'ASPIRANTE_RESIDENTE';
  const [habitacion, setHabitacion] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [prioridad, setPrioridad] = useState<PrioridadReporteDano>('media');
  const [evidencia, setEvidencia] = useState<File | undefined>();
  const [motivoSinEvidencia, setMotivoSinEvidencia] = useState('');
  const [fileInputKey, setFileInputKey] = useState(0);
  const [reports, setReports] = useState<ReporteDano[]>([]);
  const [applicantStatus, setApplicantStatus] = useState<ApplicantOnboardingStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(isApplicant);
  const [statusError, setStatusError] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingError, setLoadingError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [successReportNumber, setSuccessReportNumber] = useState<string | number | null>(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setLoadingError('');
    try {
      setReports(await getReportesDanos());
    } catch (error) {
      setLoadingError(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isApplicant) return;
    let active = true;
    setStatusLoading(true);
    setStatusError('');
    void getApplicantOnboardingStatus()
      .then((status) => {
        if (!active) return;
        setApplicantStatus(status);
        if (status.asignacion) {
          setHabitacion(`Habitación ${status.asignacion.habitacionNumero}`);
        }
      })
      .catch((error: unknown) => {
        if (active) setStatusError(getErrorMessage(error));
      })
      .finally(() => {
        if (active) setStatusLoading(false);
      });
    return () => { active = false; };
  }, [isApplicant]);

  useEffect(() => {
    if (!isApplicant || applicantStatus?.asignacion) {
      void loadReports();
    }
  }, [applicantStatus?.asignacion, isApplicant, loadReports]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError('');
    setSuccessReportNumber(null);

    if (!habitacion.trim()) {
      setSubmitError('Debes indicar la habitación.');
      return;
    }
    if (descripcion.trim().length < minimumDescriptionLength) {
      setSubmitError(`La descripción debe tener al menos ${minimumDescriptionLength} caracteres.`);
      return;
    }
    if (!evidencia && !motivoSinEvidencia.trim()) {
      setSubmitError('Adjunta una foto o explica por qué no puedes adjuntarla.');
      return;
    }

    setSubmitting(true);
    try {
      const report = await createReporteDano({
        habitacion: habitacion.trim(),
        descripcion: descripcion.trim(),
        prioridad,
        ...(evidencia ? {} : { motivoSinEvidencia: motivoSinEvidencia.trim() }),
      }, evidencia);
      setSuccessReportNumber(reportNumber(report));
      setHabitacion('');
      setDescripcion('');
      setPrioridad('media');
      setEvidencia(undefined);
      setMotivoSinEvidencia('');
      setFileInputKey((key) => key + 1);
      await loadReports();
    } catch (error) {
      setSubmitError(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="app-shell report-page">
      <section className="admin-requests-hero report-page-hero">
        <div>
          <p className="admin-requests-kicker"><span aria-hidden="true" /> MANTENIMIENTO Y BIENESTAR</p>
          <h2>Reportes de daños y novedades</h2>
          <p>Cuéntanos qué sucedió y consulta el seguimiento de tus reportes desde un solo lugar.</p>
        </div>
        <aside className="admin-requests-total">
          <span>Reportes registrados</span>
          <strong>{reports.length}</strong>
        </aside>
      </section>

      {isApplicant && statusLoading && <Spinner label="Verificando la asignación de tu habitación..." />}
      {isApplicant && statusError && (
        <ErrorAlert message={statusError} onRetry={() => {
          setStatusError('');
          setStatusLoading(true);
          void getApplicantOnboardingStatus()
            .then((status) => {
              setApplicantStatus(status);
              if (status.asignacion) setHabitacion(`Habitación ${status.asignacion.habitacionNumero}`);
            })
            .catch((error: unknown) => setStatusError(getErrorMessage(error)))
            .finally(() => setStatusLoading(false));
        }} retrying={statusLoading} />
      )}
      {isApplicant && !statusLoading && !statusError && applicantStatus && !applicantStatus.asignacion && (
        <section className="applicant-wait-card report-wait-card" role="status">
          <span className="applicant-wait-icon" aria-hidden="true">…</span>
          <div>
            <p className="eyebrow">Módulo temporalmente no disponible</p>
            <h3>Espera a que se te asigne una habitación</h3>
            <p>
              Cuando Bienestar registre tu asignación, podrás reportar daños de tu habitación desde aquí.
              Mientras tanto, revisa el avance en <Link to="/mi-solicitud">Mi proceso</Link>.
            </p>
          </div>
        </section>
      )}

      {(!isApplicant || applicantStatus?.asignacion) && (
      <>
      <section className="card report-form-card" aria-labelledby="report-form-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Nuevo reporte</p>
            <h3 id="report-form-title">Información de la novedad</h3>
          </div>
          <span className="required-note">
            {isApplicant && applicantStatus?.asignacion
              ? `Habitación asignada ${applicantStatus.asignacion.habitacionNumero}`
              : 'Los campos marcados con * son obligatorios'}
          </span>
        </div>
        <form className="form-grid report-form" noValidate onSubmit={(event) => void handleSubmit(event)}>
          <label>
            Habitación *
            <input
              autoComplete="off"
              maxLength={40}
              onChange={(event) => setHabitacion(event.target.value)}
              readOnly={isApplicant}
              required
              value={habitacion}
            />
          </label>
          <label>
            Prioridad *
            <select onChange={(event) => setPrioridad(event.target.value as PrioridadReporteDano)} value={prioridad}>
              <option value="baja">Baja</option>
              <option value="media">Media</option>
              <option value="alta">Alta</option>
            </select>
          </label>
          <label className="full-width">
            Descripción * (mínimo {minimumDescriptionLength} caracteres)
            <textarea
              minLength={minimumDescriptionLength}
              onChange={(event) => setDescripcion(event.target.value)}
              required
              rows={4}
              value={descripcion}
            />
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
          {!evidencia && (
            <label className="full-width">
              Motivo por el que no adjuntas una foto *
              <textarea
                onChange={(event) => setMotivoSinEvidencia(event.target.value)}
                required
                rows={2}
                value={motivoSinEvidencia}
              />
            </label>
          )}
          {submitError && <div className="full-width"><ErrorAlert message={submitError} /></div>}
          {successReportNumber !== null && (
            <p className="report-success full-width" role="status">
              Reporte #{successReportNumber} registrado correctamente.
            </p>
          )}
          <button className="primary-button full-width" disabled={submitting} type="submit">
            {submitting ? 'Enviando reporte...' : 'Enviar reporte'}
          </button>
        </form>
      </section>

      <section className="report-list-section" aria-labelledby="my-reports-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Seguimiento</p>
            <h3 id="my-reports-title">Mis reportes</h3>
          </div>
          <button className="secondary-button" disabled={loading} onClick={() => void loadReports()} type="button">
            {loading ? 'Actualizando...' : 'Actualizar'}
          </button>
        </div>
        {loading && <Spinner label="Cargando tus reportes..." />}
        {loadingError && <ErrorAlert message={loadingError} onRetry={() => void loadReports()} retrying={loading} />}
        {!loading && !loadingError && reports.length === 0 && (
          <EmptyState title="Todavía no tienes reportes" description="Los reportes que registres aparecerán aquí." />
        )}
        {!loading && !loadingError && reports.length > 0 && (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Número</th>
                  <th>Habitación</th>
                  <th>Descripción</th>
                  <th>Prioridad</th>
                  <th>Estado</th>
                  <th>Fecha</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((report) => (
                  <tr key={report.id}>
                    <td>#{reportNumber(report)}</td>
                    <td>{report.habitacion}</td>
                    <td>{report.descripcion}</td>
                    <td>{report.prioridad}</td>
                    <td>{report.estado}</td>
                    <td>{report.fechaRegistro ?? report.createdAt ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      </>
      )}
    </main>
  );
}
