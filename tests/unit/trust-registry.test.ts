/**
 * D018-T05 · Registro de confianza K-TRUST. Gate G5: exit 0 con hallazgo HIGH no produce SAFE;
 * un escaneo parcial no se publica como completo.
 */
import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { ACCREDITATION_ITEMS, acceptanceApplies, buildDefaultTrustRegistry, emptyTrustRecord, evaluateTrust, missingAccreditation, validateTrustRecord, type TrustRecord } from '../../scripts/lib/knowledge/trust-registry.mjs';
import { buildSkillCatalog } from '../../scripts/lib/knowledge/skill-retrieval.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const H = 'a'.repeat(64);
const complete = (o: Partial<TrustRecord> = {}): TrustRecord => ({
  ...emptyTrustRecord(H, 'rev1'), provider: 'skillspector', scanner_version: '1.2.3', scanner_configuration_sha256: H, ruleset_sha256: H,
  scan_date: '2026-12-19', coverage: { reviewed: ['SKILL.md'], not_reviewed: [] }, execution_successful: true, complete: true,
  report_sha256: H, egress_verified: true, ...o,
});

describe('D018-T05 · registro vacío por defecto', () => {
  it('nada acreditado: NO_EVALUADO y los 8 elementos pendientes', () => {
    const r = emptyTrustRecord(H);
    expect(validateTrustRecord(r).ok).toBe(true);
    expect(evaluateTrust(r)).toMatchObject({ verdict: 'NO_EVALUADO', publishable_as_complete: false });
    expect(missingAccreditation(r)).toEqual([...ACCREDITATION_ITEMS]);
  });
  it('el registro del catálogo cubre las 12 skills sin puntuaciones ni aceptaciones', () => {
    const reg = buildDefaultTrustRegistry(buildSkillCatalog(ROOT));
    expect(reg).toHaveLength(12);
    for (const e of reg) { expect(e.record.score).toBeNull(); expect(e.record.risk_acceptance_ref).toBeNull(); expect(validateTrustRecord(e.record).ok).toBe(true); }
  });
});

describe('D018-T05 · Gate G5', () => {
  it('exit 0 con hallazgo HIGH no produce SAFE', () => {
    const r = complete({ active_findings: [{ id: 'F1', severity: 'HIGH' }], max_issue_severity: 'HIGH', score: { value: 5, source: 'SCANNER_REPORTED' } });
    const ev = evaluateTrust(r);
    expect(ev.verdict).toBe('CON_HALLAZGOS_ACTIVOS');
    expect(ev.max_issue_severity).toBe('HIGH');
    expect(JSON.stringify(ev)).not.toMatch(/SAFE"/);
  });
  it('un escaneo parcial no se publica como completo', () => {
    expect(evaluateTrust(complete({ complete: false })).publishable_as_complete).toBe(false);
    expect(validateTrustRecord(complete({ coverage: { reviewed: ['a'], not_reviewed: ['b'] } })).ok).toBe(false);
    expect(validateTrustRecord(complete({ execution_successful: false })).ok).toBe(false);
    expect(evaluateTrust(complete({ execution_successful: false, complete: false })).verdict).toBe('ESCANEO_FALLIDO');
  });
  it('sin hallazgos nunca es SAFE: solo describe la cobertura declarada', () => {
    const ev = evaluateTrust(complete());
    expect(ev.verdict).toBe('SIN_HALLAZGOS_EN_LA_COBERTURA_DECLARADA');
    expect(ev.caveat).toMatch(/No equivale a SAFE/);
  });
  it('una puntuación baja no oculta un hallazgo alto (sin score compensatorio)', () => {
    const r = complete({ score: { value: 1, source: 'SCANNER_REPORTED' }, active_findings: [{ id: 'F1', severity: 'HIGH' }], max_issue_severity: 'MEDIUM' });
    expect(validateTrustRecord(r).ok).toBe(false);
    expect(validateTrustRecord(complete({ score: { value: 1, source: 'EVOL' } as never })).ok).toBe(false);
  });
});

describe('D018-T05 · excepciones y aceptación', () => {
  it('toda supresión exige excepción con evidencia, revisión y alcance, y no se oculta', () => {
    const sup = { suppressed_findings: [{ id: 'F2', severity: 'LOW' }] };
    expect(validateTrustRecord(complete(sup)).ok).toBe(false);
    expect(validateTrustRecord(complete({ ...sup, exceptions: [{ finding_id: 'F2', evidence_ids: [], reviewed_by: 'x', scope: 's' }] })).ok).toBe(false);
    const ok = complete({ ...sup, exceptions: [{ finding_id: 'F2', evidence_ids: ['E1'], reviewed_by: 'x', scope: 's' }] });
    expect(validateTrustRecord(ok).ok).toBe(true);
    expect(ok.suppressed_findings).toHaveLength(1);
  });
  it('la aceptación de riesgo no se transfiere a contenido nuevo', () => {
    const rec = complete({ risk_acceptance_ref: 'RA-1' });
    expect(acceptanceApplies(rec, { ref: 'RA-1', artifact_sha256: H })).toBe(true);
    expect(acceptanceApplies({ ...rec, artifact_sha256: 'b'.repeat(64) }, { ref: 'RA-1', artifact_sha256: H })).toBe(false);
    expect(acceptanceApplies(rec, { ref: 'RA-2', artifact_sha256: H })).toBe(false);
  });
  it('rechaza campos extra, SHA mal formado y fechas inválidas', () => {
    expect(validateTrustRecord({ ...complete(), extra: 1 }).ok).toBe(false);
    expect(validateTrustRecord(complete({ report_sha256: 'xyz' })).ok).toBe(false);
    expect(validateTrustRecord(complete({ scan_date: '19/12/2026' })).ok).toBe(false);
  });
  it('el módulo no ejecuta escáneres ni usa red', () => {
    const src = fs.readFileSync(path.join(ROOT, 'scripts', 'lib', 'knowledge', 'trust-registry.mjs'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(src).not.toMatch(/node:(http|https|net|dns|child_process)|\bfetch\s*\(|\bexecSync|\bspawn/);
  });
});
