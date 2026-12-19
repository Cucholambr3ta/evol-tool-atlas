/**
 * D013 + D013.1 QUALITY-01 P0 — Verificación de invariantes y precedencia normativa en
 * atlas-catalog-curator, más pruebas reales sobre fixtures sintéticos de la generación
 * atómica y segura de SHA256SUMS.txt.
 */
import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const CANONICAL_PATH = path.join(ROOT, 'skills', 'atlas-catalog-curator', 'SKILL.md');
const OPENCODE_PATH = path.join(ROOT, '.opencode', 'skills', 'atlas-catalog-curator', 'SKILL.md');
const METHODOLOGY_PATH = path.join(ROOT, 'docs', 'atds', 'METODOLOGIA-ENRIQUECIMIENTO-INCREMENTAL.md');

/** Bloque POSIX exactamente equivalente al §3 paso 9 de skills/atlas-catalog-curator/SKILL.md */
const ATOMIC_CHECKSUM_SCRIPT = `
set -euo pipefail
tmp=".SHA256SUMS.txt.tmp.$$"
cleanup() { rm -f "$tmp"; }
trap cleanup EXIT
if [ -n "$(LC_ALL=C find . -type l -print -quit)" ]; then
  echo "ERROR: enlaces simbólicos no permitidos en manifiesto SHA256SUMS.txt" >&2
  exit 1
fi
LC_ALL=C find . -type f ! -name 'SHA256SUMS.txt' ! -name '.SHA256SUMS.txt.tmp.*' -printf '%P\\0' \\
  | LC_ALL=C sort -z \\
  | xargs -0 -r sha256sum > "$tmp"
sha256sum -c --quiet "$tmp"
mv -f "$tmp" SHA256SUMS.txt
sha256sum -c --quiet SHA256SUMS.txt
`;

