/**
 * D018-T05 · Una excepción firmada vale solo para el contenido exacto. Si la skill cambia, no se aplica y el hallazgo vuelve
 * a estar activo; se renueva firmando de nuevo sobre el contenido actual y la firma antigua se conserva como historial.
 * Las comprobaciones valen en cualquier estado (con renovaciones pendientes o ya aplicadas): no fijan cuántas hay.
 */
import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { applySignedExceptions } from '../../scripts/lib/knowledge/skillspector-import.mjs';
import { evaluateTrust } from '../../scripts/lib/knowledge/trust-registry.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const T = path.join(ROOT, 'docs', 'knowledge', 'trust');
const read = <X>(f: string) => JSON.parse(fs.readFileSync(path.join(T, f), 'utf8')) as X;
type Rec = { artifact_sha256: string; active_findings: { id: string; severity: string }[]; suppressed_findings: { id: string }[]; exceptions: { finding_id: string; reviewed_by: string }[] };
type Sig = { evol_id: string; artifact_sha256: string; finding_id: string; decision: string; reviewed_by: string; reviewed_on: string; scope: string; evidence_ids: string[]; line_excerpt: string; matched: string; attention: string | null; renewal_of?: string; decision_source?: string };
type Draft = Omit<Sig, 'decision' | 'reviewed_by' | 'reviewed_on'> & { decision: unknown; reviewed_by: unknown; reviewed_on: unknown; previous: { artifact_sha256: string; decision: string; reviewed_by: string; reviewed_on: string } };
const records = read<{ records: { evol_id: string; record: Rec }[] }>('skillspector-records.json').records;
const signed = read<{ status: string; exceptions: Sig[] }>('exceptions-skillspector-2026-12-20.json');
const renewal = read<{ schema_version: string; status: string; drafts: Draft[] }>('exceptions-renewal-draft-skillspector-2026-12-20.json');

