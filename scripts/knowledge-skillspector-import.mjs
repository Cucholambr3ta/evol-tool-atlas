#!/usr/bin/env node
/**
 * EVOL Tool Atlas — D018-T05 · Importa informes locales de SkillSpector al registro de confianza.
 *
 * No ejecuta SkillSpector, no usa red y no escribe fuera de `--out`. Solo LEE: los informes JSON (ya generados por el
 * propietario con `skillspector scan <skill> --no-llm --format json`), los ficheros de cada skill y el paquete instalado.
 *   node scripts/knowledge-skillspector-import.mjs [--reports <dir>] [--package <dir>] [--out <fichero>] [--exceptions <fichero>]
 * Si existe el fichero de excepciones FIRMADAS (por defecto `exceptions-skillspector-2026-12-20.json`), se aplican tras importar.
 * Una excepción firmada sobre otro contenido (la skill cambió) no se aplica y se avisa: sus hallazgos quedan activos hasta firmar de nuevo.
 * Si existe el de revisiones FIRMADAS (`--reviews`, por defecto `reviews-skillspector-2026-12-20.json`, con status FIRMADO_POR_PROPIETARIO),
 * se aplican las revisiones humana y de licencia; una revisión de contenido que ya cambió no se aplica y se avisa.
 *   node scripts/knowledge-skillspector-import.mjs --check-artifacts [--file <fichero>]
 * `--check-artifacts` no necesita los informes: comprueba que cada `artifact_sha256` registrado sigue siendo el de la skill actual
 * (si cambió, el registro ya no aplica a ese contenido y hay que volver a escanear).
 */
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PROVIDER_ID, applySignedExceptions, applySignedReviews, directoryDigest, invocationSha256, recordFromSkillspectorReport, sha256Hex } from './lib/knowledge/skillspector-import.mjs';
import { CANARY_SOURCE, bwrapArgs, evaluateIsolation, PATH_MARKERS, profileSha256, sha256Text } from './lib/knowledge/isolation-evidence.mjs';
import { evaluateTrust, validateTrustRecord } from './lib/knowledge/trust-registry.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const DEFAULT_FILE = path.join(ROOT, 'docs', 'knowledge', 'trust', 'skillspector-records.json');
const DEFAULT_ISOLATION = path.join(ROOT, 'docs', 'knowledge', 'trust', 'isolation-skillspector-2026-12-20.json');
const DEFAULT_REVIEWS = path.join(ROOT, 'docs', 'knowledge', 'trust', 'reviews-skillspector-2026-12-20.json');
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

