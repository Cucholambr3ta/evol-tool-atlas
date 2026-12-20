/**
 * D018-T05 · Importador de SkillSpector al registro de confianza (sin ejecutar SkillSpector ni usar red).
 */
import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { applySignedExceptions, applySignedReviews, directoryDigest, invocationSha256, recordFromSkillspectorReport, sha256Hex, stableFindingId, type SignedException } from '../../scripts/lib/knowledge/skillspector-import.mjs';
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
  it('son válidos, de las 12 skills, sin rutas locales ni SAFE; las supresiones llevan excepción firmada y la revisión humana de la skill sigue pendiente', () => {
    expect(doc.schema_version).toBe('evol-tool-atlas/trust-records/1');
    expect(doc.records).toHaveLength(12);
    const text = fs.readFileSync(path.join(ROOT, 'docs', 'knowledge', 'trust', 'skillspector-records.json'), 'utf8');
    expect(text).not.toMatch(/\/home\/|\/mnt\/|"SAFE"/);
    for (const { evol_id: id, record: r } of doc.records) {
      expect(validateTrustRecord(r), id).toEqual({ ok: true, errors: [] });
      expect(r.provider).toBe('NVIDIA SkillSpector');
      expect(r.scanner_version).toBe('2.14.0');
      expect(r.egress_verified, id).toBe(true);
      expect(missingAccreditation(r), id).toEqual([]);
      expect(['NO_REVISADO', 'EN_REVISION']).toContain(r.manual_review_status); // nunca REVISADO sin notas firmadas
      expect(r.risk_acceptance_ref).toBeNull();
      expect(r.exceptions.map((e) => e.finding_id).sort(), id).toEqual(r.suppressed_findings.map((f) => f.id).sort());
      for (const e of r.exceptions) expect(e.reviewed_by).toBe('propietario del repositorio');
      if (r.suppressed_findings.length > 0) {
        const ev = evaluateTrust(r);
        expect(ev.warnings.some((w) => w.startsWith('SUPRESIONES_PRESENTES:')), id).toBe(true);
        expect(ev.caveat ?? '', id).toMatch(/no se consideran ausentes/);
      }
      expect(r.score?.source).toBe('SCANNER_REPORTED');
      expect(evaluateTrust(r).warnings, id).not.toContain('AISLAMIENTO_DE_RED_NO_VERIFICADO');
    }
  });
  it('los veredictos no ocultan hallazgos: con hallazgos activos nunca es «sin hallazgos»', () => {
    for (const { evol_id: id, record: r } of doc.records) {
      const v = evaluateTrust(r).verdict;
      if (r.active_findings.length > 0) expect(['CON_HALLAZGOS_ACTIVOS', 'INCOMPLETO'], id).toContain(v);
      if (v === 'SIN_HALLAZGOS_EN_LA_COBERTURA_DECLARADA') expect(r.active_findings, id).toEqual([]);
    }
  });
  it('el triaje conserva el historial de 52 hallazgos y los registros mantienen los 47 que siguen (activos o suprimidos con excepción)', () => {
    const triage = fs.readFileSync(path.join(ROOT, 'docs', 'knowledge', 'trust', 'TRIAGE-skillspector-2026-12-20.md'), 'utf8');
    const cited = new Set(triage.match(/finding-[0-9a-f]{32}/g) ?? []);
    expect(cited.size).toBe(52);
    const all = doc.records.flatMap((x) => [...x.record.active_findings, ...x.record.suppressed_findings].map((f) => ({ evol_id: x.evol_id, id: f.id })));
    const idMap = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs', 'knowledge', 'trust', 'finding-id-map-2026-12-20.json'), 'utf8')) as { entries: { evol_id: string; previous_id: string; stable_id: string }[] };
    expect(idMap.entries).toHaveLength(47);
    for (const f of all) {
      expect(f.id, f.id).toMatch(/^fp-[0-9a-f]{32}$/);
      const m = idMap.entries.find((e) => e.evol_id === f.evol_id && e.stable_id === f.id);
      expect(m, `${f.evol_id}:${f.id}`).toBeDefined();
      expect(cited.has(m!.previous_id), m!.previous_id).toBe(true);
    }
    expect(all).toHaveLength(47);
    const owners = new Set(doc.records.filter((x) => x.record.active_findings.length + x.record.suppressed_findings.length > 0).map((x) => x.evol_id));
    expect([...owners].sort()).toEqual(['dm-flakey', 'dm-log-writes', 'mcp-inspector', 'miri']);
    expect(triage).toMatch(/PROPUESTA del autor/);
    expect(triage).toMatch(/no\*\* crea excepciones/);
    expect(triage).toMatch(/Resolución de los grupos E y F/);
  });
  it('las guías corregidas no usan versiones flotantes y sus SHA256SUMS siguen al día', () => {
    const base = path.join(ROOT, '02-catalogo');
    const pf = fs.readFileSync(path.join(base, 'seguridad/catalogo/promptfoo/GUIA.md'), 'utf8');
    expect(pf).not.toMatch(/promptfoo@latest/);
    expect(pf).toMatch(/promptfoo@0\.126\.0/);
    const sg = fs.readFileSync(path.join(base, 'testing-y-auditoria/semgrep/GUIA.md'), 'utf8');
    expect(sg).not.toMatch(/semgrep\/semgrep\s/);
    expect(sg).toMatch(/semgrep\/semgrep:1\.186\.0 semgrep scan --config \.semgrep\.yml --metrics=off/);
    for (const [dir, text] of [['seguridad/catalogo/promptfoo', pf], ['testing-y-auditoria/semgrep', sg]] as const) {
      const sums = fs.readFileSync(path.join(base, dir, 'SHA256SUMS.txt'), 'utf8');
      expect(sums).toContain(`${sha256Hex(text)}  GUIA.md`);
    }
  });
  it('los borradores (historial) cubren los 47 hallazgos y siguen sin firmar', () => {
    const dp = path.join(ROOT, 'docs', 'knowledge', 'trust', 'exceptions-draft-skillspector-2026-12-20.json');
    const drafts = JSON.parse(fs.readFileSync(dp, 'utf8')) as { schema_version: string; status: string; drafts: { evol_id: string; artifact_sha256: string; finding_id: string; group: string; scope: string; evidence_ids: string[]; reviewed_by: string | null; decision: string | null; attention: string | null }[] };
    expect(drafts.schema_version).toBe('evol-tool-atlas/trust-exception-drafts/1');
    expect(drafts.status).toBe('BORRADOR_SIN_FIRMAR');
    const active = doc.records.flatMap((x) => [...x.record.active_findings, ...x.record.suppressed_findings].map((f) => `${x.evol_id}:${f.id}`)).sort();
    expect(drafts.drafts.map((d) => `${d.evol_id}:${d.finding_id}`).sort()).toEqual(active);
    expect(drafts.drafts).toHaveLength(47);
    const sha = new Map(doc.records.map((x) => [x.evol_id, x.record.artifact_sha256]));
    const signedAll = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs', 'knowledge', 'trust', 'exceptions-skillspector-2026-12-20.json'), 'utf8')) as { exceptions: { evol_id: string; artifact_sha256: string; renewal_of?: string }[] };
    const signedSha = new Map(signedAll.exceptions.filter((e) => e.renewal_of === undefined).map((e) => [e.evol_id, e.artifact_sha256]));
    for (const d of drafts.drafts) {
      expect(d.reviewed_by, d.finding_id).toBeNull();
      expect(d.decision, d.finding_id).toBeNull();
      // Es historial: vale el sha que se firmó. Si la skill cambió después, el registro actual tiene otro y las excepciones no se aplican.
      expect(d.artifact_sha256).toBe(signedSha.get(d.evol_id) ?? sha.get(d.evol_id));
      expect(d.evidence_ids.length).toBeGreaterThan(0);
      expect(d.evidence_ids[0]).toMatch(/^[a-z-]+\/[^:]+:L\d+#sha256:[0-9a-f]{64}$/);
      expect(d.scope.trim()).not.toBe('');
    }
    expect(drafts.drafts.filter((d) => d.attention !== null)).toHaveLength(3);
    // Una excepción sin reviewed_by nunca vale: el contrato K-TRUST la rechaza.
    const base = structuredClone(doc.records.find((x) => x.record.exceptions.length > 0)!.record);
    base.exceptions[0]!.reviewed_by = null as unknown as string;
    expect(validateTrustRecord(base).ok).toBe(false);
  });
  it('las excepciones firmadas coinciden con los borradores y solo existen para esos 47 hallazgos', () => {
    const sp = path.join(ROOT, 'docs', 'knowledge', 'trust', 'exceptions-skillspector-2026-12-20.json');
    const signed = JSON.parse(fs.readFileSync(sp, 'utf8')) as { status: string; decision_source: string; exceptions: (SignedException & { group: string; attention: string | null })[] };
    const drafts = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs', 'knowledge', 'trust', 'exceptions-draft-skillspector-2026-12-20.json'), 'utf8')) as { drafts: SignedException[] };
    expect(signed.status).toBe('FIRMADO_POR_PROPIETARIO');
    expect(signed.decision_source).toMatch(/Aplicar excepciones A–D/);
    // Las 47 originales (las renovaciones llevan renewal_of y se comprueban en exception-renewal.test.ts).
    signed.exceptions = signed.exceptions.filter((e) => (e as { renewal_of?: string }).renewal_of === undefined);
    expect(signed.exceptions).toHaveLength(47);
    const strip = (e: SignedException & Obj) => ({ ...e, reviewed_by: null, decision: null, reviewed_on: undefined });
    expect(signed.exceptions.map(strip)).toEqual(drafts.drafts.map((d) => ({ ...d, reviewed_on: undefined })));
    for (const e of signed.exceptions) { expect(e.decision).toBe('ACEPTAR'); expect(e.reviewed_by).toBe('propietario del repositorio'); }
    expect(signed.exceptions.filter((e) => e.attention !== null)).toHaveLength(3);
    expect(JSON.stringify(signed)).not.toMatch(/@|\/home\/|\/mnt\//);
  });
  it('applySignedExceptions mueve el hallazgo a suprimido con su excepción, sin ocultarlo, y rechaza lo incoherente', () => {
    const base = recordFromSkillspectorReport(report({ issues: [issue('f1', 'MEDIUM'), issue('f2', 'HIGH')], risk_assessment: { score: 30, max_issue_severity: 'HIGH' } }), ctx) as TrustRecord;
    const ent = (id: string, o: Obj = {}) => ({ evol_id: 'x', artifact_sha256: ctx.artifactSha256, finding_id: id, evidence_ids: ['x/a:L1#sha256:' + H('1')], reviewed_by: 'propietario', decision: 'ACEPTAR', scope: 'solo ejemplo', ...o }) as SignedException;
    const r = applySignedExceptions(base, [ent('f2')]);
    expect(r.active_findings.map((f) => f.id)).toEqual(['f1']);
    expect(r.suppressed_findings.map((f) => f.id)).toEqual(['f2']);
    expect(r.max_issue_severity).toBe('MEDIUM');
    expect(r.exceptions[0]).toMatchObject({ finding_id: 'f2', reviewed_by: 'propietario' });
    expect(evaluateTrust(r).warnings).toContain('SUPRESIONES_PRESENTES:1:max=HIGH');
    expect(base.active_findings).toHaveLength(2); // el original no se muta
    const all = applySignedExceptions(base, [ent('f1'), ent('f2')]);
    expect(all.max_issue_severity).toBeNull();
    expect(evaluateTrust(all).caveat).toMatch(/no se consideran ausentes/);
    expect(applySignedExceptions(base, [ent('f2', { decision: 'RECHAZAR' })]).active_findings).toHaveLength(2);
    expect(() => applySignedExceptions(base, [ent('f2', { reviewed_by: null })])).toThrow(/sin reviewed_by/);
    expect(() => applySignedExceptions(base, [ent('f2', { decision: null })])).toThrow(/decisión/);
    expect(() => applySignedExceptions(base, [ent('f2', { artifact_sha256: H('9') })])).toThrow(/artefacto/);
    expect(() => applySignedExceptions(base, [ent('zzz')])).toThrow(/no es un hallazgo activo/);
    expect(() => applySignedExceptions(base, [ent('f2'), ent('f2')])).toThrow(/no es un hallazgo activo/);
    expect(() => applySignedExceptions(base, [ent('f2', { evidence_ids: [] })])).toThrow(/evidencia/);
  });
  it('el id estable no depende del id aleatorio del escáner y distingue regla, fichero y línea', () => {
    const fp = 'a'.repeat(64);
    const a = { id: 'PE2', finding_id: 'finding-1111', severity: 'MEDIUM', match_fingerprint: fp, location: { file: 'GUIA.md', start_line: 44 } };
    const b = { ...a, finding_id: 'finding-2222' };
    expect(stableFindingId(a)).toBe(stableFindingId(b));
    expect(stableFindingId(a)).toMatch(/^fp-[0-9a-f]{32}$/);
    expect(stableFindingId({ ...a, location: { file: 'GUIA.md', start_line: 45 } })).not.toBe(stableFindingId(a));
    expect(stableFindingId({ ...a, id: 'TM1' })).not.toBe(stableFindingId(a));
    expect(stableFindingId({ ...a, match_fingerprint: 'zz' })).toBeNull();
    expect(stableFindingId({ id: 'PE2', finding_id: 'x' })).toBeNull();
    const r1 = recordFromSkillspectorReport(report({ issues: [a], risk_assessment: { score: 5, max_issue_severity: 'MEDIUM' } }), ctx) as TrustRecord;
    const r2 = recordFromSkillspectorReport(report({ issues: [b], risk_assessment: { score: 5, max_issue_severity: 'MEDIUM' } }), ctx) as TrustRecord;
    expect(r1.active_findings).toEqual(r2.active_findings);
    expect(() => recordFromSkillspectorReport(report({ issues: [a, b], risk_assessment: { score: 5, max_issue_severity: 'MEDIUM' } }), ctx)).toThrow(/repetidos/);
  });
  it('applySignedReviews solo cambia los dos estados de revisión, exige firma y fecha, y no aplica una revisión de contenido que cambió', () => {
    const base = recordFromSkillspectorReport(report(), ctx) as TrustRecord;
    const rev = (o: Record<string, unknown> = {}, sha = ctx.artifactSha256) => ({ evol_id: 'x', artifact_sha256: sha, manual_review: { status: 'REVISADO', reviewed_by: 'propietario', reviewed_on: '2026-12-21', notes: 'Leída entera; comandos acotados.' }, license_review: { status: 'EN_REVISION', reviewed_by: 'propietario', reviewed_on: '2026-12-21', notes: null }, ...o });
    const a = applySignedReviews(base, rev());
    expect(a.record.manual_review_status).toBe('REVISADO');
    expect(a.record.license_review_status).toBe('EN_REVISION');
    expect(a.stale).toEqual([]);
    expect({ ...a.record, manual_review_status: 'NO_REVISADO', license_review_status: 'NO_REVISADO' }).toEqual(base); // nada más cambia
    expect(base.manual_review_status).toBe('NO_REVISADO'); // el original no se muta
    expect(evaluateTrust(a.record).verdict).toBe(evaluateTrust(base).verdict); // revisar no cambia el veredicto del escaneo
    const unsigned = { evol_id: 'x', artifact_sha256: ctx.artifactSha256, manual_review: { status: 'NO_REVISADO', reviewed_by: null, reviewed_on: null, notes: null }, license_review: { status: 'NO_REVISADO', reviewed_by: null, reviewed_on: null, notes: null } };
    expect(applySignedReviews(base, unsigned)).toEqual({ record: base, stale: [] }); // la plantilla sin firmar es inofensiva
    const old = applySignedReviews(base, rev({}, H('9')));
    expect(old.record).toEqual(base);
    expect(old.stale).toEqual(['manual_review', 'license_review']);
    expect(() => applySignedReviews(base, rev({ manual_review: { status: 'REVISADO', reviewed_by: null, reviewed_on: '2026-12-21', notes: 'x' } }))).toThrow(/sin reviewed_by/);
    expect(() => applySignedReviews(base, rev({ manual_review: { status: 'REVISADO', reviewed_by: 'p', reviewed_on: '21/12/2026', notes: 'x' } }))).toThrow(/AAAA-MM-DD/);
    expect(() => applySignedReviews(base, rev({ manual_review: { status: 'REVISADO', reviewed_by: 'p', reviewed_on: '2026-12-21', notes: '' } }))).toThrow(/notes/);
    expect(() => applySignedReviews(base, rev({ manual_review: { status: 'APROBADO', reviewed_by: 'p', reviewed_on: '2026-12-21', notes: 'x' } }))).toThrow(/estado/);
    expect(() => applySignedReviews(base, { artifact_sha256: ctx.artifactSha256 } as never)).toThrow(/evol_id/);
  });
  it('la plantilla de revisión del repositorio, aplicada tal cual, no cambia ningún registro', () => {
    const tpl = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs', 'knowledge', 'trust', 'review-template-skillspector-2026-12-20.json'), 'utf8')) as { reviews: Parameters<typeof applySignedReviews>[1][] };
    for (const r of tpl.reviews) {
      const rec = doc.records.find((x) => x.evol_id === r.evol_id)!.record;
      expect(applySignedReviews(rec, r), r.evol_id).toEqual({ record: rec, stale: [] });
    }
  });
  it('las revisiones firmadas por el propietario: por rol, solo EN_REVISION, y una firma vale solo para el contenido exacto', () => {
    type R = { status: string; reviewed_by: string | null; reviewed_on: string | null; notes: string | null };
    const signed = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs', 'knowledge', 'trust', 'reviews-skillspector-2026-12-20.json'), 'utf8')) as { status: string; decision_source: string; reviews: { evol_id: string; artifact_sha256: string; manual_review: R; license_review: R }[] };
    expect(signed.status).toBe('FIRMADO_POR_PROPIETARIO');
    expect(signed.decision_source).toMatch(/«Solo en revisión»/);
    // 12 firmas originales + 2 renovaciones (cargo-mutants y semgrep tras fijar versiones); las antiguas quedan como historial
    expect(signed.reviews).toHaveLength(14);
    expect([...new Set(signed.reviews.map((r) => r.evol_id))].sort()).toEqual(doc.records.map((r) => r.evol_id).sort());
    for (const id of ['cargo-mutants', 'semgrep']) {
      const mine = signed.reviews.filter((r) => r.evol_id === id) as (typeof signed.reviews[number] & { renewal_of?: string })[];
      expect(mine, id).toHaveLength(2);
      expect(mine[1]!.renewal_of, id).toBe(mine[0]!.artifact_sha256);
    }
    let current = 0;
    for (const s of signed.reviews) {
      const rec = doc.records.find((x) => x.evol_id === s.evol_id)!.record;
      for (const kind of ['manual_review', 'license_review'] as const) {
        expect(s[kind].status, `${s.evol_id}.${kind}`).toBe('EN_REVISION'); // nada REVISADO: eso exigiría notas
        expect(s[kind].reviewed_by, s.evol_id).toBe('propietario del repositorio'); // el rol, nunca un nombre personal
        expect(s[kind].reviewed_on, s.evol_id).toBe('2026-12-20');
      }
      const applied = applySignedReviews(rec, s as unknown as Parameters<typeof applySignedReviews>[1]);
      if (s.artifact_sha256 === rec.artifact_sha256) {
        // firma vigente: se refleja tal cual en el registro
        current += 1;
        expect(rec.manual_review_status, s.evol_id).toBe('EN_REVISION');
        expect(rec.license_review_status, s.evol_id).toBe('EN_REVISION');
        expect(applied.stale, s.evol_id).toEqual([]);
      } else {
        // firma antigua (historial): vale para otro contenido, así que NO se aplica
        expect(applied.stale.length, s.evol_id).toBeGreaterThan(0);
      }
    }
    expect(current).toBe(12); // todas las skills tienen una firma vigente para su contenido actual
    // si el contenido cambia, la firma deja de valer y se avisa
    const first = signed.reviews[0]!;
    const rec0 = doc.records.find((x) => x.evol_id === first.evol_id)!.record;
    const changed = applySignedReviews({ ...rec0, artifact_sha256: 'f'.repeat(64) }, first as unknown as Parameters<typeof applySignedReviews>[1]);
    expect(changed.stale.length).toBeGreaterThan(0);
  });
  it('el importador no usa red ni lanza procesos', () => {
    for (const f of ['scripts/knowledge-skillspector-import.mjs', 'scripts/lib/knowledge/skillspector-import.mjs']) {
      expect(fs.readFileSync(path.join(ROOT, f), 'utf8'), f).not.toMatch(/node:(https?|net|dns|child_process)|fetch\(/);
    }
  });
});
