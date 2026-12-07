/**
 * UTF-01 — Regression suite for UTF-8 Content-Type headers, middleware writeHead normalization,
 * offline CacheStorage normalization, Spanish/Unicode rendering fidelity, and corpus byte integrity.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  UTF8_MIME_BY_EXT,
  ensureUtf8ContentType,
  extractExtFromUrl,
  isUtf8TextualMediaType,
  normalizeNodeHeaders,
} from '../../scripts/lib/content-encoding.mjs';
import { createDevStaticMiddleware } from '../../scripts/lib/dev-static.mjs';
import { parseFrontmatter, parseMarkdownBlocks, renderMarkdownToHtml } from '../../scripts/lib/markdown-doc.mjs';
import { normalizeUseCasesDocument } from '../../scripts/lib/doc-presentation.mjs';
import {
  DOCUMENT_CSP_HEADER,
  applyUtf8CharsetHook,
  createSecurityHeadersMiddleware,
} from '../../scripts/lib/security-headers.mjs';
import {
  cacheNameForVersion,
  downloadCatalogOffline,
  resetOfflineManifestForTests,
} from '../../src/lib/offline';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const sha256Hex = (data: Buffer | string) => createHash('sha256').update(data).digest('hex');

const MANDATORY_SAMPLE: ReadonlyArray<{ id: string; dir: string }> = [
  { id: 'miri', dir: '02-catalogo/pruebas-tecnicas/miri' },
  { id: 'cargo-fuzz', dir: '02-catalogo/pruebas-tecnicas/cargo-fuzz' },
  { id: 'mcp-inspector', dir: '02-catalogo/pruebas-tecnicas/mcp-inspector' },
  { id: 'dm-flakey', dir: '02-catalogo/pruebas-tecnicas/dm-flakey' },
  { id: 'dm-log-writes', dir: '02-catalogo/pruebas-tecnicas/dm-log-writes' },
  { id: 'gitleaks', dir: '02-catalogo/pruebas-tecnicas/gitleaks' },
  { id: 'cargo-audit', dir: '02-catalogo/pruebas-tecnicas/cargo-audit' },
  { id: 'bluediving', dir: '02-catalogo/seguridad/catalogo/bluediving' },
];

describe('UTF-01 · Normalización transversal de Content-Type y sirv writeHead', () => {
  it('añade ; charset=utf-8 a tipos textuales y preserva tipos binarios', () => {
    expect(extractExtFromUrl('/evol-tool-atlas/02-catalogo/miri/GUIA.md?v=1#top')).toBe('.md');
    expect(isUtf8TextualMediaType('text/markdown')).toBe(true);
    expect(isUtf8TextualMediaType('application/json')).toBe(true);
    expect(isUtf8TextualMediaType('application/problem+json')).toBe(true);
    expect(isUtf8TextualMediaType('image/png')).toBe(false);

    expect(ensureUtf8ContentType('text/markdown', 'miri/GUIA.md')).toBe('text/markdown; charset=utf-8');
    expect(ensureUtf8ContentType('application/json', 'miri/casos-uso.json')).toBe('application/json; charset=utf-8');
    expect(ensureUtf8ContentType('text/plain', 'miri/SHA256SUMS.txt')).toBe('text/plain; charset=utf-8');
    expect(ensureUtf8ContentType('text/html', 'miri/index.html')).toBe('text/html; charset=utf-8');
    expect(ensureUtf8ContentType(null, 'miri/SKILL.md')).toBe(UTF8_MIME_BY_EXT['.md']);
    expect(ensureUtf8ContentType('application/octet-stream', 'miri/GUIA.md')).toBe('text/markdown; charset=utf-8');
    expect(ensureUtf8ContentType('text/markdown; charset=iso-8859-1', 'miri/GUIA.md')).toBe(
      'text/markdown; charset=utf-8',
    );
    expect(ensureUtf8ContentType('text/markdown; charset=UTF-8', 'miri/GUIA.md')).toBe('text/markdown; charset=UTF-8');
    expect(ensureUtf8ContentType('image/png', 'icons/icon-192.png')).toBe('image/png');
  });

  it('normaliza objetos y arrays de cabeceras Node sin mutar la entrada', () => {
    const rawObj = { 'Content-Type': 'text/markdown', ETag: 'W/"1"' };
    const normalizedObj = normalizeNodeHeaders(rawObj, 'miri/GUIA.md');
    expect(normalizedObj).toEqual({ 'Content-Type': 'text/markdown; charset=utf-8', ETag: 'W/"1"' });
    expect(rawObj['Content-Type']).toBe('text/markdown');

    const rawArr = ['Content-Type', 'application/json', 'Cache-Control', 'no-cache'];
    const normalizedArr = normalizeNodeHeaders(rawArr, 'miri/casos-uso.json');
    expect(normalizedArr).toEqual(['Content-Type', 'application/json; charset=utf-8', 'Cache-Control', 'no-cache']);
    expect(rawArr[1]).toBe('application/json');
  });

  it('intercepta writeHead al estilo de vite preview/sirv y conserva cabeceras CSP', () => {
    const sent: Array<{ code: number; msg?: string; headers?: unknown }> = [];
    const headerStore = new Map<string, string>();
    const fakeRes = {
      setHeader(name: string, value: string) {
        headerStore.set(name.toLowerCase(), value);
      },
      getHeader(name: string) {
        return headerStore.get(name.toLowerCase());
      },
      writeHead(code: number, a?: unknown, b?: unknown) {
        if (typeof a === 'string') {
          sent.push({ code, msg: a, headers: b });
        } else {
          sent.push({ code, headers: a });
        }
        return this;
      },
    } as unknown as ServerResponse;

    const req = { url: '/evol-tool-atlas/02-catalogo/pruebas-tecnicas/miri/GUIA.md' } as IncomingMessage;
    let passedNext = false;
    createSecurityHeadersMiddleware('/evol-tool-atlas/')(req, fakeRes, () => {
      passedNext = true;
    });
    expect(passedNext).toBe(true);
    expect(headerStore.get('content-security-policy')).toBe(DOCUMENT_CSP_HEADER);
    expect(headerStore.get('x-content-type-options')).toBe('nosniff');

    fakeRes.setHeader('Content-Type', 'text/markdown');
    expect(headerStore.get('content-type')).toBe('text/markdown; charset=utf-8');

    // Simula sirv sobrescribiendo Content-Type dentro de writeHead(200, headers)
    fakeRes.writeHead(200, { 'Content-Type': 'text/markdown', 'Content-Length': '10305' });
    expect(sent[0]?.headers).toEqual({
      'Content-Type': 'text/markdown; charset=utf-8',
      'Content-Length': '10305',
    });

    // No modifica binarios PNG aunque pasen por writeHead
    const pngRes = {
      setHeader(name: string, value: string) {
        headerStore.set(`png:${name.toLowerCase()}`, value);
      },
      getHeader(name: string) {
        return headerStore.get(`png:${name.toLowerCase()}`);
      },
      writeHead(_code: number, headers: Record<string, string>) {
        return headers;
      },
    } as unknown as ServerResponse;
    applyUtf8CharsetHook({ url: '/evol-tool-atlas/icons/icon-192.png' }, pngRes);
    const outPng = (pngRes.writeHead as unknown as (c: number, h: Record<string, string>) => Record<string, string>)(200, {
      'Content-Type': 'image/png',
    });
    expect(outPng['Content-Type']).toBe('image/png');
  });

  it('el middleware dev estático usa charset=utf-8 para Markdown real del catálogo', async () => {
    const mw = createDevStaticMiddleware('/evol-tool-atlas/', ROOT);
    const headers: Record<string, string> = {};
    const status = await new Promise<number>((resolve) => {
      let ended = false;
      const fake = {
        statusCode: 200,
        setHeader(k: string, v: string) {
          headers[k.toLowerCase()] = v;
        },
        write: () => true,
        end: () => {
          if (!ended) {
            ended = true;
            resolve(fake.statusCode);
          }
        },
        on() {
          return this;
        },
        once() {
          return this;
        },
        emit() {
          return true;
        },
      };
      mw({ url: '/evol-tool-atlas/02-catalogo/pruebas-tecnicas/miri/GUIA.md' } as IncomingMessage, fake as unknown as ServerResponse, () => {
        resolve(-1);
      });
    });
    expect(status).toBe(200);
    expect(headers['content-type']).toBe('text/markdown; charset=utf-8');
  });
});

describe('UTF-01 · Cobertura español, Unicode, Frontmatter, código y JSON', () => {
  it('conserva íntegramente vocales acentuadas, ñ/Ñ/ü, ¿¡, separadores ·/— y Unicode en Markdown, YAML y JSON', () => {
    const sampleDoc = [
      '---',
      'name: atlas-unicode-test',
      'description: Revisión técnica · Señalización ¿válida? ¡Sí! — Übung ÁÉÍÓÚ ñÑ → ≥ ≠ ✓',
      '---',
      '',
      '# Guía técnica · Introducción — Código fuente',
      '',
      'Vocales: á, é, í, ó, ú, Á, É, Í, Ó, Ú, ñ, Ñ, ü.',
      'Signos y tipografía: ¿Cómo? ¡Correcto! Separador · raya — flecha → comparación ≥ ≠ marca ✓.',
      '',
      '```rust',
      '// Comentario Unicode: verificación técnica · línea — ñ/ü',
      'let aviso = "¿Revisión técnica? ¡Ágil!";',
      '```',
      '',
      '| Campo | Símbolo |',
      '| --- | --- |',
      '| Índice | `≥ 99%` · `✓` |',
    ].join('\n');

    const fm = parseFrontmatter(sampleDoc);
    expect(fm.hasFrontmatter).toBe(true);
    expect(fm.frontmatter.find((x) => x.key === 'description')?.value).toBe(
      'Revisión técnica · Señalización ¿válida? ¡Sí! — Übung ÁÉÍÓÚ ñÑ → ≥ ≠ ✓',
    );
    expect(fm.raw).toBe(sampleDoc);

    const html = renderMarkdownToHtml(parseMarkdownBlocks(fm.body));
    for (const token of [
      'Guía técnica · Introducción — Código fuente',
      'á, é, í, ó, ú, Á, É, Í, Ó, Ú, ñ, Ñ, ü',
      '¿Cómo? ¡Correcto!',
      'Separador · raya — flecha → comparación ≥ ≠ marca ✓',
      '// Comentario Unicode: verificación técnica · línea — ñ/ü',
      '≥ 99%',
    ]) {
      expect(html).toContain(token);
    }

    const useCasesJson = JSON.stringify({
      nota: 'Pruebas ¿válidas? ¡Sí! — Diseño ñandú ü ÁÉÍÓÚ · → ≥ ≠ ✓',
      casos: [
        {
          id: 'CU-UNI-01',
          titulo: 'Validación UTF-8 · Árbol Ñandú',
          objetivo: 'Comprobar áéíóú ÁÉÍÓÚ ñÑ ü ¿¡ · — → ≥ ≠ ✓ sin mojibake',
          estado: 'propuesto_no_ejecutado',
        },
      ],
    });
    const parsedCases = normalizeUseCasesDocument(JSON.parse(useCasesJson));
    expect(parsedCases.nota).toBe('Pruebas ¿válidas? ¡Sí! — Diseño ñandú ü ÁÉÍÓÚ · → ≥ ≠ ✓');
    expect(parsedCases.casos[0]?.objetivo).toBe('Comprobar áéíóú ÁÉÍÓÚ ñÑ ü ¿¡ · — → ≥ ≠ ✓ sin mojibake');
  });

  it('los archivos fuente de la muestra obligatoria (Tanda 2, cargo-audit y bluediving) son UTF-8 estricto sin BOM ni mojibake', () => {
    const decoder = new TextDecoder('utf-8', { fatal: true });
    const mojibakeRe = /Ã[¡©­³º±¼]|Â[·¡¿]|â€[”œ™“—–]/;
    let checkedFiles = 0;

    for (const sample of MANDATORY_SAMPLE) {
      for (const file of ['GUIA.md', 'SKILL.md', 'README.md']) {
        const fullPath = path.join(ROOT, sample.dir, file);
        if (!fs.existsSync(fullPath)) continue;
        checkedFiles += 1;
        const buf = fs.readFileSync(fullPath);
        expect(buf.subarray(0, 3).equals(Buffer.from([0xef, 0xbb, 0xbf])), `${sample.id}/${file} BOM`).toBe(false);
        const text = decoder.decode(buf);
        expect(mojibakeRe.test(text), `${sample.id}/${file} mojibake en disco`).toBe(false);
      }
    }
    expect(checkedFiles).toBe(22);
  });
});

describe('UTF-01 · Normalización al descargar en almacenamiento offline', () => {
  class MemCache {
    store = new Map<string, Response>();
    private key(r: RequestInfo | URL): string {
      const u = typeof r === 'string' ? r : r instanceof URL ? r.href : r.url;
      return new URL(u, 'http://atlas.test').href;
    }
    async match(r: RequestInfo | URL) {
      return this.store.get(this.key(r))?.clone();
    }
    async put(r: RequestInfo | URL, res: Response) {
      this.store.set(this.key(r), res.clone());
    }
    async delete(r: RequestInfo | URL) {
      return this.store.delete(this.key(r));
    }
    async keys() {
      return [...this.store.keys()].map((url) => ({ url }));
    }
  }
  class MemCacheStorage {
    caches = new Map<string, MemCache>();
    async open(name: string) {
      let c = this.caches.get(name);
      if (!c) {
        c = new MemCache();
        this.caches.set(name, c);
      }
      return c;
    }
    async has(name: string) {
      return this.caches.has(name);
    }
    async delete(name: string) {
      return this.caches.delete(name);
    }
    async keys() {
      return [...this.caches.keys()];
    }
  }

  let storage: MemCacheStorage;

  beforeEach(() => {
    storage = new MemCacheStorage();
    resetOfflineManifestForTests();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    resetOfflineManifestForTests();
  });

  it('normaliza Content-Type sin charset a UTF-8 al persistir caché offline manteniendo SHA-256 exacto', async () => {
    const mdBytes = Buffer.from('# Miri · Guía técnica — ¿Válido? ✓\n', 'utf8');
    const jsonBytes = Buffer.from('{"nota":"Introducción · Código ñ/ü"}\n', 'utf8');
    const items = [
      { url: '02-catalogo/pruebas-tecnicas/miri/GUIA.md', kind: 'tool-resource', sha256: sha256Hex(mdBytes), bytes: mdBytes.length },
      { url: '02-catalogo/pruebas-tecnicas/miri/casos-uso.json', kind: 'tool-resource', sha256: sha256Hex(jsonBytes), bytes: jsonBytes.length },
    ];
    const manifest = {
      schema: 'evol-tool-atlas/offline-manifest/2',
      revision: sha256Hex('utf01-test-rev'),
      version: 'utf01testver01',
      totalFiles: 2,
      totalBytes: mdBytes.length + jsonBytes.length,
      items,
    };

    vi.stubGlobal('caches', storage);
    vi.stubGlobal('self', { location: { origin: 'http://atlas.test' } });
    vi.stubGlobal('fetch', async (url: string) => {
      const rel = String(url).replace(/^\//, '');
      if (rel === 'data/offline-manifest.json') {
        return new Response(JSON.stringify(manifest), { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      if (rel.endsWith('GUIA.md')) {
        return new Response(mdBytes, {
          status: 200,
          headers: { 'Content-Type': 'text/markdown', 'Content-Security-Policy': DOCUMENT_CSP_HEADER },
        });
      }
      if (rel.endsWith('casos-uso.json')) {
        return new Response(jsonBytes, { status: 200, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response('404', { status: 404 });
    });

    const final = await downloadCatalogOffline(() => {}, new AbortController().signal);
    expect(final.currentPhase).toBe('complete');

    const cache = await storage.open(cacheNameForVersion(manifest.version));
    const cachedMd = await cache.match('/02-catalogo/pruebas-tecnicas/miri/GUIA.md');
    const cachedJson = await cache.match('/02-catalogo/pruebas-tecnicas/miri/casos-uso.json');

    expect(cachedMd?.headers.get('Content-Type')).toBe('text/markdown; charset=utf-8');
    expect(cachedMd?.headers.get('Content-Security-Policy')).toBe(DOCUMENT_CSP_HEADER);
    expect(cachedMd?.headers.get('X-Atlas-Sha256')).toBe(sha256Hex(mdBytes));
    expect(Buffer.from(await cachedMd!.arrayBuffer()).equals(mdBytes)).toBe(true);
    expect(cachedJson?.headers.get('Content-Type')).toBe('application/json; charset=utf-8');
  });
});
