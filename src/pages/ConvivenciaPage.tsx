import { type ChangeEvent, type FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import { createIncidente, getIncidentes, getIncidentesResidente } from '../api/client';
import type {
  CategoriaIncidente,
  EstadoIncidente,
  GravedadIncidente,
  Implicado,
  Incidente,
  IncidentePayload,
  RolImplicado,
  UserRole,
} from '../types';

const authorizedStaffRoles: UserRole[] = [
  'ADMIN_SISTEMA',
  'COORDINACION_BIENESTAR',
  'MONITORA',
];

const CATEGORIA_LABELS: Record<CategoriaIncidente, string> = {
  convivencia: 'Convivencia general',
  dano_bienes: 'Daño a bienes',
  ruido: 'Ruido / alteración del orden',
  visitas: 'Incumplimiento de visitas',
  agresion: 'Agresión o conflicto',
  otro: 'Otro',
};

const GRAVEDAD_LABELS: Record<GravedadIncidente, string> = {
  leve: 'Leve',
  grave: 'Grave',
  muy_grave: 'Muy grave',
};

const ESTADO_LABELS: Record<EstadoIncidente, string> = {
  registrado: 'Registrado',
  en_revision: 'En revisión',
  sancionado: 'Sancionado',
  cerrado: 'Cerrado',
};

const ROL_IMPLICADO_LABELS: Record<RolImplicado, string> = {
  residente: 'Residente',
  visitante: 'Visitante',
  personal: 'Personal',
};

const CATEGORIA_OPTIONS = Object.keys(CATEGORIA_LABELS) as CategoriaIncidente[];
const GRAVEDAD_OPTIONS = Object.keys(GRAVEDAD_LABELS) as GravedadIncidente[];
const ESTADO_OPTIONS = Object.keys(ESTADO_LABELS) as EstadoIncidente[];
const ROL_OPTIONS = Object.keys(ROL_IMPLICADO_LABELS) as RolImplicado[];

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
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
  return 'No fue posible completar la operación. Inténtalo nuevamente.';
}

