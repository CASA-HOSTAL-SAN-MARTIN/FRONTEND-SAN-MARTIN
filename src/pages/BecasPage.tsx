import { type FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import { conciliarBeca, createBeca, getBecas, registrarGiroBeca } from '../api/client';
import type {
  Beca,
  BecaPayload,
  EstadoBeca,
  TipoBeca,
  UserRole,
} from '../types';

type BecaForm = {
  estudianteNombre: string;
  numeroDocumento: string;
  programaAcademico: string;
  universidad: string;
  entidadOtorgante: string;
  tipoBeca: TipoBeca;
  porcentajeCobertura: string;
  montoMensual: string;
  fechaInicio: string;
  fechaFin: string;
  observaciones: string;
};

type GiroForm = {
  fechaGiro: string;
  valorGirado: string;
  referenciaGiro: string;
  bancoEntidad: string;
  observaciones: string;
};

type ConciliacionForm = {
  fechaConciliacion: string;
  referenciaExtracto: string;
  valorConciliado: string;
  observaciones: string;
};

const today = () => new Date().toISOString().slice(0, 10);

const initialForm: BecaForm = {
  estudianteNombre: '',
  numeroDocumento: '',
  programaAcademico: '',
  universidad: '',
  entidadOtorgante: 'Universidad Tecnológica del Otún',
  tipoBeca: 'alojamiento',
  porcentajeCobertura: '100',
  montoMensual: '',
  fechaInicio: today(),
  fechaFin: '',
  observaciones: '',
};

const initialGiroForm: GiroForm = {
  fechaGiro: today(),
  valorGirado: '',
  referenciaGiro: '',
  bancoEntidad: '',
  observaciones: '',
};

const initialConciliacionForm: ConciliacionForm = {
  fechaConciliacion: today(),
  referenciaExtracto: '',
  valorConciliado: '',
  observaciones: '',
};

const authorizedStaffRoles: UserRole[] = [
  'ADMIN_SISTEMA',
  'ADMIN_FUNDACION',
  'CONTABILIDAD',
  'COORDINACION_BIENESTAR',
];

const TIPO_LABELS: Record<TipoBeca, string> = {
  alojamiento: 'Beca de Alojamiento',
  manutencion: 'Beca de Manutención',
  integral: 'Beca Integral (Alojamiento + Manutención)',
};

const ESTADO_LABELS: Record<EstadoBeca, string> = {
  pendiente: 'Pendiente de giro',
  girada: 'Girada (por conciliar)',
  conciliada: 'Conciliada',
};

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

function formatCOP(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return '$ 0';
  const amount = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(amount)) return String(value);
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatDate(value?: string | null): string {
  if (!value) return '—';
  const clean = value.slice(0, 10);
  const date = new Date(`${clean}T12:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('es-CO');
}

export function BecasPage() {
  const [activeTab, setActiveTab] = useState<'registro' | 'listado' | 'consulta'>('registro');
  const [form, setForm] = useState<BecaForm>(initialForm);
  const [becas, setBecas] = useState<Beca[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Filtros de listado
  const [filterTipo, setFilterTipo] = useState<string>('todos');
  const [filterEstado, setFilterEstado] = useState<string>('todos');
  const [searchQuery, setSearchQuery] = useState('');

  // Consulta individual
  const [documentoConsulta, setDocumentoConsulta] = useState('');
  const [becasConsulta, setBecasConsulta] = useState<Beca[] | null>(null);

  // Modal de detalle / historial
  const [selectedBeca, setSelectedBeca] = useState<Beca | null>(null);

  // Modal de giro
  const [becaEnGiro, setBecaEnGiro] = useState<Beca | null>(null);
  const [giroForm, setGiroForm] = useState<GiroForm>(initialGiroForm);

  // Modal de conciliación
  const [becaEnConciliacion, setBecaEnConciliacion] = useState<Beca | null>(null);
  const [conciliacionForm, setConciliacionForm] = useState<ConciliacionForm>(initialConciliacionForm);

  const [actionLoading, setActionLoading] = useState(false);

  const currentRole = (typeof window !== 'undefined' ? localStorage.getItem('userRole') : null) as UserRole | null;
  const canManage = currentRole !== null && authorizedStaffRoles.includes(currentRole);

  const loadBecas = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getBecas();
      setBecas(data);
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBecas();
  }, [loadBecas]);

  // KPIs y Estadísticas calculadas
  const stats = useMemo(() => {
    const totalBecas = becas.length;
    const pendientes = becas.filter((b) => b.estado === 'pendiente').length;
    const giradas = becas.filter((b) => b.estado === 'girada').length;
    const conciliadas = becas.filter((b) => b.estado === 'conciliada').length;
    const montoGirado = becas
      .filter((b) => b.estado !== 'pendiente')
      .reduce((acc, b) => acc + (Number(b.valorGirado) || 0), 0);
    const montoConciliado = becas
      .filter((b) => b.estado === 'conciliada')
      .reduce((acc, b) => acc + (Number(b.valorConciliado) || 0), 0);

    return { totalBecas, pendientes, giradas, conciliadas, montoGirado, montoConciliado };
  }, [becas]);

  // Filtrado de la tabla general
  const filteredBecas = useMemo(() => {
    return becas.filter((beca) => {
      if (filterTipo !== 'todos' && beca.tipoBeca !== filterTipo) return false;
      if (filterEstado !== 'todos' && beca.estado !== filterEstado) return false;

      if (searchQuery.trim()) {
        const query = searchQuery.trim().toLowerCase();
        const matchesName = (beca.estudianteNombre ?? '').toLowerCase().includes(query);
        const matchesDoc = (beca.numeroDocumento ?? '').toLowerCase().includes(query);
        const matchesEntidad = (beca.entidadOtorgante ?? beca.entidadFinanciadora ?? '').toLowerCase().includes(query);
        if (!matchesName && !matchesDoc && !matchesEntidad) return false;
      }

      return true;
    });
  }, [becas, filterTipo, filterEstado, searchQuery]);

  function updateField<K extends keyof BecaForm>(field: K, value: BecaForm[K]) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  function resetForm() {
    setForm(initialForm);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setNotice('');

    const parsedMonto = Number(form.montoMensual);
    if (!Number.isFinite(parsedMonto) || parsedMonto <= 0) {
      setError('El valor mensual de la beca debe ser un número mayor a cero.');
      return;
    }

    if (!form.estudianteNombre.trim()) {
      setError('El nombre del estudiante becado es obligatorio.');
      return;
    }

    if (!form.numeroDocumento.trim()) {
      setError('El número de documento es obligatorio.');
      return;
    }

    if (!form.entidadOtorgante.trim()) {
      setError('La entidad otorgante de la beca es obligatoria.');
      return;
    }

    const porcentaje = form.porcentajeCobertura.trim() ? Number(form.porcentajeCobertura) : undefined;

    const payload: BecaPayload = {
      estudianteNombre: form.estudianteNombre.trim(),
      numeroDocumento: form.numeroDocumento.trim(),
      programaAcademico: form.programaAcademico.trim() || undefined,
      universidad: form.universidad.trim() || undefined,
      entidadOtorgante: form.entidadOtorgante.trim(),
      tipoBeca: form.tipoBeca,
      porcentajeCobertura: Number.isFinite(porcentaje) ? porcentaje : undefined,
      montoMensual: parsedMonto,
      fechaInicio: form.fechaInicio,
      fechaFin: form.fechaFin || undefined,
      observaciones: form.observaciones.trim() || undefined,
    };

    setSaving(true);
    try {
      const nuevaBeca = await createBeca(payload);
      setNotice(`Beca registrada exitosamente con radicado ${nuevaBeca.id ?? 'SM-BEC'}.`);
      resetForm();
      await loadBecas();
      setActiveTab('listado');
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setSaving(false);
    }
  }

  function openGiroModal(beca: Beca) {
    setError('');
    setNotice('');
    setBecaEnGiro(beca);
    setGiroForm({
      ...initialGiroForm,
      valorGirado: String(beca.valorGirado ?? beca.montoMensual),
    });
  }

  async function handleRegistrarGiro() {
    if (!becaEnGiro) return;

    const parsedValor = Number(giroForm.valorGirado);
    if (!Number.isFinite(parsedValor) || parsedValor <= 0) {
      setError('El valor girado debe ser un número mayor a cero.');
      return;
    }
    if (!giroForm.referenciaGiro.trim()) {
      setError('Debes registrar la referencia del giro.');
      return;
    }

    setActionLoading(true);
    setError('');
    setNotice('');
    try {
      await registrarGiroBeca(becaEnGiro.id, {
        fechaGiro: giroForm.fechaGiro,
        valorGirado: parsedValor,
        referenciaGiro: giroForm.referenciaGiro.trim(),
        bancoEntidad: giroForm.bancoEntidad.trim() || undefined,
        observaciones: giroForm.observaciones.trim() || undefined,
      });
      setNotice('El giro de la beca fue registrado. La beca queda en estado "Girada (por conciliar)".');
      setBecaEnGiro(null);
      setGiroForm(initialGiroForm);
      await loadBecas();
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setActionLoading(false);
    }
  }

  function openConciliacionModal(beca: Beca) {
    setError('');
    setNotice('');
    setBecaEnConciliacion(beca);
    setConciliacionForm({
      ...initialConciliacionForm,
      valorConciliado: String(beca.valorGirado ?? beca.montoMensual),
    });
  }

  async function handleConciliar() {
    if (!becaEnConciliacion) return;

    const parsedValor = Number(conciliacionForm.valorConciliado);
    if (!Number.isFinite(parsedValor) || parsedValor <= 0) {
      setError('El valor conciliado debe ser un número mayor a cero.');
      return;
    }
    if (!conciliacionForm.referenciaExtracto.trim()) {
      setError('Debes registrar la referencia del extracto bancario.');
      return;
    }

    setActionLoading(true);
    setError('');
    setNotice('');
    try {
      await conciliarBeca(
        becaEnConciliacion.id,
        {
          fechaConciliacion: conciliacionForm.fechaConciliacion,
          referenciaExtracto: conciliacionForm.referenciaExtracto.trim(),
          valorConciliado: parsedValor,
          observaciones: conciliacionForm.observaciones.trim() || undefined,
        },
        currentRole ?? undefined,
      );
      setNotice('El giro de la beca fue conciliado exitosamente con el extracto bancario.');
      setBecaEnConciliacion(null);
      setConciliacionForm(initialConciliacionForm);
      await loadBecas();
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setActionLoading(false);
    }
  }

  function handleConsultarDocumento(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!documentoConsulta.trim()) {
      setBecasConsulta(null);
      return;
    }
    const docQuery = documentoConsulta.trim().toLowerCase();
    const resultados = becas.filter((b) => (b.numeroDocumento ?? '').toLowerCase() === docQuery);
    setBecasConsulta(resultados);
  }

  return (
    <main className="app-shell payment-page">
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
          <Link className="header-link" to="/estado-cuenta">Estado de Cuenta</Link>
          <span className="header-page active">Becas de Alojamiento</span>
          <span className="header-mark">BC</span>
        </div>
      </header>

      {/* Hero Section */}
      <section className="payment-hero">
        <p className="eyebrow">Bienestar Estudiantil · Tesorería</p>
        <h2>Registro y Conciliación de Becas de Alojamiento</h2>
        <p>
          Registra las becas otorgadas a estudiantes, consulta su estado y concilia el giro efectuado por
          la entidad otorgante, evitando marcar mora mientras la beca no haya sido girada.
        </p>
      </section>

      {/* Indicadores / KPIs */}
      <section className="payment-kpis-grid" aria-label="Indicadores de becas">
        <div className="payment-kpi-card">
          <span className="kpi-label">Becas Registradas</span>
          <strong className="kpi-value text-slate-800">{stats.totalBecas}</strong>
          <span className="kpi-subtext">Estudiantes becados identificados</span>
        </div>
        <div className="payment-kpi-card">
          <span className="kpi-label">Pendientes de Giro</span>
          <strong className={`kpi-value ${stats.pendientes > 0 ? 'text-amber-600' : 'text-slate-600'}`}>
            {stats.pendientes}
          </strong>
          <span className="kpi-subtext">Sin giro: no generan mora</span>
        </div>
        <div className="payment-kpi-card">
          <span className="kpi-label">Giradas por Conciliar</span>
          <strong className="kpi-value text-blue-700">{stats.giradas}</strong>
          <span className="kpi-subtext">Giro recibido, pendiente de conciliar</span>
        </div>
        <div className="payment-kpi-card">
          <span className="kpi-label">Becas Conciliadas</span>
          <strong className="kpi-value text-emerald-700">{formatCOP(stats.montoConciliado)}</strong>
          <span className="kpi-subtext">{stats.conciliadas} conciliadas con extracto</span>
        </div>
      </section>

      {/* Notificaciones globales */}
      {notice && (
        <div className="alert success payment-alert" role="status">
          <strong>✓ Operación exitosa: </strong> {notice}
        </div>
      )}
      {error && (
        <div className="alert error payment-alert" role="alert">
          <strong>⚠ Atención: </strong> {error}
        </div>
      )}

      {/* Navegación por pestañas */}
      <nav className="tabs payment-tabs" aria-label="Secciones de becas">
        <button
          className={`tab ${activeTab === 'registro' ? 'active' : ''}`}
          type="button"
          onClick={() => { setActiveTab('registro'); setNotice(''); setError(''); }}
        >
          ➕ Registrar Beca
        </button>
        <button
          className={`tab ${activeTab === 'listado' ? 'active' : ''}`}
          type="button"
          onClick={() => { setActiveTab('listado'); setNotice(''); setError(''); }}
        >
          📋 Listado General ({becas.length})
        </button>
        <button
          className={`tab ${activeTab === 'consulta' ? 'active' : ''}`}
          type="button"
          onClick={() => { setActiveTab('consulta'); setNotice(''); setError(''); }}
        >
          🔍 Consultar por Documento
        </button>
      </nav>

      {/* PESTAÑA 1: FORMULARIO DE REGISTRO */}
      {activeTab === 'registro' && (
        <section className="card payment-card narrow">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Nuevo registro</p>
              <h3>Registro de Beca de Alojamiento</h3>
            </div>
            <span className="required-note">* Campos obligatorios</span>
          </div>

          <form noValidate onSubmit={handleSubmit} className="payment-form">
            {/* Identificación del Estudiante */}
            <fieldset className="payment-fieldset">
              <legend>1. Identificación del Estudiante Becado</legend>
              <div className="form-grid">
                <label>
                  Nombre completo del estudiante *
                  <input
                    required
                    type="text"
                    placeholder="Ej. Laura Sofía Ramírez"
                    value={form.estudianteNombre}
                    onChange={(e) => updateField('estudianteNombre', e.target.value)}
                  />
                </label>
                <label>
                  Número de documento (C.C. / T.I.) *
                  <input
                    required
                    type="text"
                    placeholder="Ej. 1088234567"
                    value={form.numeroDocumento}
                    onChange={(e) => updateField('numeroDocumento', e.target.value)}
                  />
                </label>
                <label>
                  Programa académico
                  <input
                    type="text"
                    placeholder="Ej. Ingeniería de Sistemas"
                    value={form.programaAcademico}
                    onChange={(e) => updateField('programaAcademico', e.target.value)}
                  />
                </label>
                <label>
                  Universidad
                  <input
                    type="text"
                    placeholder="Ej. Universidad Tecnológica del Otún"
                    value={form.universidad}
                    onChange={(e) => updateField('universidad', e.target.value)}
                  />
                </label>
              </div>
            </fieldset>

            {/* Datos de la Beca */}
            <fieldset className="payment-fieldset">
              <legend>2. Condiciones de la Beca</legend>
              <div className="form-grid">
                <label>
                  Entidad otorgante *
                  <input
                    required
                    type="text"
                    placeholder="Ej. Universidad Tecnológica del Otún"
                    value={form.entidadOtorgante}
                    onChange={(e) => updateField('entidadOtorgante', e.target.value)}
                  />
                </label>
                <label>
                  Tipo de beca *
                  <select
                    value={form.tipoBeca}
                    onChange={(e) => updateField('tipoBeca', e.target.value as TipoBeca)}
                  >
                    <option value="alojamiento">Beca de Alojamiento</option>
                    <option value="manutencion">Beca de Manutención</option>
                    <option value="integral">Beca Integral (Alojamiento + Manutención)</option>
                  </select>
                </label>
                <label>
                  Porcentaje de cobertura (%)
                  <input
                    type="number"
                    min="1"
                    max="100"
                    placeholder="Ej. 100"
                    value={form.porcentajeCobertura}
                    onChange={(e) => updateField('porcentajeCobertura', e.target.value)}
                  />
                </label>
                <label>
                  Valor mensual (COP) *
                  <input
                    required
                    type="number"
                    min="1"
                    step="100"
                    placeholder="Ej. 350000"
                    value={form.montoMensual}
                    onChange={(e) => updateField('montoMensual', e.target.value)}
                  />
                  {form.montoMensual && (
                    <span className="payment-formatted-hint">
                      Equivalente: <strong>{formatCOP(form.montoMensual)}</strong>
                    </span>
                  )}
                </label>
                <label>
                  Fecha de inicio *
                  <input
                    required
                    type="date"
                    value={form.fechaInicio}
                    onChange={(e) => updateField('fechaInicio', e.target.value)}
                  />
                </label>
                <label>
                  Fecha de finalización
                  <input
                    type="date"
                    value={form.fechaFin}
                    onChange={(e) => updateField('fechaFin', e.target.value)}
                  />
                </label>
              </div>
            </fieldset>

            <label className="full-width mt-3">
              Observaciones adicionales
              <textarea
                rows={2}
                placeholder="Detalles adicionales sobre la beca (opcional)..."
                value={form.observaciones}
                onChange={(e) => updateField('observaciones', e.target.value)}
              />
            </label>

            <div className="payment-form-actions">
              <button
                type="button"
                className="secondary-button"
                onClick={resetForm}
                disabled={saving}
              >
                Limpiar formulario
              </button>
              <button
                type="submit"
                className="primary-button"
                disabled={saving}
              >
                {saving ? 'Registrando beca...' : 'Registrar nueva beca'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* PESTAÑA 2: LISTADO GENERAL Y CONCILIACIÓN */}
      {activeTab === 'listado' && (
        <section className="payment-list-section">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Control y conciliación de giros</p>
              <h3>Becas Registradas</h3>
            </div>
            <button
              className="secondary-button"
              type="button"
              onClick={loadBecas}
              disabled={loading}
            >
              {loading ? 'Cargando...' : '🔄 Actualizar listado'}
            </button>
          </div>

          {/* Barra de Filtros y Búsqueda */}
          <div className="payment-filters-bar">
            <label className="payment-search-field">
              <span>Buscar estudiante o entidad:</span>
              <input
                type="search"
                placeholder="Nombre, documento o entidad otorgante..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </label>

            <div className="payment-filter-group">
              <label>
                <span>Tipo de beca:</span>
                <select
                  value={filterTipo}
                  onChange={(e) => setFilterTipo(e.target.value)}
                >
                  <option value="todos">Todos los tipos</option>
                  <option value="alojamiento">Solo Alojamiento</option>
                  <option value="manutencion">Solo Manutención</option>
                  <option value="integral">Solo Integral</option>
                </select>
              </label>

              <label>
                <span>Estado:</span>
                <select
                  value={filterEstado}
                  onChange={(e) => setFilterEstado(e.target.value)}
                >
                  <option value="todos">Todos los estados</option>
                  <option value="pendiente">Pendientes de giro</option>
                  <option value="girada">Giradas (por conciliar)</option>
                  <option value="conciliada">Conciliadas</option>
                </select>
              </label>
            </div>
            {(searchQuery || filterTipo !== 'todos' || filterEstado !== 'todos') && (
              <button
                className="secondary-button"
                onClick={() => { setSearchQuery(''); setFilterTipo('todos'); setFilterEstado('todos'); }}
                type="button"
              >
                Limpiar filtros
              </button>
            )}
          </div>

          {/* Tabla de Becas */}
          <div className="payment-table-container">
            {!loading && <p className="admin-result-count">{filteredBecas.length} {filteredBecas.length === 1 ? 'resultado' : 'resultados'}</p>}
            {filteredBecas.length === 0 ? (
              <div className="empty-state">
                <strong>No se encontraron becas registradas.</strong>
                <p>Prueba ajustando los filtros de búsqueda o registra una nueva beca.</p>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="payment-table">
                  <thead>
                    <tr>
                      <th>Estudiante Becado</th>
                      <th>Tipo</th>
                      <th>Entidad Otorgante</th>
                      <th>Valor Mensual</th>
                      <th>Giro</th>
                      <th>Estado</th>
                      <th>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredBecas.map((beca) => (
                      <tr key={beca.id}>
                        <td>
                          <div className="resident-table-cell">
                            <strong>{beca.estudianteNombre}</strong>
                            <span className="table-subinfo">C.C. {beca.numeroDocumento}</span>
                          </div>
                        </td>
                        <td>
                          <span className="payment-type-badge mensualidad">
                            {TIPO_LABELS[beca.tipoBeca] ?? beca.tipoBeca}
                          </span>
                        </td>
                        <td>{beca.entidadOtorgante}</td>
                        <td>
                          <strong className="payment-amount">{formatCOP(beca.montoMensual)}</strong>
                        </td>
                        <td>
                          {beca.estado === 'pendiente' ? (
                            <span className="beca-mora-badge">Sin giro · sin mora</span>
                          ) : (
                            <div className="method-cell">
                              <span>{formatCOP(beca.valorGirado)}</span>
                              <code className="ref-code">{beca.referenciaGiro ?? '—'}</code>
                            </div>
                          )}
                        </td>
                        <td>
                          <span className={`payment-status-badge status-${beca.estado}`}>
                            {ESTADO_LABELS[beca.estado] ?? beca.estado}
                          </span>
                        </td>
                        <td>
                          <div className="payment-table-actions">
                            <button
                              type="button"
                              className="action-btn-detail"
                              onClick={() => setSelectedBeca(beca)}
                            >
                              Detalle
                            </button>

                            {canManage && beca.estado === 'pendiente' && (
                              <button
                                type="button"
                                className="action-btn-verify"
                                onClick={() => openGiroModal(beca)}
                                disabled={actionLoading}
                                title="Registrar el giro de la beca"
                              >
                                Registrar giro
                              </button>
                            )}

                            {canManage && beca.estado === 'girada' && (
                              <button
                                type="button"
                                className="action-btn-agreement"
                                onClick={() => openConciliacionModal(beca)}
                                disabled={actionLoading}
                                title="Conciliar el giro con el extracto bancario"
                              >
                                Conciliar
                              </button>
                            )}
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

      {/* PESTAÑA 3: CONSULTA POR DOCUMENTO */}
      {activeTab === 'consulta' && (
        <section className="card payment-card narrow">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Portal de estudiantes y acudientes</p>
              <h3>Consulta de Becas de Alojamiento</h3>
            </div>
          </div>
          <p className="muted">
            Ingresa el número de documento del estudiante becado para consultar el estado de su beca y el
            historial de giro y conciliación.
          </p>

          <form onSubmit={handleConsultarDocumento} className="lookup-form mt-4">
            <label className="full-width">
              Número de documento del estudiante *
              <input
                required
                type="text"
                placeholder="Ej. 1088234567"
                value={documentoConsulta}
                onChange={(e) => setDocumentoConsulta(e.target.value)}
              />
            </label>
            <button className="primary-button" type="submit">
              Consultar historial
            </button>
          </form>

          {becasConsulta !== null && (
            <div className="mt-6">
              <h4>Historial de becas para documento: {documentoConsulta}</h4>
              {becasConsulta.length === 0 ? (
                <div className="empty-state mt-3">
                  <strong>No hay becas registradas para este documento.</strong>
                  <p>Verifica el número de documento o registra la beca en la pestaña "Registrar Beca".</p>
                </div>
              ) : (
                <div className="table-wrap mt-3">
                  <table>
                    <thead>
                      <tr>
                        <th>Estudiante</th>
                        <th>Entidad</th>
                        <th>Valor mensual</th>
                        <th>Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {becasConsulta.map((b) => (
                        <tr key={b.id}>
                          <td>
                            <strong>{b.estudianteNombre}</strong>
                          </td>
                          <td>{b.entidadOtorgante}</td>
                          <td>{formatCOP(b.montoMensual)}</td>
                          <td>
                            <span className={`payment-status-badge status-${b.estado}`}>
                              {ESTADO_LABELS[b.estado]}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* MODAL DE DETALLE E HISTORIAL DE CONCILIACIÓN */}
      {selectedBeca && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="modal-beca-title">
          <div className="modal-content payment-modal">
            <div className="modal-header">
              <div>
                <span className="eyebrow">Detalle de la Beca</span>
                <h3 id="modal-beca-title">Beca #{selectedBeca.id}</h3>
              </div>
              <button
                type="button"
                className="modal-close-button"
                onClick={() => setSelectedBeca(null)}
              >
                ✕
              </button>
            </div>

            <div className="modal-body">
              <div className="payment-detail-grid">
                <div>
                  <span className="detail-label">Estudiante becado:</span>
                  <strong>{selectedBeca.estudianteNombre}</strong>
                </div>
                <div>
                  <span className="detail-label">Documento:</span>
                  <span>{selectedBeca.numeroDocumento}</span>
                </div>
                <div>
                  <span className="detail-label">Tipo de beca:</span>
                  <span>{TIPO_LABELS[selectedBeca.tipoBeca]}</span>
                </div>
                <div>
                  <span className="detail-label">Entidad otorgante:</span>
                  <span>{selectedBeca.entidadOtorgante}</span>
                </div>
                <div>
                  <span className="detail-label">Programa / Universidad:</span>
                  <span>{selectedBeca.programaAcademico ?? '—'} · {selectedBeca.universidad ?? '—'}</span>
                </div>
                <div>
                  <span className="detail-label">Cobertura:</span>
                  <span>{selectedBeca.porcentajeCobertura ? `${selectedBeca.porcentajeCobertura}%` : '—'}</span>
                </div>
                <div>
                  <span className="detail-label">Valor mensual:</span>
                  <strong className="text-emerald-700 text-lg">{formatCOP(selectedBeca.montoMensual)}</strong>
                </div>
                <div>
                  <span className="detail-label">Estado actual:</span>
                  <span className={`payment-status-badge status-${selectedBeca.estado}`}>
                    {ESTADO_LABELS[selectedBeca.estado]}
                  </span>
                </div>
              </div>

              {selectedBeca.estado === 'pendiente' && (
                <div className="payment-observations-box">
                  <span className="detail-label">Condición de mora:</span>
                  <p>
                    <span className="beca-mora-badge">Protegido de mora</span> La beca aún no ha sido girada,
                    por lo que no se marca mora al estudiante por este concepto.
                  </p>
                </div>
              )}

              {selectedBeca.fechaGiro && (
                <div className="payment-observations-box">
                  <span className="detail-label">Datos del giro:</span>
                  <p>
                    {formatCOP(selectedBeca.valorGirado)} · Ref. <code>{selectedBeca.referenciaGiro ?? '—'}</code>
                    {selectedBeca.bancoEntidadGiro ? ` · ${selectedBeca.bancoEntidadGiro}` : ''}
                    {` · ${formatDate(selectedBeca.fechaGiro)}`}
                  </p>
                </div>
              )}

              {selectedBeca.estado === 'conciliada' && (
                <div className="payment-observations-box">
                  <span className="detail-label">Conciliación:</span>
                  <p>
                    {formatCOP(selectedBeca.valorConciliado)} · Extracto{' '}
                    <code>{selectedBeca.referenciaExtracto ?? '—'}</code> · {formatDate(selectedBeca.fechaConciliacion)}
                    {selectedBeca.conciliadoPor ? ` · ${selectedBeca.conciliadoPor}` : ''}
                  </p>
                </div>
              )}

              {selectedBeca.observaciones && (
                <div className="payment-observations-box">
                  <span className="detail-label">Observaciones:</span>
                  <p>{selectedBeca.observaciones}</p>
                </div>
              )}

              {/* Historial de conciliación */}
              <div className="payment-receipt-preview-zone">
                <span className="detail-label font-bold">Historial de conciliación:</span>
                {selectedBeca.historial && selectedBeca.historial.length > 0 ? (
                  <ul className="beca-timeline">
                    {selectedBeca.historial.map((movimiento) => (
                      <li key={movimiento.id}>
                        <span className="detail-label">{formatDate(movimiento.fecha)} · {movimiento.tipo}</span>
                        <div>{movimiento.detalle}</div>
                        {movimiento.responsable && (
                          <span className="table-subinfo">Responsable: {movimiento.responsable}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="muted">La beca no registra movimientos de giro o conciliación.</p>
                )}
              </div>
            </div>

            <div className="modal-footer">
              {canManage && selectedBeca.estado === 'pendiente' && (
                <button
                  type="button"
                  className="action-btn-verify"
                  onClick={() => {
                    const target = selectedBeca;
                    setSelectedBeca(null);
                    openGiroModal(target);
                  }}
                  disabled={actionLoading}
                >
                  Registrar giro
                </button>
              )}
              {canManage && selectedBeca.estado === 'girada' && (
                <button
                  type="button"
                  className="action-btn-agreement"
                  onClick={() => {
                    const target = selectedBeca;
                    setSelectedBeca(null);
                    openConciliacionModal(target);
                  }}
                  disabled={actionLoading}
                >
                  Conciliar giro
                </button>
              )}
              <button
                type="button"
                className="secondary-button"
                onClick={() => setSelectedBeca(null)}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE REGISTRO DE GIRO */}
      {becaEnGiro && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="modal-giro-title">
          <div className="modal-content payment-modal">
            <h3 id="modal-giro-title">Registrar Giro de la Beca</h3>
            <p className="muted">
              Registra el desembolso efectuado por la entidad otorgante para la beca de{' '}
              <strong>{becaEnGiro.estudianteNombre}</strong>.
            </p>

            <div className="form-grid mt-3">
              <label>
                Fecha del giro *
                <input
                  required
                  type="date"
                  value={giroForm.fechaGiro}
                  onChange={(e) => setGiroForm((prev) => ({ ...prev, fechaGiro: e.target.value }))}
                />
              </label>
              <label>
                Valor girado (COP) *
                <input
                  required
                  type="number"
                  min="1"
                  step="100"
                  value={giroForm.valorGirado}
                  onChange={(e) => setGiroForm((prev) => ({ ...prev, valorGirado: e.target.value }))}
                />
              </label>
              <label>
                Referencia del giro *
                <input
                  required
                  type="text"
                  placeholder="Ej. GIR-2026-0045"
                  value={giroForm.referenciaGiro}
                  onChange={(e) => setGiroForm((prev) => ({ ...prev, referenciaGiro: e.target.value }))}
                />
              </label>
              <label>
                Banco o entidad emisora
                <input
                  type="text"
                  placeholder="Ej. Banco Agrario"
                  value={giroForm.bancoEntidad}
                  onChange={(e) => setGiroForm((prev) => ({ ...prev, bancoEntidad: e.target.value }))}
                />
              </label>
            </div>

            <label className="full-width mt-3">
              Observaciones del giro
              <textarea
                rows={2}
                value={giroForm.observaciones}
                onChange={(e) => setGiroForm((prev) => ({ ...prev, observaciones: e.target.value }))}
              />
            </label>

            <div className="modal-footer mt-4">
              <button
                type="button"
                className="secondary-button"
                onClick={() => { setBecaEnGiro(null); setGiroForm(initialGiroForm); }}
                disabled={actionLoading}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="action-btn-verify"
                onClick={handleRegistrarGiro}
                disabled={actionLoading}
              >
                {actionLoading ? 'Procesando...' : 'Confirmar giro'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE CONCILIACIÓN */}
      {becaEnConciliacion && (
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="modal-conciliacion-title">
          <div className="modal-content payment-modal">
            <h3 id="modal-conciliacion-title">Conciliar Giro de la Beca</h3>
            <p className="muted">
              Verifica el giro contra el extracto bancario para la beca de{' '}
              <strong>{becaEnConciliacion.estudianteNombre}</strong>.
            </p>

            <div className="form-grid mt-3">
              <label>
                Fecha de conciliación *
                <input
                  required
                  type="date"
                  value={conciliacionForm.fechaConciliacion}
                  onChange={(e) => setConciliacionForm((prev) => ({ ...prev, fechaConciliacion: e.target.value }))}
                />
              </label>
              <label>
                Valor conciliado (COP) *
                <input
                  required
                  type="number"
                  min="1"
                  step="100"
                  value={conciliacionForm.valorConciliado}
                  onChange={(e) => setConciliacionForm((prev) => ({ ...prev, valorConciliado: e.target.value }))}
                />
              </label>
              <label>
                Referencia del extracto *
                <input
                  required
                  type="text"
                  placeholder="Ej. EXT-998877"
                  value={conciliacionForm.referenciaExtracto}
                  onChange={(e) => setConciliacionForm((prev) => ({ ...prev, referenciaExtracto: e.target.value }))}
                />
              </label>
            </div>

            <label className="full-width mt-3">
              Observaciones de conciliación
              <textarea
                rows={2}
                value={conciliacionForm.observaciones}
                onChange={(e) => setConciliacionForm((prev) => ({ ...prev, observaciones: e.target.value }))}
              />
            </label>

            <div className="modal-footer mt-4">
              <button
                type="button"
                className="secondary-button"
                onClick={() => { setBecaEnConciliacion(null); setConciliacionForm(initialConciliacionForm); }}
                disabled={actionLoading}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="action-btn-agreement"
                onClick={handleConciliar}
                disabled={actionLoading}
              >
                {actionLoading ? 'Procesando...' : 'Confirmar conciliación'}
              </button>
            </div>
          </div>
        </div>
      )}

      <footer className="site-footer">
        Casa Estudiantil San Martín <span>•</span> Sistema de Becas de Alojamiento y Conciliación
      </footer>
    </main>
  );
}
