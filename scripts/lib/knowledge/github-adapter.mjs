/**
 * EVOL Tool Atlas — D018-T04 · Adaptador de GitHub (K-PROVIDER), lógica pura.
 *
 * Autorizado por el propietario: api.github.com, GET /repos/{owner}/{repo}, finalidad «identity»,
 * sin token, solo las fichas del piloto, caché externa de 24 h. Este módulo NO importa módulos de red:
 * recibe un `transport` inyectado y pasa siempre por `guardedRequest` (rechazo antes del socket).
 * Solo propone valores; nunca modifica fichas ni L1. Lo no obtenido queda `null`/NO_OBTENIDO.
 */
import { createHash } from 'node:crypto';
import { guardedRequest } from './network-policy.mjs';

export const PROVIDER_ID = 'github';
export const HOST = 'api.github.com';
export const PURPOSE = 'identity';
export const CACHE_TTL_MS = 24 * 3600 * 1000;
export const CACHE_MAX_ENTRIES = 50;
export const MAX_BYTES = 1048576;
export const PILOT_TOOLS = ['gitleaks', 'cargo-audit', 'proptest', 'mcp-inspector', 'dm-flakey', 'semgrep'];

export const ADAPTER_CONTRACT = Object.freeze({
  provider_id: PROVIDER_ID, provider_version: '1.0.0', supported_claim_types: ['identity'], allowed_hosts: [HOST],
  allowed_routes: ['/repos/{owner}/{repo}'], allowed_methods: ['GET'], input_schema_version: 'github-input/1', response_schema_version: 'github-repo/1',
  timeout_ms: 10000, max_bytes: MAX_BYTES, max_requests: 6, max_concurrency: 1, cache_policy: 'BOUNDED_EXTERNAL',
  privacy_policy: 'NO_CREDENTIALS_PERSISTED', normalized_records: ['github-repo-identity'], retrieval_status: 'NOT_EXECUTED',
});

/** Política estrecha en memoria: solo la entrada de GitHub del archivo base, con red autorizada. No se escribe a disco. */
export function narrowPolicy(basePolicy) {
  const entry = basePolicy.entries.find((e) => e.provider_id === PROVIDER_ID && e.host === HOST && e.purpose === PURPOSE);
  if (!entry) throw new Error('La política base no contiene la entrada de GitHub');
  return { schema_version: basePolicy.schema_version, authorized: true, entries: [{ ...entry, methods: ['GET'], routes: ['/repos/{owner}/{repo}'], max_requests_per_hour: 60 }] };
}

/** {owner, repo} solo para https://github.com/{owner}/{repo}; otro host (p. ej. kernel.org) → null. */
export function parseGithubRepo(upstream) {
  if (typeof upstream !== 'string') return null;
  let u; try { u = new URL(upstream); } catch { return null; }
  if (u.protocol !== 'https:' || u.hostname !== 'github.com' || u.username || u.password || u.port || u.search || u.hash) return null;
  const m = /^\/([A-Za-z0-9._-]+)\/([A-Za-z0-9._-]+?)(?:\.git)?\/?$/.exec(u.pathname);
  return m && m[1] !== '.' && m[1] !== '..' && m[2] !== '.' && m[2] !== '..' ? { owner: m[1], repo: m[2] } : null;
}

const sha = (s) => createHash('sha256').update(s).digest('hex');
const str = (v) => (typeof v === 'string' && v.trim() !== '' ? v : null);