const reportsDir = path.resolve(opt('--reports', path.join(os.homedir(), '.cache', 'evol-tool-atlas', 'knowledge-scan-isolated')));
const pkgDir = path.resolve(opt('--package', path.join(os.homedir(), '.local', 'share', 'uv', 'tools', 'skillspector', 'lib', 'python3.13', 'site-packages', 'skillspector')));
const outFile = path.resolve(opt('--out', DEFAULT_FILE));
if (!fs.existsSync(pkgDir)) { console.error('No se encontró el paquete instalado de SkillSpector (--package).'); process.exit(2); }
const rulesetSha256 = directoryDigest(walk(pkgDir).filter((f) => /\.(py|yar|yara)$/.test(f.path)).map(({ path: p, sha256 }) => ({ path: p, sha256 })));
const dirs = skillDirs();
const records = [];
const isolations = [];
for (const [id, dir] of [...dirs.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
  const rp = path.join(reportsDir, `${path.basename(dir)}.json`);
  if (!fs.existsSync(rp)) { console.error(`Falta el informe de «${id}»: ${rp}`); process.exit(2); }
  const raw = fs.readFileSync(rp);
  const report = JSON.parse(raw.toString('utf8'));
  const version = report?.metadata?.skillspector_version;
  const when = report?.skill?.scanned_at;
  if (typeof when !== 'string' || !/^\d{4}-\d{2}-\d{2}T/.test(when)) { console.error(`«${id}»: sin fecha de escaneo.`); process.exit(2); }
  // Aislamiento de red: solo cuenta si el escaneo se hizo con `knowledge-skillspector-isolated-scan.mjs` y la evidencia lo demuestra.
  const isoPath = path.join(reportsDir, `${path.basename(dir)}.isolation.json`);
  const iso = fs.existsSync(isoPath) ? JSON.parse(fs.readFileSync(isoPath, 'utf8')) : null;
  const isolation = iso ? evaluateIsolation({ ...iso, report_sha256: sha256Hex(raw) }) : { egress_verified: null, reasons: ['SIN_EVIDENCIA_DE_AISLAMIENTO'] };
  isolations.push({ evol_id: id, iso, verdict: isolation });
  records.push({
    evol_id: id,
    record: recordFromSkillspectorReport(report, {
      artifactSha256: dirDigest(dir), artifactRevision: sha256Hex(fs.readFileSync(path.join(dir, 'SKILL.md'))), reportSha256: sha256Hex(raw),
      scannerConfigurationSha256: invocationSha256(version, SCAN_ARGS), rulesetSha256, scanDate: when.slice(0, 10),
    }),
  });
}
for (const r of records) r.record = { ...r.record, egress_verified: isolations.find((x) => x.evol_id === r.evol_id).verdict.egress_verified };
const staleExceptions = [];
const excFile = path.resolve(opt('--exceptions', DEFAULT_EXCEPTIONS));
if (fs.existsSync(excFile)) {
  const signed = JSON.parse(fs.readFileSync(excFile, 'utf8'));
  if (signed.status !== 'FIRMADO_POR_PROPIETARIO' || !Array.isArray(signed.exceptions)) { console.error('Fichero de excepciones: se espera status FIRMADO_POR_PROPIETARIO y exceptions[].'); process.exit(2); }
  const known = new Set(records.map((r) => r.evol_id));
  for (const e of signed.exceptions) if (!known.has(e.evol_id)) { console.error(`Excepción para una skill desconocida: ${e.evol_id}`); process.exit(2); }
  // Una excepción vale solo para el contenido exacto: las firmadas sobre otro `artifact_sha256` (la skill cambió) NO se aplican y se
  // avisa; los hallazgos quedan activos hasta que el propietario firme de nuevo sobre el contenido actual. Se conservan como historial.
  for (const r of records) {
    const mine = signed.exceptions.filter((e) => e.evol_id === r.evol_id);
    const current = mine.filter((e) => e.artifact_sha256 === r.record.artifact_sha256);
    if (mine.length > 0 && current.length === 0) staleExceptions.push(`${r.evol_id} (${mine.length})`);
    r.record = applySignedExceptions(r.record, current);
  }
}
const reviewsFile = path.resolve(opt('--reviews', DEFAULT_REVIEWS));
const staleReviews = [];
if (fs.existsSync(reviewsFile)) {
  const signed = JSON.parse(fs.readFileSync(reviewsFile, 'utf8'));
  if (signed.status !== 'FIRMADO_POR_PROPIETARIO' || !Array.isArray(signed.reviews)) { console.error('Fichero de revisiones: se espera status FIRMADO_POR_PROPIETARIO y reviews[].'); process.exit(2); }
  const known = new Set(records.map((r) => r.evol_id));
  for (const e of signed.reviews) if (!known.has(e.evol_id)) { console.error(`Revisión para una skill desconocida: ${e.evol_id}`); process.exit(2); }
  for (const r of records) {
    // Una renovación se añade al fichero y las firmas antiguas se conservan como historial:
    // vale la que coincide con el contenido actual; si ninguna coincide, la última (se avisa como obsoleta).
    const mine = signed.reviews.filter((e) => e.evol_id === r.evol_id);
    const entry = mine.find((e) => e.artifact_sha256 === r.record.artifact_sha256) ?? mine[mine.length - 1];
    if (!entry) continue;
    const applied = applySignedReviews(r.record, entry);
    r.record = applied.record;
    for (const k of applied.stale) staleReviews.push(`${r.evol_id}.${k}`);
  }
}
for (const r of records) { const v = validateTrustRecord(r.record); if (!v.ok) { console.error(`«${r.evol_id}» inválido: ${v.errors.join('; ')}`); process.exit(2); } }
const doc = {
  schema_version: 'evol-tool-atlas/trust-records/1', provider: PROVIDER_ID,
  note: 'Resultado de un escáner de terceros sobre el contenido exacto de cada skill (artifact_sha256). NO es una garantía: nunca «SAFE»; sin revisión humana ni de licencia. El aislamiento de red solo se da por verificado cuando el escaneo se hizo con isolated-scan y su evidencia lo demuestra. Un cambio en la skill invalida el registro.',
  records,
};
const isoFile = path.resolve(opt('--isolation-out', DEFAULT_ISOLATION));
const withEvidence = isolations.filter((x) => x.iso);
if (withEvidence.length > 0) {
  const canaries = new Set(withEvidence.map((x) => JSON.stringify(x.iso.canary)));
  if (canaries.size !== 1) { console.error('Los canarios de las skills no coinciden: no se puede resumir el aislamiento.'); process.exit(2); }
  const isoDoc = {
    schema_version: 'evol-tool-atlas/isolation-evidence-summary/1',
    meaning: 'Solo dice que el PROCESO DE ESCANEO corrió sin salida posible a la red (espacio de nombres de red propio con solo «lo», sin los sockets del anfitrión) y sin intentar conectarse. No dice nada sobre el comportamiento de la skill.',
    isolation: { tool: 'bubblewrap', arguments_template: bwrapArgs(PATH_MARKERS, ['<comando>']), profile_sha256: profileSha256() },
    trace: { tool: 'strace', arguments: ['-f', '-qq', '-e', 'trace=%network'] },
    canary: { program_sha256: sha256Text(CANARY_SOURCE), result: withEvidence[0].iso.canary },
    limits: [
      'No es una máquina virtual: depende del núcleo y de bubblewrap, que se asumen correctos.',
      'El canario prueba DNS, TCP IPv4/IPv6 externo, TCP al loopback del anfitrión y los sockets unix habituales del anfitrión; no es una prueba exhaustiva de todos los canales.',
      'Cubre solo el proceso de escaneo de este contenido; si la skill cambia, hay que escanear de nuevo.',
    ],
    scans: isolations.map((x) => ({
      evol_id: x.evol_id, egress_verified: x.verdict.egress_verified, reasons: x.verdict.reasons,
      report_sha256: x.iso?.scanned_report_sha256 ?? null, scan_exit_code: x.iso?.scan_exit_code ?? null, trace: x.iso?.trace ?? null,
    })),
  };
  fs.writeFileSync(isoFile, `${JSON.stringify(isoDoc, null, 2)}\n`);
}
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, `${JSON.stringify(doc, null, 2)}\n`);
const summary = records.map((r) => { const e = evaluateTrust(r.record); return `${r.evol_id}: ${e.verdict}${r.record.suppressed_findings.length ? ` (${r.record.suppressed_findings.length} suprimidos con excepción)` : ''}`; });
if (staleExceptions.length) console.warn(`AVISO: excepciones firmadas sobre contenido que ya cambió, NO aplicadas (sus hallazgos quedan activos hasta firmar de nuevo): ${staleExceptions.join(', ')}`);
if (staleReviews.length) console.warn(`AVISO: revisiones de contenido que ya cambió, NO aplicadas (siguen como estaban): ${staleReviews.join(', ')}`);
console.log(`Registros escritos: ${records.length} en ${path.relative(ROOT, outFile)} · aislamiento de red verificado en ${records.filter((r) => r.record.egress_verified === true).length} · revisión humana REVISADO en ${records.filter((r) => r.record.manual_review_status === 'REVISADO').length} · de licencia REVISADO en ${records.filter((r) => r.record.license_review_status === 'REVISADO').length}\n${summary.join('\n')}`);
