#!/usr/bin/env node
/**
 * EVOL Tool Atlas — D018-T01 · Validador de la capa L1 (`<slug>.knowledge.json`).
 * Solo lectura y local. Las fichas sin L1 son válidas. Salida: 0 OK, 1 L1 inválido, 2 error operativo.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './lib/atds/paths.mjs';
import { L1_SUFFIX, validateL1Text } from './lib/knowledge/l1-schema.mjs';

function walk(dir, acc = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isSymbolicLink()) { acc.push({ p, link: true }); continue; }
    if (e.isDirectory()) walk(p, acc);
    else if (e.isFile()) acc.push({ p, link: false });
  }
  return acc;
}

export function scanKnowledge(root = ROOT) {
  const base = path.join(root, '02-catalogo');
  if (!fs.existsSync(base)) throw new Error(`No existe ${base}`);
  const files = walk(base);
  const fichas = files.filter((f) => !f.link && path.basename(f.p) === 'metadata.json');
  const l1s = files.filter((f) => f.p.endsWith(L1_SUFFIX));
  const problems = [];
  for (const f of l1s) {
    const rel = path.relative(root, f.p);
    if (f.link) { problems.push({ file: rel, errors: ['enlace simbólico no permitido'] }); continue; }
    const dir = path.dirname(f.p);
    const slug = path.basename(dir);
    const metaPath = path.join(dir, 'metadata.json');
    if (path.basename(f.p) !== `${slug}${L1_SUFFIX}`) { problems.push({ file: rel, errors: [`el nombre debe ser ${slug}${L1_SUFFIX}`] }); continue; }
    if (!fs.existsSync(metaPath)) { problems.push({ file: rel, errors: ['L1 huérfano: no hay metadata.json hermano'] }); continue; }
    let meta = {};
    try { meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')); } catch { /* el validador ATDS informa de metadata ilegible */ }
    const r = validateL1Text(fs.readFileSync(f.p, 'utf8'), { slug, toolId: typeof meta.id === 'string' ? meta.id : undefined, category: typeof meta.categoria_atlas === 'string' ? meta.categoria_atlas : undefined });
    if (!r.ok) problems.push({ file: rel, errors: r.errors });
  }
  return { fichas: fichas.length, withL1: l1s.length, withoutL1: Math.max(0, fichas.length - l1s.length), invalid: problems.length, problems };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    const r = scanKnowledge();
    console.log(`L1: ${r.fichas} fichas · ${r.withL1} con L1 · ${r.withoutL1} sin L1 (válidas) · ${r.invalid} L1 inválidos`);
    for (const p of r.problems) { console.error(`✗ ${p.file}`); for (const e of p.errors) console.error(`    - ${e}`); }
    process.exit(r.invalid ? 1 : 0);
  } catch (e) { console.error(`Error operativo: ${e.message}`); process.exit(2); }
}
