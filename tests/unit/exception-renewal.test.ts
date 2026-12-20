/**
 * D018-T05 · Una excepción firmada vale solo para el contenido exacto. Si la skill cambia, no se aplica y el hallazgo vuelve
 * a estar activo; el borrador de renovación lo prepara sin firmar.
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
type Rec = { artifact_sha256: string; active_findings: { id: string; severity: string }[]; suppressed_findings: unknown[]; exceptions: unknown[] };
const records = read<{ records: { evol_id: string; record: Rec }[] }>('skillspector-records.json').records;
const signed = read<{ status: string; exceptions: { evol_id: string; artifact_sha256: string; finding_id: string; decision: string; reviewed_by: string; reviewed_on: string; attention: string | null }[] }>('exceptions-skillspector-2026-12-20.json');
const renewal = read<{ schema_version: string; status: string; drafts: { evol_id: string; artifact_sha256: string; finding_id: string; reviewed_by: unknown; reviewed_on: unknown; decision: unknown; evidence_ids: string[]; scope: string; attention: string | null; previous: { artifact_sha256: string; decision: string; reviewed_by: string; reviewed_on: string } }[] }>('exceptions-renewal-draft-skillspector-2026-12-20.json');
const insp = records.find((r) => r.evol_id === 'mcp-inspector')!.record;

describe('D018-T05 · excepciones de un contenido anterior', () => {
  it('mcp-inspector cambió: sus 9 hallazgos vuelven a estar activos y el veredicto lo dice', () => {
    expect(insp.active_findings).toHaveLength(9);
    expect(insp.suppressed_findings).toHaveLength(0);
    expect(insp.exceptions).toHaveLength(0);
    expect(evaluateTrust(insp as never).verdict).toBe('CON_HALLAZGOS_ACTIVOS');
    for (const { evol_id: id, record: r } of records) if (id !== 'mcp-inspector') expect(r.active_findings, id).toHaveLength(0);
  });
  it('las excepciones firmadas se conservan como historial: siguen siendo las 47, de un contenido que ya no es el actual', () => {
    expect(signed.status).toBe('FIRMADO_POR_PROPIETARIO');
    expect(signed.exceptions).toHaveLength(47);
    const old = signed.exceptions.filter((e) => e.evol_id === 'mcp-inspector');
    expect(old).toHaveLength(9);
    for (const e of old) expect(e.artifact_sha256).not.toBe(insp.artifact_sha256);
    for (const { evol_id: id, record: r } of records) {
      if (id === 'mcp-inspector') continue;
      for (const e of signed.exceptions.filter((x) => x.evol_id === id)) expect(e.artifact_sha256, id).toBe(r.artifact_sha256);
    }
  });
  it('aplicar a la fuerza una excepción de otro contenido se rechaza', () => {
    const old = signed.exceptions.filter((e) => e.evol_id === 'mcp-inspector');
    expect(() => applySignedExceptions(insp as never, old as never)).toThrow(/artefacto firmado no es el del registro/);
  });
  it('el borrador de renovación cubre exactamente los 9 hallazgos activos, sin firmar y ligado al contenido actual', () => {
    expect(renewal.schema_version).toBe('evol-tool-atlas/trust-exception-renewal-drafts/1');
    expect(renewal.status).toBe('BORRADOR_SIN_FIRMAR');
    expect(renewal.drafts).toHaveLength(9);
    expect(renewal.drafts.map((d) => d.finding_id).sort()).toEqual(insp.active_findings.map((f) => f.id).sort());
    for (const d of renewal.drafts) {
      expect(d.evol_id).toBe('mcp-inspector');
      expect(d.artifact_sha256).toBe(insp.artifact_sha256);
      expect(d.reviewed_by).toBeNull();
      expect(d.reviewed_on).toBeNull();
      expect(d.decision).toBeNull();
      expect(d.evidence_ids.length).toBeGreaterThan(0);
      expect(d.scope.trim()).not.toBe('');
      const prev = signed.exceptions.find((e) => e.finding_id === d.finding_id && e.evol_id === d.evol_id)!;
      expect(d.previous).toEqual({ artifact_sha256: prev.artifact_sha256, decision: prev.decision, reviewed_by: prev.reviewed_by, reviewed_on: prev.reviewed_on });
      expect(d.attention).toBe(prev.attention);
    }
  });
  it('el borrador no se aplica solo: una entrada sin firma nunca suprime un hallazgo', () => {
    expect(() => applySignedExceptions(insp as never, renewal.drafts as never)).toThrow(/decisión null/);
    expect(insp.active_findings).toHaveLength(9); // y el registro no cambia
  });
  it('el borrador de renovación está al día', () => {
    const r = spawnSync(process.execPath, ['scripts/knowledge-exception-renewal-draft.mjs', '--check'], { cwd: ROOT, encoding: 'utf8' });
    expect(r.status, r.stderr).toBe(0);
  }, 60_000);
});
