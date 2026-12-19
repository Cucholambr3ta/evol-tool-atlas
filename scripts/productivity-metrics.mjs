#!/usr/bin/env node
/**
 * EVOL Tool Atlas — D018-T07 · Emite el informe de métricas de productividad.
 *   node scripts/productivity-metrics.mjs [--input obs.json] [--out informe.json]
 * Sin --input todas las métricas salen NO_MEDIDO. Salida: 0 OK, 1 observaciones inválidas, 2 error operativo.
 */
import fs from 'node:fs';
import path from 'node:path';
import { emitMetrics, validateObservations } from './lib/knowledge/productivity-metrics.mjs';

const args = process.argv.slice(2);
const arg = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
try {
  const inp = arg('--input');
  const obs = inp ? JSON.parse(fs.readFileSync(inp, 'utf8')) : {};
  const v = validateObservations(obs);
  if (!v.ok) { for (const e of v.errors) console.error(`✗ ${e}`); process.exit(1); }
  const text = JSON.stringify(emitMetrics(obs), null, 1) + '\n';
  const out = arg('--out');
  if (!out) { process.stdout.write(text); process.exit(0); }
  const abs = path.resolve(out);
  if (fs.existsSync(abs)) { console.error(`Destino existente: ${abs} (no se sobrescribe)`); process.exit(2); }
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, text, { flag: 'wx' });
  console.log(`Escrito ${abs}`);
} catch (e) { console.error(`Error operativo: ${e.message}`); process.exit(2); }