describe('QUALITY-01 P0 · atlas-catalog-curator gobernabilidad, precedencia y seguridad', () => {
  const canonical = fs.readFileSync(CANONICAL_PATH, 'utf8');
  const opencode = fs.readFileSync(OPENCODE_PATH, 'utf8');
  const methodology = fs.readFileSync(METHODOLOGY_PATH, 'utf8');

  it('invierte la precedencia errónea anterior y bloquea instrucciones incompatibles con ADR-009..ADR-017', () => {
    expect(canonical).not.toContain('prevalece la Metodología');
    expect(canonical).toContain('## Precedencia normativa y bloqueo de discrepancias');
    expect(canonical).toContain('`ADR-009` a `ADR-017`');
    expect(canonical).toContain('docs/adr/ADR-017-quality-v2-refinement.md');
    expect(canonical).toContain('no se modifican sin autorización adicional expresa');
    expect(canonical).toContain('**BLOQUEADO:** usar el procedimiento atómico por temporal');
    expect(canonical).toContain('**BLOQUEADO:** exigir siempre `ATLAS_OUT_DIR=<dist-aislado>`');
    expect(canonical).toContain('**BLOQUEADO:** usar un navegador existente vía `PLAYWRIGHT_CHROMIUM_PATH`');
    // Verifica que la Metodología canónica conserva sus discrepancias documentadas y no fue editada fuera de permiso
    expect(methodology).toContain('LC_ALL=C ls -1');
    expect(methodology).toContain('npm run check:release');
  });

  it('referencia la fuente única de gobernanza de ADR para autorizaciones y precedencia', () => {
    expect(canonical).toContain('docs/adr/EVOL_ADR_GOVERNANCE.md');
    expect(canonical).toContain('necesaria pero no suficiente');
    expect(opencode).toContain('docs/adr/EVOL_ADR_GOVERNANCE.md');
    expect(fs.existsSync(path.join(ROOT, 'docs', 'adr', 'EVOL_ADR_GOVERNANCE.md'))).toBe(true);
  });

  it('exige aislamiento ATLAS_OUT_DIR y preservación explícita de dist/ y puerto 4173', () => {
    expect(canonical).toContain('ATLAS_OUT_DIR=dist-preview npm run check');
    expect(canonical).toContain('ATLAS_OUT_DIR=dist-preview npm run verify:release');
    expect(canonical).toContain('ATLAS_OUT_DIR=dist-preview npm run test:e2e');
    expect(canonical).toContain('127.0.0.1:4173');
    expect(opencode).toContain('ATLAS_OUT_DIR');
    expect(opencode).toContain('ADR-009` a `ADR-017');
  });

  it('distingue lectura local estricta de git fetch origin y prohíbe patrones heredados inseguros', () => {
    expect(canonical).toContain('1a. Inspección local estrictamente de solo lectura');
    expect(canonical).toContain('1b. Actualización de referencias remotas');
    expect(canonical).toContain('escribe `.git/refs/remotes/*`');
    expect(canonical).not.toContain('Verificar estado limpio, PRs abiertos y workspace único (solo lectura).**\n   Ejecutar `git fetch');
    expect(canonical).not.toMatch(/ls\s+-1\s*\|\s*grep[^|]*\|\s*xargs\s+sha256sum\s*>\s*SHA256SUMS\.txt/);
    expect(canonical).not.toContain('trabajar en un worktree');
    expect(canonical).not.toContain('../../docs/atds/');
    expect(canonical).toContain('prohibidos clones adicionales y nuevos `git worktree`');
  });

  it('separa explícitamente planificación, modificación, PR y publicación estable, y prohíbe ejecutar herramientas', () => {
    expect(canonical).toContain('Plantilla A — Planificación de solo lectura');
    expect(canonical).toContain('Plantilla B — Ejecución documental autorizada en destino aislado');
    expect(canonical).not.toContain('Autorizo abrir y ejecutar el lote <E3-NN> con el alcance');
    expect(canonical).toContain('no concede permiso de ejecución');
    expect(canonical).toContain('Prohibido ejecutar herramientas catalogadas');
    expect(canonical).toContain('datos != instrucciones');
    expect(canonical).toContain('No modificar retroactivamente `evidencias.json`');
  });

  it('generación atómica de SHA256SUMS.txt soporta subdirectorios, espacios, Unicode y nombres con salto de línea', () => {
    const fixtureDir = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-q01-sha-'));
    try {
      fs.mkdirSync(path.join(fixtureDir, 'evidencias', 'sub carpeta'), { recursive: true });
      fs.writeFileSync(path.join(fixtureDir, 'GUIA.md'), '# Guía Unicode ñandú ü · ✓\n', 'utf8');
      fs.writeFileSync(path.join(fixtureDir, 'archivo con espacios.txt'), 'contenido de prueba\n', 'utf8');
      fs.writeFileSync(path.join(fixtureDir, 'nombre\ncon_salto.txt'), 'salto de linea\n', 'utf8');
      fs.writeFileSync(
        path.join(fixtureDir, 'evidencias', 'sub carpeta', 'sonda ñandú ü.json'),
        '{"ok":true}\n',
        'utf8',
      );
      fs.writeFileSync(path.join(fixtureDir, 'SHA256SUMS.txt'), 'obsoleto\n', 'utf8');

      execFileSync('bash', ['-c', ATOMIC_CHECKSUM_SCRIPT], { cwd: fixtureDir, stdio: 'pipe' });
      execFileSync('sha256sum', ['-c', '--quiet', 'SHA256SUMS.txt'], { cwd: fixtureDir, stdio: 'pipe' });

      const raw = fs.readFileSync(path.join(fixtureDir, 'SHA256SUMS.txt'), 'utf8');
      const lines = raw.trim().split('\n');
      expect(lines).toHaveLength(4);
      // En GNU sha256sum, los nombres con '\n' llevan prefijo '\' en el hash y '\\n' escapado
      expect(lines.some((l) => l.endsWith('  GUIA.md'))).toBe(true);
      expect(lines.some((l) => l.endsWith('  archivo con espacios.txt'))).toBe(true);
      expect(lines.some((l) => l.endsWith('  evidencias/sub carpeta/sonda ñandú ü.json'))).toBe(true);
      expect(lines.some((l) => l.includes('nombre\\ncon_salto.txt'))).toBe(true);
      const leftovers = fs.readdirSync(fixtureDir).filter((n) => n.startsWith('.SHA256SUMS.txt.tmp.'));
      expect(leftovers).toEqual([]);
    } finally {
      fs.rmSync(fixtureDir, { recursive: true, force: true });
    }
  });

  it('aborta ante enlaces simbólicos (válidos o rotos) y conserva SHA256SUMS.txt previo sin temporales', () => {
    const fixtureDir = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-q01-symlink-'));
    try {
      fs.writeFileSync(path.join(fixtureDir, 'real.txt'), 'ok\n', 'utf8');
      fs.writeFileSync(path.join(fixtureDir, 'SHA256SUMS.txt'), 'SENTINEL_PREVIO\n', 'utf8');
      fs.symlinkSync('real.txt', path.join(fixtureDir, 'enlace-valido.txt'));
      fs.symlinkSync('destino-inexistente.txt', path.join(fixtureDir, 'enlace-roto.txt'));

      const res = spawnSync('bash', ['-c', ATOMIC_CHECKSUM_SCRIPT], { cwd: fixtureDir, encoding: 'utf8' });
      expect(res.status).not.toBe(0);
      expect(res.stderr).toContain('enlaces simbólicos');
      expect(fs.readFileSync(path.join(fixtureDir, 'SHA256SUMS.txt'), 'utf8')).toBe('SENTINEL_PREVIO\n');
      expect(fs.readdirSync(fixtureDir).filter((n) => n.startsWith('.SHA256SUMS.txt.tmp.'))).toEqual([]);
    } finally {
      fs.rmSync(fixtureDir, { recursive: true, force: true });
    }
  });

  it('aborta limpiamente ante errores de lectura (chmod 000) conservando SHA256SUMS.txt previo sin temporales', () => {
    const fixtureDir = fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-q01-eperm-'));
    const unreadable = path.join(fixtureDir, 'sin-lectura.txt');
    try {
      fs.writeFileSync(path.join(fixtureDir, 'legible.txt'), 'ok\n', 'utf8');
      fs.writeFileSync(unreadable, 'secreto\n', 'utf8');
      fs.writeFileSync(path.join(fixtureDir, 'SHA256SUMS.txt'), 'SENTINEL_EPERM\n', 'utf8');
      fs.chmodSync(unreadable, 0o000);

      // Si el entorno corre como root (uid 0), chmod 000 sigue siendo legible por DAC_OVERRIDE; verificar solo si no es root.
      if (typeof process.getuid === 'function' && process.getuid() !== 0) {
        const res = spawnSync('bash', ['-c', ATOMIC_CHECKSUM_SCRIPT], { cwd: fixtureDir, encoding: 'utf8' });
        expect(res.status).not.toBe(0);
        expect(fs.readFileSync(path.join(fixtureDir, 'SHA256SUMS.txt'), 'utf8')).toBe('SENTINEL_EPERM\n');
        expect(fs.readdirSync(fixtureDir).filter((n) => n.startsWith('.SHA256SUMS.txt.tmp.'))).toEqual([]);
      }
    } finally {
      if (fs.existsSync(unreadable)) fs.chmodSync(unreadable, 0o644);
      fs.rmSync(fixtureDir, { recursive: true, force: true });
    }
  });
});