/** Normaliza SOLO campos conocidos; el resto de la respuesta se descarta (dato no confiable). */
export function normalizeRepo(body, expected) {
  let j; try { j = JSON.parse(body); } catch { return { ok: false, reason: 'RESPONSE_NOT_JSON' }; }
  if (j === null || typeof j !== 'object' || Array.isArray(j)) return { ok: false, reason: 'RESPONSE_SHAPE' };
  const fullName = str(j.full_name);
  if (!Number.isSafeInteger(j.id) || j.id <= 0 || !fullName) return { ok: false, reason: 'RESPONSE_SHAPE' };
  if (fullName.toLowerCase() !== `${expected.owner}/${expected.repo}`.toLowerCase()) return { ok: false, reason: 'IDENTITY_MISMATCH' };
  return {
    ok: true,
    record: {
      upstream_persistent_id: `github:${j.id}`, full_name: fullName, html_url: str(j.html_url), default_branch: str(j.default_branch),
      license_spdx_id: j.license && typeof j.license === 'object' && str(j.license.spdx_id) && j.license.spdx_id !== 'NOASSERTION' ? j.license.spdx_id : null,
      archived: typeof j.archived === 'boolean' ? j.archived : null, fork: typeof j.fork === 'boolean' ? j.fork : null, pushed_at: str(j.pushed_at),
      version: null, version_status: 'NO_OBTENIDO',
    },
  };
}

/**
 * Recupera la identidad de cada herramienta. `tools`: [{evol_id, upstream}]. `cache`: {get(key),set(key,val)} opcional.
 * Un fallo individual no aborta el lote; el estado global es COMPLETE/PARTIAL/FAILED y nunca se maquilla.
 */
export async function fetchIdentities({ policy, transport, tools, cache = null, now = () => Date.now(), maxRequests = 6 }) {
  const results = []; let requests = 0;
  for (const t of tools) {
    const gh = parseGithubRepo(t.upstream);
    if (!gh) { results.push({ evol_id: t.evol_id, status: 'OMITIDA', reason: 'UPSTREAM_NO_ES_GITHUB', record: null }); continue; }
    const key = `repos/${gh.owner}/${gh.repo}`.toLowerCase();
    const hit = cache?.get(key, now());
    if (hit) { results.push({ evol_id: t.evol_id, status: 'OK', source: 'CACHE', retrieved_at: hit.retrieved_at, response_sha256: hit.response_sha256, record: hit.record }); continue; }
    if (requests >= maxRequests) { results.push({ evol_id: t.evol_id, status: 'FALLIDA', reason: 'MAX_REQUESTS', record: null }); continue; }
    requests += 1;
    try {
      const res = await guardedRequest(policy, { provider_id: PROVIDER_ID, url: `https://${HOST}/repos/${gh.owner}/${gh.repo}`, method: 'GET', purpose: PURPOSE }, transport);
      if (res.status !== 200) { results.push({ evol_id: t.evol_id, status: 'FALLIDA', reason: res.status >= 300 && res.status < 400 ? 'REDIRECT_NO_SEGUIDA' : `HTTP_${res.status}`, record: null }); continue; }
      const n = normalizeRepo(res.body, gh);
      if (!n.ok) { results.push({ evol_id: t.evol_id, status: 'FALLIDA', reason: n.reason, record: null }); continue; }
      const retrieved_at = new Date(now()).toISOString(); const response_sha256 = sha(res.body);
      cache?.set(key, { retrieved_at, response_sha256, record: n.record }, now());
      results.push({ evol_id: t.evol_id, status: 'OK', source: 'RED', retrieved_at, response_sha256, record: n.record });
    } catch (e) { results.push({ evol_id: t.evol_id, status: 'FALLIDA', reason: e?.code ?? 'ERROR_TRANSPORTE', record: null }); }
  }
  const attempted = results.filter((r) => r.status !== 'OMITIDA');
  const ok = attempted.filter((r) => r.status === 'OK').length;
  // Las fichas OMITIDAS (upstream fuera de GitHub) quedan fuera del alcance y se cuentan aparte; no hacen parcial el lote.
  const retrieval_status = attempted.length === 0 ? 'NOT_EXECUTED' : ok === attempted.length ? 'COMPLETE' : ok === 0 ? 'FAILED' : 'PARTIAL';
  return { retrieval_status, requests, omitted: results.length - attempted.length, results };
}

/** Propuesta de valores para campos L1 que hoy son null; nunca confirma identidad (queda PROPOSED). */
export function proposeL1Fields(result) {
  if (result.status !== 'OK' || !result.record) return null;
  return { upstream_provider: 'github', upstream_persistent_id: result.record.upstream_persistent_id, identity_status: 'PROPOSED', note: 'Propuesta; CONFIRMED exige origin_evidence_ids revisadas.' };
}
