/**
 * GOV-01 — Integridad del checkout de publicación (R5-01).
 *
 * El gate de publicación no puede confiar en un SHA de entorno que no coincida
 * con el árbol realmente comprobado. Este módulo resuelve un SHA inmutable y
 * verifica que `git rev-parse HEAD` sea exactamente ese SHA. Un desajuste es un
 * error operacional: la política y el código leídos podrían no ser los del SHA
 * que se pretende autorizar.
 */
import { execFileSync } from 'node:child_process';

const FULL_SHA_RE = /^[0-9a-f]{40}$/;

export class CheckoutIntegrityError extends Error {
  constructor(message, { code = 'CHECKOUT_INTEGRITY_ERROR' } = {}) {
    super(message);
    this.name = 'CheckoutIntegrityError';
    this.code = code;
  }
}

/**
 * Resuelve el SHA de publicación. En GitHub Actions exige `RELEASE_SHA`
 * explícito: no acepta un `GITHUB_SHA` mutable o de otro contexto. Fuera de
 * Actions mantiene la compatibilidad con `GITHUB_SHA` para pruebas locales.
 */
export function resolveReleaseSha(env = {}) {
  const release = String(env.RELEASE_SHA ?? '').trim();
  const github = String(env.GITHUB_SHA ?? '').trim();
  const inActions = String(env.GITHUB_ACTIONS ?? '') === 'true';

  if (release !== '' && github !== '' && release !== github) {
    return {
      ok: false,
      code: 'RELEASE_SHA_CONFLICT',
      reason: 'RELEASE_SHA y GITHUB_SHA no coinciden; no se puede fijar un SHA inmutable',
    };
  }
  const value = release || github;
  if (!FULL_SHA_RE.test(value)) {
    return {
      ok: false,
      code: 'MISSING_RELEASE_SHA',
      reason: 'falta RELEASE_SHA (40 hex) o GITHUB_SHA',
    };
  }
  if (inActions && release === '') {
    return {
      ok: false,
      code: 'RELEASE_SHA_REQUIRED',
      reason: 'en GitHub Actions la publicación exige RELEASE_SHA explícito',
    };
  }
  return { ok: true, releaseSha: value, source: release ? 'RELEASE_SHA' : 'GITHUB_SHA' };
}

/** Lee el HEAD real del checkout. Devuelve `null` si git no está disponible. */
export function readCheckoutHead(root) {
  try {
    const head = execFileSync('git', ['-C', root, 'rev-parse', 'HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
    return FULL_SHA_RE.test(head) ? head : null;
  } catch {
    return null;
  }
}

/**
 * Verifica que el checkout sea exactamente el SHA de publicación. No hay
 * fallback: si no se puede leer el HEAD o no coincide, se rechaza.
 */
export function verifyCheckoutSha({ root, releaseSha }) {
  if (typeof releaseSha !== 'string' || !FULL_SHA_RE.test(releaseSha)) {
    return { ok: false, code: 'INVALID_RELEASE_SHA', head: null };
  }
  const head = readCheckoutHead(root);
  if (!head) {
    return { ok: false, code: 'CHECKOUT_SHA_UNREADABLE', head: null };
  }
  if (head !== releaseSha) {
    return { ok: false, code: 'CHECKOUT_SHA_MISMATCH', head, expected: releaseSha };
  }
  return { ok: true, head };
}
