/**
 * GOV-01 — Publicación del commit status requerido por la protección de rama.
 *
 * Separación de credenciales (R3-01):
 *   - `GOVERNANCE_READ_TOKEN`: fine-grained, solo lectura. Lo usa el evaluador
 *     para leer PR, comentarios, revisiones y permisos.
 *   - `GOVERNANCE_STATUS_TOKEN` o `GITHUB_TOKEN` con `statuses: write`: solo
 *     publica el estado. Nunca se pasa al evaluador ni a código del PR.
 *
 * El estado se publica como *commit status* (no como check run) porque GitHub
 * documenta que los check runs creados con `GITHUB_TOKEN` pueden quedar en
 * "Expected"; los commit statuses no forman parte de un check suite y sí
 * satisfacen required checks cuando el workflow declara `statuses: write`.
 *
 * El contexto es estable y único. La protección de rama debe exigir exactamente
 * este contexto y, cuando esté disponible, restringir su origen a la app de
 * GitHub Actions o a una GitHub App dedicada.
 */
export const GOVERNANCE_STATUS_CONTEXT = 'gov-01/governance';
export const VALID_STATUS_STATES = Object.freeze(['error', 'failure', 'pending', 'success']);
export const GITHUB_ACTIONS_APP_SLUG = 'github-actions';
export const GITHUB_ACTIONS_APP_ID = 15368;
const FULL_SHA_RE = /^[0-9a-f]{40}$/;
const RUN_URL_RE = /\/actions\/runs\/(\d+)/;

export class GitHubStatusError extends Error {
  constructor(message, { code = 'GITHUB_STATUS_ERROR', status = null, path = null } = {}) {
    super(message);
    this.name = 'GitHubStatusError';
    this.code = code;
    this.status = status;
    this.path = path;
  }
}

/**
 * Resuelve la credencial de publicación. Nunca reutiliza el token de lectura.
 * Prioriza un token dedicado (`GOVERNANCE_STATUS_TOKEN`) y, en Actions, acepta
 * el `GITHUB_TOKEN` del job con `permissions: statuses: write`.
 */
export function resolvePublishToken(env = {}) {
  const dedicated = String(env.GOVERNANCE_STATUS_TOKEN ?? '').trim();
  if (dedicated) {
    return { token: dedicated, source: 'GOVERNANCE_STATUS_TOKEN' };
  }
  const workflow = String(env.GITHUB_TOKEN ?? '').trim();
  if (workflow) {
    return { token: workflow, source: 'GITHUB_TOKEN' };
  }
  throw new GitHubStatusError(
    'falta credencial de publicación de estado (GOVERNANCE_STATUS_TOKEN o GITHUB_TOKEN con statuses: write)',
    { code: 'MISSING_STATUS_TOKEN' },
  );
}

/**
 * Resuelve la identidad de publicación y obliga a declarar explícitamente el uso
 * de la identidad de GitHub Actions. R5-05: `GITHUB_TOKEN` publica como la app
 * `github-actions`; cualquier workflow del repositorio con `statuses: write`
 * podría usar el mismo contexto. Un token dedicado es preferible; mientras no
 * exista, el workflow confiable debe declarar `GOVERNANCE_ALLOW_ACTIONS_IDENTITY`
 * para que la decisión quede auditada y no sea un fallback silencioso.
 */
export function resolvePublishIdentity(env = {}) {
  const dedicated = String(env.GOVERNANCE_STATUS_TOKEN ?? '').trim();
  if (dedicated) {
    return { ok: true, identity: 'dedicated-token', dedicated: true, token: dedicated };
  }
  const workflow = String(env.GITHUB_TOKEN ?? '').trim();
  const allowActions = String(env.GOVERNANCE_ALLOW_ACTIONS_IDENTITY ?? '') === 'true';
  if (workflow && allowActions) {
    return {
      ok: true,
      identity: 'github-actions',
      dedicated: false,
      token: workflow,
    };
  }
  if (workflow) {
    return {
      ok: false,
      code: 'STATUS_IDENTITY_NOT_AUTHORIZED',
      reason:
        'el uso de GITHUB_TOKEN para publicar requiere GOVERNANCE_ALLOW_ACTIONS_IDENTITY=true o un GOVERNANCE_STATUS_TOKEN dedicado',
    };
  }
  return {
    ok: false,
    code: 'MISSING_STATUS_TOKEN',
    reason:
      'falta credencial de publicación (GOVERNANCE_STATUS_TOKEN o GITHUB_TOKEN con statuses: write)',
  };
}

function sameOrigin(url, apiBase) {
  try {
    return new URL(url).origin === new URL(apiBase).origin;
  } catch {
    return false;
  }
}

/**
 * Publica un estado sobre un SHA. Solo acepta los cuatro estados de GitHub y
 * exige un SHA completo: nunca publica `success` con un SHA parcial o vacío.
 */
