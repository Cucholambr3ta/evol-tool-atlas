/**
 * EVOL Tool Atlas — D018-T06 · Recuperación contextual básica de skills.
 *
 * Preselección por metadatos mínimos y carga del cuerpo bajo demanda. Solo lectura, sin red y sin
 * ejecutar nada. Reutiliza el contenido existente (SKILL.md + metadata.json) y la validación de skill
 * de ATDS; no crea otra fuente. Activar una skill NO concede permiso de ejecución ni de distribución:
 * esos permisos se declaran `NO_AUTORIZADO` y nunca los concede este módulo (K-SKILL).
 * La búsqueda tradicional permanece como respaldo y sus resultados no cambian (Gate G4).
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { checkSkillContent } from '../atds/skill.mjs';

export const SKILL_ENTRY_FIELDS = [
  'evol_id', 'skill_name', 'skill_revision', 'resource_type', 'capability_ids', 'upstream_provider',
  'format_status', 'security_status', 'l3_skill_status', 'distribution_authorization', 'activation_authorization',
];
const STOP = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'y', 'o', 'u', 'a', 'en', 'con', 'por', 'para', 'un', 'una', 'que', 'se', 'sin', 'al', 'su', 'sus', 'como', 'es', 'no', 'si', 'the', 'and', 'or', 'of', 'to']);

export const normalize = (v) => String(v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
export function tokenize(text) {
  return [...new Set(normalize(text).split(/[^a-z0-9]+/).filter((t) => t.length >= 3 && !STOP.has(t)))].sort();
}
const sha = (b) => createHash('sha256').update(b).digest('hex');

function frontmatter(text) {
  const m = /^---\n([\s\S]*?)\n---/.exec(text);
  const out = {};
  if (m) for (const line of m[1].split('\n')) { const kv = /^([a-z_-]+):\s*(.*)$/.exec(line); if (kv) out[kv[1]] = kv[2].trim(); }
  return out;
}
function findSkillDirs(dir, acc = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isSymbolicLink()) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) findSkillDirs(p, acc);
    else if (e.isFile() && e.name === 'SKILL.md' && fs.existsSync(path.join(dir, 'metadata.json'))) acc.push(dir);
  }
  return acc;
}

/**
 * Catálogo de skills con los 11 metadatos mínimos + cabecera (nombre y descripción). No carga el cuerpo.
 * `capability_ids` se DERIVAN del texto declarado (términos normalizados); no son capacidades declaradas.
 */
export function buildSkillCatalog(root) {
  const entries = findSkillDirs(path.join(root, '02-catalogo')).sort().map((dir) => {
    const skillPath = path.join(dir, 'SKILL.md');
    const buf = fs.readFileSync(skillPath);
    const meta = JSON.parse(fs.readFileSync(path.join(dir, 'metadata.json'), 'utf8'));
    const head = frontmatter(buf.toString('utf8'));
    const check = checkSkillContent(skillPath);
    const up = typeof meta.upstream === 'string' ? meta.upstream : '';
    let host = null; try { host = new URL(up).hostname; } catch { /* sin URL */ }
    const description = head.description ?? '';
    return {
      evol_id: meta.id,
      skill_name: head.name ?? null,
      skill_revision: sha(buf),
      resource_type: typeof meta.tipo === 'string' ? meta.tipo : null,
      capability_ids: tokenize(`${description} ${meta.tipo ?? ''}`),
      upstream_provider: host === 'github.com' ? 'github' : null,
      format_status: head.name && head.description ? 'FRONTMATTER_VALIDO' : 'FRONTMATTER_INCOMPLETO',
      security_status: 'NO_EVALUADO',
      l3_skill_status: check.valid ? 'CONTENIDO_VALIDO' : 'CONTENIDO_CON_HALLAZGOS',
      distribution_authorization: 'NO_AUTORIZADO',
      activation_authorization: 'NO_AUTORIZADO',
      header: { name: head.name ?? null, description },
      ref: path.relative(root, skillPath).split(path.sep).join('/'),
    };
  });
  return entries.sort((a, b) => (a.evol_id < b.evol_id ? -1 : a.evol_id > b.evol_id ? 1 : 0));
}

