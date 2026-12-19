/**
 * EVOL Tool Atlas — D018-T03 · Política de red por proveedor, host, ruta, método y finalidad,
 * y contrato de adaptador de proveedor (K-PROVIDER).
 *
 * Este módulo NO realiza red: no importa http, https, net, dns ni usa fetch. Decide si una petición
 * sería admisible ANTES de abrir cualquier socket (rechazo SSRF) y solo delega en un `transport`
 * inyectado si la política está autorizada (por defecto no lo está). No existe transporte real
 * (D018-T04 no está autorizado).
 */

export const POLICY_SCHEMA_ID = 'evol-tool-atlas/network-policy/1';
const ALLOWED_METHODS = ['GET', 'HEAD'];
const MAX_URL_LENGTH = 2048;

export const PROVIDER_FIELDS = [
  'provider_id', 'provider_version', 'supported_claim_types', 'allowed_hosts', 'allowed_routes', 'allowed_methods',
  'input_schema_version', 'response_schema_version', 'timeout_ms', 'max_bytes', 'max_requests', 'max_concurrency',
  'cache_policy', 'privacy_policy', 'normalized_records', 'retrieval_status',
];
export const CACHE_POLICIES = ['NONE', 'BOUNDED_EXTERNAL'];
export const PRIVACY_POLICIES = ['NO_CREDENTIALS_PERSISTED', 'NO_USER_DATA'];
export const RETRIEVAL_STATUS = ['NOT_EXECUTED', 'PARTIAL', 'COMPLETE', 'FAILED'];

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const HOST_RE = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const BLOCKED_SUFFIXES = ['.local', '.localhost', '.internal', '.lan', '.home', '.corp', '.intranet', '.arpa'];

/** ¿El host es una IP literal (v4 en cualquier notación, v6) o un nombre interno? */
export function isUnsafeHost(host) {
  const h = String(host).toLowerCase();
  if (h === 'localhost' || h.includes(':') || h.startsWith('[')) return true;
  if (/^[0-9.]+$/.test(h) || /^0x[0-9a-f]+$/i.test(h) || /^[0-9]+$/.test(h)) return true;
  if (/(^|\.)(0x[0-9a-f]+|0[0-7]+)(\.|$)/i.test(h) && !/[g-z]/.test(h)) return true;
  if (!h.includes('.')) return true;
  return BLOCKED_SUFFIXES.some((s) => h.endsWith(s));
}

/** IPv4 dotted → 4 octetos, o null si no es una IPv4 válida. */
function parseIPv4(s) {
  const m = s.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return null;
  const o = m.slice(1).map(Number);
  return o.every((n) => n <= 255) ? o : null;
}

function forbiddenIPv4([a, b]) {
  return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19)) || a >= 224;
}

/** IPv6 → 8 grupos de 16 bits (con `::` y IPv4 incrustada), o null si no es válida. Rechaza zona (%) y corchetes. */
function parseIPv6(s) {
  if (!/^[0-9a-f:.]+$/.test(s) || (s.match(/::/g) ?? []).length > 1) return null;
  let tail4 = null;
  let str = s;
  const lastColon = str.lastIndexOf(':');
  if (str.slice(lastColon + 1).includes('.')) {
    tail4 = parseIPv4(str.slice(lastColon + 1));
    if (!tail4) return null;
    str = `${str.slice(0, lastColon + 1)}${((tail4[0] << 8) | tail4[1]).toString(16)}:${((tail4[2] << 8) | tail4[3]).toString(16)}`;
  }
  const [head, rest] = str.split('::');
  const h = head === '' ? [] : head.split(':');
  const r = rest === undefined ? null : rest === '' ? [] : rest.split(':');
  let groups;
  if (r === null) groups = h;
  else {
    const fill = 8 - h.length - r.length;
    if (fill < 1) return null;
    groups = [...h, ...Array(fill).fill('0'), ...r];
  }
  if (groups.length !== 8 || !groups.every((g) => /^[0-9a-f]{1,4}$/.test(g))) return null;
  return groups.map((g) => parseInt(g, 16));
}

/**
 * Rechaza direcciones resueltas que no sean unicast global: privadas, loopback, link-local, CGNAT, multicast,
 * reservadas, documentación, Teredo, 6to4 y NAT64, en cualquier notación IPv6. Lo no reconocible se rechaza.
 */
export function isForbiddenAddress(ip) {
  const s = String(ip).trim().toLowerCase();
  const v4 = parseIPv4(s);
  if (v4) return forbiddenIPv4(v4);
  const g = parseIPv6(s);
  if (!g) return true;
  const embedded = [g[6] >> 8, g[6] & 255, g[7] >> 8, g[7] & 255];
  if (g.slice(0, 5).every((x) => x === 0) && g[5] === 0xffff) return forbiddenIPv4(embedded); // ::ffff:a.b.c.d (mapeada)
  if ((g[0] & 0xe000) !== 0x2000) return true; // fuera de 2000::/3: no es unicast global (::, ::1, fc00::/7, fe80::/10, ff00::/8, ::/96…)
  if (g[0] === 0x2001 && (g[1] === 0 || g[1] === 0xdb8)) return true; // Teredo y documentación
  if (g[0] === 0x2002) return true; // 6to4
  if (g[0] === 0x3fff && (g[1] & 0xf000) === 0) return true; // documentación 3fff::/20
  return false;
}

