import { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import {
  getInformeConvivencia,
  getInformeMantenimiento,
  getInformeOcupacion,
  getInformePagos,
} from '../api/client';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorAlert } from '../components/ui/ErrorAlert';
import { Spinner } from '../components/ui/Spinner';

type InformeKey = 'ocupacion' | 'pagos' | 'convivencia' | 'mantenimiento';
type InformeRow = Record<string, unknown>;
type InformeState = { data: unknown; loading: boolean; error: string };
type Filters = { desde: string; hasta: string; piso: string; estado: string; residente: string };

const reportDefinitions: { key: InformeKey; title: string; load: () => Promise<unknown> }[] = [
  { key: 'ocupacion', title: 'Ocupación', load: getInformeOcupacion },
  { key: 'pagos', title: 'Pagos', load: getInformePagos },
  { key: 'convivencia', title: 'Convivencia', load: getInformeConvivencia },
  { key: 'mantenimiento', title: 'Mantenimiento', load: getInformeMantenimiento },
];

const initialReportState: Record<InformeKey, InformeState> = {
  ocupacion: { data: null, loading: true, error: '' },
  pagos: { data: null, loading: true, error: '' },
  convivencia: { data: null, loading: true, error: '' },
  mantenimiento: { data: null, loading: true, error: '' },
};

const emptyFilters: Filters = { desde: '', hasta: '', piso: '', estado: '', residente: '' };
const arrayKeys = ['data', 'items', 'resultados', 'rows', 'registros', 'records', 'results'];
const summaryKeys = ['resumen', 'totales', 'summary', 'totals', 'indicadores'];

function isRecord(value: unknown): value is InformeRow {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeText(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function toRows(data: unknown): InformeRow[] {
  if (Array.isArray(data)) return data.filter(isRecord);
  if (!isRecord(data)) return [];

  for (const key of arrayKeys) {
    const value = data[key];
    if (Array.isArray(value)) return value.filter(isRecord);
  }

  const scalarEntries = Object.values(data).some((value) => (
    value === null || ['string', 'number', 'boolean'].includes(typeof value)
  ));
  return scalarEntries ? [data] : [];
}

function getSummary(data: unknown): [string, unknown][] {
  if (!isRecord(data)) return [];
  const entry = Object.entries(data).find(([key]) => summaryKeys.includes(normalizeText(key)));
  if (!entry || !isRecord(entry[1])) return [];
  return Object.entries(entry[1]);
}

function flattenValue(value: unknown): string[] {
  if (value === null || value === undefined) return [];
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return [String(value)];
  }
  if (Array.isArray(value)) return value.flatMap(flattenValue);
  if (isRecord(value)) return Object.values(value).flatMap(flattenValue);
  return [];
}

function valuesFor(row: InformeRow, aliases: string[]) {
  const normalizedAliases = aliases.map(normalizeText);
  return Object.entries(row)
    .filter(([key]) => normalizedAliases.includes(normalizeText(key)))
    .flatMap(([, value]) => flattenValue(value));
}

function matchesTextFilter(values: string[], filter: string) {
  return !filter || values.length === 0 || values.some((value) => normalizeText(value).includes(normalizeText(filter)));
}

function matchesDateFilter(row: InformeRow, from: string, to: string) {
  if (!from && !to) return true;
  const dateValue = valuesFor(row, ['fecha', 'date', 'createdAt', 'fechaPago', 'fechaAsignacion', 'fechaRegistro'])[0];
  if (!dateValue) return true;
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return true;
  const day = date.toISOString().slice(0, 10);
  return (!from || day >= from) && (!to || day <= to);
}

function filterRows(rows: InformeRow[], filters: Filters) {
  return rows.filter((row) => (
    matchesDateFilter(row, filters.desde, filters.hasta)
    && matchesTextFilter(valuesFor(row, ['piso', 'floor']), filters.piso)
    && matchesTextFilter(valuesFor(row, ['estado', 'status']), filters.estado)
    && matchesTextFilter(
      valuesFor(row, ['residente', 'residenteNombre', 'nombreResidente', 'estudiante', 'numeroDocumento', 'documento']),
      filters.residente,
    )
  ));
}

function displayValue(value: unknown) {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function getErrorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message;
    if (Array.isArray(message)) return message.join('. ');
    if (typeof message === 'string') return message;
  }
  return 'No fue posible cargar este informe. Inténtalo nuevamente.';
}

