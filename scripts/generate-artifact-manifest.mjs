#!/usr/bin/env node
/**
 * GOV-01 — Genera o verifica el manifiesto de artefactos generados (R5-02).
 *
 * Uso:
 *   node scripts/generate-artifact-manifest.mjs            # escribe el manifiesto
 *   node scripts/generate-artifact-manifest.mjs --check    # falla si está obsoleto
 *
 * El manifiesto se versiona y contiene el SHA-256 y el tamaño de cada artefacto
 * generado declarado en `scripts/governance-exceptions.json`. En CI se ejecuta
 * después de `npm run build`; un manifiesto obsoleto falla cerrado.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  canonicalize,
  computeScopeSha256,
  describeScope,
  GOV_EXCEPTION_ID,
  loadExceptionRecords,
} from './lib/governance-policy.mjs';
import {
  buildArtifactManifest,
  hashGeneratedArtifacts,
} from './lib/generated-artifacts.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const CHECK = process.argv.includes('--check');
const outputArg = process.argv.find((arg) => arg.startsWith('--output='));

function fail(message) {
  console.error(`[ARTIFACT-MANIFEST] ERROR: ${message}`);
  process.exit(2);
}

function main() {
  const records = loadExceptionRecords(ROOT);
  if (!records.ok) fail(records.reason);
  const exception = records.records.find((entry) => entry?.id === GOV_EXCEPTION_ID);
  if (!exception) fail(`no existe la excepción ${GOV_EXCEPTION_ID}`);
  const scope = describeScope(exception);
  if (!scope || scope.generatedPaths.length === 0) {
    fail('la excepción no declara rutas generadas que manifestar');
  }

  const hashed = hashGeneratedArtifacts({ root: ROOT, paths: scope.generatedPaths });
  if (!hashed.ok) fail(hashed.reason);
  const missing = hashed.files.filter((entry) => entry.missing === true);
  if (missing.length > 0) {
    fail(
      `faltan artefactos generados (ejecuta npm run build): ${missing
        .map((entry) => entry.path)
        .join(', ')}`,
    );
  }

  const manifest = buildArtifactManifest({
    files: hashed.files,
    scopeSha256: computeScopeSha256(exception.alcance),
  });
  const outputPath =
    outputArg?.slice('--output='.length) || scope.manifestPath;
  if (typeof outputPath !== 'string' || outputPath === '') {
    fail('no se pudo determinar la ruta del manifiesto');
  }
  const fullPath = path.resolve(ROOT, outputPath);
  const relative = path.relative(ROOT, fullPath);
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    fail(`la ruta del manifiesto escapa del repositorio: ${outputPath}`);
  }

  if (CHECK) {
    if (!fs.existsSync(fullPath)) {
      fail(`no existe el manifiesto versionado ${outputPath}`);
    }
    let current;
    try {
      current = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
    } catch {
      fail(`el manifiesto ${outputPath} no es JSON válido`);
    }
    if (canonicalize(current) !== canonicalize(manifest)) {
      console.error(
        `[ARTIFACT-MANIFEST] ERROR: ${outputPath} está obsoleto respecto a la compilación; ` +
          'ejecuta node scripts/generate-artifact-manifest.mjs y versiona el resultado',
      );
      process.exit(1);
    }
    console.log(`[ARTIFACT-MANIFEST] OK: ${outputPath} coincide con la compilación`);
    return;
  }

  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  console.log(`[ARTIFACT-MANIFEST] escrito ${outputPath} (${manifest.paths.length} rutas)`);
}

main();
