#!/usr/bin/env node
/**
 * EVOL Tool Atlas — D018-T05 · Importa informes locales de SkillSpector al registro de confianza.
 *
 * No ejecuta SkillSpector, no usa red y no escribe fuera de `--out`. Solo LEE: los informes JSON (ya generados por el
 * propietario con `skillspector scan <skill> --no-llm --format json`), los ficheros de cada skill y el paquete instalado.
 *   node scripts/knowledge-skillspector-import.mjs [--reports <dir>] [--package <dir>] [--out <fichero>] [--exceptions <fichero>]
 * Si existe el fichero de excepciones FIRMADAS (por defecto `exceptions-skillspector-2026-12-20.json`), se aplican tras importar.
 *   node scripts/knowledge-skillspector-import.mjs --check-artifacts [--file <fichero>]
 * `--check-artifacts` no necesita los informes: comprueba que cada `artifact_sha256` registrado sigue siendo el de la skill actual
 * (si cambió, el registro ya no aplica a ese contenido y hay que volver a escanear).
 */
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROVIDER_ID, applySignedExceptions, directoryDigest, invocationSha256, recordFromSkillspectorReport, sha256Hex } from './lib/knowledge/skillspector-import.mjs';
import { evaluateTrust, validateTrustRecord } from './lib/knowledge/trust-registry.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const DEFAULT_FILE = path.join(ROOT, 'docs', 'knowledge', 'trust', 'skillspector-records.json');
const DEFAULT_EXCEPTIONS = path.join(ROOT, 'docs', 'knowledge', 'trust', 'exceptions-skillspector-2026-12-20.json');
export const SCAN_ARGS = ['scan', '<skill>', '--no-llm', '--format', 'json', '--output', '<informe>'];

function walk(dir, base = dir, acc = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    if (e.isSymbolicLink()) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, base, acc);
    else if (e.isFile()) acc.push({ path: path.relative(base, p).split(path.sep).join('/'), sha256: sha256Hex(fs.readFileSync(p)), abs: p });
  }
  return acc;
}
const dirDigest = (dir) => directoryDigest(walk(dir).map(({ path: p, sha256 }) => ({ path: p, sha256 })));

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

const file = opt('--file', DEFAULT_FILE);
if (args.includes('--check-artifacts')) {
  const doc = JSON.parse(fs.readFileSync(file, 'utf8'));
  const dirs = skillDirs();
  const stale = [];
  for (const { evol_id: id, record } of doc.records) {
    const d = dirs.get(id);
    if (!d || dirDigest(d) !== record.artifact_sha256) stale.push(id);
  }
  if (stale.length) { console.error(`Registros obsoletos (la skill cambió desde el escaneo): ${stale.join(', ')}. Hay que volver a escanear.`); process.exit(1); }
  console.log(`Registros vigentes: ${doc.records.length} skills con el mismo contenido que se escaneó.`);
  process.exit(0);
}

const reportsDir = path.resolve(opt('--reports', path.join(os.homedir(), '.cache', 'evol-tool-atlas', 'knowledge-scan')));
const pkgDir = path.resolve(opt('--package', path.join(os.homedir(), '.local', 'share', 'uv', 'tools', 'skillspector', 'lib', 'python3.13', 'site-packages', 'skillspector')));
const outFile = path.resolve(opt('--out', DEFAULT_FILE));
if (!fs.existsSync(pkgDir)) { console.error('No se encontró el paquete instalado de SkillSpector (--package).'); process.exit(2); }
const rulesetSha256 = directoryDigest(walk(pkgDir).filter((f) => /\.(py|yar|yara)$/.test(f.path)).map(({ path: p, sha256 }) => ({ path: p, sha256 })));
const dirs = skillDirs();
const records = [];
for (const [id, dir] of [...dirs.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
  const rp = path.join(reportsDir, `${path.basename(dir)}.json`);
  if (!fs.existsSync(rp)) { console.error(`Falta el informe de «${id}»: ${rp}`); process.exit(2); }
  const raw = fs.readFileSync(rp);
  const report = JSON.parse(raw.toString('utf8'));
  const version = report?.metadata?.skillspector_version;
  const when = report?.skill?.scanned_at;
  if (typeof when !== 'string' || !/^\d{4}-\d{2}-\d{2}T/.test(when)) { console.error(`«${id}»: sin fecha de escaneo.`); process.exit(2); }
  records.push({
    evol_id: id,
    record: recordFromSkillspectorReport(report, {
      artifactSha256: dirDigest(dir), artifactRevision: sha256Hex(fs.readFileSync(path.join(dir, 'SKILL.md'))), reportSha256: sha256Hex(raw),
      scannerConfigurationSha256: invocationSha256(version, SCAN_ARGS), rulesetSha256, scanDate: when.slice(0, 10),
    }),
  });
}
const excFile = path.resolve(opt('--exceptions', DEFAULT_EXCEPTIONS));
if (fs.existsSync(excFile)) {
  const signed = JSON.parse(fs.readFileSync(excFile, 'utf8'));
  if (signed.status !== 'FIRMADO_POR_PROPIETARIO' || !Array.isArray(signed.exceptions)) { console.error('Fichero de excepciones: se espera status FIRMADO_POR_PROPIETARIO y exceptions[].'); process.exit(2); }
  const known = new Set(records.map((r) => r.evol_id));
  for (const e of signed.exceptions) if (!known.has(e.evol_id)) { console.error(`Excepción para una skill desconocida: ${e.evol_id}`); process.exit(2); }
  for (const r of records) r.record = applySignedExceptions(r.record, signed.exceptions.filter((e) => e.evol_id === r.evol_id));
}
for (const r of records) { const v = validateTrustRecord(r.record); if (!v.ok) { console.error(`«${r.evol_id}» inválido: ${v.errors.join('; ')}`); process.exit(2); } }
const doc = {
  schema_version: 'evol-tool-atlas/trust-records/1', provider: PROVIDER_ID,
  note: 'Resultado de un escáner de terceros sobre el contenido exacto de cada skill (artifact_sha256). NO es una garantía: nunca «SAFE»; sin revisión humana, sin excepciones, sin aislamiento de red verificado. Un cambio en la skill invalida el registro.',
  records,
};
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, `${JSON.stringify(doc, null, 2)}\n`);
const summary = records.map((r) => { const e = evaluateTrust(r.record); return `${r.evol_id}: ${e.verdict}${r.record.suppressed_findings.length ? ` (${r.record.suppressed_findings.length} suprimidos con excepción)` : ''}`; });
console.log(`Registros escritos: ${records.length} en ${path.relative(ROOT, outFile)}\n${summary.join('\n')}`);