export async function postCommitStatus({
  token,
  apiBase = 'https://api.github.com',
  owner,
  repo,
  sha,
  state,
  context = GOVERNANCE_STATUS_CONTEXT,
  description = null,
  targetUrl = null,
  fetchImpl = globalThis.fetch,
} = {}) {
  if (typeof token !== 'string' || token.trim() === '') {
    throw new GitHubStatusError('token de publicación ausente', { code: 'MISSING_STATUS_TOKEN' });
  }
  if (typeof fetchImpl !== 'function') {
    throw new GitHubStatusError('fetch no está disponible en este entorno', {
      code: 'FETCH_UNAVAILABLE',
    });
  }
  if (typeof owner !== 'string' || owner === '' || typeof repo !== 'string' || repo === '') {
    throw new GitHubStatusError('owner/repo inválidos', { code: 'INVALID_REPOSITORY' });
  }
  if (typeof sha !== 'string' || !FULL_SHA_RE.test(sha)) {
    throw new GitHubStatusError('el SHA del estado debe ser completo (40 hex)', {
      code: 'INVALID_SHA',
    });
  }
  if (!VALID_STATUS_STATES.includes(state)) {
    throw new GitHubStatusError(`estado de commit inválido: ${String(state)}`, {
      code: 'INVALID_STATE',
    });
  }
  if (typeof context !== 'string' || context === '') {
    throw new GitHubStatusError('el contexto del estado es obligatorio', {
      code: 'INVALID_CONTEXT',
    });
  }

  const base = apiBase.replace(/\/$/, '');
  const url = `${base}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/statuses/${sha}`;
  if (!sameOrigin(url, base)) {
    throw new GitHubStatusError('la URL de publicación no pertenece al origen autorizado', {
      code: 'UNTRUSTED_API_ORIGIN',
    });
  }

  const body = { state, context };
  if (description) body.description = String(description).slice(0, 140);
  if (targetUrl) body.target_url = targetUrl;

  let response;
  try {
    response = await fetchImpl(url, {
      method: 'POST',
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'User-Agent': 'evol-tool-atlas-governance',
      },
      body: JSON.stringify(body),
    });
  } catch (error) {
    throw new GitHubStatusError(`no se pudo publicar el estado: ${error.message}`, {
      code: 'NETWORK_ERROR',
    });
  }

  if (!response.ok) {
    throw new GitHubStatusError(`GitHub rechazó el estado (${response.status})`, {
      code: 'STATUS_API_ERROR',
      status: response.status,
    });
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  return { state, context, sha, data };
}

/**
 * Traduce una decisión de gobernanza al estado de commit que se publicará.
 *
 * Regla fail-closed (R3-01): `success` **solo** se emite cuando la decisión es
 * exactamente `allowed: true` y `code: RATIFIED_AND_VALID`. `pending`, `failure`
 * y `error` nunca autorizan; cualquier código distinto, incluido un `allowed`
 * inesperado, se publica como `failure`.
 */
export function statusForDecision(result) {
  if (!result || typeof result !== 'object') {
    return {
      state: 'failure',
      description: 'GOV-01 sin decisión verificable',
      authorized: false,
    };
  }
  const authorized = result.allowed === true && result.code === 'RATIFIED_AND_VALID';
  if (authorized) {
    return {
      state: 'success',
      description: 'GOV-01 ratificado y vigente',
      authorized: true,
    };
  }
  return {
    state: 'failure',
    description: `GOV-01 bloqueado: ${String(result.code ?? 'UNKNOWN')}`,
    authorized: false,
  };
}

/**
 * Deduplica los SHAs objetivo. El HEAD del PR y el test merge commit pueden
 * coincidir; se publica una sola vez por SHA.
 */
export function uniqueTargetShas(...values) {
  const seen = new Set();
  const result = [];
  for (const value of values.flat()) {
    if (typeof value !== 'string' || !FULL_SHA_RE.test(value)) continue;
    if (seen.has(value)) continue;
    seen.add(value);
    result.push(value);
  }
  return result;
}

/** Extrae el id de ejecución de un `target_url` de GitHub Actions. */
export function runIdFromStatus(status) {
  const url = typeof status?.target_url === 'string' ? status.target_url : '';
  const match = url.match(RUN_URL_RE);
  return match ? Number(match[1]) : null;
}

/**
 * Selecciona el estado más reciente de un contexto. La API devuelve los estados
 * más nuevos primero, pero no se depende de ese orden: se ordena por fecha e id.
 */
export function latestStatusForContext(statuses = [], context = GOVERNANCE_STATUS_CONTEXT) {
  const matching = (Array.isArray(statuses) ? statuses : []).filter(
    (status) => status?.context === context,
  );
  matching.sort((a, b) => {
    const left = Date.parse(String(a?.created_at ?? a?.updated_at ?? '')) || 0;
    const right = Date.parse(String(b?.created_at ?? b?.updated_at ?? '')) || 0;
    if (left !== right) return right - left;
    return Number(b?.id ?? 0) - Number(a?.id ?? 0);
  });
  return matching[0] ?? null;
}

/**
 * Decide si esta ejecución puede publicar sin pisar un resultado más nuevo.
 * R5-04: una ejecución antigua que termina tarde no debe restaurar un `success`
 * obsoleto. Los ids de ejecución de GitHub son monótonos; si el estado vigente
 * pertenece a una ejecución con id mayor, esta ejecución se abstiene.
 */
export function shouldPublishStatus({
  statuses = [],
  context = GOVERNANCE_STATUS_CONTEXT,
  runId = null,
} = {}) {
  const latest = latestStatusForContext(statuses, context);
  if (!latest) return { publish: true, reason: 'no existe un estado previo', latest: null };
  if (runId === null || runId === undefined || runId === '') {
    return { publish: true, reason: 'ejecución sin id comparable', latest };
  }
  const latestRunId = runIdFromStatus(latest);
  if (latestRunId !== null && Number(latestRunId) > Number(runId)) {
    return {
      publish: false,
      reason: `existe un estado de una ejecución más nueva (${latestRunId} > ${runId})`,
      latest,
    };
  }
  return { publish: true, reason: 'esta ejecución es la más reciente', latest };
}
