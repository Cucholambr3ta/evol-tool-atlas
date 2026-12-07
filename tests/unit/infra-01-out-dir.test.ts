/**
 * INFRA-01: aislamiento de compilaciones y vistas previas mediante ATLAS_OUT_DIR.
 *
 * Verifica el comportamiento predeterminado (dist/), la normalización de destinos
 * alternativos seguros (dist-preview/ y dist-<sufijo>), el rechazo de catálogo,
 * fuentes, documentación, .git, enlaces simbólicos, solapamientos con dist/ y
 * rutas externas, además del cableado mínimo en build, copia estática, verificación,
 * Playwright y script de preview candidata.
 */
import { afterEach, describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  DEFAULT_OUT_DIR,
  PREVIEW_OUT_DIR,
  normalizeOutDir,
  resolveOutDir,
} from '../../scripts/lib/out-dir.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..', '..');
const readRepo = (rel: string): string => fs.readFileSync(path.join(ROOT, rel), 'utf8');

const tempDirs: string[] = [];
const makeTempWorkspace = (): string => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-outdir-'));
  tempDirs.push(dir);
  return dir;
};

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('INFRA-01: contrato de normalización de ATLAS_OUT_DIR', () => {
  it('mantiene dist como valor predeterminado cuando falta o está vacío', () => {
    expect(DEFAULT_OUT_DIR).toBe('dist');
    expect(PREVIEW_OUT_DIR).toBe('dist-preview');
    for (const raw of [undefined, null, '', '   ', 'dist', 'dist/']) {
      expect(normalizeOutDir(raw)).toBe('dist');
    }
  });

  it('acepta destinos alternativos seguros dist-<sufijo> en primer nivel', () => {
    expect(normalizeOutDir('dist-preview')).toBe('dist-preview');
    expect(normalizeOutDir('dist-preview/')).toBe('dist-preview');
    expect(normalizeOutDir('  dist-ux-01/  ')).toBe('dist-ux-01');
    expect(normalizeOutDir('dist-e3.05b_check')).toBe('dist-e3.05b_check');
  });

  it('rechaza catálogo, fuentes, documentación, .git, rutas anidadas y externas', () => {
    const rejected = [
      '02-catalogo',
      '05-referencias',
      'catalogo.json',
      'SHA256SUMS.txt',
      'src',
      'scripts',
      'tests',
      'public',
      'public/data',
      'docs',
      'reports',
      '.git',
      '.github',
      'node_modules',
      '/',
      '/tmp/dist-preview',
      '../dist-preview',
      './dist-preview',
      'dist/preview',
      'dist-preview/nested',
      'dist-preview//',
      'dist-preview\\x',
      'dist-Preview',
      'dist-a?x',
      'dist-a#x',
      'dist-a x',
      'dist-a\0',
      'dist-a\n',
      'dist-preview.',
      'dist-',
      'C:dist-preview',
    ];
    for (const raw of rejected) {
      expect(() => normalizeOutDir(raw), `debe rechazar ${JSON.stringify(raw)}`).toThrow();
    }
  });
});

describe('INFRA-01: validación de sistema de archivos, symlinks y solapamiento con dist/', () => {
  it('resuelve dist por defecto y dist-preview aislado sobre un workspace limpio', () => {
    const ws = makeTempWorkspace();
    fs.mkdirSync(path.join(ws, 'dist'), { recursive: true });

    const def = resolveOutDir(ws, {});
    expect(def.isDefault).toBe(true);
    expect(def.relPath).toBe('dist');
    expect(def.absPath).toBe(path.join(fs.realpathSync(ws), 'dist'));

    const alt = resolveOutDir(ws, { ATLAS_OUT_DIR: 'dist-preview/' });
    expect(alt.isDefault).toBe(false);
    expect(alt.relPath).toBe('dist-preview');
    expect(alt.absPath).toBe(path.join(fs.realpathSync(ws), 'dist-preview'));

    fs.mkdirSync(alt.absPath, { recursive: true });
    expect(resolveOutDir(ws, { ATLAS_OUT_DIR: 'dist-preview' }).absPath).toBe(alt.absPath);
  });

  it('rechaza enlaces simbólicos hacia dist/, hacia fuera, rotos y archivos regulares', () => {
    const ws = makeTempWorkspace();
    const outside = makeTempWorkspace();
    fs.mkdirSync(path.join(ws, 'dist'), { recursive: true });

    fs.symlinkSync(path.join(ws, 'dist'), path.join(ws, 'dist-link-dist'));
    expect(() => resolveOutDir(ws, { ATLAS_OUT_DIR: 'dist-link-dist' })).toThrow(/enlace simbólico/);

    fs.symlinkSync(outside, path.join(ws, 'dist-link-ext'));
    expect(() => resolveOutDir(ws, { ATLAS_OUT_DIR: 'dist-link-ext' })).toThrow(/enlace simbólico/);

    fs.symlinkSync(path.join(ws, 'no-existe'), path.join(ws, 'dist-link-broken'));
    expect(() => resolveOutDir(ws, { ATLAS_OUT_DIR: 'dist-link-broken' })).toThrow(/enlace simbólico/);

    fs.writeFileSync(path.join(ws, 'dist-file'), 'not-a-dir');
    expect(() => resolveOutDir(ws, { ATLAS_OUT_DIR: 'dist-file' })).toThrow(/directorio/);
  });

  it('también rechaza si dist/ predeterminado fue sustituido por un symlink', () => {
    const ws = makeTempWorkspace();
    const outside = makeTempWorkspace();
    fs.symlinkSync(outside, path.join(ws, 'dist'));
    expect(() => resolveOutDir(ws, {})).toThrow(/enlace simbólico/);
  });
});

describe('INFRA-01: cableado en configuración, scripts y reglas de higiene', () => {
  it('vite.config, copy-static-catalog, verify-atlas y playwright consumen resolveOutDir', () => {
    expect(readRepo('vite.config.ts')).toContain("from './scripts/lib/out-dir.mjs'");
    expect(readRepo('vite.config.ts')).toContain('outDir: OUT_DIR');
    expect(readRepo('scripts/copy-static-catalog.mjs')).toContain("from './lib/out-dir.mjs'");
    expect(readRepo('scripts/verify-atlas.mjs')).toContain("from './lib/out-dir.mjs'");
    expect(readRepo('playwright.config.ts')).toContain("from './scripts/lib/out-dir.mjs'");
    expect(readRepo('playwright.config.ts')).toContain('--outDir ${OUT_DIR}');
  });

  it('package.json, .gitignore y eslint.config preservan preview estable y aíslan dist-*', () => {
    const pkg = JSON.parse(readRepo('package.json')) as { scripts: Record<string, string> };
    expect(pkg.scripts.preview).toBe('vite preview --host 127.0.0.1 --port 4173 --strictPort');
    expect(pkg.scripts['preview:candidate']).toContain('--host 127.0.0.1 --port 4175 --strictPort');
    expect(pkg.scripts['preview:candidate']).toContain('ATLAS_OUT_DIR');
    expect(readRepo('.gitignore')).toMatch(/^dist-\*\/$/m);
    expect(readRepo('eslint.config.mjs')).toContain("'dist-*/**'");
  });
});
