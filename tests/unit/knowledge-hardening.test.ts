/**
 * Endurecimiento posterior a la auditoría D018: cada caso reproduce un hallazgo confirmado.
 */
import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { runEvaluation } from '../../scripts/lib/knowledge/behavior-eval.mjs';
import { checkRequest, isForbiddenAddress } from '../../scripts/lib/knowledge/network-policy.mjs';
import { validateRelationShape, type Relation } from '../../scripts/lib/knowledge/relations.mjs';
import { emptyTrustRecord, evaluateTrust, type TrustRecord } from '../../scripts/lib/knowledge/trust-registry.mjs';
import { loadSkillBody } from '../../scripts/lib/knowledge/skill-retrieval.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const H = 'a'.repeat(64);
const sandbox = { network: 'NONE', filesystem: 'READ_ONLY_EXCEPT_TMP', visible_inputs: ['case_intent', 'skill_catalog_headers'], forbidden_inputs: ['repository', 'credentials', 'environment', 'other_files'], untrusted_content: true } as never;

describe('A1 · una evaluación sin casos no es «medida»', () => {
  it('sin casos devuelve NO_MEDIDO, nunca MEDIDO 0/0', async () => {
    const r = await runEvaluation({ cases: [], catalog: [], provider: async () => '{}', sandbox });
    expect(r.status).toBe('NO_MEDIDO');
    expect(r.M14).toBeNull();
  });
  it('casos que no son una lista tampoco se miden', async () => {
    const r = await runEvaluation({ cases: null as never, catalog: [], provider: async () => '{}', sandbox });
    expect(r.status).toBe('NO_MEDIDO');
  });
});

describe('M2 · relation_type solo admite los tipos propios', () => {
  const base = {
    relation_id: 'r1', source_id: 'a', source_revision: null, relation_type: 'DEPENDS_ON', target_namespace: 'evol', target_id: 'b', target_domain: null,
    target_revision: null, target_snapshot_sha256: null, evidence_ids: [], rationale: 'x', review_status: 'PROPOSED', supersedes: null, operational_coverage_verified: false,
  } as unknown as Relation;
  for (const t of ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf']) {
    it(`rechaza «${t}»`, () => {
      expect(validateRelationShape({ ...base, relation_type: t } as never).some((e) => e.startsWith('relation_type'))).toBe(true);
    });
  }
  it('sigue aceptando un tipo válido', () => expect(validateRelationShape(base)).toEqual([]));
});

describe('M3 · direcciones IPv6 prohibidas, en cualquier notación', () => {
  const bad = ['0:0:0:0:0:0:0:1', '0000:0000:0000:0000:0000:0000:0000:0001', '::', '0:0:0:0:0:0:0:0', '64:ff9b::7f00:1', '64:ff9b::a00:1', '64:ff9b::127.0.0.1',
    '::ffff:7f00:1', '::ffff:a00:1', '::7f00:1', '2002:7f00:1::', '2002:a00:1::1', 'fe80::1%eth0', 'fec0::1', 'fc00::1', 'ff02::1', '2001:db8::1', '2001:0:4136:e378:8000:63bf:3fff:fdd2', '0:0:0:0:0:ffff:7f00:1', '1::1', '[::1]'];
  for (const ip of bad) it(`rechaza ${ip}`, () => expect(isForbiddenAddress(ip)).toBe(true));
  it('acepta direcciones públicas', () => {
    for (const ip of ['140.82.112.5', '::ffff:140.82.112.5', '2606:50c0:8000::154', '2a00:1450:4001:81b::200e']) expect(isForbiddenAddress(ip), ip).toBe(false);
  });
});

describe('M4 · sin cadena de consulta', () => {
  const policy = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'knowledge-network-policy.json'), 'utf8'));
  const authorized = { ...policy, authorized: true };
  const ok = { provider_id: 'github', url: 'https://api.github.com/repos/rustsec/rustsec', method: 'GET', purpose: 'identity' };
  it('permite la ruta sin query y rechaza cualquier query', () => {
    expect(checkRequest(authorized, ok).allowed).toBe(true);
    for (const q of ['?x=1', '?', '?token=abc', '?per_page=100']) expect(checkRequest(authorized, { ...ok, url: ok.url + q }), q).toMatchObject({ allowed: false, reason: 'QUERY_NOT_ALLOWED' });
  });
});

describe('M6 · el veredicto no oculta supresiones ni red sin verificar', () => {
  const rec = (o: Partial<TrustRecord> = {}): TrustRecord => ({
    ...emptyTrustRecord(H, 'rev1'), provider: 'skillspector', scanner_version: '1.2.3', scanner_configuration_sha256: H, ruleset_sha256: H,
    scan_date: '2026-12-19', coverage: { reviewed: ['SKILL.md'], not_reviewed: [] }, execution_successful: true, complete: true, report_sha256: H, egress_verified: true, ...o,
  });
  it('un escaneo limpio conserva su advertencia y no tiene avisos extra', () => {
    const v = evaluateTrust(rec());
    expect(v.verdict).toBe('SIN_HALLAZGOS_EN_LA_COBERTURA_DECLARADA');
    expect(v.warnings).toEqual([]);
  });
  it('una supresión crítica aparece como aviso aunque no haya hallazgos activos', () => {
    const v = evaluateTrust(rec({ suppressed_findings: [{ id: 'F1', severity: 'CRITICAL' }] as never, exceptions: [{ finding_id: 'F1', evidence_ids: ['ev1'], reviewed_by: 'rev', scope: 'artifact' }] as never }));
    expect(v.warnings).toContain('SUPRESIONES_PRESENTES:1:max=CRITICAL');
    expect(v.caveat).toMatch(/suprim/i);
  });
  it('egress_verified distinto de true se advierte', () => {
    expect(evaluateTrust(rec({ egress_verified: false })).warnings).toContain('AISLAMIENTO_DE_RED_NO_VERIFICADO');
    expect(evaluateTrust(rec({ egress_verified: null })).warnings).toContain('AISLAMIENTO_DE_RED_NO_VERIFICADO');
  });
});

describe('loadSkillBody · contención con enlaces intermedios', () => {
  it('rechaza una ruta que atraviesa un directorio enlazado fuera de la raíz', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'evol-sb-'));
    const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'evol-out-'));
    fs.writeFileSync(path.join(outside, 'SKILL.md'), 'secreto');
    const root = path.join(tmp, 'root'); fs.mkdirSync(root);
    fs.symlinkSync(outside, path.join(root, 'link'));
    expect(() => loadSkillBody(root, { ref: 'link/SKILL.md' } as never)).toThrow();
    fs.mkdirSync(path.join(root, 'ok')); fs.writeFileSync(path.join(root, 'ok', 'SKILL.md'), 'cuerpo');
    expect(loadSkillBody(root, { ref: 'ok/SKILL.md' } as never)).toBe('cuerpo');
  });
});
