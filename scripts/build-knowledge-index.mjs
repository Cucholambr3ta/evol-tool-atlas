#!/usr/bin/env node
/**
 * EVOL Tool Atlas — D018-T02 · Genera el índice derivado L2.
 *
 *   node scripts/build-knowledge-index.mjs --out <archivo>   escribe el índice (destino NUEVO o sobrescribible solo si es regular)
 *   node scripts/build-knowledge-index.mjs --check [--out <archivo>]   comprueba determinismo (dos construcciones) y, si hay --out existente, que esté al día
 *
 * Salida: 0 OK, 1 L1 inválido o índice desactualizado/no determinista, 2 error operativo.
 * No modifica fichas ni catalogo.json. No se integra en `build` ni en la PWA.
 */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './lib/atds/paths.mjs';
import { buildKnowledgeIndex } from './lib/knowledge/index-builder.mjs';

const args = process.argv.slice(2);
const check = args.includes('--check');
const oi = args.indexOf('--out');
const out = oi >= 0 ? args[oi + 1] : null;

function fail(code, msg) { console.error(msg); process.exit(code); }

try {
  const a = buildKnowledgeIndex(ROOT);
  if (!a.ok) {
    for (const p of a.problems) { console.error(`✗ ${p.file}`); for (const e of p.errors) console.error(`    - ${e}`); }
    fail(1, 'Índice no generado: hay L1 inválidos.');
  }
  const b = buildKnowledgeIndex(ROOT);
  if (a.text !== b.text) fail(1, 'Índice NO determinista: dos construcciones difieren.');
  if (check) {
    if (out && fs.existsSync(out)) {
      if (fs.lstatSync(out).isSymbolicLink() || !fs.lstatSync(out).isFile()) fail(2, `Destino no regular: ${out}`);
      if (fs.readFileSync(out, 'utf8') !== a.text) fail(1, `Índice desactualizado: ${out}`);
    }
    console.log(`OK · ${a.index.totals.records} registros (${a.index.totals.with_l1} con L1) · determinista`);
    process.exit(0);
  }
  if (!out) fail(2, 'Falta --out <archivo> (o use --check).');
  const abs = path.resolve(out);
  if (fs.existsSync(abs) && (fs.lstatSync(abs).isSymbolicLink() || !fs.lstatSync(abs).isFile())) fail(2, `Destino no regular: ${abs}`);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  const tmp = `${abs}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, a.text, { flag: 'wx' });
  fs.renameSync(tmp, abs);
  console.log(`Escrito ${abs} · ${a.index.totals.records} registros`);
} catch (e) { fail(2, `Error operativo: ${e.message}`); }
