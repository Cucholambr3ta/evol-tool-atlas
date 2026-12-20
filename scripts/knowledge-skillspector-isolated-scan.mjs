#!/usr/bin/env node
/**
 * D018-T05 · Escanea las skills con SkillSpector DENTRO de un aislamiento de red y guarda la evidencia.
 * Solo corre en la máquina del propietario (usa bubblewrap y strace instalados); no instala nada y no usa red.
 *   node scripts/knowledge-skillspector-isolated-scan.mjs [--out <dir>] [--tool <dir>] [--only id1,id2]
 *
 * Por skill escribe en `--out` (por defecto ~/.cache/evol-tool-atlas/knowledge-scan-isolated/), FUERA del repositorio:
 *   <nombre>.json            informe de SkillSpector (lo que lee el importador)
 *   <nombre>.strace          traza de syscalls de red del escaneo (`strace -f -e trace=%network`)
 *   <nombre>.isolation.json  perfil, prueba de control («canario»), resumen de la traza y huella del informe
 * Después: `node scripts/knowledge-skillspector-import.mjs` (lee estos ficheros y decide `egress_verified`).
 */
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CANARY_SOURCE, bwrapArgs, evaluateIsolation, parseNetworkTrace, profileSha256, sha256Text } from './lib/knowledge/isolation-evidence.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const outDir = path.resolve(opt('--out', path.join(os.homedir(), '.cache', 'evol-tool-atlas', 'knowledge-scan-isolated')));
const toolDir = path.resolve(opt('--tool', path.join(os.homedir(), '.local', 'share', 'uv', 'tools', 'skillspector')));
const only = opt('--only', '') ? new Set(opt('--only', '').split(',')) : null;

function skillDirs() {
  const out = new Map();
  const rec = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.isSymbolicLink()) continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) rec(p);
      else if (e.isFile() && e.name === 'SKILL.md' && fs.existsSync(path.join(d, 'metadata.json'))) out.set(JSON.parse(fs.readFileSync(path.join(d, 'metadata.json'), 'utf8')).id, d);
    }
  };
  rec(path.join(ROOT, '02-catalogo'));
  return out;
}

for (const bin of ['bwrap', 'strace']) {
  const r = spawnSync(bin, ['--version'], { encoding: 'utf8' });
  if (r.error) { console.error(`Falta «${bin}» en el sistema: sin él no se puede aislar ni trazar el escaneo.`); process.exit(2); }
}
const cfg = path.join(toolDir, 'pyvenv.cfg');
if (!fs.existsSync(cfg)) { console.error(`No se encontró la instalación de SkillSpector (${toolDir}).`); process.exit(2); }
const home = /^home\s*=\s*(.+)$/m.exec(fs.readFileSync(cfg, 'utf8'))?.[1]?.trim();
if (!home) { console.error('pyvenv.cfg sin «home».'); process.exit(2); }
const pythonDir = path.dirname(path.dirname(home)); // contiene el enlace y su destino
fs.mkdirSync(outDir, { recursive: true });

const run = (skillDir, inner) => spawnSync('bwrap', bwrapArgs({ skill: skillDir, out: outDir, tool: toolDir, python: pythonDir, cwd: ROOT }, inner), {
  encoding: 'utf8', env: { PATH: '/usr/bin:/bin' }, timeout: 15 * 60 * 1000, maxBuffer: 64 * 1024 * 1024,
});

const dirs = [...skillDirs().entries()].filter(([id]) => !only || only.has(id)).sort((a, b) => (a[0] < b[0] ? -1 : 1));
if (dirs.length === 0) { console.error('Ninguna skill seleccionada.'); process.exit(2); }

// 1) Prueba de control dentro del MISMO perfil.
const c = run(dirs[0][1], [path.join(toolDir, 'bin', 'python'), '-c', CANARY_SOURCE]);
let canary = null;
try { canary = JSON.parse(c.stdout.trim().split('\n').pop()); } catch { /* sin canario */ }
if (!canary) { console.error(`El canario no devolvió resultado (exit ${c.status}): ${String(c.stderr).slice(0, 300)}`); process.exit(2); }
console.log(`Canario: ${JSON.stringify(canary)}`);

// 2) Escaneo de cada skill, con traza de syscalls de red.
let failures = 0;
for (const [id, dir] of dirs) {
  const name = path.basename(dir);
  const rel = path.relative(ROOT, dir).split(path.sep).join('/');
  for (const ext of ['json', 'strace', 'isolation.json']) fs.rmSync(path.join(outDir, `${name}.${ext}`), { force: true });
  const r = run(dir, ['strace', '-f', '-qq', '-e', 'trace=%network', '-o', `/out/${name}.strace`, path.join(toolDir, 'bin', 'skillspector'), 'scan', rel, '--no-llm', '--format', 'json', '--output', `/out/${name}.json`]);
  const reportPath = path.join(outDir, `${name}.json`);
  const tracePath = path.join(outDir, `${name}.strace`);
  if (!fs.existsSync(reportPath) || !fs.existsSync(tracePath)) { console.error(`${id}: sin informe o sin traza (exit ${r.status}).`); failures += 1; continue; }
  const reportSha = sha256Text(fs.readFileSync(reportPath, 'utf8'));
  const trace = parseNetworkTrace(fs.readFileSync(tracePath, 'utf8'));
  const evidence = { schema_version: 'evol-tool-atlas/isolation-evidence/1', evol_id: id, profile_sha256: profileSha256(), canary, trace, scan_exit_code: r.status ?? -1, scanned_report_sha256: reportSha };
  const v = evaluateIsolation({ ...evidence, report_sha256: reportSha });
  fs.writeFileSync(path.join(outDir, `${name}.isolation.json`), `${JSON.stringify(evidence, null, 2)}\n`);
  console.log(`${id}: exit ${r.status} · egress_verified=${v.egress_verified} ${v.reasons.join(',')} · connect=${trace.connect_calls} envíos=${trace.send_calls_with_address}`);
  if (v.egress_verified !== true) failures += 1;
}
process.exit(failures ? 1 : 0);
