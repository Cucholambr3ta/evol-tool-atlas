/**
 * HTTP security headers and explicit UTF-8 charset enforcement (SEC-WEB-01 + UTF-01).
 *
 * The app is served by `vite preview` (systemd user service, scripts/install-local.sh),
 * which lets us attach headers to every response. Two policies apply:
 *
 * - APP: the SPA shell, its assets, data and the service worker. Same rules as the
 *   meta CSP in dist/index.html, plus `frame-ancestors`, which only works as a header.
 * - DOCUMENT: the historical static pages (02-catalogo/, 05-referencias/, skills/,
 *   docs/). They carry no scripts and use inline <style> blocks, so scripts are fully
 *   disabled and only inline styles are allowed. This is narrower than the APP policy
 *   in every directive except style-src, and it does not touch the SPA.
 */
import { UTF8_MIME_BY_EXT, ensureUtf8ContentType, extractExtFromUrl, normalizeNodeHeaders } from './content-encoding.mjs';

const UTF8_HOOK_APPLIED = Symbol('evol.utf8CharsetHook');

export const APP_CSP_DIRECTIVES = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "manifest-src 'self'",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
];

/** frame-ancestors is ignored inside <meta>; it is only sent as a header. */
export const APP_CSP_HEADER = [...APP_CSP_DIRECTIVES, "frame-ancestors 'none'"].join('; ');
export const APP_CSP_META = APP_CSP_DIRECTIVES.join('; ');

export const DOCUMENT_CSP_HEADER = [
  "default-src 'none'",
  "script-src 'none'",
  "style-src 'unsafe-inline'",
  "img-src 'self' data:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ');

export const COMMON_SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
};

const DOCUMENT_PREFIXES = ['02-catalogo/', '05-referencias/', 'skills/', 'docs/', 'ux-01-preview/'];

/**
 * Pick the CSP for a request path.
 *
 * @param {string} urlPath request path (no query)
 * @param {string} basePath e.g. "/evol-tool-atlas/"
 * @returns {'APP' | 'DOCUMENT'}
 */
export function policyForPath(urlPath, basePath) {
  const p = String(urlPath ?? '').split(/[?#]/)[0];
  const rel = p.startsWith(basePath) ? p.slice(basePath.length) : p.replace(/^\/+/, '');
  return DOCUMENT_PREFIXES.some((prefix) => rel.startsWith(prefix)) ? 'DOCUMENT' : 'APP';
}

/**
 * Headers for a request path.
 *
 * @param {string} urlPath
 * @param {string} basePath
 * @returns {Record<string, string>}
 */
export function securityHeadersFor(urlPath, basePath) {
  const csp = policyForPath(urlPath, basePath) === 'DOCUMENT' ? DOCUMENT_CSP_HEADER : APP_CSP_HEADER;
  return { 'Content-Security-Policy': csp, ...COMMON_SECURITY_HEADERS };
}

function normalizeHeaderValue(value, urlPath) {
  if (typeof value === 'string') {
    return ensureUtf8ContentType(value, urlPath) ?? value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => (typeof item === 'string' ? (ensureUtf8ContentType(item, urlPath) ?? item) : item));
  }
  return value;
}

function objectHasContentType(obj) {
  if (!obj || typeof obj !== 'object') return false;
  if (Array.isArray(obj)) {
    for (let i = 0; i + 1 < obj.length; i += 2) {
      if (String(obj[i]).toLowerCase() === 'content-type') return true;
    }
    return false;
  }
  return Object.keys(obj).some((k) => k.toLowerCase() === 'content-type');
}

/**
 * Ensure any textual response (especially `sirv` preview responses written via `res.writeHead`
 * for `.md`, `.json`, `.txt`, `.html`) carries `; charset=utf-8` on `Content-Type`.
 *
 * @param {import('node:http').IncomingMessage | { url?: string }} req
 * @param {import('node:http').ServerResponse} res
 */
export function applyUtf8CharsetHook(req, res) {
  if (!res || res[UTF8_HOOK_APPLIED]) return;
  res[UTF8_HOOK_APPLIED] = true;
  const urlPath = req?.url ?? '';

  const origSetHeader = typeof res.setHeader === 'function' ? res.setHeader : null;
  if (origSetHeader) {
    res.setHeader = function wrappedSetHeader(name, value) {
      const nextValue = String(name).toLowerCase() === 'content-type' ? normalizeHeaderValue(value, urlPath) : value;
      return origSetHeader.call(this, name, nextValue);
    };
  }

  const origWriteHead = typeof res.writeHead === 'function' ? res.writeHead : null;
  if (origWriteHead) {
    res.writeHead = function wrappedWriteHead(statusCode, ...rest) {
      if (statusCode === 204 || statusCode === 304) {
        return origWriteHead.call(this, statusCode, ...rest);
      }

      let statusMessage;
      let headersArg;
      let hasExplicitHeaders = false;

      if (typeof rest[0] === 'string') {
        statusMessage = rest[0];
        if (rest.length > 1 && rest[1] !== undefined) {
          headersArg = rest[1];
          hasExplicitHeaders = true;
        }
      } else if (rest.length > 0 && rest[0] !== undefined) {
        headersArg = rest[0];
        hasExplicitHeaders = true;
      }

      const existingCt = typeof this.getHeader === 'function' ? this.getHeader('content-type') : undefined;
      if (existingCt !== undefined && origSetHeader) {
        const normalizedExisting = normalizeHeaderValue(existingCt, urlPath);
        if (normalizedExisting !== existingCt) {
          origSetHeader.call(this, 'Content-Type', normalizedExisting);
        }
      }

      if (hasExplicitHeaders) {
        let nextHeaders = normalizeNodeHeaders(headersArg, urlPath);
        if (!objectHasContentType(nextHeaders) && existingCt === undefined && statusCode === 200) {
          const inferred = UTF8_MIME_BY_EXT[extractExtFromUrl(urlPath)];
          if (inferred && !Array.isArray(nextHeaders) && typeof nextHeaders === 'object' && nextHeaders !== null) {
            nextHeaders = { ...nextHeaders, 'Content-Type': inferred };
          }
        }
        return statusMessage !== undefined
          ? origWriteHead.call(this, statusCode, statusMessage, nextHeaders)
          : origWriteHead.call(this, statusCode, nextHeaders);
      }

      if (existingCt === undefined && statusCode === 200 && origSetHeader) {
        const inferred = UTF8_MIME_BY_EXT[extractExtFromUrl(urlPath)];
        if (inferred) {
          origSetHeader.call(this, 'Content-Type', inferred);
        }
      }

      return origWriteHead.call(this, statusCode, ...rest);
    };
  }
}

/**
 * Connect-style middleware that sets the headers before the static handler runs.
 *
 * @param {string} basePath
 * @param {{ documentsOnly?: boolean }} [options] dev server: leave the SPA (HMR client) untouched
 */
export function createSecurityHeadersMiddleware(basePath, options = {}) {
  return (req, res, next) => {
    applyUtf8CharsetHook(req, res);
    if (options.documentsOnly && policyForPath(req.url ?? '', basePath) !== 'DOCUMENT') {
      next();
      return;
    }
    for (const [name, value] of Object.entries(securityHeadersFor(req.url ?? '', basePath))) {
      res.setHeader(name, value);
    }
    next();
  };
}
