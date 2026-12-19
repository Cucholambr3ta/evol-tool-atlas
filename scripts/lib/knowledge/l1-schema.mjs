/**
 * EVOL Tool Atlas — D018-T01 · Esquema L1 de la capa de conocimiento y validador.
 *
 * L1 = `<slug>.knowledge.json`, fichero hermano, OPCIONAL y ADITIVO de cada expediente.
 * Cubre los contratos K-IDENTITY y K-VERSION (KE-01). Una ficha sin L1 sigue siendo
 * válida. No se leen redes ni se ejecutan herramientas: validación puramente local.
 */

export const L1_SCHEMA_ID = 'evol-tool-atlas/knowledge/1';
export const L1_SUFFIX = '.knowledge.json';
export const L1_MAX_BYTES = 262144;

export const IDENTITY_STATUS = ['PROPOSED', 'CONFIRMED', 'DISPUTED', 'REJECTED'];
export const EXCLUSION_STATUS = ['NONE', 'EXCLUDED_HISTORICAL', 'REINSTATED', 'UNKNOWN'];
export const RELEASE_CHANNELS = ['stable', 'beta', 'nightly', 'rolling', 'unknown'];
export const DEPENDENCY_SCOPES = ['build', 'runtime', 'test', 'optional'];

export const IDENTITY_FIELDS = [
  'evol_id', 'canonical_slug', 'canonical_category', 'resource_type', 'operational_profile',
  'upstream_provider', 'upstream_persistent_id', 'upstream_url', 'aliases',
  'origin_evidence_ids', 'identity_status', 'historical_exclusion_status',
];
export const VERSION_FIELDS = [
  'upstream_revision', 'upstream_version', 'release_channel', 'package_ecosystem', 'package_name',
  'purl', 'package_version_original', 'distribution', 'distribution_suite', 'architecture',
  'dependencies_by_scope', 'documented_version', 'tested_version', 'license_declared',
  'license_verified', 'evidence_ids',
];
const TOP_FIELDS = ['schema_version', 'identity', 'versions'];
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const PLACEHOLDERS = new Set(['', 'unknown', 'n/a', 'na', 'none', 'null', 'tbd', 'todo', 'x', '?']);

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isStr = (v) => typeof v === 'string';
const isNonEmptyStr = (v) => isStr(v) && v.trim() !== '' && v === v.trim();

function hasForbiddenKey(value, depth = 0) {
  if (depth > 8) return true;
  if (Array.isArray(value)) return value.some((v) => hasForbiddenKey(v, depth + 1));
  if (isObj(value)) {
    return Object.keys(value).some((k) => FORBIDDEN_KEYS.has(k)) || Object.values(value).some((v) => hasForbiddenKey(v, depth + 1));
  }
  return false;
}

/** Cadena opcional: null (desconocido) o texto real; los marcadores de posición se rechazan. */
function nullableText(obj, key, errors, path) {
  const v = obj[key];
  if (v === null) return;
  if (!isStr(v)) { errors.push(`${path}.${key}: debe ser texto o null`); return; }
  if (PLACEHOLDERS.has(v.trim().toLowerCase())) errors.push(`${path}.${key}: valor desconocido debe ser null, no «${v}»`);
  else if (v !== v.trim()) errors.push(`${path}.${key}: sin espacios sobrantes`);
}

function stringList(obj, key, errors, path, { required = false } = {}) {
  const v = obj[key];
  if (!Array.isArray(v)) { errors.push(`${path}.${key}: debe ser una lista`); return; }
  if (required && v.length === 0) errors.push(`${path}.${key}: no puede estar vacía`);
  const seen = new Set();
  for (const item of v) {
    if (!isNonEmptyStr(item)) errors.push(`${path}.${key}: elementos de texto no vacíos`);
    else if (seen.has(item)) errors.push(`${path}.${key}: elemento duplicado «${item}»`);
    else seen.add(item);
  }
}

function exactKeys(obj, allowed, errors, path) {
  for (const k of Object.keys(obj)) if (!allowed.includes(k)) errors.push(`${path}: campo no permitido «${k}»`);
  for (const k of allowed) if (!(k in obj)) errors.push(`${path}: falta el campo «${k}»`);
}

function checkUrl(value, errors, path) {
  if (value === null) return;
  let u;
  try { u = new URL(value); } catch { errors.push(`${path}: URL inválida`); return; }
  if (u.protocol !== 'https:') errors.push(`${path}: solo https`);
  if (u.username || u.password) errors.push(`${path}: sin credenciales en la URL`);
  if (u.search || u.hash) errors.push(`${path}: sin query ni fragmento`);
}

/**
 * Valida un objeto L1. `ctx` liga el L1 con su expediente:
 * { slug, category?, toolId? } (slug = nombre del directorio; toolId = metadata.id).
 * @returns {{ ok: boolean, errors: string[] }}
 */
