/**
 * Shared UTF-8 MIME and Content-Type normalization helpers (UTF-01).
 *
 * Pure ES module with zero Node-only imports so it runs identically in:
 * - Vite dev & preview middlewares (scripts/lib/security-headers.mjs, dev-static.mjs)
 * - Service Worker Runtime & CacheStorage responses (src/sw.ts)
 * - Offline manifest downloader & CacheStorage persistence (src/lib/offline.ts)
 */

export const UTF8_MIME_BY_EXT = {
  '.md': 'text/markdown; charset=utf-8',
  '.markdown': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.csv': 'text/csv; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml; charset=utf-8',
};

const TEXTUAL_UPGRADE_EXTS = new Set([
  '.md',
  '.markdown',
  '.txt',
  '.json',
  '.webmanifest',
  '.html',
  '.htm',
  '.csv',
  '.svg',
]);

const TEXTUAL_APPLICATION_TYPES = new Set([
  'application/json',
  'application/manifest+json',
  'application/javascript',
  'application/ecmascript',
  'application/x-javascript',
  'application/xml',
  'application/xhtml+xml',
]);

/**
 * Extract the normalized lowercase extension (including dot) from a URL or path.
 *
 * @param {string | null | undefined} urlOrPath
 * @returns {string}
 */
export function extractExtFromUrl(urlOrPath) {
  const clean = String(urlOrPath ?? '').split(/[?#]/)[0];
  const lastSlash = clean.lastIndexOf('/');
  const base = lastSlash >= 0 ? clean.slice(lastSlash + 1) : clean;
  const lastDot = base.lastIndexOf('.');
  if (lastDot <= 0) return '';
  return base.slice(lastDot).toLowerCase();
}

/**
 * True when a MIME essence represents UTF-8 textual content where browsers
 * could otherwise fall back to windows-1252 / ISO-8859-1.
 *
 * @param {string} mediaType
 * @returns {boolean}
 */
export function isUtf8TextualMediaType(mediaType) {
  const mime = String(mediaType ?? '').trim().toLowerCase();
  if (!mime) return false;
  if (mime.startsWith('text/')) return true;
  if (mime === 'image/svg+xml') return true;
  if (TEXTUAL_APPLICATION_TYPES.has(mime)) return true;
  return mime.endsWith('+json') || mime.endsWith('+xml');
}

/**
 * Normalize a Content-Type header value so textual assets explicitly declare
 * `; charset=utf-8` while preserving binary media types unchanged.
 *
 * @param {string | null | undefined} contentType
 * @param {string | null | undefined} [urlOrPath]
 * @returns {string | null}
 */
export function ensureUtf8ContentType(contentType, urlOrPath) {
  const ext = extractExtFromUrl(urlOrPath);
  const raw = typeof contentType === 'string' ? contentType.trim() : '';

  if (!raw) {
    return UTF8_MIME_BY_EXT[ext] ?? null;
  }

  const semiIdx = raw.indexOf(';');
  const mediaType = (semiIdx >= 0 ? raw.slice(0, semiIdx) : raw).trim().toLowerCase();
  const rest = semiIdx >= 0 ? raw.slice(semiIdx + 1) : '';

  if (mediaType === 'application/octet-stream' && TEXTUAL_UPGRADE_EXTS.has(ext)) {
    return UTF8_MIME_BY_EXT[ext] ?? raw;
  }

  if (!isUtf8TextualMediaType(mediaType)) {
    return raw;
  }

  const params = rest
    .split(';')
    .map((p) => p.trim())
    .filter(Boolean);

  let hasCharset = false;
  let needsUpdate = false;
  const nextParams = params.map((param) => {
    const eqIdx = param.indexOf('=');
    if (eqIdx === -1) return param;
    const key = param.slice(0, eqIdx).trim().toLowerCase();
    if (key !== 'charset') return param;
    hasCharset = true;
    const val = param.slice(eqIdx + 1).trim().replace(/^"|"$/g, '').toLowerCase();
    if (val !== 'utf-8') {
      needsUpdate = true;
      return 'charset=utf-8';
    }
    return param;
  });

  if (!hasCharset) {
    return `${raw}; charset=utf-8`;
  }
  if (!needsUpdate) {
    return raw;
  }
  return `${raw.slice(0, semiIdx >= 0 ? semiIdx : raw.length).trim()}; ${nextParams.join('; ')}`;
}

/**
 * Return a shallow copy of a Node HTTP `writeHead` headers object or raw pair array
 * with any `Content-Type` entry normalized to explicit UTF-8.
 *
 * @template T
 * @param {T} headers
 * @param {string | null | undefined} [urlOrPath]
 * @returns {T}
 */
export function normalizeNodeHeaders(headers, urlOrPath) {
  if (!headers || typeof headers !== 'object') return headers;

  if (Array.isArray(headers)) {
    // Raw alternating key/value array: [k0, v0, k1, v1, ...]
    if (headers.length > 0 && typeof headers[0] === 'string') {
      const out = [...headers];
      for (let i = 0; i + 1 < out.length; i += 2) {
        if (String(out[i]).toLowerCase() === 'content-type' && typeof out[i + 1] === 'string') {
          const next = ensureUtf8ContentType(out[i + 1], urlOrPath);
          if (next) out[i + 1] = next;
        }
      }
      return /** @type {T} */ (out);
    }
    return headers;
  }

  const out = { ...headers };
  for (const key of Object.keys(out)) {
    if (key.toLowerCase() === 'content-type' && typeof out[key] === 'string') {
      const next = ensureUtf8ContentType(out[key], urlOrPath);
      if (next) out[key] = next;
    }
  }
  return /** @type {T} */ (out);
}
