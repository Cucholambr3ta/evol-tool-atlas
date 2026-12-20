/**
 * D018-T05 · Importador de SkillSpector al registro de confianza (sin ejecutar SkillSpector ni usar red).
 */
import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { directoryDigest, invocationSha256, recordFromSkillspectorReport, sha256Hex } from '../../scripts/lib/knowledge/skillspector-import.mjs';
import { evaluateTrust, missingAccreditation, validateTrustRecord, type TrustRecord } from '../../scripts/lib/knowledge/trust-registry.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const H = (c: string) => c.repeat(64);
const ctx = { artifactSha256: H('a'), artifactRevision: H('b'), reportSha256: H('c'), scannerConfigurationSha256: H('d'), rulesetSha256: H('e'), scanDate: '2026-12-20' };

type Obj = Record<string, unknown>;
const report = (o: Obj = {}) => ({
  skill: { name: 'x' }, execution_successful: true, suppressed_count: 0,
  risk_assessment: { score: 12, severity: 'LOW', recommendation: 'SAFE', max_issue_severity: 'NONE' },
  components: [{ path: 'SKILL.md' }, { path: 'GUIA.md' }],
  issues: [] as Obj[],
  metadata: { skillspector_version: '2.14.0', llm_requested: false },
  analysis_completeness: { is_complete: true, execution_successful: true, partially_inspected_files: 0, entirely_uninspected_files: 0, ledger_exceptions: [] as Obj[] },
  ...o,
}) as Obj;
const issue = (id: string, severity: string) => ({ finding_id: id, severity });

