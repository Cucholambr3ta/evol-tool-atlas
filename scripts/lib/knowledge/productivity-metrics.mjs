/**
 * EVOL Tool Atlas — D018-T07 · Instrumentación mínima de productividad (KE-11).
 *
 * Reglas (Gate G2): una métrica ausente se emite como NO_MEDIDO con valor null, NUNCA como 0;
 * no se reconstruyen métricas retrospectivas ni se estiman (coste incluido). Una métrica solo se
 * emite como medida si la observación declara método DIRECTO y una fuente. Sin reloj, red ni
 * ejecución de herramientas.
 */

export const METRICS_SCHEMA_ID = 'evol-tool-atlas/productivity-metrics/1';
export const NO_MEASURED = 'NO_MEDIDO';
export const MEASURED = 'MEDIDO';
export const PARTIAL_MEASURABLE = 'PARCIALMENTE_MEDIBLE';
export const PARTIAL_MEASURED = 'PARCIALMENTE_MEDIDO';
export const ALLOWED_METHODS = ['DIRECT'];

/** Catálogo de las 15 métricas definidas en D017.1 (I). */
export const METRIC_CATALOG = Object.freeze([
  { id: 'M-01', name: 'tiempo_activo_por_ficha', unit: 'ms', kind: 'count' },
  { id: 'M-02', name: 'tiempo_total_por_ficha', unit: 'ms', kind: 'count' },
  { id: 'M-03', name: 'tiempo_de_red', unit: 'ms', kind: 'count' },
  { id: 'M-04', name: 'consultas_externas', unit: 'count', kind: 'count' },
  { id: 'M-05', name: 'aciertos_de_cache', unit: 'ratio', kind: 'ratio' },
  { id: 'M-06', name: 'bytes_recuperados', unit: 'bytes', kind: 'count' },
  { id: 'M-07', name: 'tokens_entrada', unit: 'count', kind: 'count' },
  { id: 'M-08', name: 'tokens_generados', unit: 'count', kind: 'count' },
  { id: 'M-09', name: 'retrabajo', unit: 'count', kind: 'count' },
  { id: 'M-10', name: 'defectos_factuales', unit: 'count', kind: 'count', partial: 'Los issues del gate ATDS (L1_*, L2_*) ya son contables; los defectos que el gate NO detecta requieren revisión.' },
  { id: 'M-11', name: 'defectos_criticos', unit: 'count', kind: 'count' },
  { id: 'M-12', name: 'coste_real', unit: 'moneda', kind: 'count', note: 'Solo con instrumentación de coste; nunca se estima.' },
  { id: 'M-13', name: 'cobertura_afirmaciones', unit: 'ratio', kind: 'ratio' },
  { id: 'M-14', name: 'seleccion_correcta_de_skills', unit: 'ratio', kind: 'ratio' },
  { id: 'M-15', name: 'activaciones_incorrectas', unit: 'count', kind: 'count' },
]);

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/**
 * Valida observaciones: { 'M-01': { value, method: 'DIRECT', source } , ... }.
 * @returns {{ ok: boolean, errors: string[] }}
 */
export function validateObservations(obs) {
  const errors = [];
  if (!isObj(obs)) return { ok: false, errors: ['observaciones: deben ser un objeto'] };
  const ids = new Map(METRIC_CATALOG.map((m) => [m.id, m]));
  for (const [id, o] of Object.entries(obs)) {
    const m = ids.get(id);
    if (!m) { errors.push(`${id}: métrica desconocida`); continue; }
    if (!isObj(o)) { errors.push(`${id}: observación inválida`); continue; }
    if (!ALLOWED_METHODS.includes(o.method)) errors.push(`${id}: método «${o.method}» no permitido (solo medición directa; sin estimación ni reconstrucción retrospectiva)`);
    if (typeof o.source !== 'string' || o.source.trim() === '') errors.push(`${id}: falta la fuente de la medición`);
    if (typeof o.value !== 'number' || !Number.isFinite(o.value) || o.value < 0) errors.push(`${id}: valor debe ser un número finito ≥ 0`);
    else if (m.kind === 'ratio' && o.value > 1) errors.push(`${id}: una razón debe estar en [0, 1]`);
    for (const k of Object.keys(o)) if (!['value', 'method', 'source'].includes(k)) errors.push(`${id}: campo no permitido «${k}»`);
  }
  return { ok: errors.length === 0, errors };
}

/**
 * Emite el informe de las 15 métricas. Lo ausente es NO_MEDIDO (value null), nunca 0.
 * @param {Record<string, {value:number, method:string, source:string}>} [obs]
 */
export function emitMetrics(obs = {}) {
  const v = validateObservations(obs);
  if (!v.ok) throw new Error(`Observaciones inválidas: ${v.errors.join('; ')}`);
  const metrics = METRIC_CATALOG.map((m) => {
    const o = obs[m.id];
    const base = { id: m.id, name: m.name, unit: m.unit };
    if (o === undefined) {
      return { ...base, state: m.partial ? PARTIAL_MEASURABLE : NO_MEASURED, value: null, source: null, ...(m.partial ? { note: m.partial } : {}), ...(m.note ? { note: m.note } : {}) };
    }
    return { ...base, state: m.partial ? PARTIAL_MEASURED : MEASURED, value: o.value, source: o.source, ...(m.partial ? { note: m.partial } : {}) };
  });
  const count = (s) => metrics.filter((x) => x.state === s).length;
  return {
    schema_version: METRICS_SCHEMA_ID,
    retrospective_reconstruction: false,
    hypothesis_25_percent: 'HIPOTESIS_NO_ACREDITADA',
    totals: { total: metrics.length, [MEASURED]: count(MEASURED), [NO_MEASURED]: count(NO_MEASURED), [PARTIAL_MEASURABLE]: count(PARTIAL_MEASURABLE), [PARTIAL_MEASURED]: count(PARTIAL_MEASURED) },
    metrics,
  };
}
