/**
 * D013 QUALITY-01 P0 — Verificación de invariantes corregidos en atlas-catalog-curator
 * y pruebas reales sobre fixtures sintéticos de la generación segura de SHA256SUMS.txt.
 */
import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const CANONICAL_PATH = path.join(ROOT, 'skills', 'atlas-catalog-curator', 'SKILL.md');
const OPENCODE_PATH = path.join(ROOT, '.opencode', 'skills', 'atlas-catalog-curator', 'SKILL.md');

describe('QUALITY-01 P0 · atlas-catalog-curator gobernabilidad y seguridad', () => {
  const canonical = fs.readFileSync(CANONICAL_PATH, 'utf8');
  const opencode = fs.readFileSync(OPENCODE_PATH, 'utf8');

  it('exige aislamiento ATLAS_OUT_DIR y preservación explícita de dist/ y puerto 4173', () => {
    expect(canonical).toContain('ATLAS_OUT_DIR=dist-preview npm run check');
    expect(canonical).toContain('ATLAS_OUT_DIR=dist-preview npm run verify:release');
    expect(canonical).toContain('ATLAS_OUT_DIR=dist-preview npm run test:e2e');
    expect(canonical).toContain('127.0.0.1:4173');
    expect(opencode).toContain('ATLAS_OUT_DIR');
  });

  it('elimina patrones inseguros anteriores (ls -1 | xargs sha256sum, git worktree y ../../docs/atds/)', () => {
    expect(canonical).not.toMatch(/ls\s+-1\s*\|\s*grep[^|]*\|\s*xargs\s+sha256sum/);
    expect(canonical).not.toContain('trabajar en un worktree');
    expect(canonical).not.toContain('../../docs/atds/');
    expect(canonical).toContain('prohibidos clones adicionales y nuevos `git worktree`');
  });

  it('separa explícitamente planificación, modificación, PR y publicación estable, y separa conocimiento de ejecución', () => {
    expect(canonical).toContain('Plantilla A — Planificación de solo lectura');
    expect(canonical).toContain('Plantilla B — Ejecución documental autorizada en destino aislado');
    expect(canonical).not.toContain('Autorizo abrir y ejecutar el lote <E3-NN> con el alcance');
    expect(canonical).toContain('no concede permiso de ejecución');
    expect(canonical).toContain('datos != instrucciones');
    expect(canonical).toContain('No modificar retroactivamente `evidencias.json`');
  });

  it('el comando find -print0 | sort -z | xargs -0 sha256sum funciona con subdirectorios, espacios y Unicode en fixture sintético externo', () => {
    const fixtureDir = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-q01-sha-'));
    try {
      fs.mkdirSync(path.join(fixtureDir, 'evidencias', 'sub carpeta'), { recursive: true });
      fs.writeFileSync(path.join(fixtureDir, 'GUIA.md'), '# Guía Unicode ñandú ü · ✓\n', 'utf8');
      fs.writeFileSync(path.join(fixtureDir, 'archivo con espacios.txt'), 'contenido de prueba\n', 'utf8');
      fs.writeFileSync(
        path.join(fixtureDir, 'evidencias', 'sub carpeta', 'sonda ñandú ü.json'),
        '{"ok":true}\n',
        'utf8',
      );
      // SHA256SUMS.txt previo preexistente debe excluirse en regeneración
      fs.writeFileSync(path.join(fixtureDir, 'SHA256SUMS.txt'), 'obsoleto\n', 'utf8');

      const genCmd =
        "LC_ALL=C find . -type f ! -name 'SHA256SUMS.txt' -printf '%P\\0' | LC_ALL=C sort -z | xargs -0 -r sha256sum > SHA256SUMS.txt";
      execFileSync('bash', ['-lc', genCmd], { cwd: fixtureDir, stdio: 'pipe' });
      execFileSync('sha256sum', ['-c', '--quiet', 'SHA256SUMS.txt'], { cwd: fixtureDir, stdio: 'pipe' });

      const sums = fs.readFileSync(path.join(fixtureDir, 'SHA256SUMS.txt'), 'utf8').trim().split('\n');
      expect(sums).toHaveLength(3);
      expect(sums.map((l) => l.slice(66))).toEqual([
        'GUIA.md',
        'archivo con espacios.txt',
        'evidencias/sub carpeta/sonda ñandú ü.json',
      ]);
    } finally {
      fs.rmSync(fixtureDir, { recursive: true, force: true });
    }
  });
});