export function InformesPage() {
  const [reports, setReports] = useState(initialReportState);
  const [filters, setFilters] = useState(emptyFilters);

  const loadReports = useCallback(async () => {
    setReports((current) => ({
      ocupacion: { ...current.ocupacion, loading: true, error: '' },
      pagos: { ...current.pagos, loading: true, error: '' },
      convivencia: { ...current.convivencia, loading: true, error: '' },
      mantenimiento: { ...current.mantenimiento, loading: true, error: '' },
    }));

    await Promise.all(reportDefinitions.map(async ({ key, load }) => {
      try {
        const data = await load();
        setReports((current) => ({ ...current, [key]: { data, loading: false, error: '' } }));
      } catch (error) {
        setReports((current) => ({
          ...current,
          [key]: { ...current[key], loading: false, error: getErrorMessage(error) },
        }));
      }
    }));
  }, []);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const hasFilters = useMemo(
    () => Object.values(filters).some(Boolean),
    [filters],
  );

  const reportCounts = useMemo(
    () => reportDefinitions.map(({ key, title }) => {
      const report = reports[key];
      return {
        key,
        title,
        loading: report.loading,
        error: Boolean(report.error),
        count: toRows(report.data).length,
      };
    }),
    [reports],
  );

  const totalRows = reportCounts.reduce((total, report) => total + report.count, 0);

  function updateFilter(field: keyof Filters, value: string) {
    setFilters((current) => ({ ...current, [field]: value }));
  }

  return (
    <main className="app-shell admin-requests-page reports-page">
      <section className="admin-requests-hero">
        <div>
          <p className="admin-requests-kicker"><span aria-hidden="true" /> INDICADORES INSTITUCIONALES</p>
          <h2>Informes y seguimiento</h2>
          <p>Consulta los datos de ocupación, pagos, convivencia y mantenimiento disponibles en el sistema.</p>
        </div>
        <div className="admin-requests-total">
          <span>Registros consolidados</span>
          <strong>{Object.values(reports).some((report) => report.loading) ? '—' : totalRows}</strong>
          <button
            className="admin-requests-refresh"
            disabled={Object.values(reports).some((report) => report.loading)}
            onClick={() => void loadReports()}
            type="button"
          >
            {Object.values(reports).some((report) => report.loading) ? 'Actualizando…' : '↻ Actualizar informes'}
          </button>
        </div>
      </section>

      <section className="admin-request-metrics" aria-label="Resumen de informes">
        {reportCounts.map((report) => (
          <article key={report.key}>
            <span>{report.title}</span>
            <strong>{report.loading ? '—' : report.error ? 'Error' : report.count}</strong>
            <small>{report.error ? 'No fue posible cargar' : 'Registros en el informe'}</small>
          </article>
        ))}
      </section>

      <section className="card reports-filters" aria-label="Filtros de informes">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Explorar información</p>
            <h3>Filtros</h3>
          </div>
          <div className="reports-filter-actions">
            {hasFilters && (
              <button className="link-button" onClick={() => setFilters(emptyFilters)} type="button">
                Limpiar filtros
              </button>
            )}
            <button
              className="secondary-button"
              disabled={Object.values(reports).some((report) => report.loading)}
              onClick={() => void loadReports()}
              type="button"
            >
              Actualizar informes
            </button>
          </div>
        </div>
        <div className="reports-filter-grid">
          <label>Desde
            <input onChange={(event) => updateFilter('desde', event.target.value)} type="date" value={filters.desde} />
          </label>
          <label>Hasta
            <input onChange={(event) => updateFilter('hasta', event.target.value)} type="date" value={filters.hasta} />
          </label>
          <label>Piso
            <input min="1" onChange={(event) => updateFilter('piso', event.target.value)} placeholder="Todos" type="number" value={filters.piso} />
          </label>
          <label>Estado
            <input onChange={(event) => updateFilter('estado', event.target.value)} placeholder="Cualquier estado" value={filters.estado} />
          </label>
          <label>Residente
            <input onChange={(event) => updateFilter('residente', event.target.value)} placeholder="Nombre o documento" value={filters.residente} />
          </label>
        </div>
        <p className="muted reports-filter-note">Los filtros se aplican sobre los campos presentes en cada informe.</p>
      </section>

      <div className="reports-grid">
        {reportDefinitions.map(({ key, title }) => {
          const report = reports[key];
          const rows = toRows(report.data);
          const filteredRows = filterRows(rows, filters);
          const summary = getSummary(report.data);
          const columns = [...new Set(filteredRows.flatMap((row) => Object.keys(row)))];
          return (
            <section className="card report-card" aria-labelledby={`report-${key}-title`} key={key}>
              <div className="section-heading">
                <div>
                  <p className="eyebrow">Informe</p>
                  <h3 id={`report-${key}-title`}>{title}</h3>
                </div>
                {!report.loading && !report.error && (
                  <span className="report-total">Total en resultados: {filteredRows.length}</span>
                )}
              </div>
              {report.loading && <Spinner label={`Cargando informe de ${title.toLowerCase()}...`} />}
              {report.error && <ErrorAlert message={report.error} onRetry={() => void loadReports()} retrying={report.loading} />}
              {!report.loading && !report.error && summary.length > 0 && (
                <dl className="report-summary">
                  {summary.map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{displayValue(value)}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {!report.loading && !report.error && filteredRows.length === 0 && (
                <EmptyState
                  title={rows.length ? 'Sin resultados con esos filtros' : 'No hay datos disponibles'}
                  description={rows.length ? 'Ajusta los filtros para ver resultados.' : `El informe de ${title.toLowerCase()} no tiene registros para mostrar.`}
                />
              )}
              {!report.loading && !report.error && filteredRows.length > 0 && (
                <div className="table-wrap report-table-wrap">
                  <table>
                    <thead>
                      <tr>{columns.map((column) => <th key={column}>{column}</th>)}</tr>
                    </thead>
                    <tbody>
                      {filteredRows.map((row, index) => (
                        <tr key={String(row.id ?? row.radicado ?? index)}>
                          {columns.map((column) => (
                            <td key={column}>{displayValue(row[column])}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          );
        })}
      </div>
    </main>
  );
}
