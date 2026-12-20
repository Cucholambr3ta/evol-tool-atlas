/**
 * D018-T01 · Contratos del esquema L1 (K-IDENTITY + K-VERSION) y de su validador.
 * Gate G0: el validador acepta el 100 % de las fichas actuales sin capa L1.
 */
import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { L1_SCHEMA_ID, validateL1, validateL1Text } from '../../scripts/lib/knowledge/l1-schema.mjs';
import { scanKnowledge } from '../../scripts/validate-knowledge.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
type Doc = { schema_version: string; identity: Record<string, unknown>; versions: Record<string, unknown> };
const valid = (): Doc => ({
  schema_version: L1_SCHEMA_ID,
  identity: {
    evol_id: 'cargo-audit', canonical_slug: 'cargo-audit', canonical_category: 'pruebas-tecnicas', resource_type: 'cli',
    operational_profile: null, upstream_provider: 'github', upstream_persistent_id: null,
    upstream_url: 'https://github.com/rustsec/rustsec', aliases: [], origin_evidence_ids: [],
    identity_status: 'PROPOSED', historical_exclusion_status: 'NONE',
  },
  versions: {
    upstream_revision: null, upstream_version: null, release_channel: 'unknown', package_ecosystem: null, package_name: null,
    purl: null, package_version_original: null, distribution: null, distribution_suite: null, architecture: null,
    dependencies_by_scope: {}, documented_version: null, tested_version: null, license_declared: null, license_verified: null, evidence_ids: [],
  },
});
const ctx = { slug: 'cargo-audit', toolId: 'cargo-audit', category: 'pruebas-tecnicas' };
const mutate = (fn: (d: Doc) => void) => { const d = valid(); fn(d); return validateL1(d, ctx); };

describe('D018-T01 · esquema L1', () => {
  it('acepta un L1 mínimo con todo lo desconocido como null', () => {
    expect(validateL1(valid(), ctx)).toEqual({ ok: true, errors: [] });
  });
  it('rechaza campos extra, ausentes y esquema distinto', () => {
    expect(mutate((d) => { (d as Record<string, unknown>).extra = 1; }).ok).toBe(false);
    expect(mutate((d) => { delete d.identity.aliases; }).ok).toBe(false);
    expect(mutate((d) => { d.schema_version = 'otro'; }).ok).toBe(false);
  });
  it('el ID EVOL es inmutable: debe coincidir con el expediente y metadata', () => {
    expect(mutate((d) => { d.identity.evol_id = 'otra-cosa'; }).ok).toBe(false);
    expect(mutate((d) => { d.identity.canonical_category = 'seguridad'; }).ok).toBe(false);
  });
  it('un nombre parecido no acredita identidad: CONFIRMED exige clave persistente y evidencia', () => {
    expect(mutate((d) => { d.identity.identity_status = 'CONFIRMED'; }).ok).toBe(false);
    expect(mutate((d) => { d.identity.identity_status = 'CONFIRMED'; d.identity.upstream_persistent_id = 'repo:1'; d.identity.origin_evidence_ids = ['E1']; }).ok).toBe(true);
  });
  it('versión desconocida permanece null: se rechazan marcadores de posición', () => {
    for (const bad of ['unknown', 'N/A', 'tbd', '']) expect(mutate((d) => { d.versions.upstream_version = bad; }).ok).toBe(false);
  });
  it('no inventa PURL ni evidencia: PURL exige formato y package_name; versión probada exige evidencia', () => {
    expect(mutate((d) => { d.versions.purl = 'cargo/cargo-audit'; }).ok).toBe(false);
    expect(mutate((d) => { d.versions.purl = 'pkg:cargo/cargo-audit@0.23.0'; }).ok).toBe(false);
    expect(mutate((d) => { d.versions.purl = 'pkg:cargo/cargo-audit@0.23.0'; d.versions.package_name = 'cargo-audit'; }).ok).toBe(true);
    expect(mutate((d) => { d.versions.tested_version = '0.23.0'; }).ok).toBe(false);
  });
  it('separa dependencias por ámbito permitido', () => {
    expect(mutate((d) => { (d.versions.dependencies_by_scope as Record<string, unknown>).runtime = ['a']; }).ok).toBe(true);
    expect(mutate((d) => { (d.versions.dependencies_by_scope as Record<string, unknown>).otros = ['a']; }).ok).toBe(false);
  });
  it('URL upstream solo https, sin credenciales, query ni fragmento', () => {
    for (const u of ['http://x.org/a', 'https://u:p@x.org/a', 'https://x.org/a?token=1', 'https://x.org/a#f', 'no-url']) {
      expect(mutate((d) => { d.identity.upstream_url = u; }).ok).toBe(false);
    }
  });
  it('rechaza claves peligrosas, JSON inválido y tamaño excesivo', () => {
    expect(validateL1Text('{"__proto__":{"x":1}}', ctx).ok).toBe(false);
    expect(validateL1Text('{', ctx).ok).toBe(false);
    expect(validateL1Text(JSON.stringify({ a: 'x'.repeat(300000) }), ctx).ok).toBe(false);
  });
});

describe('D018-T01 · validador de repositorio (Gate G0)', () => {
  it('acepta el 100 % de las fichas actuales: las 12 con L1 válido (6 del piloto D019, 4 del segundo lote y 2 del tercero) y el resto sin L1', () => {
    const r = scanKnowledge(ROOT);
    expect(r.fichas).toBeGreaterThan(2000);
    expect(r.invalid).toBe(0);
    expect(r.withL1).toBe(12);
    expect(r.withoutL1).toBe(r.fichas - 12);
  });
  it('valida L1 hermanos y marca huérfanos o mal nombrados en un catálogo temporal', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'l1-'));
    try {
      const dir = path.join(tmp, '02-catalogo', 'pruebas-tecnicas', 'cargo-audit');
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, 'metadata.json'), JSON.stringify({ id: 'cargo-audit', categoria_atlas: 'pruebas-tecnicas' }));
      fs.writeFileSync(path.join(dir, 'cargo-audit.knowledge.json'), JSON.stringify(valid()));
      expect(scanKnowledge(tmp)).toMatchObject({ fichas: 1, withL1: 1, invalid: 0 });
      fs.writeFileSync(path.join(dir, 'otro.knowledge.json'), JSON.stringify(valid()));
      expect(scanKnowledge(tmp).invalid).toBe(1);
      const orphan = path.join(tmp, '02-catalogo', 'pruebas-tecnicas', 'huerfano');
      fs.mkdirSync(orphan);
      fs.writeFileSync(path.join(orphan, 'huerfano.knowledge.json'), JSON.stringify(valid()));
      expect(scanKnowledge(tmp).invalid).toBe(2);
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  });
});
