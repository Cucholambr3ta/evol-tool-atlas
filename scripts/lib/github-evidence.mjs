/**
 * GOV-01 — Cliente de evidencia de solo lectura para la API de GitHub.
 *
 * Este módulo no decide gobernanza: solo obtiene el PR real, los comentarios,
 * las revisiones paginadas, los permisos de cada revisor y la hora de confianza
 * publicada por GitHub en la cabecera `Date`. El núcleo puro
 * (`governance-policy.mjs`) es quien evalúa.
 *
 * El token debe ser de solo lectura y de privilegio mínimo. Nunca se registra
 * en logs ni se incluye en mensajes de error.
 */
import { createHash } from 'node:crypto';

import { TRUSTED_TIME_SOURCE } from './governance-policy.mjs';

const DEFAULT_API_BASE = 'https://api.github.com';
const PER_PAGE = 100;
const DEFAULT_MAX_PAGES = 100;

export class GitHubEvidenceError extends Error {
  constructor(message, { code = 'GITHUB_EVIDENCE_ERROR', status = null, path = null } = {}) {
    super(message);
    this.name = 'GitHubEvidenceError';
    this.code = code;
    this.status = status;
    this.path = path;
  }
}

/** Obtiene el token de solo lectura sin recurrir a credenciales administrativas. */
export function resolveReadToken(env = {}) {
  // Solo el token fine-grained dedicado. No se reutiliza `GITHUB_TOKEN` ni la
  // credencial administrativa del propietario: ambos ampliarían el privilegio.
  const token = String(env.GOVERNANCE_READ_TOKEN ?? '').trim();
  if (!token) {
    throw new GitHubEvidenceError(
      'falta GOVERNANCE_READ_TOKEN (token de solo lectura); no se usa la credencial administrativa local',
      { code: 'MISSING_TOKEN' },
    );
  }
  return token;
}

function parseNextLink(linkHeader) {
  if (typeof linkHeader !== 'string' || linkHeader === '') return null;
  for (const part of linkHeader.split(',')) {
    const segment = part.trim();
    if (!/rel="next"/.test(segment)) continue;
    const match = segment.match(/<([^>]+)>/);
    if (match) return match[1];
  }
  return null;
}

function sameOrigin(url, apiBase) {
  try {
    return new URL(url).origin === new URL(apiBase).origin;
  } catch {
    return false;
  }
}

/**
 * Crea un cliente de evidencia con `fetch` inyectable solo para pruebas.
 *
 * @param {object} options
 * @param {string} options.token Token de solo lectura.
 * @param {Function} [options.fetchImpl] Implementación de fetch (pruebas).
 * @param {string} [options.apiBase] Base de la API.
 * @param {number} [options.maxPages] Límite de páginas para evitar bucles.
 */
export function createGithubClient({
  token,
  fetchImpl = globalThis.fetch,
  apiBase = DEFAULT_API_BASE,
  maxPages = DEFAULT_MAX_PAGES,
} = {}) {
  if (typeof token !== 'string' || token.trim() === '') {
    throw new GitHubEvidenceError('token de lectura ausente', { code: 'MISSING_TOKEN' });
  }
  if (typeof fetchImpl !== 'function') {
    throw new GitHubEvidenceError('fetch no está disponible en este entorno', {
      code: 'FETCH_UNAVAILABLE',
    });
  }

  const base = apiBase.replace(/\/$/, '');
  let trustedTime = null;

  async function request(pathname, { allow404 = false } = {}) {
    const url = /^https?:\/\//.test(pathname) ? pathname : `${base}${pathname}`;
    if (!sameOrigin(url, base)) {
      throw new GitHubEvidenceError('la URL de la API no pertenece al origen autorizado', {
        code: 'UNTRUSTED_API_ORIGIN',
        path: pathname,
      });
    }

    let response;
    try {
      response = await fetchImpl(url, {
        method: 'GET',
        headers: {
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          Authorization: `Bearer ${token}`,
          'User-Agent': 'evol-tool-atlas-governance',
        },
      });
    } catch (error) {
      throw new GitHubEvidenceError(`no se pudo consultar GitHub: ${error.message}`, {
        code: 'NETWORK_ERROR',
        path: pathname,
      });
    }

    if (!trustedTime) {
      const dateHeader = response.headers?.get?.('date');
      const parsed = dateHeader ? new Date(dateHeader) : null;
      if (!parsed || Number.isNaN(parsed.getTime())) {
        throw new GitHubEvidenceError(
          'GitHub no devolvió una cabecera Date válida; no se puede fijar la hora de confianza',
          { code: 'MISSING_TRUSTED_TIME', path: pathname },
        );
      }
      trustedTime = {
        iso: parsed.toISOString(),
        date: parsed.toISOString().slice(0, 10),
        source: TRUSTED_TIME_SOURCE,
      };
    }

    if (response.status === 404 && allow404) {
      return { status: 404, data: null, headers: response.headers };
    }
    if (!response.ok) {
      throw new GitHubEvidenceError(`GitHub API respondió ${response.status}`, {
        code: 'API_ERROR',
        status: response.status,
        path: pathname,
      });
    }

    let data;
    try {
      data = await response.json();
    } catch {
      throw new GitHubEvidenceError('GitHub devolvió una respuesta JSON inválida', {
        code: 'INVALID_RESPONSE',
        path: pathname,
      });
    }
    return { status: response.status, data, headers: response.headers };
  }

  async function paginate(pathname) {
    const items = [];
    let url = `${base}${pathname}${pathname.includes('?') ? '&' : '?'}per_page=${PER_PAGE}&page=1`;

    for (let page = 0; page < maxPages; page += 1) {
      const { data, headers } = await request(url);
      if (!Array.isArray(data)) {
        throw new GitHubEvidenceError('la respuesta paginada no es una lista', {
          code: 'INVALID_RESPONSE',
          path: pathname,
        });
      }
      items.push(...data);
      const next = parseNextLink(headers?.get?.('link'));
      if (!next) return items;
      if (!sameOrigin(next, base)) {
        throw new GitHubEvidenceError('la paginación apunta a un origen no autorizado', {
          code: 'UNTRUSTED_API_ORIGIN',
          path: pathname,
        });
      }
      url = next;
    }

    throw new GitHubEvidenceError('se superó el límite de páginas de la API', {
      code: 'PAGINATION_LIMIT',
      path: pathname,
    });
  }

  async function collaboratorPermission(owner, repo, login) {
    if (typeof login !== 'string' || login === '') return 'none';
    const pathname = `/repos/${owner}/${repo}/collaborators/${encodeURIComponent(login)}/permission`;
    const response = await request(pathname, { allow404: true });
    if (response.status === 404) return 'none';
    const permission = response.data?.permission;
    return typeof permission === 'string' ? permission : 'none';
  }

  return {
    request,
    paginate,
    collaboratorPermission,
    getTrustedTime: () => (trustedTime ? { ...trustedTime } : null),
  };
}

