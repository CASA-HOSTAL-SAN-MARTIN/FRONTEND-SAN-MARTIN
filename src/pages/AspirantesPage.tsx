import { type FormEvent, useState } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import { createAspirante, deleteAspirante, getAspirantes, retireAspirante, updateAspirante } from '../api/client';
import { useAuth } from '../auth/useAuth';
import type { Aspirante, AspiranteAuditEntry, AspirantePayload } from '../types';

type AspiranteFormState = {
  nombreCompleto: string;
  numDoc: string;
  edad: string;
  programa: string;
  promedio: string;
  universidad: string;
  estrato: string;
  ciudadOrigen: string;
  ingresosFamiliares: string;
  observaciones: string;
};

const initialForm: AspiranteFormState = {
  nombreCompleto: '',
  numDoc: '',
  edad: '',
  programa: '',
  promedio: '',
  universidad: 'Universidad del Otún',
  estrato: '1',
  ciudadOrigen: '',
  ingresosFamiliares: '',
  observaciones: '',
};

const HISTORY_STORAGE_PREFIX = 'aspirante_audit_history_';

function getApiError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message;
    if (Array.isArray(message)) return message.join('. ');
    if (typeof message === 'string') return message;
    if (!error.response) {
      return 'No fue posible conectar con el servidor. Verifica que la API esté disponible.';
    }
  }
  return 'No fue posible procesar la solicitud. Inténtalo nuevamente.';
}

