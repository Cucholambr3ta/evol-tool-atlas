/**
 * D018-T07 · Instrumentación de productividad. Gate G2: las métricas ausentes se emiten
 * como NO_MEDIDO, nunca como 0; sin estimación ni reconstrucción retrospectiva.
 */
import { describe, expect, it } from 'vitest';
import { METRIC_CATALOG, emitMetrics, validateObservations } from '../../scripts/lib/knowledge/productivity-metrics.mjs';

describe('D018-T07 · métricas de productividad', () => {
  it('Gate G2: sin observaciones, 14 NO_MEDIDO y 1 PARCIALMENTE_MEDIBLE, ninguna con valor 0', () => {
    const r = emitMetrics();
    expect(r.metrics).toHaveLength(15);
    expect(r.totals).toMatchObject({ total: 15, NO_MEDIDO: 14, PARCIALMENTE_MEDIBLE: 1, MEDIDO: 0 });
    for (const m of r.metrics) { expect(m.value).toBeNull(); expect(m.value).not.toBe(0); }
    expect(r.retrospective_reconstruction).toBe(false);
    expect(r.hypothesis_25_percent).toBe('HIPOTESIS_NO_ACREDITADA');
  });
  it('catálogo: 15 IDs únicos M-01..M-15', () => {
    expect(new Set(METRIC_CATALOG.map((m) => m.id)).size).toBe(15);
  });
  it('una medición directa con fuente se emite como medida; un 0 medido es un 0 real', () => {
    const r = emitMetrics({ 'M-04': { value: 0, method: 'DIRECT', source: 'contador-local' } });
    const m = r.metrics.find((x) => x.id === 'M-04');
    expect(m).toMatchObject({ state: 'MEDIDO', value: 0, source: 'contador-local' });
    expect(r.totals.NO_MEDIDO).toBe(13);
  });
  it('rechaza estimaciones, reconstrucción retrospectiva, fuentes ausentes y valores inválidos', () => {
    for (const bad of [
      { 'M-12': { value: 3, method: 'ESTIMATED', source: 'x' } },
      { 'M-01': { value: 3, method: 'RETROSPECTIVE', source: 'x' } },
      { 'M-01': { value: 3, method: 'DIRECT', source: '' } },
      { 'M-01': { value: -1, method: 'DIRECT', source: 'x' } },
      { 'M-05': { value: 1.5, method: 'DIRECT', source: 'x' } },
      { 'M-99': { value: 1, method: 'DIRECT', source: 'x' } },
      { 'M-01': { value: 1, method: 'DIRECT', source: 'x', extra: 1 } },
    ]) expect(validateObservations(bad).ok).toBe(false);
    expect(() => emitMetrics({ 'M-12': { value: 3, method: 'ESTIMATED', source: 'x' } })).toThrow();
  });
  it('M-10 con dato se emite como parcialmente medida, con su nota', () => {
    const m = emitMetrics({ 'M-10': { value: 2, method: 'DIRECT', source: 'atds-gate' } }).metrics.find((x) => x.id === 'M-10');
    expect(m).toMatchObject({ state: 'PARCIALMENTE_MEDIDO', value: 2 });
    expect(m?.note).toContain('ATDS');
  });
});
