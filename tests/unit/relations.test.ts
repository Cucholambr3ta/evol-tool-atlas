/**
 * D018-T08 · Modelo de relaciones. Gate G7: aristas validadas en ambos extremos; los ciclos se detectan.
 */
import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { attachRelations, buildRelationGraph, loadRelationsFile, neighbors, validateRelationShape, type Relation } from '../../scripts/lib/knowledge/relations.mjs';
import { buildKnowledgeIndex } from '../../scripts/lib/knowledge/index-builder.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const ids = ['a', 'b', 'c', 'd'];
const rel = (o: Partial<Relation> = {}): Relation => ({
  relation_id: 'r1', source_id: 'a', source_revision: null, relation_type: 'DEPENDS_ON', target_namespace: 'evol', target_id: 'b',
  target_domain: null, target_revision: null, target_snapshot_sha256: null, evidence_ids: [], rationale: null,
  review_status: 'PROPOSED', supersedes: null, operational_coverage_verified: false, ...o,
});

describe('D018-T08 · forma de la relación', () => {
  it('acepta una relación propuesta mínima y rechaza campos extra o ausentes', () => {
    expect(validateRelationShape(rel())).toEqual([]);
    expect(validateRelationShape({ ...rel(), extra: 1 }).length).toBeGreaterThan(0);
    const missing: Record<string, unknown> = { ...rel() }; delete missing.rationale;
    expect(validateRelationShape(missing).length).toBeGreaterThan(0);
  });
  it('una relación propuesta no equivale a verificada', () => {
    expect(validateRelationShape(rel({ review_status: 'VERIFIED' })).length).toBeGreaterThan(0);
    expect(validateRelationShape(rel({ review_status: 'VERIFIED', evidence_ids: ['E1'], rationale: 'porque' }))).toEqual([]);
  });
  it('mitigación no equivale a cobertura desplegada', () => {
    expect(validateRelationShape(rel({ relation_type: 'MITIGATES', operational_coverage_verified: true })).length).toBeGreaterThan(0);
    expect(validateRelationShape(rel({ relation_type: 'REFERENCES', operational_coverage_verified: true, review_status: 'VERIFIED', evidence_ids: ['E1'], rationale: 'x' })).length).toBeGreaterThan(0);
    expect(validateRelationShape(rel({ relation_type: 'MITIGATES', operational_coverage_verified: true, review_status: 'VERIFIED', evidence_ids: ['E1'], rationale: 'x' }))).toEqual([]);
  });
  it('rechaza tipos desconocidos, SHA mal formado, namespaces inválidos y autorreferencia', () => {
    for (const bad of [{ relation_type: 'LIKES' }, { target_snapshot_sha256: 'abc' }, { target_namespace: 'otro' }, { target_id: 'a' }, { review_status: 'OK' }]) {
      expect(validateRelationShape(rel(bad as Partial<Relation>)).length, JSON.stringify(bad)).toBeGreaterThan(0);
    }
  });
});

describe('D018-T08 · grafo (Gate G7)', () => {
  it('valida ambos extremos EVOL y acepta destinos externos con namespace', () => {
    const g = buildRelationGraph([rel(), rel({ relation_id: 'r2', target_namespace: 'external:cve', target_id: 'CVE-2024-0001', relation_type: 'REFERENCES' })], ids);
    expect(g.ok).toBe(true);
    expect(g.edges).toHaveLength(2);
    expect(buildRelationGraph([rel({ source_id: 'zzz' })], ids).ok).toBe(false);
    expect(buildRelationGraph([rel({ target_id: 'zzz' })], ids).ok).toBe(false);
  });
  it('detecta ciclos en tipos acíclicos y los tolera en referencias', () => {
    const cyc = buildRelationGraph([rel(), rel({ relation_id: 'r2', source_id: 'b', target_id: 'c' }), rel({ relation_id: 'r3', source_id: 'c', target_id: 'a' })], ids);
    expect(cyc.ok).toBe(false);
    expect(cyc.cycles).toHaveLength(1);
    const refs = buildRelationGraph([rel({ relation_type: 'REFERENCES' }), rel({ relation_id: 'r2', relation_type: 'REFERENCES', source_id: 'b', target_id: 'a' })], ids);
    expect(refs.ok).toBe(true);
    expect(refs.cycles).toHaveLength(0);
  });
  it('rechaza duplicados y sustituciones inválidas; conserva lo retirado en el historial', () => {
    expect(buildRelationGraph([rel(), rel()], ids).ok).toBe(false);
    expect(buildRelationGraph([rel({ supersedes: 'nope' })], ids).ok).toBe(false);
    const old = rel({ relation_id: 'old', review_status: 'RETIRED' });
    const neu = rel({ relation_id: 'new', supersedes: 'old', target_id: 'c' });
    const g = buildRelationGraph([old, neu], ids);
    expect(g.ok).toBe(true);
    expect(g.history.map((r) => r.relation_id)).toEqual(['old']);
    expect(g.edges.map((r) => r.relation_id)).toEqual(['new']);
    expect(buildRelationGraph([rel({ relation_id: 'old' }), neu], ids).ok).toBe(false);
  });
  it('recorrido acotado: profundidad, nodos y tipos', () => {
    const g = buildRelationGraph([rel(), rel({ relation_id: 'r2', source_id: 'b', target_id: 'c' }), rel({ relation_id: 'r3', source_id: 'c', target_id: 'd' })], ids);
    expect(neighbors(g, 'a', { maxDepth: 1 }).nodes.map((n) => n.id)).toEqual(['b']);
    expect(neighbors(g, 'a', { maxDepth: 99 }).nodes.map((n) => n.id)).toEqual(['b', 'c', 'd']);
    expect(neighbors(g, 'a', { maxNodes: 1 }).truncated).toBe(true);
    expect(neighbors(g, 'a', { types: ['REFERENCES'] }).nodes).toEqual([]);
  });
});

describe('D018-T08 · integración con el índice derivado', () => {
  it('adjuntar relaciones no altera el índice L2 de entrada (G1 intacto) y exige un grafo válido', () => {
    const idx = buildKnowledgeIndex(ROOT);
    expect(idx.ok).toBe(true);
    const before = idx.text;
    const recs = (idx.index as { records: { record_id: string }[] }).records.map((r) => r.record_id);
    const g = buildRelationGraph([rel({ source_id: recs[0]!, target_id: recs[1]! })], recs);
    expect(g.ok).toBe(true);
    const out = attachRelations(idx.index as object, g) as { relations: { totals: { active: number } } };
    expect(out.relations.totals.active).toBe(1);
    expect(buildKnowledgeIndex(ROOT).text).toBe(before);
    expect(() => attachRelations(idx.index as object, buildRelationGraph([rel({ source_id: 'zzz' })], recs))).toThrow();
  });
  it('carga un fichero de relaciones explícito y rechaza formatos o enlaces no admitidos', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rel-'));
    try {
      const f = path.join(tmp, 'r.json');
      fs.writeFileSync(f, JSON.stringify({ schema_version: 'evol-tool-atlas/relations/1', relations: [rel()] }));
      expect(loadRelationsFile(f)).toHaveLength(1);
      fs.writeFileSync(path.join(tmp, 'mal.json'), JSON.stringify({ relations: [] }));
      expect(() => loadRelationsFile(path.join(tmp, 'mal.json'))).toThrow();
      fs.symlinkSync(f, path.join(tmp, 'enlace.json'));
      expect(() => loadRelationsFile(path.join(tmp, 'enlace.json'))).toThrow();
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  });
});