export function AspirantesPage() {
  const [activeTab, setActiveTab] = useState<'form' | 'directory' | 'history'>('form');
  const [form, setForm] = useState<AspiranteFormState>(initialForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [originalAspirante, setOriginalAspirante] = useState<Aspirante | null>(null);
  const [createdAspirante, setCreatedAspirante] = useState<Aspirante | null>(null);
  const [aspirantes, setAspirantes] = useState<Aspirante[]>([]);
  const [directorySearch, setDirectorySearch] = useState('');
  const [directoryLoaded, setDirectoryLoaded] = useState(false);
  const [directoryLoading, setDirectoryLoading] = useState(false);
  const [selectedAspirante, setSelectedAspirante] = useState<Aspirante | null>(null);
  const [retirementId, setRetirementId] = useState<string | null>(null);
  const [retirementReason, setRetirementReason] = useState('');
  const [retiringId, setRetiringId] = useState('');
  const [deletingId, setDeletingId] = useState('');
  const [auditHistory, setAuditHistory] = useState<AspiranteAuditEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const { user: authenticatedUser } = useAuth();
  const currentRole = authenticatedUser?.roles[0] ?? null;
  const canDeletePermanently = authenticatedUser?.roles.includes('ADMIN_SISTEMA') ?? false;
  const canManageContracts = currentRole === 'ADMIN_SISTEMA' || currentRole === 'ADMIN_FUNDACION';
  const normalizedSearch = directorySearch.trim().toLocaleLowerCase('es');
  const filteredAspirantes = aspirantes.filter((aspirante) =>
    [aspirante.nombreCompleto, aspirante.numDoc, aspirante.programa]
      .some((value) => value.toLocaleLowerCase('es').includes(normalizedSearch)),
  );

  // Real-time minor detection
  const parsedEdad = form.edad.trim() !== '' ? parseInt(form.edad, 10) : null;
  const isMinor = parsedEdad !== null && !isNaN(parsedEdad) && parsedEdad < 18;
  const isAdult = parsedEdad !== null && !isNaN(parsedEdad) && parsedEdad >= 18;

  function updateField(field: keyof AspiranteFormState, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function loadAuditHistory(id: string) {
    try {
      const raw = localStorage.getItem(`${HISTORY_STORAGE_PREFIX}${id}`);
      if (raw) {
        setAuditHistory(JSON.parse(raw));
      } else {
        setAuditHistory([]);
      }
    } catch {
      setAuditHistory([]);
    }
  }

  function recordAuditHistory(id: string, original: Aspirante, updated: AspirantePayload) {
    const changes: AspiranteAuditEntry[] = [];
    const now = new Date().toLocaleString('es-CO');
    const user = currentRole ?? 'Aspirante/Usuario';

    if (original.nombreCompleto !== updated.nombreCompleto) {
      changes.push({
        id: `${Date.now()}-1`,
        timestamp: now,
        usuario: user,
        campo: 'Nombre completo',
        valorAnterior: original.nombreCompleto,
        valorNuevo: updated.nombreCompleto,
      });
    }
    if (original.numDoc !== updated.numDoc) {
      changes.push({
        id: `${Date.now()}-2`,
        timestamp: now,
        usuario: user,
        campo: 'Número de documento',
        valorAnterior: original.numDoc,
        valorNuevo: updated.numDoc,
      });
    }
    if (original.edad !== updated.edad) {
      changes.push({
        id: `${Date.now()}-3`,
        timestamp: now,
        usuario: user,
        campo: 'Edad',
        valorAnterior: original.edad,
        valorNuevo: updated.edad,
      });
    }
    if (original.programa !== updated.programa) {
      changes.push({
        id: `${Date.now()}-4`,
        timestamp: now,
        usuario: user,
        campo: 'Programa académico',
        valorAnterior: original.programa,
        valorNuevo: updated.programa,
      });
    }
    if (original.promedio !== updated.promedio) {
      changes.push({
        id: `${Date.now()}-5`,
        timestamp: now,
        usuario: user,
        campo: 'Promedio académico',
        valorAnterior: original.promedio,
        valorNuevo: updated.promedio,
      });
    }

    if (changes.length > 0) {
      try {
        const raw = localStorage.getItem(`${HISTORY_STORAGE_PREFIX}${id}`);
        const existing: AspiranteAuditEntry[] = raw ? JSON.parse(raw) : [];
        const next = [...changes, ...existing];
        localStorage.setItem(`${HISTORY_STORAGE_PREFIX}${id}`, JSON.stringify(next));
        setAuditHistory(next);
      } catch {
        // ignore storage error
      }
    }
  }

  function handleStartEditing(aspirante: Aspirante) {
    setSelectedAspirante(null);
    setEditingId(aspirante.id);
    setOriginalAspirante(aspirante);
    setForm({
      nombreCompleto: aspirante.nombreCompleto,
      numDoc: aspirante.numDoc,
      edad: String(aspirante.edad),
      programa: aspirante.programa,
      promedio: aspirante.promedio === null ? '' : String(aspirante.promedio),
      universidad: 'Universidad del Otún',
      estrato: aspirante.socioeconomico?.estrato ? String(aspirante.socioeconomico.estrato) : '1',
      ciudadOrigen: aspirante.socioeconomico?.ciudadOrigen ?? '',
      ingresosFamiliares: aspirante.socioeconomico?.ingresosFamiliares ?? '',
      observaciones: aspirante.socioeconomico?.observaciones ?? '',
    });
    loadAuditHistory(aspirante.id);
    setActiveTab('form');
    setError('');
    setNotice(`Editando datos del aspirante (ID: ${aspirante.id}).`);
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function handleCancelEdit() {
    setEditingId(null);
    setOriginalAspirante(null);
    setForm(initialForm);
    setError('');
    setNotice('Edición cancelada.');
  }

  async function handleLoadAspirantes() {
    setError('');
    setDirectoryLoading(true);
    try {
      setAspirantes(await getAspirantes(true));
      setDirectoryLoaded(true);
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setDirectoryLoading(false);
    }
  }

  async function handleRetireAspirante(
    event: FormEvent<HTMLFormElement>,
    aspirante: Aspirante,
  ) {
    event.preventDefault();
    const motivo = retirementReason.trim();
    if (motivo.length < 5) {
      setError('Escribe un motivo de al menos 5 caracteres para dar de baja al aspirante.');
      return;
    }

    setError('');
    setNotice('');
    setRetiringId(aspirante.id);
    try {
      await retireAspirante(aspirante.id, motivo);
      setAspirantes((current) => current.map((item) =>
        item.id === aspirante.id ? { ...item, activo: false } : item,
      ));
      setSelectedAspirante((current) => current?.id === aspirante.id ? null : current);
      setRetirementId(null);
      setRetirementReason('');
      setNotice(`Ficha de ${aspirante.nombreCompleto} dada de baja. Se conservó su historial.`);
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setRetiringId('');
    }
  }

  async function handleDeleteAspirante(aspirante: Aspirante) {
    const confirmed = window.confirm(
      `¿Eliminar permanentemente la ficha de ${aspirante.nombreCompleto}? Esta acción no se puede deshacer. La eliminación se bloqueará si existe historial relacionado.`,
    );
    if (!confirmed) return;

    setError('');
    setNotice('');
    setDeletingId(aspirante.id);
    try {
      await deleteAspirante(aspirante.id);
      setAspirantes((current) => current.filter((item) => item.id !== aspirante.id));
      setSelectedAspirante((current) => current?.id === aspirante.id ? null : current);
      setNotice(`La ficha inactiva de ${aspirante.nombreCompleto} se eliminó permanentemente.`);
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setDeletingId('');
    }
  }

  function openDirectory() {
    setActiveTab('directory');
    setSelectedAspirante(null);
    if (!directoryLoaded) void handleLoadAspirantes();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setNotice('');
    setCreatedAspirante(null);

    const edadNum = parseInt(form.edad.trim(), 10);
    if (isNaN(edadNum) || edadNum <= 0) {
      setError('La edad debe ser un número entero positivo mayor a cero.');
      return;
    }

    const promedioNum = parseFloat(form.promedio.trim());
    if (isNaN(promedioNum) || promedioNum < 0 || promedioNum > 5) {
      setError('El promedio debe ser un número válido entre 0.0 y 5.0.');
      return;
    }

    const payload: AspirantePayload = {
      nombreCompleto: form.nombreCompleto.trim(),
      numDoc: form.numDoc.trim(),
      programa: form.programa.trim(),
      promedio: promedioNum,
      edad: edadNum,
    };

    setLoading(true);
    try {
      if (editingId) {
        const updated = await updateAspirante(editingId, payload);
        if (originalAspirante) {
          recordAuditHistory(editingId, originalAspirante, payload);
        }
        setAspirantes((current) => current.map((item) => item.id === updated.id ? updated : item));
        setOriginalAspirante(updated);
        setNotice('Información del aspirante actualizada correctamente.');
      } else {
        const created = await createAspirante(payload);
        setCreatedAspirante(created);
        setAspirantes((current) => [created, ...current.filter((item) => item.id !== created.id)]);
        setForm(initialForm);
        setNotice('Aspirante registrado exitosamente en el sistema.');
      }
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="app-shell aspirantes-page">
      <header className="topbar">
        <Link className="brand" to="/">
          <span className="brand-seal">SM</span>
          <span className="brand-name">
            CASA ESTUDIANTIL<strong>SAN MARTÍN</strong>
          </span>
        </Link>
        <div className="header-actions">
          <Link className="header-link" to="/">Solicitudes</Link>
          <span className="header-page active">Aspirantes</span>
          <Link className="header-link" to="/camas">Estado de camas</Link>
          {canManageContracts && <Link className="header-link" to="/contratos">Contratos</Link>}
          <span className="topbar-divider" />
          <span className="header-mark">CS</span>
        </div>
      </header>

      <section className="admin-requests-hero admin-applicants-hero">
        <div>
          <p className="admin-requests-kicker"><span aria-hidden="true" /> ADMISIONES</p>
          <h2>Gestión de aspirantes</h2>
          <p>
            Registra la ficha de una persona aspirante, consulta sus datos y corrige su información.
            La revisión y aprobación de solicitudes de cupo se realiza en Solicitudes.
          </p>
        </div>
        <aside className="admin-requests-total admin-applicants-action">
          <span>En este módulo puedes</span>
          <strong>Registrar y editar fichas</strong>
          <button
            className="admin-requests-refresh"
            onClick={() => setActiveTab('form')}
            type="button"
          >
            ↓ Ir al formulario
          </button>
        </aside>
      </section>

      <nav className="tabs" aria-label="Secciones del módulo de aspirantes">
        <button
          className={activeTab === 'form' ? 'tab active' : 'tab'}
          onClick={() => setActiveTab('form')}
          type="button"
        >
          <span aria-hidden="true">✎</span> {editingId ? 'Formulario de edición' : 'Formulario de registro'}
        </button>
        <button
          className={activeTab === 'directory' ? 'tab active' : 'tab'}
          onClick={openDirectory}
          type="button"
        >
          <span aria-hidden="true">⌕</span> Directorio de aspirantes
        </button>
        {auditHistory.length > 0 && (
          <button
            className={activeTab === 'history' ? 'tab active' : 'tab'}
            onClick={() => setActiveTab('history')}
            type="button"
          >
            <span aria-hidden="true">📋</span> Historial de cambios ({auditHistory.length})
          </button>
        )}
      </nav>

      {(error || notice) && (
        <div
          className={error ? 'alert error' : 'alert success'}
          role={error ? 'alert' : 'status'}
        >
          {error || notice}
        </div>
      )}

      {/* FORM TAB */}
      {activeTab === 'form' && (
        <section id="aspirante-form" className="card aspirante-form-card">
          <div className="section-heading">
            <div>
              <p className="eyebrow">{editingId ? 'Modo edición' : 'Paso 1 de 1'}</p>
              <h3>{editingId ? 'Actualizar información del aspirante' : 'Formulario de registro del aspirante'}</h3>
              <p className="muted">
                Diligencia la información organizada en datos personales, académicos y socioeconómicos.
              </p>
            </div>
            {editingId && (
              <button
                type="button"
                className="secondary-button"
                onClick={handleCancelEdit}
              >
                Cancelar edición
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit}>
            {/* SECCIÓN 1: DATOS PERSONALES */}
            <fieldset className="aspirante-form-section">
              <legend className="aspirante-form-legend">
                1. Datos Personales
              </legend>

              <div className="form-grid">
                <label className="full-width">
                  Nombre completo *
                  <input
                    required
                    maxLength={150}
                    placeholder="Ej. María Gómez"
                    value={form.nombreCompleto}
                    onChange={(e) => updateField('nombreCompleto', e.target.value)}
                  />
                </label>

                <label>
                  Número de documento *
                  <input
                    required
                    minLength={5}
                    maxLength={30}
                    placeholder="Ej. CC-123456789 o TI-1029384"
                    value={form.numDoc}
                    onChange={(e) => updateField('numDoc', e.target.value)}
                  />
                </label>

                <label>
                  Edad *
                  <input
                    required
                    type="number"
                    min={1}
                    max={120}
                    placeholder="Ej. 17"
                    value={form.edad}
                    onChange={(e) => updateField('edad', e.target.value)}
                  />
                </label>
              </div>

              {/* Detección y validación de menores de 18 años */}
              {isMinor && (
                <div
                  className="alert"
                  role="status"
                  style={{
                    background: '#fef3c7',
                    color: '#92400e',
                    border: '1px solid #fde68a',
                    borderRadius: '8px',
                    padding: '12px 14px',
                    marginTop: '16px',
                    fontSize: '0.86rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                  }}
                >
                  <span style={{ fontSize: '1.2rem' }}>⚠️</span>
                  <div>
                    <strong>Aspirante menor de 18 años detectado ({form.edad} años)</strong>
                    <p style={{ margin: '2px 0 0' }}>
                      De acuerdo con el reglamento de la Casa Estudiantil (RNF-02 / RF-07), los aspirantes menores de edad
                      requieren autorización firmada por su acudiente o responsable legal para completar la postulación y asignación.
                    </p>
                  </div>
                  <span className="status status-rechazada" style={{ marginLeft: 'auto', background: '#fed7aa', color: '#9a3412' }}>
                    Menor de edad
                  </span>
                </div>
              )}

              {isAdult && (
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    marginTop: '12px',
                    color: '#166534',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                  }}
                >
                  <span className="status status-aprobada">Mayor de edad (≥ 18)</span>
                  <span>Cumple con mayoría de edad para contratación directa.</span>
                </div>
              )}
            </fieldset>

            {/* SECCIÓN 2: DATOS ACADÉMICOS */}
            <fieldset className="aspirante-form-section">
              <legend className="aspirante-form-legend">
                2. Datos Académicos
              </legend>

              <div className="form-grid">
                <label>
                  Programa académico *
                  <input
                    required
                    maxLength={150}
                    placeholder="Ej. Ingeniería de Sistemas"
                    value={form.programa}
                    onChange={(e) => updateField('programa', e.target.value)}
                  />
                </label>

                <label>
                  Promedio académico acumulado *
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="0"
                    max="5"
                    placeholder="Ej. 4.2"
                    value={form.promedio}
                    onChange={(e) => updateField('promedio', e.target.value)}
                  />
                </label>

                <label className="full-width">
                  Institución de educación superior
                  <input
                    placeholder="Ej. Universidad del Otún"
                    value={form.universidad}
                    onChange={(e) => updateField('universidad', e.target.value)}
                  />
                </label>
              </div>
            </fieldset>

            {/* SECCIÓN 3: INFORMACIÓN SOCIOECONÓMICA */}
            <fieldset className="aspirante-form-section">
              <legend className="aspirante-form-legend">
                3. Información Socioeconómica
              </legend>

              <div className="form-grid">
                <label>
                  Estrato socioeconómico
                  <select
                    value={form.estrato}
                    onChange={(e) => updateField('estrato', e.target.value)}
                  >
                    <option value="1">Estrato 1 (Bajo - Bajo)</option>
                    <option value="2">Estrato 2 (Bajo)</option>
                    <option value="3">Estrato 3 (Medio - Bajo)</option>
                    <option value="4">Estrato 4 (Medio)</option>
                    <option value="5">Estrato 5 (Medio - Alto)</option>
                    <option value="6">Estrato 6 (Alto)</option>
                  </select>
                </label>

                <label>
                  Ciudad / Municipio de procedencia
                  <input
                    maxLength={100}
                    placeholder="Ej. Mocoa, Putumayo"
                    value={form.ciudadOrigen}
                    onChange={(e) => updateField('ciudadOrigen', e.target.value)}
                  />
                </label>

                <label className="full-width">
                  Ingresos familiares mensuales estimados
                  <input
                    maxLength={100}
                    placeholder="Ej. 1 SMMLV o Menor a 2 SMMLV"
                    value={form.ingresosFamiliares}
                    onChange={(e) => updateField('ingresosFamiliares', e.target.value)}
                  />
                </label>

                <label className="full-width">
                  Observaciones socioeconómicas o condición de vulnerabilidad
                  <input
                    maxLength={250}
                    placeholder="Indica si cuenta con beca de Bienestar, condición de foráneo o situación especial"
                    value={form.observaciones}
                    onChange={(e) => updateField('observaciones', e.target.value)}
                  />
                </label>
              </div>
            </fieldset>

            <div className="aspirante-form-actions">
              <button
                className="primary-button submit-button"
                disabled={loading}
                type="submit"
              >
                <span aria-hidden="true">➤</span>
                {loading ? 'Guardando...' : editingId ? 'Guardar cambios' : 'Registrar aspirante'}
              </button>
            </div>
          </form>

          {createdAspirante && (
            <div className="confirmation" style={{ marginTop: '24px' }}>
              <strong>¡Aspirante registrado con éxito!</strong>
              <p>El perfil fue almacenado en el sistema con el siguiente identificador:</p>
              <code>{createdAspirante.id}</code>
              <p style={{ marginTop: '8px' }}>
                Edad: {createdAspirante.edad} años |{' '}
                {createdAspirante.esMenorDeEdad ? (
                  <span className="status status-rechazada" style={{ background: '#fef3c7', color: '#92400e' }}>
                    Menor de edad (Requiere acudiente)
                  </span>
                ) : (
                  <span className="status status-aprobada">Mayor de edad</span>
                )}
              </p>
              <button
                className="link-button"
                onClick={() => {
                  setSelectedAspirante(createdAspirante);
                  setActiveTab('directory');
                  if (!directoryLoaded) void handleLoadAspirantes();
                }}
                type="button"
              >
                Ver información de esta ficha
              </button>
            </div>
          )}
        </section>
      )}

      {activeTab === 'directory' && (
        <section className="card aspirante-directory-card">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Fichas registradas</p>
              <h3>Directorio de aspirantes</h3>
              <p className="muted">Busca por nombre, documento o programa. Abre la información o edita una ficha sin necesitar su identificador interno.</p>
            </div>
            <button
              className="secondary-button"
              disabled={directoryLoading}
              onClick={() => void handleLoadAspirantes()}
              type="button"
            >
              {directoryLoading ? 'Actualizando…' : '↻ Actualizar'}
            </button>
          </div>

          <label className="aspirante-directory-search">
            Buscar ficha
            <input
              type="search"
              value={directorySearch}
              onChange={(event) => setDirectorySearch(event.target.value)}
              placeholder="Nombre, documento o programa académico"
            />
          </label>

          {directoryLoading ? (
            <div className="empty-state" role="status">Cargando fichas de aspirantes…</div>
          ) : !directoryLoaded ? (
            <div className="empty-state">
              <p>Aún no se ha cargado el directorio.</p>
              <button className="primary-button" onClick={() => void handleLoadAspirantes()} type="button">
                Cargar fichas
              </button>
            </div>
          ) : filteredAspirantes.length === 0 ? (
            <div className="empty-state">
              <p>{aspirantes.length === 0 ? 'Todavía no hay fichas registradas.' : 'No encontramos fichas con esa búsqueda.'}</p>
            </div>
          ) : (
            <div className="aspirante-directory-list">
              {filteredAspirantes.map((aspirante) => (
                <article className="aspirante-directory-entry" key={aspirante.id}>
                  <div className="aspirante-directory-summary">
                    <strong>{aspirante.nombreCompleto}</strong>
                    <span>Documento: {aspirante.numDoc}</span>
                    <span>{aspirante.programa}</span>
                    <span className={`status ${aspirante.activo ? 'status-aprobada' : 'status-cancelada'}`}>
                      {aspirante.activo ? 'Activa' : 'Inactiva'}
                    </span>
                  </div>
                  <div className="aspirante-directory-actions">
                    <button
                      className="secondary-button"
                      onClick={() => {
                        setSelectedAspirante(aspirante);
                        loadAuditHistory(aspirante.id);
                      }}
                      type="button"
                    >
                      Información
                    </button>
                    {aspirante.activo && <button
                      aria-label={`Editar ficha de ${aspirante.nombreCompleto}`}
                      className="primary-button"
                      onClick={() => handleStartEditing(aspirante)}
                      type="button"
                    >
                      Editar
                    </button>}
                    {aspirante.activo && <button
                      aria-label={`Dar de baja a ${aspirante.nombreCompleto}`}
                      className="retirement-trigger"
                      disabled={retiringId === aspirante.id}
                      onClick={() => {
                        setRetirementId(retirementId === aspirante.id ? null : aspirante.id);
                        setRetirementReason('');
                        setError('');
                      }}
                      type="button"
                    >
                      Dar de baja
                    </button>}
                    {canDeletePermanently && !aspirante.activo && <button
                      aria-label={`Eliminar permanentemente ficha de ${aspirante.nombreCompleto}`}
                      className="retirement-trigger"
                      disabled={deletingId === aspirante.id}
                      onClick={() => void handleDeleteAspirante(aspirante)}
                      type="button"
                    >
                      {deletingId === aspirante.id ? 'Eliminando…' : 'Eliminar permanentemente'}
                    </button>}
                  </div>
                  {aspirante.activo && retirementId === aspirante.id && (
                    <form
                      aria-label={`Baja de ${aspirante.nombreCompleto}`}
                      className="retirement-form aspirante-retirement-form"
                      onSubmit={(event) => void handleRetireAspirante(event, aspirante)}
                    >
                      <p>La ficha se conservará como inactiva. No es posible dar de baja a una persona con habitación asignada.</p>
                      <label htmlFor={`aspirante-baja-${aspirante.id}`}>Motivo de la baja *</label>
                      <textarea
                        id={`aspirante-baja-${aspirante.id}`}
                        maxLength={500}
                        minLength={5}
                        onChange={(event) => setRetirementReason(event.target.value)}
                        required
                        rows={3}
                        value={retirementReason}
                      />
                      <div className="retirement-form-actions">
                        <button
                          className="retirement-trigger"
                          disabled={retiringId === aspirante.id}
                          type="submit"
                        >
                          {retiringId === aspirante.id ? 'Procesando…' : 'Confirmar baja'}
                        </button>
                        <button
                          className="secondary-button"
                          disabled={retiringId === aspirante.id}
                          onClick={() => setRetirementId(null)}
                          type="button"
                        >
                          Cancelar
                        </button>
                      </div>
                    </form>
                  )}
                </article>
              ))}
            </div>
          )}

          {selectedAspirante && (
            <section className="aspirante-info-panel" aria-labelledby="aspirante-info-title">
              <div className="aspirante-info-heading">
                <div>
                  <p className="eyebrow">Información del estudiante</p>
                  <h3 id="aspirante-info-title">{selectedAspirante.nombreCompleto}</h3>
                </div>
                <button
                  aria-label="Cerrar información del aspirante"
                  className="aspirante-info-close"
                  onClick={() => setSelectedAspirante(null)}
                  type="button"
                >
                  ×
                </button>
              </div>
              <dl className="aspirante-info-details">
                <div><dt>Documento</dt><dd>{selectedAspirante.numDoc}</dd></div>
                <div><dt>Programa académico</dt><dd>{selectedAspirante.programa}</dd></div>
                <div><dt>Promedio</dt><dd>{selectedAspirante.promedio ?? 'No registrado'}</dd></div>
                <div><dt>Edad</dt><dd>{selectedAspirante.edad} años</dd></div>
                <div>
                  <dt>Condición</dt>
                  <dd>{selectedAspirante.esMenorDeEdad ? 'Menor de edad' : 'Mayor de edad'}</dd>
                </div>
              </dl>
              <button
                className="primary-button"
                onClick={() => handleStartEditing(selectedAspirante)}
                type="button"
              >
                Editar ficha
              </button>
            </section>
          )}
        </section>
      )}

      {/* HISTORY TAB */}
      {activeTab === 'history' && (
        <section className="card" style={{ display: 'block' }}>
          <div className="section-heading">
            <div>
              <p className="eyebrow">Auditoría</p>
              <h3>Historial de modificaciones</h3>
              <p className="muted">Registro controlado de cambios aplicados sobre los datos del aspirante.</p>
            </div>
            {editingId && (
              <button
                className="secondary-button"
                type="button"
                onClick={() => setActiveTab('form')}
              >
                Volver al formulario
              </button>
            )}
          </div>

          {auditHistory.length === 0 ? (
            <div className="empty-state">
              <p>No se han registrado modificaciones para este perfil todavía.</p>
            </div>
          ) : (
            <div className="table-wrap" style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead>
                  <tr style={{ borderBottom: '2px solid #e2e8f0', color: '#64748b', fontSize: '0.85rem' }}>
                    <th style={{ padding: '10px' }}>Fecha y hora</th>
                    <th style={{ padding: '10px' }}>Usuario</th>
                    <th style={{ padding: '10px' }}>Campo modificado</th>
                    <th style={{ padding: '10px' }}>Valor anterior</th>
                    <th style={{ padding: '10px' }}>Nuevo valor</th>
                  </tr>
                </thead>
                <tbody>
                  {auditHistory.map((entry) => (
                    <tr key={entry.id} style={{ borderBottom: '1px solid #f1f5f9', fontSize: '0.88rem' }}>
                      <td style={{ padding: '10px', color: '#64748b' }}>{entry.timestamp}</td>
                      <td style={{ padding: '10px', fontWeight: 600 }}>{entry.usuario ?? 'Sistema'}</td>
                      <td style={{ padding: '10px', color: '#1d4ed8', fontWeight: 600 }}>{entry.campo}</td>
                      <td style={{ padding: '10px', color: '#dc2626' }}>{String(entry.valorAnterior)}</td>
                      <td style={{ padding: '10px', color: '#16a34a', fontWeight: 700 }}>{String(entry.valorNuevo)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

    </main>
  );
}
