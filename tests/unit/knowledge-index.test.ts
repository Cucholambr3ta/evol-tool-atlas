/**
 * D018-T02 · Índice derivado L2. Gate G1: dos ejecuciones producen un índice byte-idéntico
 * y catalogo.json no cambia de hash.
 */
import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { createHash } from 'node:crypto';
import { buildKnowledgeIndex, INDEX_SCHEMA_ID } from '../../scripts/lib/knowledge/index-builder.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const sha = (p: string) => createHash('sha256').update(fs.readFileSync(p)).digest('hex');

function fixture(withL1: boolean, badL1 = false) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ki-'));
  fs.writeFileSync(path.join(tmp, 'catalogo.json'), JSON.stringify({ herramientas: [] }));
  for (const [cat, id] of [['seguridad', 'zeta'], ['pruebas-tecnicas', 'alfa']] as [string, string][]) {
    const dir = path.join(tmp, '02-catalogo', cat, id);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'metadata.json'), JSON.stringify({ id, nombre: id.toUpperCase(), categoria_atlas: cat }));
    if (withL1 && id === 'alfa') {
      const l1 = {
        schema_version: 'evol-tool-atlas/knowledge/1',
        identity: { evol_id: badL1 ? 'otro' : id, canonical_slug: id, canonical_category: cat, resource_type: 'cli', operational_profile: null, upstream_provider: null, upstream_persistent_id: null, upstream_url: null, aliases: [], origin_evidence_ids: [], identity_status: 'PROPOSED', historical_exclusion_status: 'NONE' },
        versions: { upstream_revision: null, upstream_version: null, release_channel: 'unknown', package_ecosystem: null, package_name: null, purl: null, package_version_original: null, distribution: null, distribution_suite: null, architecture: null, dependencies_by_scope: {}, documented_version: null, tested_version: null, license_declared: null, license_verified: null, evidence_ids: [] },
      };
      fs.writeFileSync(path.join(dir, `${id}.knowledge.json`), JSON.stringify(l1));
    }
  }
  return tmp;
}

describe('D018-T02 · índice derivado L2', () => {
  it('Gate G1: dos construcciones son byte-idénticas y catalogo.json no cambia', () => {
    const before = sha(path.join(ROOT, 'catalogo.json'));
    const a = buildKnowledgeIndex(ROOT);
    const b = buildKnowledgeIndex(ROOT);
    expect(a.ok && b.ok).toBe(true);
    expect(a.text).toBe(b.text);
    expect(sha(path.join(ROOT, 'catalogo.json'))).toBe(before);
    expect(a.index).toMatchObject({ schema_version: INDEX_SCHEMA_ID, derived: true, totals: { with_l1: 27 } });
    expect((a.index as { totals: { records: number } }).totals.records).toBeGreaterThan(2000);
  });
  it('ordena por record_id, es derivado y no contiene reloj ni rutas absolutas', () => {
    const dir = fixture(true);
    try {
      const r = buildKnowledgeIndex(dir);
      expect(r.ok).toBe(true);
      const recs = (r.index as { records: { record_id: string; l1: { present: boolean } }[] }).records;
      expect(recs.map((x) => x.record_id)).toEqual(['alfa', 'zeta']);
      expect(recs[0]?.l1.present).toBe(true);
      expect(recs[1]?.l1.present).toBe(false);
      expect(r.text).not.toContain(dir);
      expect(r.text).not.toMatch(/\d{4}-\d{2}-\d{2}T/);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
  it('se niega a indexar si hay un L1 inválido', () => {
    const dir = fixture(true, true);
    try {
      const r = buildKnowledgeIndex(dir);
      expect(r.ok).toBe(false);
      expect(r.text).toBeNull();
      expect(r.problems.length).toBeGreaterThan(0);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
});