/**
 * Preselección explicable. intent = { terms: string[], resource_type?: string }.
 * Puntuación: +3 término en el nombre, +2 en capability_ids, +1 en la descripción; +2 si coincide el tipo (el tipo solo no basta si hay términos).
 * El orden es determinista (puntuación desc, evol_id asc).
 */
export function preselect(catalog, intent, { limit = 5 } = {}) {
  const terms = [...new Set((intent?.terms ?? []).flatMap(tokenize))];
  const rt = intent?.resource_type ? normalize(intent.resource_type) : null;
  const ranked = [];
  for (const e of catalog) {
    const name = new Set(tokenize(e.skill_name));
    const desc = new Set(tokenize(e.header.description));
    const caps = new Set(e.capability_ids);
    let score = 0; let termHits = 0; const why = [];
    for (const t of terms) {
      if (name.has(t)) { score += 3; termHits += 1; why.push(`nombre:${t}`); }
      if (caps.has(t)) { score += 2; termHits += 1; why.push(`capacidad:${t}`); }
      if (desc.has(t)) { score += 1; termHits += 1; why.push(`descripción:${t}`); }
    }
    if (rt && normalize(e.resource_type).includes(rt)) { score += 2; why.push(`tipo:${rt}`); }
    if (terms.length > 0 && termHits === 0) continue; // con términos declarados, el tipo por sí solo no basta
    if (score > 0) ranked.push({ evol_id: e.evol_id, skill_name: e.skill_name, score, why, state: 'PRESELECCIONADA' });
  }
  ranked.sort((a, b) => b.score - a.score || (a.evol_id < b.evol_id ? -1 : 1));
  return ranked.slice(0, limit);
}

/** Búsqueda tradicional (respaldo): coincidencia de todos los términos como subcadena en id, nombre y descripción. */
export function traditionalSkillSearch(catalog, query) {
  const tokens = normalize(query).split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];
  return catalog
    .filter((e) => { const hay = normalize(`${e.evol_id} ${e.skill_name} ${e.header.description}`); return tokens.every((t) => hay.includes(t)); })
    .map((e) => ({ evol_id: e.evol_id, skill_name: e.skill_name, state: 'COINCIDENCIA_TRADICIONAL' }))
    .sort((a, b) => (a.evol_id < b.evol_id ? -1 : 1));
}

/** Recuperación: preselección y, si queda vacía, respaldo tradicional con la misma consulta textual. */
export function retrieveSkills(catalog, intent, { limit = 5 } = {}) {
  const pre = preselect(catalog, intent, { limit });
  if (pre.length > 0) return { source: 'PRESELECCION', results: pre };
  return { source: 'RESPALDO_TRADICIONAL', results: traditionalSkillSearch(catalog, (intent?.terms ?? []).join(' ')).slice(0, limit) };
}

/** Carga bajo demanda del cuerpo: solo para una skill que superó la preselección y con contención en la raíz. */
export function loadSkillBody(root, entry) {
  const abs = path.resolve(root, entry.ref);
  const rel = path.relative(path.resolve(root), abs);
  if (rel.startsWith('..') || path.isAbsolute(rel) || fs.lstatSync(abs).isSymbolicLink()) throw new Error('Ruta fuera de la raíz o enlace simbólico');
  // También se rechazan enlaces simbólicos intermedios: la ruta real debe seguir dentro de la raíz real.
  const real = path.relative(fs.realpathSync(root), fs.realpathSync(abs));
  if (real.startsWith('..') || path.isAbsolute(real)) throw new Error('Ruta fuera de la raíz o enlace simbólico');
  return fs.readFileSync(abs, 'utf8');
}

/** Marca de activación: NO concede permiso de ejecución ni de distribución. */
export function markActivated(entry) {
  return { evol_id: entry.evol_id, activated: true, execution_permission: 'NO_CONCEDIDO', distribution_permission: entry.distribution_authorization === 'AUTORIZADO' ? 'DECLARADO' : 'NO_CONCEDIDO' };
}
