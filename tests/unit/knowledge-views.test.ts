/**
 * D018-T09 · Vistas de conocimiento: solo se agregan; los datos derivados están al día y no se afirma nada que no exista.
 */
import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { parseHashRoute } from '../../src/lib/router';
import { coverageLabel, getKnowledgeRecord, identityLabel, knowledgeData, severityLabel, shortLicense, skillForTool, trustFor, verdictLabel } from '../../src/lib/knowledge-data';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8');

describe('D018-T09 · rutas aditivas', () => {
  it('las tres rutas nuevas resuelven y las existentes no cambian', () => {
    expect(parseHashRoute('#/conocimiento')).toEqual({ name: 'knowledge' });
    expect(parseHashRoute('#/skills')).toEqual({ name: 'skills' });
    expect(parseHashRoute('#/confianza')).toEqual({ name: 'trust' });
    expect(parseHashRoute('')).toEqual({ name: 'dashboard' });
    expect(parseHashRoute('#/categorias')).toEqual({ name: 'categories' });
    expect(parseHashRoute('#/acerca')).toEqual({ name: 'about' });
    expect(parseHashRoute('#/no-existe').name).toBe('not-found');
  });
});

describe('D018-T09 · datos derivados', () => {
  it('knowledge-view.json está al día con L1, skills y registro de confianza', () => {
    const r = spawnSync(process.execPath, ['scripts/build-knowledge-view-data.mjs', '--check'], { cwd: ROOT, encoding: 'utf8' });
    expect(r.status, r.stderr).toBe(0);
  });
  it('refleja solo lo que existe: 19 fichas con L1, 12 skills y los 12 escaneos registrados', () => {
    expect(knowledgeData.totals).toEqual({ records_with_l1: 19, skills: 12, trust_evaluated: 12, trust_with_active_findings: 0, trust_suppressed_findings: 47, trust_stale: 0, trust_egress_verified: 12 });
    expect(knowledgeData.records).toHaveLength(19);
    expect(knowledgeData.trust).toHaveLength(12);
  });
  it('la confianza de la vista coincide con los registros de escaneo y nunca dice SAFE ni seguro', () => {
    const doc = JSON.parse(read('docs/knowledge/trust/skillspector-records.json')) as { records: { evol_id: string; record: { active_findings: unknown[]; suppressed_findings: unknown[]; exceptions: unknown[]; artifact_sha256: string; manual_review_status: string; egress_verified: boolean | null } }[] };
    for (const { evol_id, record } of doc.records) {
      const t = trustFor(evol_id)!;
      expect(t.stale, evol_id).toBe(false);
      expect(t.scan?.active_findings, evol_id).toBe(record.active_findings.length);
      expect(t.scan?.suppressed_findings, evol_id).toBe(record.suppressed_findings.length);
      expect(t.scan?.exceptions, evol_id).toBe(record.exceptions.length);
      expect(t.scan?.artifact_sha256, evol_id).toBe(record.artifact_sha256);
      expect(t.scan?.manual_review, evol_id).toBe((record as unknown as { manual_review_status: string }).manual_review_status);
      expect(t.scan?.manual_review, evol_id).not.toBe('REVISADO'); // ninguna skill está revisada: solo en revisión
      expect(t.scan?.egress_verified, evol_id).toBe(true);
      expect(t.scan?.warnings, evol_id).not.toContain('AISLAMIENTO_DE_RED_NO_VERIFICADO');
      expect(t.scan?.missing_accreditation, evol_id).toEqual([]);
      if (record.suppressed_findings.length > 0) expect(t.scan?.warnings.some((w) => w.startsWith('SUPRESIONES_PRESENTES:')), evol_id).toBe(true);
    }
    expect(JSON.stringify(knowledgeData.trust)).not.toMatch(/\bSAFE\b|seguro/i);
  });
  it('etiquetas de veredicto, severidad y cobertura describen lo cubierto, sin afirmar seguridad', () => {
    expect(verdictLabel('SIN_HALLAZGOS_EN_LA_COBERTURA_DECLARADA')).toBe('Sin hallazgos en la cobertura declarada');
    expect(verdictLabel('NO_EVALUADO')).toBe('No evaluado');
    expect(verdictLabel('INCOMPLETO')).toBe('Escaneo incompleto');
    expect(verdictLabel('CON_HALLAZGOS_ACTIVOS')).toBe('Con hallazgos activos');
    expect(verdictLabel('SIN_HALLAZGOS_EN_LA_COBERTURA_DECLARADA', true)).toMatch(/obsoleto/);
    expect(verdictLabel('XYZ')).toBe('Veredicto desconocido');
    for (const v of ['NO_EVALUADO', 'ESCANEO_FALLIDO', 'INCOMPLETO', 'CON_HALLAZGOS_ACTIVOS', 'SIN_HALLAZGOS_EN_LA_COBERTURA_DECLARADA']) expect(verdictLabel(v)).not.toMatch(/seguro|safe/i);
    expect(severityLabel('HIGH')).toBe('Alta');
    expect(severityLabel(null)).toBe('—');
    expect(coverageLabel(null)).toBe('—');
    expect(coverageLabel(trustFor('dm-flakey')!.scan)).toBe('9 de 9 ficheros');
  });
  it('la vista de skills y la ficha muestran el estado real del escaneo en lugar de «no evaluada»', () => {
    const v = read('src/views/knowledge.ts');
    expect(v).toContain('trustPills(');
    expect(v).not.toMatch(/text: 'Seguridad: no evaluada' \}\)\s*,\s*\n\s*el\('span', \{ className: 'pill pill-muted', text: 'Ejecución/);
    expect(v).toMatch(/Ejecución: no concedida/);
  });
  it('ninguna identidad está confirmada y la versión probada no se inventa', () => {
    for (const r of knowledgeData.records) {
      expect(r.identity_status).not.toBe('CONFIRMADA');
      expect(r.tested_version).toBeNull();
      expect(r.license_verified).toBeNull();
    }
  });
  it('accesores y etiquetas', () => {
    expect(getKnowledgeRecord('gitleaks')?.persistent_id).toBe('github:119190187');
    expect(getKnowledgeRecord('no-existe')).toBeUndefined();
    expect(skillForTool('gitleaks')?.name).toBe('atlas-gitleaks');
    expect(identityLabel('PROPUESTA')).toBe('Propuesta');
    expect(shortLicense(null)).toBe('—');
    expect(shortLicense('MIT (verificada en API)')).toBe('MIT');
  });
});

describe('D018-T09 · invariantes de la PWA', () => {
  const views = read('src/views/knowledge.ts') + read('src/lib/knowledge-data.ts');
  it('las vistas no usan innerHTML, estilos en línea ni colores hex', () => {
    expect(views).not.toMatch(/innerHTML|\.style\.|setAttribute\('style'|cssText/);
    expect(views).not.toMatch(/#[0-9a-fA-F]{6}\b/);
  });
  it('las entradas de menú nuevas van al final y las existentes no se reordenan', () => {
    const app = read('src/app.ts');
    const keys = [...app.matchAll(/\{ key: '([a-z]+)', href: '#\//g)].map((m) => m[1]);
    expect(keys.slice(0, 6)).toEqual(['dashboard', 'categories', 'search', 'favorites', 'offline', 'about']);
    expect(keys.slice(6, 9)).toEqual(['knowledge', 'skills', 'trust']);
  });
  it('las cifras de la portada no se tocan: el bloque nuevo no usa kpi-value', () => {
    const dash = read('src/views/dashboard.ts');
    expect((dash.match(/kpi-value/g) ?? []).length).toBe(4);
  });
  it('las vistas nuevas no usan red ni lectura de catálogos fuera del bundle', () => {
    expect(views).not.toMatch(/fetch\s*\(|XMLHttpRequest|WebSocket/);
  });
});