describe('D018-T05 · importador de SkillSpector', () => {
  it('un informe limpio y completo da «sin hallazgos en la cobertura declarada», nunca SAFE, y la recomendación del escáner no se copia', () => {
    const r = recordFromSkillspectorReport(report(), ctx) as TrustRecord;
    expect(validateTrustRecord(r)).toEqual({ ok: true, errors: [] });
    const e = evaluateTrust(r);
    expect(e.verdict).toBe('SIN_HALLAZGOS_EN_LA_COBERTURA_DECLARADA');
    expect(e.caveat).toMatch(/No equivale a SAFE/);
    expect(e.warnings).toContain('AISLAMIENTO_DE_RED_NO_VERIFICADO');
    expect(JSON.stringify(r)).not.toMatch(/"SAFE"|recommendation/);
    expect(r.score).toEqual({ value: 12, source: 'SCANNER_REPORTED' });
    expect(r.egress_verified).toBeNull();
    expect(missingAccreditation(r)).toEqual(['aislamiento_de_red']);
  });
  it('la severidad máxima sale de los hallazgos activos y debe coincidir con la del escáner', () => {
    const ok = recordFromSkillspectorReport(report({ issues: [issue('f1', 'MEDIUM'), issue('f2', 'HIGH')], risk_assessment: { score: 30, max_issue_severity: 'HIGH' } }), ctx) as TrustRecord;
    expect(ok.max_issue_severity).toBe('HIGH');
    expect(evaluateTrust(ok).verdict).toBe('CON_HALLAZGOS_ACTIVOS');
    expect(() => recordFromSkillspectorReport(report({ issues: [issue('f1', 'HIGH')], risk_assessment: { score: 1, max_issue_severity: 'LOW' } }), ctx)).toThrow(/distinta de la de sus hallazgos/);
    expect(() => recordFromSkillspectorReport(report({ issues: [], risk_assessment: { score: 1, max_issue_severity: 'HIGH' } }), ctx)).toThrow(/distinta/);
  });
  it('una severidad desconocida o un hallazgo sin id se rechaza en lugar de degradarse', () => {
    expect(() => recordFromSkillspectorReport(report({ issues: [issue('f', 'INFO')] }), ctx)).toThrow(/severidad desconocida/);
    expect(() => recordFromSkillspectorReport(report({ issues: [{ severity: 'HIGH' }] }), ctx)).toThrow(/inválido/);
  });
  it('un fichero con un límite real de análisis va a not_reviewed y el escaneo es INCOMPLETO sin ocultar sus hallazgos', () => {
    const ac = { is_complete: false, partially_inspected_files: 1, entirely_uninspected_files: 0, ledger_exceptions: [{ outcome: 'partial', path: 'GUIA.md', reason_code: 'static_parse_limit' }] };
    const r = recordFromSkillspectorReport(report({ analysis_completeness: ac, issues: [issue('f1', 'MEDIUM')], risk_assessment: { score: 7, max_issue_severity: 'MEDIUM' } }), ctx) as TrustRecord;
    expect(r.complete).toBe(false);
    expect(r.coverage).toEqual({ reviewed: ['SKILL.md'], not_reviewed: ['GUIA.md (static_parse_limit)'] });
    const e = evaluateTrust(r);
    expect(e.verdict).toBe('INCOMPLETO');
    expect(e.warnings).toContain('HALLAZGOS_ACTIVOS_EN_ESCANEO_INCOMPLETO:1:max=MEDIUM');
  });
  it('una referencia externa ausente (reference_missing) no es un límite de análisis; el escaneo sigue completo', () => {
    const ac = { is_complete: true, partially_inspected_files: 0, entirely_uninspected_files: 0, ledger_exceptions: [{ outcome: 'partial', path: 'SKILL.md', reason_code: 'reference_missing' }] };
    const r = recordFromSkillspectorReport(report({ analysis_completeness: ac }), ctx) as TrustRecord;
    expect(r.complete).toBe(true);
    expect(r.coverage?.not_reviewed).toEqual([]);
  });
  it('rechaza informes con LLM, con supresiones, fallidos a medias o con contexto inválido', () => {
    expect(() => recordFromSkillspectorReport(report({ metadata: { skillspector_version: '2.14.0', llm_requested: true } }), ctx)).toThrow(/sin LLM/);
    expect(() => recordFromSkillspectorReport(report({ suppressed_count: 2 }), ctx)).toThrow(/supresiones/);
    expect(() => recordFromSkillspectorReport(null, ctx)).toThrow(/no es un objeto/);
    expect(() => recordFromSkillspectorReport(report(), { ...ctx, rulesetSha256: 'x' })).toThrow(/rulesetSha256/);
    expect(() => recordFromSkillspectorReport(report(), { ...ctx, scanDate: '20/12/2026' })).toThrow(/scanDate/);
    const failed = recordFromSkillspectorReport(report({ execution_successful: false }), ctx) as TrustRecord;
    expect(failed.complete).toBe(false);
    expect(evaluateTrust(failed).verdict).toBe('ESCANEO_FALLIDO');
  });
  it('huellas deterministas: invocación y directorio', () => {
    expect(invocationSha256('2.14.0', ['scan'])).toBe(invocationSha256('2.14.0', ['scan']));
    expect(invocationSha256('2.14.0', ['scan'])).not.toBe(invocationSha256('2.14.1', ['scan']));
    const a = [{ path: 'a', sha256: H('1') }, { path: 'b', sha256: H('2') }];
    expect(directoryDigest(a)).toBe(directoryDigest([...a].reverse()));
    expect(directoryDigest(a)).not.toBe(directoryDigest([{ path: 'a', sha256: H('1') }]));
    expect(sha256Hex('x')).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('D018-T05 · registros de SkillSpector versionados', () => {
  const doc = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs', 'knowledge', 'trust', 'skillspector-records.json'), 'utf8')) as { schema_version: string; records: { evol_id: string; record: TrustRecord }[] };
  it('son válidos, de las 12 skills, sin rutas locales, sin SAFE y sin nada aceptado ni revisado', () => {
    expect(doc.schema_version).toBe('evol-tool-atlas/trust-records/1');
    expect(doc.records).toHaveLength(12);
    const text = fs.readFileSync(path.join(ROOT, 'docs', 'knowledge', 'trust', 'skillspector-records.json'), 'utf8');
    expect(text).not.toMatch(/\/home\/|\/mnt\/|"SAFE"/);
    for (const { evol_id: id, record: r } of doc.records) {
      expect(validateTrustRecord(r), id).toEqual({ ok: true, errors: [] });
      expect(r.provider).toBe('NVIDIA SkillSpector');
      expect(r.scanner_version).toBe('2.14.0');
      expect(r.egress_verified, id).toBeNull();
      expect(r.manual_review_status).toBe('NO_REVISADO');
      expect(r.risk_acceptance_ref).toBeNull();
      expect(r.suppressed_findings).toEqual([]);
      expect(r.exceptions).toEqual([]);
      expect(r.score?.source).toBe('SCANNER_REPORTED');
      expect(evaluateTrust(r).warnings, id).toContain('AISLAMIENTO_DE_RED_NO_VERIFICADO');
    }
  });
  it('los veredictos no ocultan hallazgos: con hallazgos activos nunca es «sin hallazgos»', () => {
    for (const { evol_id: id, record: r } of doc.records) {
      const v = evaluateTrust(r).verdict;
      if (r.active_findings.length > 0) expect(['CON_HALLAZGOS_ACTIVOS', 'INCOMPLETO'], id).toContain(v);
      if (v === 'SIN_HALLAZGOS_EN_LA_COBERTURA_DECLARADA') expect(r.active_findings, id).toEqual([]);
    }
  });
  it('el triaje conserva el historial de 52 hallazgos y los registros solo mantienen los que siguen activos, sin excepciones', () => {
    const triage = fs.readFileSync(path.join(ROOT, 'docs', 'knowledge', 'trust', 'TRIAGE-skillspector-2026-12-20.md'), 'utf8');
    const cited = new Set(triage.match(/finding-[0-9a-f]{32}/g) ?? []);
    expect(cited.size).toBe(52);
    const active = doc.records.flatMap((x) => x.record.active_findings.map((f) => f.id));
    for (const id of active) expect(cited.has(id), id).toBe(true);
    expect(active).toHaveLength(47);
    const owners = new Set(doc.records.filter((x) => x.record.active_findings.length > 0).map((x) => x.evol_id));
    expect([...owners].sort()).toEqual(['dm-flakey', 'dm-log-writes', 'mcp-inspector', 'miri']);
    expect(triage).toMatch(/PROPUESTA del autor/);
    expect(triage).toMatch(/no\*\* crea excepciones/);
    expect(triage).toMatch(/Resolución de los grupos E y F/);
    expect(doc.records.every((x) => x.record.exceptions.length === 0 && x.record.suppressed_findings.length === 0)).toBe(true);
  });
  it('las guías corregidas no usan versiones flotantes y sus SHA256SUMS siguen al día', () => {
    const base = path.join(ROOT, '02-catalogo');
    const pf = fs.readFileSync(path.join(base, 'seguridad/catalogo/promptfoo/GUIA.md'), 'utf8');
    expect(pf).not.toMatch(/promptfoo@latest/);
    expect(pf).toMatch(/promptfoo@0\.126\.0/);
    const sg = fs.readFileSync(path.join(base, 'testing-y-auditoria/semgrep/GUIA.md'), 'utf8');
    expect(sg).not.toMatch(/semgrep\/semgrep\s/);
    expect(sg).toMatch(/semgrep\/semgrep:1\.187\.0 semgrep scan --config \.semgrep\.yml --metrics=off/);
    for (const [dir, text] of [['seguridad/catalogo/promptfoo', pf], ['testing-y-auditoria/semgrep', sg]] as const) {
      const sums = fs.readFileSync(path.join(base, dir, 'SHA256SUMS.txt'), 'utf8');
      expect(sums).toContain(`${sha256Hex(text)}  GUIA.md`);
    }
  });
  it('los borradores de excepciones cubren los 47 hallazgos activos, están sin firmar y no se aplican a los registros', () => {
    const dp = path.join(ROOT, 'docs', 'knowledge', 'trust', 'exceptions-draft-skillspector-2026-12-20.json');
    const drafts = JSON.parse(fs.readFileSync(dp, 'utf8')) as { schema_version: string; status: string; drafts: { evol_id: string; artifact_sha256: string; finding_id: string; group: string; scope: string; evidence_ids: string[]; reviewed_by: string | null; decision: string | null; attention: string | null }[] };
    expect(drafts.schema_version).toBe('evol-tool-atlas/trust-exception-drafts/1');
    expect(drafts.status).toBe('BORRADOR_SIN_FIRMAR');
    const active = doc.records.flatMap((x) => x.record.active_findings.map((f) => `${x.evol_id}:${f.id}`)).sort();
    expect(drafts.drafts.map((d) => `${d.evol_id}:${d.finding_id}`).sort()).toEqual(active);
    expect(drafts.drafts).toHaveLength(47);
    const sha = new Map(doc.records.map((x) => [x.evol_id, x.record.artifact_sha256]));
    for (const d of drafts.drafts) {
      expect(d.reviewed_by, d.finding_id).toBeNull();
      expect(d.decision, d.finding_id).toBeNull();
      expect(d.artifact_sha256).toBe(sha.get(d.evol_id));
      expect(d.evidence_ids.length).toBeGreaterThan(0);
      expect(d.evidence_ids[0]).toMatch(/^[a-z-]+\/[^:]+:L\d+#sha256:[0-9a-f]{64}$/);
      expect(d.scope.trim()).not.toBe('');
    }
    expect(drafts.drafts.filter((d) => d.attention !== null)).toHaveLength(3);
    // Un borrador sin firmar nunca vale como excepción: el contrato exige reviewed_by.
    const asException = (d: { finding_id: string; evidence_ids: string[]; reviewed_by: string | null; scope: string }) => ({ finding_id: d.finding_id, evidence_ids: d.evidence_ids, reviewed_by: d.reviewed_by, scope: d.scope });
    const base = doc.records.find((x) => x.record.active_findings.length > 0)!.record;
    const withDraft = { ...base, suppressed_findings: [base.active_findings[0]!], active_findings: base.active_findings.slice(1), exceptions: [asException(drafts.drafts.find((d) => d.finding_id === base.active_findings[0]!.id)!)] };
    expect(validateTrustRecord(withDraft).ok).toBe(false);
  });
  it('el importador no usa red ni lanza procesos', () => {
    for (const f of ['scripts/knowledge-skillspector-import.mjs', 'scripts/lib/knowledge/skillspector-import.mjs']) {
      expect(fs.readFileSync(path.join(ROOT, f), 'utf8'), f).not.toMatch(/node:(https?|net|dns|child_process)|fetch\(/);
    }
  });
});
