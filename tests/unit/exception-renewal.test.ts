/**
 * D018-T05 · Una excepción firmada vale solo para el contenido exacto. Si la skill cambia, no se aplica y el hallazgo vuelve
 * a estar activo; se renueva firmando de nuevo sobre el contenido actual y la firma antigua se conserva como historial.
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
const records = read<{ records: { evol_id: string; record: Rec }[] }>('skillspector-records.json').records;
const signed = read<{ status: string; exceptions: Sig[] }>('exceptions-skillspector-2026-12-20.json');
const renewal = read<{ schema_version: string; status: string; drafts: unknown[] }>('exceptions-renewal-draft-skillspector-2026-12-20.json');
const insp = records.find((r) => r.evol_id === 'mcp-inspector')!.record;
const mine = signed.exceptions.filter((e) => e.evol_id === 'mcp-inspector');
const renewed = mine.filter((e) => e.renewal_of !== undefined);
const old = mine.filter((e) => e.renewal_of === undefined);

describe('D018-T05 · renovación de las excepciones de mcp-inspector', () => {
  it('tras renovar, sus 9 hallazgos están suprimidos con excepción y ninguna skill tiene hallazgos activos', () => {
    expect(insp.active_findings).toHaveLength(0);
    expect(insp.suppressed_findings).toHaveLength(9);
    expect(insp.exceptions).toHaveLength(9);
    expect(evaluateTrust(insp as never).verdict).toBe('SIN_HALLAZGOS_EN_LA_COBERTURA_DECLARADA');
    for (const { evol_id: id, record: r } of records) expect(r.active_findings, id).toHaveLength(0);
  });
  it('el fichero firmado conserva las 47 originales y suma 9 renovaciones sobre el contenido actual', () => {
    expect(signed.status).toBe('FIRMADO_POR_PROPIETARIO');
    expect(signed.exceptions).toHaveLength(56);
    expect(old).toHaveLength(9);
    expect(renewed).toHaveLength(9);
    for (const e of old) expect(e.artifact_sha256, 'historial: contenido anterior').not.toBe(insp.artifact_sha256);
    for (const e of renewed) {
      expect(e.artifact_sha256).toBe(insp.artifact_sha256);
      expect(e.decision).toBe('ACEPTAR');
      expect(e.reviewed_by).toBe('propietario del repositorio');
      expect(e.reviewed_on).toBe('2026-12-20');
      expect(e.decision_source).toMatch(/Aplicar renovación/);
      const prev = old.find((o) => o.finding_id === e.finding_id)!;
      expect(e.renewal_of).toBe(prev.artifact_sha256);
      // Se renueva exactamente lo que se firmó: mismo hallazgo, mismo texto, mismo alcance y mismas evidencias.
      expect({ line_excerpt: e.line_excerpt, matched: e.matched, scope: e.scope, evidence_ids: e.evidence_ids, attention: e.attention })
        .toEqual({ line_excerpt: prev.line_excerpt, matched: prev.matched, scope: prev.scope, evidence_ids: prev.evidence_ids, attention: prev.attention });
    }
    expect(renewed.map((e) => e.finding_id).sort()).toEqual(old.map((e) => e.finding_id).sort());
    // En las demás skills, toda excepción firmada es del contenido actual.
    for (const { evol_id: id, record: r } of records) {
      if (id === 'mcp-inspector') continue;
      for (const e of signed.exceptions.filter((x) => x.evol_id === id)) expect(e.artifact_sha256, id).toBe(r.artifact_sha256);
    }
    expect(JSON.stringify(signed)).not.toMatch(/@|\/home\/|\/mnt\//);
  });
  it('aplicar a la fuerza una excepción del contenido anterior sigue rechazándose', () => {
    expect(() => applySignedExceptions({ ...insp, active_findings: mine.slice(0, 1).map((e) => ({ id: e.finding_id, severity: 'HIGH' })), suppressed_findings: [], exceptions: [] } as never, old as never)).toThrow(/artefacto firmado no es el del registro/);
  });
  it('ya no queda nada pendiente de renovar y el borrador está al día', () => {
    expect(renewal.schema_version).toBe('evol-tool-atlas/trust-exception-renewal-drafts/1');
    expect(renewal.status).toBe('BORRADOR_SIN_FIRMAR');
    expect(renewal.drafts).toHaveLength(0);
    const r = spawnSync(process.execPath, ['scripts/knowledge-exception-renewal-draft.mjs', '--check'], { cwd: ROOT, encoding: 'utf8' });
    expect(r.status, r.stderr).toBe(0);
  }, 60_000);
});
