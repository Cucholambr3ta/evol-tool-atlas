/// <reference lib="webworker" />
import { clientsClaim } from 'workbox-core';
import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
} from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { ensureUtf8ContentType } from '../scripts/lib/content-encoding.mjs';

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<string | { url: string; revision: string | null }>;
};

/** Runtime cache filled while browsing online (network-first refresh). */
const CATALOG_CACHE_NAME = 'evol-atlas-catalog-v1';
/** Verified offline revisions and their pointer, written by src/lib/offline.ts. */
const OFFLINE_CACHE_PREFIX = 'evol-atlas-offline-';
const OFFLINE_META_CACHE = 'evol-atlas-offline-meta';
const OFFLINE_STATE_URL = '/__evol-atlas/offline-state.json';
const FALLBACK_CSP = "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

/**
 * Cached copy of a catalogue resource when the network fails. Order: the active
 * verified revision, then the runtime cache, then any other offline revision
 * (a partially downloaded new revision or the previous one during an update).
 */
async function matchOffline(request: Request): Promise<Response | undefined> {
  const meta = await caches.open(OFFLINE_META_CACHE);
  const stateRes = await meta.match(OFFLINE_STATE_URL);
  let activeName: string | null = null;
  if (stateRes) {
    try {
      const state = (await stateRes.json()) as { activeVersion?: string };
      if (typeof state.activeVersion === 'string') activeName = `${OFFLINE_CACHE_PREFIX}${state.activeVersion}`;
    } catch {
      activeName = null;
    }
  }
  if (activeName && (await caches.has(activeName))) {
    const hit = await (await caches.open(activeName)).match(request);
    if (hit) return hit;
  }
  const runtime = await (await caches.open(CATALOG_CACHE_NAME)).match(request);
  if (runtime) return runtime;
  for (const name of await caches.keys()) {
    if (!name.startsWith(OFFLINE_CACHE_PREFIX) || name === OFFLINE_META_CACHE || name === activeName) continue;
    const hit = await (await caches.open(name)).match(request);
    if (hit) return hit;
  }
  return undefined;
}
function ensureUtf8Response(response: Response, pathname: string): Response {
  if (response.type === 'opaque' || response.status === 204 || response.status === 304) {
    return response;
  }
  const current = response.headers.get('Content-Type');
  const normalized = ensureUtf8ContentType(current, pathname);
  if (!normalized || normalized === current) {
    return response;
  }
  const headers = new Headers(response.headers);
  headers.set('Content-Type', normalized);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

const NETWORK_TIMEOUT_MS = 4000;

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();

function getBasePath(): string {
  const scopeUrl = new URL(self.registration.scope);
  return scopeUrl.pathname.endsWith('/') ? scopeUrl.pathname : `${scopeUrl.pathname}/`;
}

function buildOfflineFallbackHtml(basePath: string, targetPath: string): string {
  const escapedTarget = targetPath
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="color-scheme" content="light dark" />
  <title>Contenido no disponible sin conexión · Evol Tool Atlas</title>
  <style>
    :root {
      color-scheme: light dark;
      --canvas: #f6f3ed;
      --surface: #fffdf7;
      --text: #30383c;
      --muted: #4d4b48;
      --accent: #365568;
      --on-accent: #ffffff;
      --border: #9b8793;
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --canvas: #191b1e;
        --surface: #27292d;
        --text: #faf8f0;
        --muted: #ccc9c1;
        --accent: #f6f3ed;
        --on-accent: #30383c;
        --border: #a98a9f;
      }
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
      padding: 24px;
      background: var(--canvas);
      color: var(--text);
      font: 14px/1.6 "Atkinson Hyperlegible", system-ui, sans-serif;
    }
    main {
      width: min(560px, 100%);
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 28px;
    }
    h1 {
      margin: 0 0 10px;
      font: 700 1.45rem/1.2 "Manrope", system-ui, sans-serif;
    }
    p { margin: 0 0 14px; color: var(--muted); }
    code { word-break: break-all; color: var(--text); }
    .actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 20px; }
    a {
      display: inline-flex;
      align-items: center;
      padding: 10px 16px;
      border-radius: 10px;
      border: 1px solid var(--border);
      text-decoration: none;
      font-weight: 600;
      color: var(--text);
    }
    a.primary {
      background: var(--accent);
      color: var(--on-accent);
      border-color: var(--accent);
    }
  </style>