/**
 * Reúne toda la evidencia necesaria para evaluar GOV-01.
 *
 * @returns {Promise<object>} Evidencia cruda y hora de confianza.
 */
export async function collectGovernanceEvidence({ client, owner, repo, prNumber }) {
  if (!client || typeof client.request !== 'function' || typeof client.paginate !== 'function') {
    throw new GitHubEvidenceError('cliente de GitHub inválido', { code: 'INVALID_CLIENT' });
  }
  if (!Number.isInteger(prNumber) || prNumber <= 0) {
    throw new GitHubEvidenceError('número de PR inválido', { code: 'INVALID_PR' });
  }

  const pullRequest = (
    await client.request(`/repos/${owner}/${repo}/pulls/${prNumber}`)
  ).data;

  const [comments, reviews] = await Promise.all([
    client.paginate(`/repos/${owner}/${repo}/issues/${prNumber}/comments`),
    client.paginate(`/repos/${owner}/${repo}/pulls/${prNumber}/reviews`),
  ]);

  const reviewerLogins = [
    ...new Set(
      reviews
        .map((review) => review?.user?.login)
        .filter((login) => typeof login === 'string' && login !== ''),
    ),
  ];
  const collaboratorPermissions = {};
  for (const login of reviewerLogins) {
    collaboratorPermissions[login] = await client.collaboratorPermission(owner, repo, login);
  }

  const trustedTime = client.getTrustedTime?.();
  if (!trustedTime || !trustedTime.date || trustedTime.source !== TRUSTED_TIME_SOURCE) {
    throw new GitHubEvidenceError('no hay hora de confianza de GitHub', {
      code: 'MISSING_TRUSTED_TIME',
    });
  }

  return {
    pullRequest,
    comments,
    reviews,
    collaboratorPermissions,
    paginationComplete: { comments: true, reviews: true },
    trustedTime,
  };
}

/**
 * Obtiene el SHA-256 del contenido de cada archivo del alcance en un ref.
 *
 * Los archivos ausentes se representan como `{ path, missing: true }` en lugar
 * de omitirse: así una desaparición cambia el digest y bloquea la publicación.
 * Se usa la API de contenidos (solo lectura) y nunca se ejecuta el contenido.
 */
