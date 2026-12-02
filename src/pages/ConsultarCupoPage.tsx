import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { checkPublicSolicitudStatus, type PublicSolicitudStatus } from '../api/client';
import type { SolicitudEstado } from '../types';

const labels: Record<SolicitudEstado, string> = {
  pendiente: 'Pendiente de revisión',
  en_revision: 'En revisión',
  aprobada: 'Aprobada',
  rechazada: 'No aprobada',
  cancelada: 'Cancelada',
};

const HIGHLIGHTS = [
  {
    src: '/zonas-estudio.png',
    label: 'ZONAS DE ESTUDIO',
    alt: 'Estudiantes trabajando juntos en las zonas de estudio',
  },
  {
    src: '/cocina-comunitaria.png',
    label: 'COCINA COMUNITARIA',
    alt: 'Cocina comunitaria moderna y equipada de la residencia',
  },
  {
    src: '/zonas-comunes.png',
    label: 'ZONAS COMUNES',
    alt: 'Zonas comunes exteriores e iluminadas de la residencia',
  },
] as const;

function errorMessage(error: unknown) {
  if (axios.isAxiosError(error) && error.response?.status === 404) {
    return 'No encontramos una solicitud con ese radicado y correo. Revísalos e inténtalo de nuevo.';
  }
  if (axios.isAxiosError(error) && typeof error.response?.data?.message === 'string') {
    return error.response.data.message;
  }
  return 'No fue posible consultar el estado. Verifica tu conexión e inténtalo de nuevo.';
}

function ClipboardIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="8" y="2" width="8" height="4" rx="1" />
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      <path d="M9 12h6M9 16h4" />
    </svg>
  );
}

function MailIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 7 9 6 9-6" />
    </svg>
  );
}

function ArrowRightIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14m-5-5 5 5-5 5" />
    </svg>
  );
}

function ArrowLeftIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M19 12H5m5-5-5 5 5 5" />
    </svg>
  );
}

function BotanicalLeaves() {
  return (
    <svg className="status-lookup-leaves" viewBox="0 0 1200 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="1.2">
        <path d="M-30 880 C 60 760, 170 670, 310 610" />
        <path d="M55 785 C 40 725, 85 675, 145 670 C 125 730, 95 775, 55 785 Z" />
        <path d="M145 705 C 155 645, 205 605, 265 612 C 235 670, 195 700, 145 705 Z" />
        <path d="M105 835 C 160 800, 225 790, 275 820 C 215 845, 155 855, 105 835 Z" />
        <path d="M1230 220 C 1110 295, 995 360, 860 390" />
        <path d="M1140 275 C 1105 220, 1040 198, 990 225 C 1030 270, 1085 288, 1140 275 Z" />
        <path d="M1045 335 C 995 290, 928 286, 882 325 C 930 356, 995 362, 1045 335 Z" />
        <path d="M1090 360 C 1060 415, 1005 445, 945 435 C 985 385, 1035 362, 1090 360 Z" />
      </g>
    </svg>
  );
}

export function ConsultarCupoPage() {
  const [searchParams] = useSearchParams();
  const [radicado, setRadicado] = useState(searchParams.get('radicado') ?? '');
  const [correo, setCorreo] = useState('');
  const [result, setResult] = useState<PublicSolicitudStatus | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setResult(null);
    setLoading(true);
    try {
      setResult(await checkPublicSolicitudStatus(radicado.trim(), correo.trim()));
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="status-lookup-page">
      <BotanicalLeaves />

      <div className="status-lookup-shell">
        <Link className="status-lookup-brand" to="/" aria-label="Casa Estudiantil San Martín, inicio">
          <span className="status-lookup-brand-mark" aria-hidden="true">CS</span>
          <span className="status-lookup-brand-copy">
            <strong>Casa Estudiantil</strong>
            <small>SAN MARTÍN · PEREIRA</small>
          </span>
        </Link>

        <section className="status-lookup-highlights" aria-label="Espacios de la residencia">
          {HIGHLIGHTS.map((item) => (
            <figure className="status-lookup-highlight" key={item.label}>
              <div className="status-lookup-highlight-ring">
                <img src={item.src} alt={item.alt} />
              </div>
              <figcaption>{item.label}</figcaption>
            </figure>
          ))}
        </section>

        <section className="status-lookup-card" aria-labelledby="status-lookup-title">
          <div className="status-lookup-banner">
            <span aria-hidden="true" />
            SEGUIMIENTO DE ADMISIONES
          </div>

          <div className="status-lookup-body">
            <h1 id="status-lookup-title">Consulta tu solicitud</h1>
            <p className="status-lookup-intro">
              Ingresa el radicado que recibiste y el correo que registraste al solicitar el cupo.
            </p>

            <form className="status-lookup-form" onSubmit={(event) => void handleSubmit(event)}>
              <div className="status-lookup-field">
                <label htmlFor="radicado-input">Radicado</label>
                <div className="status-lookup-input-wrap">
                  <span className="status-lookup-input-icon" aria-hidden="true">
                    <ClipboardIcon />
                  </span>
                  <input
                    id="radicado-input"
                    required
                    maxLength={36}
                    value={radicado}
                    onChange={(event) => setRadicado(event.target.value)}
                    placeholder="Ej. SM-2026-5A4D93BC1F"
                  />
                </div>
              </div>

              <div className="status-lookup-field">
                <label htmlFor="correo-input">Correo electrónico</label>
                <div className="status-lookup-input-wrap">
                  <span className="status-lookup-input-icon" aria-hidden="true">
                    <MailIcon />
                  </span>
                  <input
                    id="correo-input"
                    required
                    type="email"
                    maxLength={150}
                    value={correo}
                    onChange={(event) => setCorreo(event.target.value)}
                    placeholder="correo@ejemplo.com"
                  />
                </div>
              </div>

              {error && <div className="alert error status-lookup-alert" role="alert">{error}</div>}

              <button className="status-lookup-submit" type="submit" disabled={loading}>
                <span>{loading ? 'Consultando…' : 'Consultar estado'}</span>
                <ArrowRightIcon />
              </button>
            </form>

            {result && (
              <section className="status-lookup-result" role="status">
                <div className="status-lookup-result-top">
                  <p className="eyebrow">Estado de la solicitud</p>
                  <span className={`status status-${result.estado}`}>{labels[result.estado]}</span>
                </div>
                <div className="status-lookup-result-meta">
                  <p>Radicado: <b>{result.radicado}</b></p>
                  {result.createdAt && (
                    <p>Fecha de registro: <b>{new Date(result.createdAt).toLocaleDateString('es-CO')}</b></p>
                  )}
                </div>
                {result.estado === 'aprobada' && <p className="status-lookup-result-note">Te enviaremos al correo registrado las instrucciones para configurar tu acceso.</p>}
                {result.estado === 'pendiente' && <p className="status-lookup-result-note">Recibimos tu solicitud. El equipo de la residencia aún no inicia la revisión.</p>}
                {result.estado === 'en_revision' && <p className="status-lookup-result-note">El equipo autorizado está revisando tu solicitud.</p>}
                {result.estado === 'rechazada' && <p className="status-lookup-result-note">La revisión de tu solicitud finalizó. Si necesitas más información, contacta a la residencia.</p>}
                {result.estado === 'cancelada' && <p className="status-lookup-result-note">Esta solicitud figura como cancelada en el sistema.</p>}
              </section>
            )}

            <Link className="status-lookup-back" to="/">
              <ArrowLeftIcon />
              <span>Volver a la residencia</span>
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