</head>
<body>
  <main>
    <h1>Contenido no disponible sin conexión</h1>
    <p>Este documento del catálogo todavía no se ha guardado en el almacenamiento local del navegador:</p>
    <p><code>${escapedTarget}</code></p>
    <p>Conéctate a la red o abre el gestor offline para descargar el catálogo documental completo.</p>
    <div class="actions">
      <a class="primary" href="${basePath}#/offline">Abrir centro offline</a>
      <a href="${basePath}">Volver a Evol Tool Atlas</a>
    </div>
  </main>
</body>
</html>`;
}

self.addEventListener('activate', (event) => {
  clientsClaim();
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith('evol-atlas-catalog-') && key !== CATALOG_CACHE_NAME)
          .map((key) => caches.delete(key)),
      ),
    ),
  );
});

self.addEventListener('message', (event) => {
  const payload = event.data as { type?: string } | null;
  if (payload && payload.type === 'SKIP_WAITING') {
    void self.skipWaiting();
  }
});

// Serve catalog JSON shards, static reference reports, and individual HTML sheets from CacheStorage
registerRoute(
  ({ url, sameOrigin }) => {
    if (!sameOrigin) return false;
    const base = getBasePath();
    const rel = url.pathname.startsWith(base) ? url.pathname.slice(base.length) : url.pathname;
    return (
      rel.startsWith('data/categories/') ||
      rel.startsWith('02-catalogo/') ||
      rel.startsWith('05-referencias/') ||
      rel.startsWith('skills/') ||
      rel.startsWith('docs/atds/') ||
      rel.startsWith('ux-01-preview/') ||
      rel === 'catalogo.json' ||
      rel === 'SHA256SUMS.txt'
    );
  },
  async ({ request, url }) => {
    // Network-first: the catalog is served by the local service, so a live copy is
    // always preferred (keeps catalog updates visible) and refreshes the cache.
    // The cached copy is used only when the server is unreachable (offline mode).
    const cache = await caches.open(CATALOG_CACHE_NAME);
    // The offline downloader stores verified copies itself; do not duplicate them.
    if (request.headers.get('X-Atlas-Offline-Download') === '1') {
      const dlRes = await fetch(request, { cache: 'no-cache' });
      return ensureUtf8Response(dlRes, url.pathname);
    }
    try {
      // The timeout only bounds the wait for the response headers. A signal that
      // stays armed (AbortSignal.timeout) would also abort the body stream and
      // truncate large shards on slow hosts.
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), NETWORK_TIMEOUT_MS);
      let response: Response;
      try {
        response = await fetch(request, { cache: 'no-cache', signal: controller.signal });
      } finally {
        clearTimeout(timer);
      }
      if (response.ok && response.status === 200) {
        const normalized = ensureUtf8Response(response, url.pathname);
        try {
          await cache.put(request, normalized.clone());
        } catch {
          // Recover gracefully if storage quota is full; still deliver live response.
        }
        return normalized;
      }
      const cachedOnError = await matchOffline(request);
      return cachedOnError ? ensureUtf8Response(cachedOnError, url.pathname) : ensureUtf8Response(response, url.pathname);
    } catch {
      const cached = await matchOffline(request);
      if (cached) {
        return ensureUtf8Response(cached, url.pathname);
      }
      const base = getBasePath();
      const accept = request.headers.get('accept') ?? '';
      if (accept.includes('text/html') || url.pathname.endsWith('.html')) {
        return new Response(buildOfflineFallbackHtml(base, url.pathname), {
          status: 503,
          statusText: 'Offline Unavailable',
          headers: { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': FALLBACK_CSP },
        });
      }
      return new Response(
        JSON.stringify({
          error: 'offline_unavailable',
          message: 'Recurso no disponible en caché local sin conexión.',
          path: url.pathname,
        }),
        {
          status: 503,
          statusText: 'Offline Unavailable',
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
        },
      );
    }
  },
);

// App shell navigation handler (never hijacks static 02-catalogo or 05-referencias pages)
const basePath = getBasePath();
const shellHandler = createHandlerBoundToURL(`${basePath}index.html`);
const navigationRoute = new NavigationRoute(shellHandler, {
  denylist: [
    /\/02-catalogo\//,
    /\/05-referencias\//,
    /\/skills\//,
    /\/docs\/atds\//,
    /\/ux-01-preview\//,
    /\/catalogo\.json$/,
    /\/SHA256SUMS\.txt$/,
  ],
});
registerRoute(navigationRoute);