describe('D018-T05 · excepciones firmadas y contenido cambiado', () => {
  it('cada hallazgo suprimido tiene su excepción firmada sobre el contenido ACTUAL; ninguna firma de otro contenido se aplica', () => {
    for (const { evol_id: id, record: r } of records) {
      const valid = signed.exceptions.filter((e) => e.evol_id === id && e.artifact_sha256 === r.artifact_sha256 && e.decision === 'ACEPTAR');
      expect(r.suppressed_findings.map((f) => f.id).sort(), id).toEqual(valid.map((e) => e.finding_id).sort());
      expect(r.exceptions, id).toHaveLength(r.suppressed_findings.length);
    }
  });
  it('un hallazgo activo solo puede venir de una excepción de contenido anterior (pendiente de renovar) y ninguno se oculta', () => {
    for (const { evol_id: id, record: r } of records) {
      for (const f of r.active_findings) {
        const prev = signed.exceptions.filter((e) => e.evol_id === id && e.finding_id === f.id);
        expect(prev.length, `${id}:${f.id} activo sin firma previa: es un hallazgo nuevo y necesita su propia revisión`).toBeGreaterThan(0);
        for (const e of prev) expect(e.artifact_sha256, `${id}:${f.id}`).not.toBe(r.artifact_sha256);
      }
      const v = evaluateTrust(r as never).verdict;
      expect(v, id).toBe(r.active_findings.length > 0 ? 'CON_HALLAZGOS_ACTIVOS' : 'SIN_HALLAZGOS_EN_LA_COBERTURA_DECLARADA');
    }
  });
  it('el borrador de renovación cubre exactamente los hallazgos activos, sin firmar y ligado al contenido actual', () => {
    expect(renewal.schema_version).toBe('evol-tool-atlas/trust-exception-renewal-drafts/1');
    expect(renewal.status).toBe('BORRADOR_SIN_FIRMAR');
    const active = records.flatMap(({ evol_id: id, record: r }) => r.active_findings.map((f) => `${id}:${f.id}`)).sort();
    expect(renewal.drafts.map((d) => `${d.evol_id}:${d.finding_id}`).sort()).toEqual(active);
    for (const d of renewal.drafts) {
      const rec = records.find((r) => r.evol_id === d.evol_id)!.record;
      expect(d.artifact_sha256).toBe(rec.artifact_sha256);
      expect(d.reviewed_by).toBeNull();
      expect(d.reviewed_on).toBeNull();
      expect(d.decision).toBeNull();
      expect(d.evidence_ids.length).toBeGreaterThan(0);
      expect(d.scope.trim()).not.toBe('');
      const prev = signed.exceptions.filter((e) => e.finding_id === d.finding_id && e.evol_id === d.evol_id).at(-1)!;
      expect(d.previous).toEqual({ artifact_sha256: prev.artifact_sha256, decision: prev.decision, reviewed_by: prev.reviewed_by, reviewed_on: prev.reviewed_on });
      expect(d.attention).toBe(prev.attention);
    }
  });
  it('aplicar a la fuerza una excepción del contenido anterior se rechaza, y una entrada sin firmar nunca suprime nada', () => {
    const stale = signed.exceptions.find((e) => records.some((r) => r.evol_id === e.evol_id && r.record.artifact_sha256 !== e.artifact_sha256))!;
    const rec = records.find((r) => r.evol_id === stale.evol_id)!.record;
    const asActive = { ...rec, active_findings: [{ id: stale.finding_id, severity: 'HIGH' }], suppressed_findings: [], exceptions: [] };
    expect(() => applySignedExceptions(asActive as never, [stale] as never)).toThrow(/artefacto firmado no es el del registro/);
    if (renewal.drafts.length > 0) {
      const d = renewal.drafts[0]!;
      const r2 = records.find((r) => r.evol_id === d.evol_id)!.record;
      expect(() => applySignedExceptions(r2 as never, [d] as never)).toThrow(/decisión null/);
    }
  });
  it('las firmas anteriores se conservan como historial y las 47 originales siguen todas', () => {
    expect(signed.status).toBe('FIRMADO_POR_PROPIETARIO');
    const originals = signed.exceptions.filter((e) => e.renewal_of === undefined);
    expect(originals).toHaveLength(47);
    for (const e of signed.exceptions.filter((x) => x.renewal_of !== undefined)) {
      const prev = originals.find((o) => o.evol_id === e.evol_id && o.finding_id === e.finding_id)!;
      expect(e.renewal_of).toBe(prev.artifact_sha256);
      expect(e.decision_source).toMatch(/Aplicar renovación/);
      expect({ line_excerpt: e.line_excerpt, matched: e.matched, scope: e.scope, evidence_ids: e.evidence_ids, attention: e.attention })
        .toEqual({ line_excerpt: prev.line_excerpt, matched: prev.matched, scope: prev.scope, evidence_ids: prev.evidence_ids, attention: prev.attention });
    }
    expect(JSON.stringify(signed)).not.toMatch(/@|\/home\/|\/mnt\//);
  });
  it('mcp-inspector, renovado el 2026-12-20, tiene sus 9 excepciones vigentes y las antiguas como historial', () => {
    const insp = records.find((r) => r.evol_id === 'mcp-inspector')!.record;
    const mine = signed.exceptions.filter((e) => e.evol_id === 'mcp-inspector');
    expect(mine).toHaveLength(18);
    expect(insp.suppressed_findings).toHaveLength(9);
    expect(insp.active_findings).toHaveLength(0);
    expect(mine.filter((e) => e.renewal_of !== undefined).every((e) => e.artifact_sha256 === insp.artifact_sha256 && e.reviewed_by === 'propietario del repositorio' && e.reviewed_on === '2026-12-20')).toBe(true);
  });
  it('el borrador de renovación está al día', () => {
    const r = spawnSync(process.execPath, ['scripts/knowledge-exception-renewal-draft.mjs', '--check'], { cwd: ROOT, encoding: 'utf8' });
    expect(r.status, r.stderr).toBe(0);
  }, 60_000);
});