/** Control, espacio o barra invertida (sin regex de control para cumplir el lint). */
function hasControlOrSpace(str) {
  for (const ch of str) {
    const c = ch.codePointAt(0);
    if (c <= 0x20 || c === 0x7f || ch === '\\' || /\s/.test(ch)) return true;
  }
  return false;
}

function routeToRegex(route) {
  const parts = route.split('/').map((seg) => (/^\{[a-z_]+\}$/.test(seg) ? '[A-Za-z0-9._~-]+' : seg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  return new RegExp(`^${parts.join('/')}$`);
}

/**
 * Valida la política (tabla). Devuelve { ok, errors }.
 */
export function validatePolicy(policy) {
  const errors = [];
  if (!isObj(policy)) return { ok: false, errors: ['política: debe ser un objeto'] };
  if (policy.schema_version !== POLICY_SCHEMA_ID) errors.push(`schema_version: debe ser ${POLICY_SCHEMA_ID}`);
  if (typeof policy.authorized !== 'boolean') errors.push('authorized: booleano obligatorio');
  if (!Array.isArray(policy.entries)) { errors.push('entries: lista obligatoria'); return { ok: false, errors }; }
  const seen = new Set();
  policy.entries.forEach((e, i) => {
    const p = `entries[${i}]`;
    if (!isObj(e)) { errors.push(`${p}: objeto`); return; }
    if (typeof e.provider_id !== 'string' || !/^[a-z0-9-]+$/.test(e.provider_id)) errors.push(`${p}.provider_id: [a-z0-9-]`);
    if (typeof e.host !== 'string' || !HOST_RE.test(e.host) || e.host.includes('*') || isUnsafeHost(e.host)) errors.push(`${p}.host: nombre exacto, sin comodines ni IP ni nombres internos`);
    if (!Array.isArray(e.methods) || e.methods.length === 0 || e.methods.some((m) => !ALLOWED_METHODS.includes(m))) errors.push(`${p}.methods: solo GET/HEAD (sin POST ni escritura)`);
    if (!Array.isArray(e.routes) || e.routes.length === 0 || e.routes.some((r) => typeof r !== 'string' || !r.startsWith('/') || r.includes('..') || r.includes('*') || r.includes('?') || r.includes('#'))) errors.push(`${p}.routes: rutas absolutas con {parámetros}, sin comodines`);
    if (typeof e.purpose !== 'string' || !/^[a-z0-9-]+$/.test(e.purpose)) errors.push(`${p}.purpose: finalidad declarada obligatoria`);
    if (!Number.isInteger(e.max_requests_per_hour) || e.max_requests_per_hour < 1 || e.max_requests_per_hour > 10000) errors.push(`${p}.max_requests_per_hour: entero en [1, 10000]`);
    const key = `${e.provider_id}|${e.host}|${e.purpose}`;
    if (seen.has(key)) errors.push(`${p}: entrada duplicada`); seen.add(key);
  });
  return { ok: errors.length === 0, errors };
}

/**
 * Decide si una petición es admisible. Función pura, sin red.
 * @param {object} policy
 * @param {{provider_id:string, url:string, method:string, purpose:string}} req
 * @returns {{ allowed: boolean, reason: string, entry?: object }}
 */
export function checkRequest(policy, req) {
  const deny = (reason) => ({ allowed: false, reason });
  if (!validatePolicy(policy).ok) return deny('POLICY_INVALID');
  if (policy.authorized !== true) return deny('NETWORK_NOT_AUTHORIZED');
  if (!isObj(req) || typeof req.url !== 'string') return deny('REQUEST_INVALID');
  if (req.url.length > MAX_URL_LENGTH || hasControlOrSpace(req.url)) return deny('URL_CONTROL_CHARS');
  let u;
  try { u = new URL(req.url); } catch { return deny('URL_INVALID'); }
  if (u.protocol !== 'https:') return deny('TLS_REQUIRED');
  if (u.username || u.password) return deny('CREDENTIALS_IN_URL');
  if (u.port && u.port !== '443') return deny('PORT_NOT_ALLOWED');
  if (u.hash) return deny('FRAGMENT_NOT_ALLOWED');
  if (req.url.includes('?') || u.search) return deny('QUERY_NOT_ALLOWED');
  const host = u.hostname.toLowerCase();
  if (isUnsafeHost(host)) return deny('HOST_UNSAFE');
  const method = String(req.method || '').toUpperCase();
  if (!ALLOWED_METHODS.includes(method)) return deny('METHOD_NOT_ALLOWED');
  let path;
  try { path = decodeURIComponent(u.pathname); } catch { return deny('PATH_INVALID_ENCODING'); }
  if (path.includes('..') || path.includes('//') || u.pathname.toLowerCase().includes('%2e') || u.pathname.toLowerCase().includes('%2f') || u.pathname.includes('%5c')) return deny('PATH_TRAVERSAL');
  const candidates = policy.entries.filter((e) => e.host === host && (!req.provider_id || e.provider_id === req.provider_id));
  if (candidates.length === 0) return deny('HOST_NOT_ALLOWED');
  const entry = candidates.find((e) => e.methods.includes(method) && e.purpose === req.purpose && e.routes.some((r) => routeToRegex(r).test(path)));
  if (!entry) return deny(candidates.some((e) => e.purpose === req.purpose) ? 'ROUTE_OR_METHOD_NOT_ALLOWED' : 'PURPOSE_NOT_DECLARED');
  return { allowed: true, reason: 'ALLOWED', entry };
}

/** Las redirecciones nunca se siguen automáticamente: cada destino se revalida como petición nueva. */
export function checkRedirect(policy, from, location, purpose) {
  if (typeof location !== 'string') return { allowed: false, reason: 'REDIRECT_INVALID' };
  let target;
  try { target = new URL(location, from).toString(); } catch { return { allowed: false, reason: 'REDIRECT_INVALID' }; }
  return checkRequest(policy, { url: target, method: 'GET', purpose });
}

/**
 * Petición protegida: rechaza ANTES de tocar el transporte. Sin transporte inyectado no hay red.
 * @param {object} policy @param {object} req @param {(req:object)=>Promise<unknown>} [transport]
 */
export async function guardedRequest(policy, req, transport) {
  const d = checkRequest(policy, req);
  if (!d.allowed) { const e = new Error(`Petición rechazada: ${d.reason}`); e.code = d.reason; throw e; }
  if (typeof transport !== 'function') { const e = new Error('Sin transporte: no hay red implementada'); e.code = 'NO_TRANSPORT'; throw e; }
  return transport({ url: req.url, method: String(req.method).toUpperCase(), redirect: 'manual' });
}

/** Valida un contrato de adaptador de proveedor (K-PROVIDER). Interfaz conceptual, no API implementada. */
export function validateProviderContract(c) {
  const errors = [];
  if (!isObj(c)) return { ok: false, errors: ['contrato: debe ser un objeto'] };
  for (const k of Object.keys(c)) if (!PROVIDER_FIELDS.includes(k)) errors.push(`campo no permitido «${k}»`);
  for (const k of PROVIDER_FIELDS) if (!(k in c)) errors.push(`falta «${k}»`);
  if (errors.length) return { ok: false, errors };
  const txt = (k) => typeof c[k] === 'string' && c[k].trim() !== '';
  for (const k of ['provider_id', 'provider_version', 'input_schema_version', 'response_schema_version']) if (!txt(k)) errors.push(`${k}: texto obligatorio`);
  const list = (k) => Array.isArray(c[k]) && c[k].length > 0 && c[k].every((x) => typeof x === 'string' && x.trim() !== '');
  for (const k of ['supported_claim_types', 'allowed_hosts', 'allowed_routes', 'normalized_records']) if (!list(k)) errors.push(`${k}: lista no vacía de textos`);
  if (list('allowed_hosts') && c.allowed_hosts.some((h) => !HOST_RE.test(h) || h.includes('*') || isUnsafeHost(h))) errors.push('allowed_hosts: nombres exactos, sin comodines ni IP');
  if (list('allowed_routes') && c.allowed_routes.some((r) => !r.startsWith('/') || r.includes('..') || r.includes('*'))) errors.push('allowed_routes: rutas absolutas sin comodines');
  if (!list('allowed_methods') || c.allowed_methods.some((m) => !ALLOWED_METHODS.includes(m))) errors.push('allowed_methods: solo GET/HEAD');
  const bounded = (k, max) => { if (!Number.isInteger(c[k]) || c[k] < 1 || c[k] > max) errors.push(`${k}: entero en [1, ${max}]`); };
  bounded('timeout_ms', 60000); bounded('max_bytes', 10485760); bounded('max_requests', 1000); bounded('max_concurrency', 8);
  if (!CACHE_POLICIES.includes(c.cache_policy)) errors.push(`cache_policy: ${CACHE_POLICIES.join('|')}`);
  if (!PRIVACY_POLICIES.includes(c.privacy_policy)) errors.push(`privacy_policy: ${PRIVACY_POLICIES.join('|')}`);
  if (!RETRIEVAL_STATUS.includes(c.retrieval_status)) errors.push(`retrieval_status: ${RETRIEVAL_STATUS.join('|')}`);
  return { ok: errors.length === 0, errors };
}
