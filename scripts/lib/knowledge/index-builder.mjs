/**
 * EVOL Tool Atlas — D018-T02 · Constructor del índice derivado L2 (`knowledge-index.json`).
 *
 * El índice se DERIVA de las fichas (L0) y de sus capas L1 opcionales; nunca es una fuente
 * paralela y es regenerable de forma determinista: sin reloj, sin red, entradas ordenadas y
 * hashes de contenido. No modifica ninguna ficha ni `catalogo.json`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { L1_SUFFIX, validateL1Text } from './l1-schema.mjs';

export const INDEX_SCHEMA_ID = 'evol-tool-atlas/knowledge-index/1';
export const GENERATOR_REVISION = 'D018-T02/1';

const sha = (buf) => createHash('sha256').update(buf).digest('hex');

function findFichaDirs(dir, acc = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isSymbolicLink()) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) findFichaDirs(p, acc);
    else if (e.isFile() && e.name === 'metadata.json') acc.push(dir);
  }
  return acc;
}

/**
 * @param {string} root raíz del repositorio
 * @returns {{ ok: boolean, text: string|null, index: object|null, problems: {file:string, errors:string[]}[] }}
 */
export function buildKnowledgeIndex(root) {
  const base = path.join(root, '02-catalogo');
  const problems = [];
  const catalogPath = path.join(root, 'catalogo.json');
  const catalogBuf = fs.readFileSync(catalogPath);
  const dirs = findFichaDirs(base).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const records = [];
  const seen = new Map();

  for (const dir of dirs) {
    const rel = path.relative(root, dir).split(path.sep).join('/');
    const metaBuf = fs.readFileSync(path.join(dir, 'metadata.json'));
    let meta;
    try { meta = JSON.parse(metaBuf.toString('utf8')); } catch { problems.push({ file: `${rel}/metadata.json`, errors: ['JSON inválido'] }); continue; }
    const slug = path.basename(dir);
    const id = typeof meta.id === 'string' ? meta.id : slug;
    if (seen.has(id)) { problems.push({ file: rel, errors: [`record_id duplicado «${id}» (ya en ${seen.get(id)})`] }); continue; }
    seen.set(id, rel);

    const l1Path = path.join(dir, `${slug}${L1_SUFFIX}`);
    let l1 = { present: false, sha256: null, identity_status: null, upstream_provider: null, release_channel: null };
    if (fs.existsSync(l1Path)) {
      const text = fs.readFileSync(l1Path, 'utf8');
      const r = validateL1Text(text, { slug, toolId: id, category: typeof meta.categoria_atlas === 'string' ? meta.categoria_atlas : undefined });
      if (!r.ok) { problems.push({ file: `${rel}/${slug}${L1_SUFFIX}`, errors: r.errors }); continue; }
      const d = JSON.parse(text);
      l1 = { present: true, sha256: sha(Buffer.from(text, 'utf8')), identity_status: d.identity.identity_status, upstream_provider: d.identity.upstream_provider, release_channel: d.versions.release_channel };
    }
    records.push({
      record_id: id,
      canonical_resource_ref: rel,
      canonical_category: typeof meta.categoria_atlas === 'string' ? meta.categoria_atlas : null,
      name: typeof meta.nombre === 'string' ? meta.nombre : null,
      resource_sha256: sha(metaBuf),
      size_bytes: metaBuf.length,
      l1,
    });
  }
  if (problems.length) return { ok: false, text: null, index: null, problems };

  records.sort((a, b) => (a.record_id < b.record_id ? -1 : a.record_id > b.record_id ? 1 : 0));
  const index = {
    schema_version: INDEX_SCHEMA_ID,
    index_kind: 'tool',
    generator_revision: GENERATOR_REVISION,
    catalog_revision: sha(catalogBuf),
    derived: true,
    source_of_truth: 'fichas L0 + capas L1; este índice es regenerable y nunca fuente paralela',
    totals: { records: records.length, with_l1: records.filter((r) => r.l1.present).length },
    records,
  };
  return { ok: true, text: JSON.stringify(index, null, 1) + '\n', index, problems };
}