export function validateL1(data, ctx = {}) {
  const errors = [];
  if (!isObj(data)) return { ok: false, errors: ['raíz: debe ser un objeto'] };
  if (hasForbiddenKey(data)) return { ok: false, errors: ['raíz: claves prohibidas o anidación excesiva'] };
  exactKeys(data, TOP_FIELDS, errors, 'raíz');
  if (data.schema_version !== L1_SCHEMA_ID) errors.push(`schema_version: debe ser «${L1_SCHEMA_ID}»`);

  const id = data.identity;
  if (!isObj(id)) errors.push('identity: debe ser un objeto');
  else {
    exactKeys(id, IDENTITY_FIELDS, errors, 'identity');
    for (const k of ['evol_id', 'canonical_slug', 'canonical_category', 'resource_type']) {
      if (!isNonEmptyStr(id[k])) errors.push(`identity.${k}: texto obligatorio`);
    }
    if (isNonEmptyStr(id.evol_id) && !/^[a-z0-9][a-z0-9._-]*$/.test(id.evol_id)) errors.push('identity.evol_id: formato [a-z0-9._-]');
    if (ctx.slug && id.evol_id !== ctx.slug) errors.push(`identity.evol_id: debe coincidir con el expediente «${ctx.slug}» (el ID es inmutable)`);
    if (ctx.slug && id.canonical_slug !== ctx.slug) errors.push(`identity.canonical_slug: debe coincidir con «${ctx.slug}»`);
    if (ctx.toolId && id.evol_id !== ctx.toolId) errors.push(`identity.evol_id: debe coincidir con metadata.id «${ctx.toolId}»`);
    if (ctx.category && id.canonical_category !== ctx.category) errors.push(`identity.canonical_category: debe coincidir con «${ctx.category}»`);
    for (const k of ['operational_profile', 'upstream_provider', 'upstream_persistent_id']) nullableText(id, k, errors, 'identity');
    checkUrl(id.upstream_url, errors, 'identity.upstream_url');
    stringList(id, 'aliases', errors, 'identity');
    stringList(id, 'origin_evidence_ids', errors, 'identity');
    if (!IDENTITY_STATUS.includes(id.identity_status)) errors.push(`identity.identity_status: uno de ${IDENTITY_STATUS.join(', ')}`);
    if (!EXCLUSION_STATUS.includes(id.historical_exclusion_status)) errors.push(`identity.historical_exclusion_status: uno de ${EXCLUSION_STATUS.join(', ')}`);
    // Identidad: el nombre parecido no acredita; CONFIRMED exige clave persistente y evidencia.
    if (id.identity_status === 'CONFIRMED') {
      if (id.upstream_persistent_id === null || id.upstream_persistent_id === undefined) errors.push('identity: CONFIRMED exige upstream_persistent_id');
      if (!Array.isArray(id.origin_evidence_ids) || id.origin_evidence_ids.length === 0) errors.push('identity: CONFIRMED exige origin_evidence_ids');
    }
    if (isStr(id.upstream_provider) && (id.upstream_persistent_id === null)) {
      if (id.identity_status === 'CONFIRMED') errors.push('identity: proveedor externo sin clave persistente no puede ser CONFIRMED');
    }
  }

  const v = data.versions;
  if (!isObj(v)) errors.push('versions: debe ser un objeto');
  else {
    exactKeys(v, VERSION_FIELDS, errors, 'versions');
    for (const k of ['upstream_revision', 'upstream_version', 'package_ecosystem', 'package_name', 'package_version_original', 'distribution', 'distribution_suite', 'architecture', 'documented_version', 'tested_version', 'license_declared', 'license_verified']) nullableText(v, k, errors, 'versions');
    if (!RELEASE_CHANNELS.includes(v.release_channel)) errors.push(`versions.release_channel: uno de ${RELEASE_CHANNELS.join(', ')}`);
    if (v.purl !== null) {
      if (!isStr(v.purl) || !/^pkg:[a-z0-9.+-]+\/[^\s?#]+(@[^\s?#]+)?$/.test(v.purl)) errors.push('versions.purl: formato pkg:<tipo>/<nombre>[@versión] o null (no se inventa)');
      else if (v.package_name === null) errors.push('versions.purl: exige package_name');
    }
    if (!isObj(v.dependencies_by_scope)) errors.push('versions.dependencies_by_scope: debe ser un objeto');
    else {
      for (const scope of Object.keys(v.dependencies_by_scope)) {
        if (!DEPENDENCY_SCOPES.includes(scope)) errors.push(`versions.dependencies_by_scope: ámbito no permitido «${scope}»`);
        else stringList(v.dependencies_by_scope, scope, errors, 'versions.dependencies_by_scope');
      }
    }
    stringList(v, 'evidence_ids', errors, 'versions');
    // Una versión probada o verificada requiere evidencia.
    const claimsVersion = [v.tested_version, v.license_verified].some((x) => x !== null && x !== undefined);
    if (claimsVersion && Array.isArray(v.evidence_ids) && v.evidence_ids.length === 0) errors.push('versions: tested_version/license_verified exigen evidence_ids');
  }
  return { ok: errors.length === 0, errors };
}

/** Parsea y valida el texto de un L1 con límite de tamaño. */
export function validateL1Text(text, ctx = {}) {
  if (Buffer.byteLength(text, 'utf8') > L1_MAX_BYTES) return { ok: false, errors: [`tamaño > ${L1_MAX_BYTES} bytes`] };
  let data;
  try { data = JSON.parse(text); } catch (e) { return { ok: false, errors: [`JSON inválido: ${e.message}`] }; }
  return validateL1(data, ctx);
}
