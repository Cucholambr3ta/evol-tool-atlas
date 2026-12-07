/**
 * Single source of truth for the validated build output directory (INFRA-01).
 *
 * Vite, copy-static-catalog, verify-atlas, Playwright and preview:candidate all read
 * ATLAS_OUT_DIR through this module. When unset or blank it keeps the historical "dist"
 * directory; alternative targets are strictly restricted to safe top-level "dist-<suffix>"
 * siblings that cannot overlap with dist/, source code, catalog, docs or symlinks.
 */
import fs from 'node:fs';
import path from 'node:path';

export const DEFAULT_OUT_DIR = 'dist';
export const PREVIEW_OUT_DIR = 'dist-preview';

const ALT_OUT_DIR_RE = /^dist-[a-z0-9][a-z0-9._-]{0,62}$/;

function hasControlOrNull(value) {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code < 32 || code === 127) return true;
  }
  return false;
}

function hasUnsafeCharacters(value) {
  return hasControlOrNull(value) || /[?#\\\s]/.test(value);
}

/**
 * Normalise and validate ATLAS_OUT_DIR to "dist" or a top-level "dist-<suffix>".
 *
 * @param {string | undefined | null} raw
 * @returns {string}
 */
export function normalizeOutDir(raw) {
  if (raw === undefined || raw === null) return DEFAULT_OUT_DIR;
  const rawStr = String(raw);
  if (hasControlOrNull(rawStr)) {
    throw new Error(`ATLAS_OUT_DIR contiene caracteres de control inválidos: ${JSON.stringify(raw)}`);
  }
  const trimmed = rawStr.trim();
  if (trimmed === '') return DEFAULT_OUT_DIR;

  if (hasUnsafeCharacters(trimmed) || trimmed.includes('..') || /^[a-z]:/i.test(trimmed)) {
    throw new Error(`ATLAS_OUT_DIR inválido: ${JSON.stringify(raw)} (use "dist" o "dist-<sufijo>")`);
  }
  if (trimmed.startsWith('/')) {
    throw new Error(`ATLAS_OUT_DIR debe ser relativo a la raíz del repositorio: ${JSON.stringify(raw)}`);
  }

  const single = trimmed.endsWith('/') ? trimmed.slice(0, -1) : trimmed;
  if (single === '' || single.includes('/')) {
    throw new Error(`ATLAS_OUT_DIR debe apuntar a un directorio de primer nivel ("dist" o "dist-<sufijo>"): ${JSON.stringify(raw)}`);
  }
  if (single === DEFAULT_OUT_DIR) return DEFAULT_OUT_DIR;
  if (single.endsWith('.') || !ALT_OUT_DIR_RE.test(single)) {
    throw new Error(
      `ATLAS_OUT_DIR inválido: ${JSON.stringify(raw)} (solo se permite "dist" o "dist-<sufijo>" en minúsculas sin "." final)`,
    );
  }
  return single;
}

/**
 * Resolve ATLAS_OUT_DIR safely against a repository root, blocking symlinks, non-directories
 * and any overlap with the default stable dist/ directory.
 *
 * @param {string} workspaceRoot
 * @param {Record<string, string | undefined>} [env]
 * @returns {{ relPath: string, absPath: string, isDefault: boolean }}
 */
export function resolveOutDir(workspaceRoot, env = process.env) {
  const relPath = normalizeOutDir(env.ATLAS_OUT_DIR);
  const isDefault = relPath === DEFAULT_OUT_DIR;
  const realRoot = fs.realpathSync(path.resolve(workspaceRoot));
  const absPath = path.join(realRoot, relPath);

  let st = null;
  try {
    st = fs.lstatSync(absPath);
  } catch (err) {
    if (!err || typeof err !== 'object' || !('code' in err) || err.code !== 'ENOENT') {
      throw err;
    }
  }

  if (st) {
    if (st.isSymbolicLink()) {
      throw new Error(`ATLAS_OUT_DIR no puede ser un enlace simbólico: ${relPath}`);
    }
    if (!st.isDirectory()) {
      throw new Error(`ATLAS_OUT_DIR debe ser un directorio o no existir aún: ${relPath}`);
    }
    const realTarget = fs.realpathSync(absPath);
    if (path.dirname(realTarget) !== realRoot || path.basename(realTarget) !== relPath) {
      throw new Error(`ATLAS_OUT_DIR resuelve fuera de la raíz esperada del repositorio: ${relPath}`);
    }

    if (!isDefault) {
      const defaultPath = path.join(realRoot, DEFAULT_OUT_DIR);
      let defaultLstat = null;
      try {
        defaultLstat = fs.lstatSync(defaultPath);
      } catch (err) {
        if (!err || typeof err !== 'object' || !('code' in err) || err.code !== 'ENOENT') {
          throw err;
        }
      }
      if (defaultLstat) {
        const realDefault = defaultLstat.isSymbolicLink()
          ? path.resolve(defaultPath)
          : fs.realpathSync(defaultPath);
        if (
          realTarget === realDefault ||
          realTarget.startsWith(`${realDefault}${path.sep}`) ||
          realDefault.startsWith(`${realTarget}${path.sep}`) ||
          (st.dev === defaultLstat.dev && st.ino === defaultLstat.ino)
        ) {
          throw new Error(`ATLAS_OUT_DIR (${relPath}) solapa con ${DEFAULT_OUT_DIR}/`);
        }
      }
    }
  }

  return { relPath, absPath, isDefault };
}
