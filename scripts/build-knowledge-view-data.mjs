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
import { buildDefaultTrustRegistry, evaluateTrust } from './lib/knowledge/trust-registry.mjs';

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
const trust = buildDefaultTrustRegistry(catalog).map((t) => ({ evol_id: t.evol_id, verdict: evaluateTrust(t.record).verdict }));

const data = { schema_version: 'evol-tool-atlas/knowledge-view/1', totals: { records_with_l1: records.length, skills: skills.length, trust_evaluated: trust.filter((t) => t.verdict !== 'NO_EVALUADO').length }, records, skills, trust };
const text = `${JSON.stringify(data, null, 2)}\n`;
if (process.argv.includes('--check')) {
  const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (cur !== text) { console.error('knowledge-view.json desactualizado: ejecuta node scripts/build-knowledge-view-data.mjs'); process.exit(1); }
  console.log('OK · knowledge-view.json al día'); process.exit(0);
}
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, text);
console.log(`knowledge-view.json · ${records.length} registros con L1 · ${skills.length} skills`);