export async function collectScopeFiles({ client, owner, repo, ref, paths }) {
  if (!client || typeof client.request !== 'function') {
    throw new GitHubEvidenceError('cliente de GitHub inválido', { code: 'INVALID_CLIENT' });
  }
  if (!Array.isArray(paths) || paths.length === 0) {
    throw new GitHubEvidenceError('el alcance no declara rutas verificables', {
      code: 'INVALID_SCOPE',
    });
  }
  const files = [];
  for (const scopePath of paths) {
    if (typeof scopePath !== 'string' || scopePath === '') {
      throw new GitHubEvidenceError('ruta de alcance inválida', { code: 'INVALID_SCOPE' });
    }
    const encodedPath = scopePath
      .split('/')
      .map((segment) => encodeURIComponent(segment))
      .join('/');
    const response = await client.request(
      `/repos/${owner}/${repo}/contents/${encodedPath}?ref=${encodeURIComponent(ref)}`,
      { allow404: true },
    );
    if (response.status === 404 || !response.data) {
      files.push({ path: scopePath, missing: true });
      continue;
    }
    const data = response.data;
    if (data.type !== 'file' || typeof data.content !== 'string') {
      throw new GitHubEvidenceError(`el alcance ${scopePath} no es un archivo legible`, {
        code: 'INVALID_SCOPE_FILE',
      });
    }
    const encoding = data.encoding === 'base64' ? 'base64' : 'utf8';
    const bytes =
      encoding === 'base64' ? Buffer.from(data.content, 'base64') : Buffer.from(data.content);
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    files.push({ path: scopePath, sha256 });
  }
  return files;
}

/**
 * Comprueba si `releaseSha` es igual o descendiente de `mergeCommitSha`.
 *
 * Usa la API de comparación de GitHub. Un estado `ahead` o `identical` indica
 * que el ref de publicación contiene el merge commit aprobado; `behind` o
 * `diverged` lo rechazan.
 */
export async function isDescendantOfMerge({ client, owner, repo, mergeCommitSha, releaseSha }) {
  if (!client || typeof client.request !== 'function') {
    throw new GitHubEvidenceError('cliente de GitHub inválido', { code: 'INVALID_CLIENT' });
  }
  const response = await client.request(
    `/repos/${owner}/${repo}/compare/${mergeCommitSha}...${releaseSha}`,
  );
  const status = response.data?.status;
  return status === 'ahead' || status === 'identical';
}

/**
 * Reúne la evidencia necesaria para la autorización de publicación posterior
 * al merge: PR fusionado, comentarios, revisiones, permisos, digests del
 * alcance en el HEAD aprobado y en el ref de publicación, y ascendencia del
 * merge commit.
 */
export async function collectReleaseEvidence({
  client,
  owner,
  repo,
  prNumber,
  scopePaths,
  releaseSha,
}) {
  if (!client || typeof client.request !== 'function' || typeof client.paginate !== 'function') {
    throw new GitHubEvidenceError('cliente de GitHub inválido', { code: 'INVALID_CLIENT' });
  }
  if (!Number.isInteger(prNumber) || prNumber <= 0) {
    throw new GitHubEvidenceError('número de PR inválido', { code: 'INVALID_PR' });
  }
  if (typeof releaseSha !== 'string' || !/^[0-9a-f]{40}$/.test(releaseSha)) {
    throw new GitHubEvidenceError('SHA de publicación inválido', { code: 'INVALID_RELEASE_SHA' });
  }

  const pullRequest = (
    await client.request(`/repos/${owner}/${repo}/pulls/${prNumber}`)
  ).data;

  const [comments, reviews] = await Promise.all([
    client.paginate(`/repos/${owner}/${repo}/issues/${prNumber}/comments`),
    client.paginate(`/repos/${owner}/${repo}/pulls/${prNumber}/reviews`),
  ]);

  const reviewerLogins = [
    ...new Set(
      reviews
        .map((review) => review?.user?.login)
        .filter((login) => typeof login === 'string' && login !== ''),
    ),
  ];
  const collaboratorPermissions = {};
  for (const login of reviewerLogins) {
    collaboratorPermissions[login] = await client.collaboratorPermission(owner, repo, login);
  }

  const approvedHeadSha = pullRequest?.head?.sha;
  const mergeCommitSha = pullRequest?.merge_commit_sha ?? null;

  let scopeFilesAtApproved = [];
  let scopeFilesAtRelease = [];
  let releaseIsDescendantOfMerge = false;
  if (typeof approvedHeadSha === 'string') {
    [scopeFilesAtApproved, scopeFilesAtRelease] = await Promise.all([
      collectScopeFiles({ client, owner, repo, ref: approvedHeadSha, paths: scopePaths }),
      collectScopeFiles({ client, owner, repo, ref: releaseSha, paths: scopePaths }),
    ]);
  }
  if (typeof mergeCommitSha === 'string' && /^[0-9a-f]{40}$/.test(mergeCommitSha)) {
    releaseIsDescendantOfMerge = await isDescendantOfMerge({
      client,
      owner,
      repo,
      mergeCommitSha,
      releaseSha,
    });
  }

  const trustedTime = client.getTrustedTime?.();
  if (!trustedTime || !trustedTime.date || trustedTime.source !== TRUSTED_TIME_SOURCE) {
    throw new GitHubEvidenceError('no hay hora de confianza de GitHub', {
      code: 'MISSING_TRUSTED_TIME',
    });
  }

  return {
    pullRequest,
    comments,
    reviews,
    collaboratorPermissions,
    scopeFilesAtApproved,
    scopeFilesAtRelease,
    releaseIsDescendantOfMerge,
    paginationComplete: { comments: true, reviews: true },
    trustedTime,
  };
}
