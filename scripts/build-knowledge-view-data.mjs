#!/usr/bin/env node
/**
 * D018-T09 · Genera src/data/knowledge-view.json para las vistas de conocimiento de la PWA.
 * Derivado y determinista (sin reloj ni red): L1 existentes + catálogo de skills + registro de confianza por defecto.
 *   node scripts/build-knowledge-view-data.mjs [--check]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSkillCatalog } from './lib/knowledge/skill-retrieval.mjs';
import { directoryDigest, sha256Hex } from './lib/knowledge/skillspector-import.mjs';
import { buildDefaultTrustRegistry, evaluateTrust, missingAccreditation } from './lib/knowledge/trust-registry.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'src', 'data', 'knowledge-view.json');
const IDENTITY = { CONFIRMED: 'CONFIRMADA', PROPOSED: 'PROPUESTA', REJECTED: 'RECHAZADA' };

const records = [];
const walk = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (e.isSymbolicLink()) continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.isFile() && e.name.endsWith('.knowledge.json')) {
      const l1 = JSON.parse(fs.readFileSync(p, 'utf8'));
      const meta = JSON.parse(fs.readFileSync(path.join(d, 'metadata.json'), 'utf8'));
      records.push({
        id: l1.identity.evol_id, name: String(meta.nombre ?? l1.identity.evol_id), provider: l1.identity.upstream_provider,
        persistent_id: l1.identity.upstream_persistent_id, upstream_url: l1.identity.upstream_url,
        identity_status: IDENTITY[l1.identity.identity_status] ?? 'DESCONOCIDA', documented_version: l1.versions.documented_version,
        tested_version: l1.versions.tested_version, license_declared: l1.versions.license_declared, license_verified: l1.versions.license_verified,
      });
    }
  }
};
walk(path.join(ROOT, '02-catalogo'));
records.sort((a, b) => (a.id < b.id ? -1 : 1));

const catalog = buildSkillCatalog(ROOT);
const skills = catalog.map((s) => ({ evol_id: s.evol_id, name: s.skill_name, description: s.header.description, capabilities: s.capability_ids }));
// Registros de escaneo reales (T05). Un registro solo vale para el contenido exacto que se escaneó: si la skill cambió desde
// entonces, la vista no lo usa (NO_EVALUADO) y lo marca como obsoleto.
const SEV = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
const maxSev = (fs_) => (fs_.length ? SEV[Math.max(...fs_.map((f) => SEV.indexOf(f.severity)))] ?? null : null);
const walkFiles = (dir, base = dir, acc = []) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    if (e.isSymbolicLink()) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walkFiles(p, base, acc);
    else if (e.isFile()) acc.push({ path: path.relative(base, p).split(path.sep).join('/'), sha256: sha256Hex(fs.readFileSync(p)) });
  }
  return acc;
};
const RECORDS_FILE = path.join(ROOT, 'docs', 'knowledge', 'trust', 'skillspector-records.json');
const scanned = new Map(fs.existsSync(RECORDS_FILE) ? JSON.parse(fs.readFileSync(RECORDS_FILE, 'utf8')).records.map((r) => [r.evol_id, r.record]) : []);
const dirOf = new Map(catalog.map((c) => [c.evol_id, path.dirname(path.join(ROOT, c.ref))]));
const trust = buildDefaultTrustRegistry(catalog).map((t) => {
  const rec = scanned.get(t.evol_id);
  if (!rec) return { evol_id: t.evol_id, verdict: evaluateTrust(t.record).verdict, stale: false, scan: null };
  if (directoryDigest(walkFiles(dirOf.get(t.evol_id))) !== rec.artifact_sha256) return { evol_id: t.evol_id, verdict: 'NO_EVALUADO', stale: true, scan: null };
  const ev = evaluateTrust(rec);
  return {
    evol_id: t.evol_id, verdict: ev.verdict, stale: false,
    scan: {
      provider: rec.provider, version: rec.scanner_version, date: rec.scan_date, artifact_sha256: rec.artifact_sha256,
      files_reviewed: rec.coverage.reviewed.length, files_not_reviewed: rec.coverage.not_reviewed.length, complete: rec.complete,
      score_informative: rec.score.value, active_findings: rec.active_findings.length, active_max_severity: maxSev(rec.active_findings),
      suppressed_findings: rec.suppressed_findings.length, suppressed_max_severity: maxSev(rec.suppressed_findings), exceptions: rec.exceptions.length,
      manual_review: rec.manual_review_status, license_review: rec.license_review_status, egress_verified: rec.egress_verified,
      warnings: ev.warnings, missing_accreditation: missingAccreditation(rec),
    },
  };
});

const data = { schema_version: 'evol-tool-atlas/knowledge-view/1', totals: { records_with_l1: records.length, skills: skills.length, trust_evaluated: trust.filter((t) => t.verdict !== 'NO_EVALUADO').length,
    trust_with_active_findings: trust.filter((t) => (t.scan?.active_findings ?? 0) > 0).length, trust_suppressed_findings: trust.reduce((n, t) => n + (t.scan?.suppressed_findings ?? 0), 0),
    trust_stale: trust.filter((t) => t.stale).length, trust_egress_verified: trust.filter((t) => t.scan?.egress_verified === true).length }, records, skills, trust };
const text = `${JSON.stringify(data, null, 2)}\n`;
if (process.argv.includes('--check')) {
  const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (cur !== text) { console.error('knowledge-view.json desactualizado: ejecuta node scripts/build-knowledge-view-data.mjs'); process.exit(1); }
  console.log('OK · knowledge-view.json al día'); process.exit(0);
}
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, text);
console.log(`knowledge-view.json · ${records.length} registros con L1 · ${skills.length} skills`);
