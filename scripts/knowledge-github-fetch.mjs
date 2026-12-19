#!/usr/bin/env node
/**
 * D018-T04 · Recupera la identidad de las herramientas del piloto desde api.github.com (solo GET).
 * Por defecto NO hace red (simulación). `--live` ejecuta las peticiones autorizadas. Fuera del build.
 *   node scripts/knowledge-github-fetch.mjs [--live] [--out <fichero.json>]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PILOT_TOOLS, narrowPolicy, fetchIdentities, proposeL1Fields, ADAPTER_CONTRACT } from './lib/knowledge/github-adapter.mjs';
import { createFileCache, defaultCacheDir } from './lib/knowledge/github-cache.mjs';
import { validateProviderContract } from './lib/knowledge/network-policy.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const live = args.includes('--live');
const outIdx = args.indexOf('--out');
const out = outIdx >= 0 ? args[outIdx + 1] : null;

const contract = validateProviderContract(ADAPTER_CONTRACT);
if (!contract.ok) { console.error(`Contrato inválido: ${contract.errors.join('; ')}`); process.exit(2); }
const base = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'knowledge-network-policy.json'), 'utf8'));
base.schema_version ??= 'evol-tool-atlas/network-policy/1';
const policy = narrowPolicy(base);

const tools = [];
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.isSymbolicLink()) continue; const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name === 'metadata.json' && PILOT_TOOLS.includes(path.basename(d))) tools.push({ evol_id: path.basename(d), upstream: JSON.parse(fs.readFileSync(p, 'utf8')).upstream }); } };
walk(path.join(ROOT, '02-catalogo'));
tools.sort((a, b) => (a.evol_id < b.evol_id ? -1 : 1));

if (!live) {
  console.log(`Simulación (sin red). Con --live se harían como máximo ${tools.filter((t) => /^https:\/\/github\.com\//.test(t.upstream ?? '')).length} peticiones GET a api.github.com.`);
  for (const t of tools) console.log(`- ${t.evol_id}: ${t.upstream}`);
  process.exit(0);
}
const { createHttpsTransport } = await import('./lib/knowledge/github-transport.mjs');
const cache = createFileCache(defaultCacheDir(), ROOT);
const res = await fetchIdentities({ policy, transport: createHttpsTransport({ timeoutMs: ADAPTER_CONTRACT.timeout_ms, maxBytes: ADAPTER_CONTRACT.max_bytes }), tools, cache });
const report = { schema_version: 'evol-tool-atlas/github-identity/1', retrieval_status: res.retrieval_status, requests: res.requests, omitted: res.omitted, results: res.results.map((r) => ({ ...r, l1_proposal: proposeL1Fields(r) })) };
const text = `${JSON.stringify(report, null, 2)}\n`;
if (out) fs.writeFileSync(path.resolve(out), text, { flag: 'wx', mode: 0o644 }); else process.stdout.write(text);
console.error(`Estado: ${res.retrieval_status} · peticiones de red: ${res.requests} · omitidas (fuera de GitHub): ${res.omitted}`);
process.exit(res.retrieval_status === 'COMPLETE' ? 0 : 1);
