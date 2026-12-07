import type { CatalogIndex, CategoryShard, ToolDetail } from '../types/catalog';
import { DataContractError, validateCatalogIndex, validateCategoryShard } from './contracts';
import { isSafeCatalogPath, isSafePreviewHtmlPath, withBase } from './dom';

export { DataContractError };

/** Parse a JSON body; malformed JSON is a contract error, not a network error. */
async function readJson(res: Response, resource: string): Promise<unknown> {
  const text = await res.text();
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new DataContractError(resource, 'JSON malformado');
  }
}

export class OfflineUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OfflineUnavailableError';
  }
}

let catalogIndexPromise: Promise<CatalogIndex> | null = null;
const shardPromises = new Map<string, Promise<CategoryShard>>();
const toolTextPromises = new Map<string, Promise<string>>();
let uxPreviewManifestPromise: Promise<Record<string, string>> | null = null;

export async function loadCatalogIndex(): Promise<CatalogIndex> {
  if (!catalogIndexPromise) {
    catalogIndexPromise = (async () => {
      try {
        const res = await fetch(withBase('data/catalog-index.json'));
        if (res.status === 503) {
          throw new OfflineUnavailableError('El índice del catálogo no está disponible sin conexión.');
        }
        if (!res.ok) {
          throw new Error(`No se pudo cargar el índice del catálogo (HTTP ${res.status}).`);
        }
        return validateCatalogIndex(await readJson(res, 'el índice del catálogo'));
      } catch (err) {
        catalogIndexPromise = null;
        if (err instanceof OfflineUnavailableError || err instanceof DataContractError) throw err;
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          throw new OfflineUnavailableError('Sin conexión y sin índice en caché local.');
        }
        throw err;
      }
    })();
  }
  return catalogIndexPromise;
}

export async function loadCategoryShard(slug: string): Promise<CategoryShard> {
  const existing = shardPromises.get(slug);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const res = await fetch(withBase(`data/categories/${encodeURIComponent(slug)}.json`));
      if (res.status === 503) {
        throw new OfflineUnavailableError(
          `La categoría "${slug}" todavía no se ha guardado para uso sin conexión.`,
        );
      }
      if (!res.ok) {
        throw new Error(`No se pudo cargar la categoría "${slug}" (HTTP ${res.status}).`);
      }
      const raw = await readJson(res, `la categoría "${slug}"`);
      const index = await loadCatalogIndex().catch(() => null);
      return validateCategoryShard(raw, slug, index);
    } catch (err) {
      shardPromises.delete(slug);
      if (err instanceof OfflineUnavailableError || err instanceof DataContractError) throw err;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        throw new OfflineUnavailableError(
          `No hay conexión para descargar la categoría "${slug}".`,
        );
      }
      throw err;
    }
  })();

  shardPromises.set(slug, promise);
  return promise;
}

/** Test hook: forget cached promises. */
export function resetDataCacheForTests(): void {
  catalogIndexPromise = null;
  shardPromises.clear();
  toolTextPromises.clear();
  uxPreviewManifestPromise = null;
}

/**
 * Fetch an authorized documentary resource (GUIA.md, SKILL.md, casos-uso.json, evidencias.json)
 * through the same service-worker / offline path used by the rest of the Atlas.
 */
export async function loadToolTextResource(relPath: string): Promise<string> {
  if (!isSafeCatalogPath(relPath)) {
    throw new DataContractError(relPath, 'ruta documental fuera del catálogo permitido');
  }
  const existing = toolTextPromises.get(relPath);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const res = await fetch(withBase(relPath));
      if (res.status === 503) {
        throw new OfflineUnavailableError(
          `El recurso "${relPath}" todavía no está guardado para consulta sin conexión.`,
        );
      }
      if (!res.ok) {
        throw new Error(`No se pudo cargar "${relPath}" (HTTP ${res.status}).`);
      }
      return await res.text();
    } catch (err) {
      toolTextPromises.delete(relPath);
      if (err instanceof OfflineUnavailableError || err instanceof DataContractError) throw err;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        throw new OfflineUnavailableError(
          `Sin conexión y sin copia en caché local para "${relPath}".`,
        );
      }
      throw err;
    }
  })();

  toolTextPromises.set(relPath, promise);
  return promise;
}

export async function loadToolJsonResource(relPath: string): Promise<Record<string, unknown>> {
  const raw = await loadToolTextResource(relPath);
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    throw new DataContractError(relPath, 'JSON malformado');
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new DataContractError(relPath, 'el recurso JSON debe ser un objeto');
  }
  return parsed as Record<string, unknown>;
}

/**
 * Optional manifest mapping tool IDs to their UX-01 standalone HTML preview variant.
 * Returns an empty map cleanly if preview variants are not published.
 */
export async function loadUxPreviewManifest(): Promise<Record<string, string>> {
  if (!uxPreviewManifestPromise) {
    uxPreviewManifestPromise = (async () => {
      try {
        const res = await fetch(withBase('ux-01-preview/manifest.json'));
        if (!res.ok) return {};
        const parsed = (await res.json()) as unknown;
        if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {};
        const variants = (parsed as { variants?: unknown }).variants;
        if (typeof variants !== 'object' || variants === null || Array.isArray(variants)) return {};
        const safe: Record<string, string> = {};
        for (const [id, href] of Object.entries(variants)) {
          if (typeof href === 'string' && isSafePreviewHtmlPath(href)) {
            safe[id] = href;
          }
        }
        return safe;
      } catch {
        return {};
      }
    })();
  }
  return uxPreviewManifestPromise;
}

export async function loadToolDetail(toolId: string): Promise<ToolDetail | null> {
  const index = await loadCatalogIndex();
  const summary = index.tools.find((t) => t.id === toolId);
  if (!summary) return null;
  const shard = await loadCategoryShard(summary.categorySlug);
  return shard.tools.find((t) => t.id === toolId) ?? null;
}
