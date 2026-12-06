/**
 * GOV-01 — Evidencia local de artefactos generados (R5-02).
 *
 * Los artefactos generados (`dist/`, `public/data/`) están ignorados por Git y
 * no pueden leerse con la API de contenidos. El gate de publicación los hashea
 * desde el árbol compilado y los compara con el manifiesto versionado que fue
 * aprobado. Un archivo ausente se representa explícitamente y bloquea; nunca se
 * convierte en un digest válido por el hecho de faltar en ambos lados.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import { isSafeScopePath, validateScopePaths } from './governance-policy.mjs';

export class GeneratedArtifactError extends Error {
  constructor(message, { code = 'GENERATED_ARTIFACT_ERROR' } = {}) {
    super(message);
    this.name = 'GeneratedArtifactError';
    this.code = code;
  }
}

/**
 * Hashea los artefactos generados declarados. Devuelve `{ok, files}`; una ruta
 * ausente produce `{path, missing:true}` para que el evaluador la bloquee.
 */
export function hashGeneratedArtifacts({ root, paths }) {
  if (typeof root !== 'string' || root === '') {
    return { ok: false, code: 'INVALID_ROOT', reason: 'raíz de compilación inválida' };
  }
  const config = validateScopePaths(paths);
  if (!config.ok) return config;

  const resolvedRoot = path.resolve(root);
  const files = [];
  for (const scopePath of config.paths) {
    if (!isSafeScopePath(scopePath)) {
      return {
        ok: false,
        code: 'INVALID_SCOPE_PATH',
        reason: `ruta de artefacto inválida: ${scopePath}`,
      };
    }
    const fullPath = path.resolve(resolvedRoot, scopePath);
    const relative = path.relative(resolvedRoot, fullPath);
    if (relative.startsWith('..') || path.isAbsolute(relative)) {
      return {
        ok: false,
        code: 'SCOPE_PATH_ESCAPE',
        reason: `la ruta escapa de la raíz de compilación: ${scopePath}`,
      };
    }
    let stat;
    try {
      stat = fs.statSync(fullPath);
    } catch {
      files.push({ path: scopePath, missing: true });
      continue;
    }
    if (!stat.isFile()) {
      files.push({ path: scopePath, missing: true });
      continue;
    }
    const bytes = fs.readFileSync(fullPath);
    files.push({
      path: scopePath,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      size: bytes.length,
    });
  }
  return { ok: true, files };
}

/**
 * Construye el manifiesto canónico de artefactos generados. El orden es estable
 * (rutas ordenadas) para que el archivo versionado no cambie por el orden de
 * lectura.
 */
export function buildArtifactManifest({ files, scopeSha256 }) {
  const normalized = [...files]
    .map((entry) => ({
      path: entry.path,
      sha256: entry.sha256,
      size: entry.size,
    }))
    .sort((a, b) => a.path.localeCompare(b.path));
  return {
    version: 1,
    alcance_sha256: scopeSha256,
    paths: normalized,
  };
}