function formatDate(value?: string | null): string {
  if (!value) return '—';
  const clean = value.slice(0, 10);
  const date = new Date(`${clean}T12:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('es-CO');
}

function emptyImplicado(): Implicado {
  return { nombre: '', numeroDocumento: '', rol: 'residente' };
}

export function ConvivenciaPage() {
  const [activeTab, setActiveTab] = useState<'registro' | 'listado' | 'consulta'>('registro');
  const [incidentes, setIncidentes] = useState<Incidente[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Filtros del historial
  const [filterCategoria, setFilterCategoria] = useState<string>('todas');
  const [filterGravedad, setFilterGravedad] = useState<string>('todas');
  const [filterEstado, setFilterEstado] = useState<string>('todos');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal de detalle
  const [selectedIncidente, setSelectedIncidente] = useState<Incidente | null>(null);

  // Formulario de registro
  const [categoria, setCategoria] = useState<CategoriaIncidente>('convivencia');
  const [gravedad, setGravedad] = useState<GravedadIncidente>('leve');
  const [fecha, setFecha] = useState(todayISO());
  const [hora, setHora] = useState('');
  const [lugar, setLugar] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [implicados, setImplicados] = useState<Implicado[]>([emptyImplicado()]);
  const [sancion, setSancion] = useState('');
  const [evidencia, setEvidencia] = useState<File | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);

  // Consulta de historial por residente
  const [residenteQuery, setResidenteQuery] = useState('');
  const [historialResidente, setHistorialResidente] = useState<Incidente[] | null>(null);
  const [consultado, setConsultado] = useState(false);
  const [loadingConsulta, setLoadingConsulta] = useState(false);

  const currentRole = (typeof window !== 'undefined' ? localStorage.getItem('userRole') : null) as UserRole | null;
  const canRegister = currentRole !== null && authorizedStaffRoles.includes(currentRole);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getIncidentes();
      setIncidentes(data);
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const stats = useMemo(() => {
    let graves = 0;
    let abiertos = 0;
    let cerrados = 0;
    incidentes.forEach((incidente) => {
      if (incidente.gravedad === 'grave' || incidente.gravedad === 'muy_grave') graves++;
      if (incidente.estado === 'registrado' || incidente.estado === 'en_revision') abiertos++;
      else cerrados++;
    });
    return { total: incidentes.length, graves, abiertos, cerrados };
  }, [incidentes]);

  const filteredIncidentes = useMemo(() => {
    return incidentes.filter((incidente) => {
      if (filterCategoria !== 'todas' && incidente.categoria !== filterCategoria) return false;
      if (filterGravedad !== 'todas' && incidente.gravedad !== filterGravedad) return false;
      if (filterEstado !== 'todos' && incidente.estado !== filterEstado) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matchLugar = incidente.lugar.toLowerCase().includes(q);
        const matchDescripcion = incidente.descripcion.toLowerCase().includes(q);
        const matchImplicado = incidente.implicados.some(
          (implicado) =>
            implicado.nombre.toLowerCase().includes(q) ||
            implicado.numeroDocumento.toLowerCase().includes(q),
        );
        if (!matchLugar && !matchDescripcion && !matchImplicado) return false;
      }

      return true;
    });
  }, [incidentes, filterCategoria, filterGravedad, filterEstado, searchQuery]);

  function handleImplicadoChange(index: number, field: keyof Implicado, value: string) {
    setImplicados((prev) =>
      prev.map((implicado, i) => (i === index ? { ...implicado, [field]: value } : implicado)),
    );
  }

  function addImplicado() {
    setImplicados((prev) => [...prev, emptyImplicado()]);
  }

  function removeImplicado(index: number) {
    setImplicados((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== index)));
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    setEvidencia(event.target.files?.[0] ?? null);
  }

  function resetForm() {
    setCategoria('convivencia');
    setGravedad('leve');
    setFecha(todayISO());
    setHora('');
    setLugar('');
    setDescripcion('');
    setImplicados([emptyImplicado()]);
    setSancion('');
    setEvidencia(null);
    setFileInputKey((key) => key + 1);
  }

  async function handleRegistrar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice('');
    setError('');

    if (!canRegister) {
      setError('Tu rol no tiene permisos para registrar incidentes de convivencia.');
      return;
    }
    if (!fecha.trim()) {
      setError('Debes indicar la fecha en que ocurrió el incidente.');
      return;
    }
    if (!lugar.trim()) {
      setError('Debes indicar el lugar donde ocurrió el incidente.');
      return;
    }
    if (!descripcion.trim()) {
      setError('Debes describir los hechos del incidente.');
      return;
    }

    const implicadosValidos = implicados
      .filter((implicado) => implicado.nombre.trim() && implicado.numeroDocumento.trim())
      .map((implicado) => ({
        nombre: implicado.nombre.trim(),
        numeroDocumento: implicado.numeroDocumento.trim(),
        rol: implicado.rol,
      }));

    if (implicadosValidos.length === 0) {
      setError('Debes registrar al menos un implicado con nombre y número de documento.');
      return;
    }

    const payload: IncidentePayload = {
      categoria,
      gravedad,
      fecha,
      hora: hora.trim() || undefined,
      lugar: lugar.trim(),
      descripcion: descripcion.trim(),
      implicados: implicadosValidos,
      sancion: sancion.trim() || undefined,
      evidenciaNombre: evidencia?.name,
      reportadoPor: currentRole ?? undefined,
    };

    setSubmitting(true);
    try {
      const creado = await createIncidente(payload, evidencia ?? undefined);
      setNotice(`Incidente registrado exitosamente. Radicado #${creado.id}.`);
      resetForm();
      await loadData();
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConsultarResidente(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice('');
    setError('');
    setConsultado(true);
    setHistorialResidente(null);

    const query = residenteQuery.trim();
    if (!query) return;

    setLoadingConsulta(true);
    try {
      const data = await getIncidentesResidente(query);
      setHistorialResidente(data);
    } catch (requestError) {
      setError(getApiError(requestError));
      setHistorialResidente([]);
    } finally {
      setLoadingConsulta(false);
    }
  }

  return (
    <main className="app-shell cartera-page convivencia-page">
      {/* Header Institucional */}
      <header className="topbar">
        <Link className="brand" to="/">
          <span className="brand-seal">SM</span>
          <span className="brand-name">CASA ESTUDIANTIL<strong>SAN MARTÍN</strong></span>
        </Link>
        <div className="header-actions">
          <Link className="header-link" to="/">Solicitudes</Link>
          <Link className="header-link" to="/camas">Estado de camas</Link>
          <Link className="header-link" to="/contratos">Contratos</Link>
          <Link className="header-link" to="/pagos">Pagos</Link>
          <span className="header-page active">Convivencia e Incidentes</span>
          <span className="header-mark">CI</span>
        </div>
      </header>

      {/* Hero Section */}
      <section className="cartera-hero">
        <p className="eyebrow">Bienestar y Convivencia</p>
        <h2>Registro y Consulta de Convivencia e Incidentes</h2>
        <p>
          Registro formal de incidentes de convivencia con sus implicados, evidencia y sanciones, así como la consulta
          del historial disciplinario por residente de la Casa Estudiantil San Martín.
        </p>
      </section>

      {/* Tarjetas de Indicadores / KPIs */}
      <section className="cartera-kpis-grid" aria-label="Indicadores de convivencia">
        <div className="cartera-kpi-card">
          <span className="kpi-label">Incidentes Registrados</span>
          <strong className="kpi-value text-slate-800">{stats.total}</strong>
          <span className="kpi-subtext">Total en el historial general</span>
        </div>
        <div className="cartera-kpi-card">
          <span className="kpi-label">Casos Graves / Muy Graves</span>
          <strong className={`kpi-value ${stats.graves > 0 ? 'text-red-700' : 'text-slate-700'}`}>
            {stats.graves}
          </strong>
          <span className="kpi-subtext">Requieren seguimiento prioritario</span>
        </div>
        <div className="cartera-kpi-card">
          <span className="kpi-label">Casos Abiertos</span>
          <strong className="kpi-value text-amber-600">{stats.abiertos}</strong>
          <span className="kpi-subtext">Registrados o en revisión</span>
        </div>
        <div className="cartera-kpi-card">
          <span className="kpi-label">Casos Cerrados</span>
          <strong className="kpi-value text-emerald-700">{stats.cerrados}</strong>
          <span className="kpi-subtext">Sancionados o cerrados</span>
        </div>
      </section>

      {/* Notificaciones globales */}
      {notice && (
        <div className="alert success cartera-alert" role="status">
          <strong>✓ Operación exitosa: </strong> {notice}
        </div>
      )}
      {error && (
        <div className="alert error cartera-alert" role="alert">
          <strong>⚠ Atención: </strong> {error}
        </div>
      )}

      {/* Navegación por pestañas */}
      <nav className="tabs cartera-tabs" aria-label="Secciones de convivencia">
        <button
          className={`tab ${activeTab === 'registro' ? 'active' : ''}`}
          type="button"
          onClick={() => { setActiveTab('registro'); setNotice(''); setError(''); }}
        >
          📝 Registro de Incidente
        </button>
        <button
          className={`tab ${activeTab === 'listado' ? 'active' : ''}`}
          type="button"
          onClick={() => { setActiveTab('listado'); setNotice(''); setError(''); }}
        >
          📋 Historial General de Incidentes ({incidentes.length})
        </button>
        <button
          className={`tab ${activeTab === 'consulta' ? 'active' : ''}`}
          type="button"
          onClick={() => { setActiveTab('consulta'); setNotice(''); setError(''); }}
        >
          🔍 Consulta por Residente
        </button>
      </nav>

      {/* PESTAÑA 1: REGISTRO DE INCIDENTE */}
      {activeTab === 'registro' && (
        <section className="card cartera-card">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Diligencia de Bienestar y Coordinación</p>
              <h3>Registrar un Nuevo Incidente de Convivencia</h3>
            </div>
          </div>
          <p className="muted">
            Completa la categoría, gravedad, fecha y descripción de los hechos. Registra a los implicados con su rol y
            adjunta la evidencia si está disponible. El historial por residente solo es visible para personal autorizado.
          </p>

          <form noValidate onSubmit={handleRegistrar} className="convivencia-form mt-4">
            <fieldset className="payment-fieldset">
              <legend>1. Datos del Incidente</legend>
              <div className="form-grid">
                <label>
                  Categoría del incidente *
                  <select value={categoria} onChange={(e) => setCategoria(e.target.value as CategoriaIncidente)}>
                    {CATEGORIA_OPTIONS.map((option) => (
                      <option key={option} value={option}>{CATEGORIA_LABELS[option]}</option>
                    ))}
                  </select>
                </label>

                <label>
                  Gravedad *
                  <select value={gravedad} onChange={(e) => setGravedad(e.target.value as GravedadIncidente)}>
                    {GRAVEDAD_OPTIONS.map((option) => (
                      <option key={option} value={option}>{GRAVEDAD_LABELS[option]}</option>
                    ))}
                  </select>
                </label>

                <label>
                  Fecha del incidente *
                  <input
                    required
                    type="date"
                    value={fecha}
                    onChange={(e) => setFecha(e.target.value)}
                  />
                </label>

                <label>
                  Hora del incidente (opcional)
                  <input
                    type="time"
                    value={hora}
                    onChange={(e) => setHora(e.target.value)}
                  />
                </label>

                <label className="full-width">
                  Lugar del incidente *
                  <input
                    required
                    type="text"
                    placeholder="Ej. Habitación 203, zona común, cocina..."
                    value={lugar}
                    onChange={(e) => setLugar(e.target.value)}
                  />
                </label>

                <label className="full-width">
                  Descripción de los hechos *
                  <textarea
                    required
                    rows={4}
                    placeholder="Describe de forma objetiva lo ocurrido, incluyendo hechos, circunstancias y cualquier testigo."
                    value={descripcion}
                    onChange={(e) => setDescripcion(e.target.value)}
                  />
                </label>
              </div>
            </fieldset>

            <fieldset className="payment-fieldset">
              <legend>2. Personas Implicadas</legend>
              <div className="implicados-editor">
                {implicados.map((implicado, index) => (
                  <div className="implicado-row" key={`implicado-${index}`}>
                    <label>
                      Nombre completo *
                      <input
                        type="text"
                        placeholder="Nombre del implicado"
                        value={implicado.nombre}
                        onChange={(e) => handleImplicadoChange(index, 'nombre', e.target.value)}
                      />
                    </label>
                    <label>
                      Número de documento *
                      <input
                        type="text"
                        placeholder="C.C. del implicado"
                        value={implicado.numeroDocumento}
                        onChange={(e) => handleImplicadoChange(index, 'numeroDocumento', e.target.value)}
                      />
                    </label>
                    <label>
                      Rol
                      <select
                        value={implicado.rol}
                        onChange={(e) => handleImplicadoChange(index, 'rol', e.target.value)}
                      >
                        {ROL_OPTIONS.map((option) => (
                          <option key={option} value={option}>{ROL_IMPLICADO_LABELS[option]}</option>
                        ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      className="action-btn-reject implicado-remove"
                      onClick={() => removeImplicado(index)}
                      disabled={implicados.length <= 1}
                      aria-label={`Eliminar implicado ${index + 1}`}
                    >
                      ✕ Quitar
                    </button>
                  </div>
                ))}
              </div>
              <button type="button" className="secondary-button mt-3" onClick={addImplicado}>
                + Añadir implicado
              </button>
            </fieldset>

            <fieldset className="payment-fieldset">
              <legend>3. Sanción y Evidencia</legend>
              <label className="full-width">
                Sanción o medida aplicada (opcional)
                <textarea
                  rows={3}
                  placeholder="Ej. Llamado de atención escrito, descuento de servicios, compromiso de convivencia..."
                  value={sancion}
                  onChange={(e) => setSancion(e.target.value)}
                />
              </label>

              <div className="payment-upload-zone">
                <label className="file-input-label" htmlFor="evidencia-input">
                  <span>📎 Seleccionar evidencia (Imagen o PDF)</span>
                  <input
                    id="evidencia-input"
                    key={fileInputKey}
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={handleFileChange}
                    className="file-input-hidden"
                  />
                </label>

                {evidencia ? (
                  <div className="file-preview-card">
                    <span className="file-icon">📄</span>
                    <div className="file-info">
                      <strong>{evidencia.name}</strong>
                      <span className="muted">Evidencia adjunta lista para enviar</span>
                    </div>
                    <button
                      type="button"
                      className="action-btn-reject"
                      onClick={() => {
                        setEvidencia(null);
                        setFileInputKey((key) => key + 1);
                      }}
                    >
                      Quitar
                    </button>
                  </div>
                ) : (
                  <span className="muted">La evidencia es opcional.</span>
                )}
              </div>
            </fieldset>

            <div className="convivencia-submit-bar">
              <button className="primary-button" type="submit" disabled={submitting}>
                {submitting ? 'Registrando incidente...' : 'Registrar incidente de convivencia'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* PESTAÑA 2: HISTORIAL GENERAL */}
      {activeTab === 'listado' && (
        <section className="cartera-list-section">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Historial institucional de convivencia</p>
              <h3>Consolidado de Incidentes Registrados</h3>
            </div>
            <button className="secondary-button" type="button" onClick={loadData} disabled={loading}>
              {loading ? 'Cargando...' : '🔄 Actualizar historial'}
            </button>
          </div>

          <div className="cartera-filters-bar">
            <label className="cartera-search-field">
              <span>Buscar por lugar, descripción o implicado:</span>
              <input
                type="search"
                placeholder="Lugar, nombre o documento..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </label>

            <div className="cartera-filter-group">
              <label>
                <span>Categoría:</span>
                <select value={filterCategoria} onChange={(e) => setFilterCategoria(e.target.value)}>
                  <option value="todas">Todas las categorías</option>
                  {CATEGORIA_OPTIONS.map((option) => (
                    <option key={option} value={option}>{CATEGORIA_LABELS[option]}</option>
                  ))}
                </select>
              </label>

              <label>
                <span>Gravedad:</span>
                <select value={filterGravedad} onChange={(e) => setFilterGravedad(e.target.value)}>
                  <option value="todas">Todas las gravedades</option>
                  {GRAVEDAD_OPTIONS.map((option) => (
                    <option key={option} value={option}>{GRAVEDAD_LABELS[option]}</option>
                  ))}
                </select>
              </label>

              <label>
                <span>Estado:</span>
                <select value={filterEstado} onChange={(e) => setFilterEstado(e.target.value)}>
                  <option value="todos">Todos los estados</option>
                  {ESTADO_OPTIONS.map((option) => (
                    <option key={option} value={option}>{ESTADO_LABELS[option]}</option>
                  ))}
                </select>
              </label>
            </div>
            {(searchQuery || filterCategoria !== 'todas' || filterGravedad !== 'todas' || filterEstado !== 'todos') && (
              <button
                className="secondary-button"
                onClick={() => {
                  setSearchQuery('');
                  setFilterCategoria('todas');
                  setFilterGravedad('todas');
                  setFilterEstado('todos');
                }}
                type="button"
              >
                Limpiar filtros
              </button>
            )}
          </div>

          <div className="cartera-table-container">
            {!loading && <p className="admin-result-count">{filteredIncidentes.length} {filteredIncidentes.length === 1 ? 'resultado' : 'resultados'}</p>}
            {filteredIncidentes.length === 0 ? (
              <div className="empty-state">
                <strong>No se encontraron incidentes con los criterios seleccionados.</strong>
                <p>Modifica los filtros o registra un nuevo incidente de convivencia.</p>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="cartera-table">
                  <thead>
                    <tr>
                      <th>Radicado</th>
                      <th>Fecha</th>
                      <th>Categoría</th>
                      <th>Gravedad</th>
                      <th>Implicados</th>
                      <th>Lugar</th>
                      <th>Estado</th>
                      <th>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredIncidentes.map((incidente) => (
                      <tr key={incidente.id}>
                        <td>
                          <div className="resident-cell">
                            <strong>#{incidente.id}</strong>
                            <span className="table-subinfo">{formatDate(incidente.fechaRegistro)}</span>
                          </div>
                        </td>
                        <td>{formatDate(incidente.fecha)}</td>
                        <td>
                          <span className="incidencia-categoria-badge">
                            {CATEGORIA_LABELS[incidente.categoria]}
                          </span>
                        </td>
                        <td>
                          <span className={`gravedad-badge gravedad-${incidente.gravedad}`}>
                            {GRAVEDAD_LABELS[incidente.gravedad]}
                          </span>
                        </td>
                        <td>
                          <span className="implicados-count">
                            {incidente.implicados.length} {incidente.implicados.length === 1 ? 'persona' : 'personas'}
                          </span>
                        </td>
                        <td>{incidente.lugar}</td>
                        <td>
                          <span className={`estado-incidente-badge estado-${incidente.estado}`}>
                            {ESTADO_LABELS[incidente.estado]}
                          </span>
                        </td>
                        <td>
                          <div className="cartera-actions-cell">
                            <button
                              type="button"
                              className="action-btn-statement"
                              onClick={() => setSelectedIncidente(incidente)}
                            >
                              Detalle
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}

      {/* PESTAÑA 3: CONSULTA POR RESIDENTE */}
      {activeTab === 'consulta' && (
        <section className="card cartera-card">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Consulta de historial disciplinario</p>
              <h3>Historial de Incidentes por Residente</h3>
            </div>
          </div>
          <p className="muted">
            Consulta restringida a personal autorizado. Ingresa la identificación del residente para visualizar su
            historial completo de incidentes de convivencia. No se expone información a estudiantes no involucrados.
          </p>

          <form noValidate onSubmit={handleConsultarResidente} className="lookup-form mt-4">
            <label className="full-width">
              Identificación del residente *
              <input
                required
                type="text"
                placeholder="Ej. RES-1023 o número de documento"
                value={residenteQuery}
                onChange={(e) => setResidenteQuery(e.target.value)}
              />
            </label>
            <button className="primary-button" type="submit" disabled={loadingConsulta}>
              {loadingConsulta ? 'Consultando...' : 'Consultar historial'}
            </button>
          </form>

          {consultado && (
            <div className="mt-8">
              {!historialResidente || historialResidente.length === 0 ? (
                <div className="empty-state">
                  <strong>No se encontraron incidentes registrados para la identificación {residenteQuery}.</strong>
                  <p>Verifica la identificación del residente o registra un nuevo incidente.</p>
                </div>
              ) : (
                <div>
                  <h5 className="section-subtitle">
                    Historial de convivencia para residente: {residenteQuery}
                  </h5>
                  <div className="table-wrap mt-2">
                    <table className="cartera-table">
                      <thead>
                        <tr>
                          <th>Radicado</th>
                          <th>Fecha</th>
                          <th>Categoría</th>
                          <th>Gravedad</th>
                          <th>Descripción</th>
                          <th>Sanción</th>
                          <th>Estado</th>
                          <th>Acciones</th>
                        </tr>
                      </thead>
                      <tbody>
                        {historialResidente.map((incidente) => (
                          <tr key={incidente.id}>
                            <td><strong>#{incidente.id}</strong></td>
                            <td>{formatDate(incidente.fecha)}</td>
                            <td>{CATEGORIA_LABELS[incidente.categoria]}</td>
                            <td>
                              <span className={`gravedad-badge gravedad-${incidente.gravedad}`}>
                                {GRAVEDAD_LABELS[incidente.gravedad]}
                              </span>
                            </td>
                            <td className="incidente-descripcion-cell">{incidente.descripcion}</td>
                            <td>{incidente.sancion || 'Sin sanción'}</td>
                            <td>
                              <span className={`estado-incidente-badge estado-${incidente.estado}`}>
                                {ESTADO_LABELS[incidente.estado]}
                              </span>
                            </td>
                            <td>
                              <button
                                type="button"
                                className="action-btn-statement"
                                onClick={() => setSelectedIncidente(incidente)}
                              >
                                Detalle
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* MODAL DETALLE DE INCIDENTE */}
      {selectedIncidente && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="modal-incidente-title">
          <div className="modal-content convivencia-modal">
            <div className="modal-header">
              <div>
                <span className="eyebrow">Detalle de Incidente de Convivencia</span>
                <h3 id="modal-incidente-title">Radicado #{selectedIncidente.id}</h3>
              </div>
              <button
                type="button"
                className="modal-close-button"
                onClick={() => setSelectedIncidente(null)}
                aria-label="Cerrar detalle"
              >
                ✕
              </button>
            </div>

            <div className="modal-body">
              <div className="payment-detail-grid">
                <div>
                  <span className="detail-label">Categoría:</span>
                  <strong>{CATEGORIA_LABELS[selectedIncidente.categoria]}</strong>
                </div>
                <div>
                  <span className="detail-label">Gravedad:</span>
                  <span className={`gravedad-badge gravedad-${selectedIncidente.gravedad}`}>
                    {GRAVEDAD_LABELS[selectedIncidente.gravedad]}
                  </span>
                </div>
                <div>
                  <span className="detail-label">Fecha del incidente:</span>
                  <span>{formatDate(selectedIncidente.fecha)}{selectedIncidente.hora ? ` • ${selectedIncidente.hora}` : ''}</span>
                </div>
                <div>
                  <span className="detail-label">Estado actual:</span>
                  <span className={`estado-incidente-badge estado-${selectedIncidente.estado}`}>
                    {ESTADO_LABELS[selectedIncidente.estado]}
                  </span>
                </div>
                <div>
                  <span className="detail-label">Lugar:</span>
                  <span>{selectedIncidente.lugar}</span>
                </div>
                <div>
                  <span className="detail-label">Reportado por:</span>
                  <span>{selectedIncidente.reportadoPor || 'No especificado'}</span>
                </div>
              </div>

              <h5 className="section-subtitle mt-6">Descripción de los hechos</h5>
              <div className="payment-observations-box">
                <p>{selectedIncidente.descripcion}</p>
              </div>

              <h5 className="section-subtitle mt-6">Personas implicadas</h5>
              <div className="table-wrap">
                <table className="cartera-table">
                  <thead>
                    <tr>
                      <th>Nombre</th>
                      <th>Documento</th>
                      <th>Rol</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedIncidente.implicados.map((implicado, index) => (
                      <tr key={`${implicado.numeroDocumento}-${index}`}>
                        <td>{implicado.nombre}</td>
                        <td>{implicado.numeroDocumento}</td>
                        <td>{ROL_IMPLICADO_LABELS[implicado.rol]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <h5 className="section-subtitle mt-6">Sanción aplicada</h5>
              <div className="payment-observations-box">
                <p>{selectedIncidente.sancion || 'Aún no se ha registrado una sanción para este incidente.'}</p>
              </div>

              <h5 className="section-subtitle mt-6">Evidencia</h5>
              {selectedIncidente.evidenciaUrl ? (
                <a
                  className="header-link"
                  href={selectedIncidente.evidenciaUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  📎 Ver evidencia adjunta
                </a>
              ) : selectedIncidente.evidenciaNombre ? (
                <div className="file-preview-card">
                  <span className="file-icon">📄</span>
                  <div className="file-info">
                    <strong>{selectedIncidente.evidenciaNombre}</strong>
                    <span className="muted">Evidencia registrada (sin enlace disponible)</span>
                  </div>
                </div>
              ) : (
                <p className="muted">No se adjuntó evidencia para este incidente.</p>
              )}
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setSelectedIncidente(null)}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      <footer className="site-footer">
        Casa Estudiantil San Martín <span>•</span> Sistema de Convivencia, Incidentes y Bienestar Estudiantil
      </footer>
    </main>
  );
}
