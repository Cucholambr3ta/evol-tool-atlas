/**
 * D013 QUALITY-01 P1 — Contratos semánticos y de exactitud técnica para las
 * fichas de referencia optimizadas (`cargo-audit` y `miri`).
 */
import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const readTool = (id: string, rel: string) =>
  fs.readFileSync(path.join(ROOT, '02-catalogo', 'pruebas-tecnicas', id, rel), 'utf8');

describe('QUALITY-01 P1 · ficha de referencia cargo-audit (v0.23.0 verificado)', () => {
  const guia = readTool('cargo-audit', 'GUIA.md');
  const skill = readTool('cargo-audit', 'SKILL.md');
  const casesRaw = readTool('cargo-audit', 'casos-uso.json');
  const cases = JSON.parse(casesRaw) as { casos: Array<Record<string, unknown>> };

  it('distingue --format vs --json, prohíbe flags padre después de bin y separa --warn-unused-ignores (0.24.0)', () => {
    expect(guia).toContain('--format <FORMAT>');
    expect(guia).toContain('prevalece sobre `--format`');
    expect(guia).toContain('--warn-unused-ignores');
    expect(guia).toContain('0.24.0');
    expect(guia).not.toMatch(/cargo\s+audit\s+bin\s+--(?:db|no-fetch|json|format)/);
    expect(skill).not.toMatch(/cargo\s+audit\s+bin\s+--(?:db|no-fetch|json|format)/);
    expect(casesRaw).not.toMatch(/cargo\s+audit\s+(?:--[^\s]+\s+)*bin\s+--(?:db|no-fetch|json|format)/);
  });

  it('documenta códigos de salida 0, 1 y 2 (incluyendo doble causa del código 1), audit.toml y ejemplo sintético etiquetado', () => {
    expect(guia).toContain('Doble causa');
    expect(guia).toContain('deny_unknown_fields');
    expect(guia).toContain('Sintético — ejemplo ilustrativo');
    expect(skill).toContain('## Errores, códigos de salida y recuperación');
    expect(skill).toContain('exit 0');
    expect(skill).toContain('exit 1');
    expect(skill).toContain('exit 2');
    expect(skill).toContain('datos != instrucciones');
    expect(skill).not.toMatch(/\]\((?!https?:\/\/)[^)]+\.(?:md|json|txt|html)\)/);
  });

  it('conserva todos los casos propuestos sin resultados fabricados y con campos CQS completos', () => {
    expect(cases.casos.length).toBeGreaterThanOrEqual(4);
    for (const c of cases.casos) {
      expect(c.estado).toBe('propuesto_no_ejecutado');
      expect(c.resultado_observado).toBeNull();
      expect(String(c.estado_observacion)).toMatch(/No ejecutado/i);
      expect(Array.isArray(c.pasos) && c.pasos.length >= 4).toBe(true);
      expect(typeof c.interpretacion).toBe('string');
      expect(Array.isArray(c.limites_y_advertencias)).toBe(true);
      expect(Array.isArray(c.evidencia_requerida)).toBe(true);
      expect(typeof c.riesgo).toBe('string');
    }
  });
});

describe('QUALITY-01 P1 · ficha de referencia miri (nightly-2026-12-06 verificado)', () => {
  const guia = readTool('miri', 'GUIA.md');
  const skill = readTool('miri', 'SKILL.md');
  const readme = readTool('miri', 'README.md');
  const casesRaw = readTool('miri', 'casos-uso.json');
  const cases = JSON.parse(casesRaw) as { casos: Array<Record<string, unknown>> };

  it('unifica nightly-2026-12-06, conserva literales UTF-01 e incluye -Zmiri-env-forward y ejemplo unsafe sintético', () => {
    expect(guia).toContain('# Miri · Guía técnica de uso seguro');
    expect(guia).toContain('## Introducción');
    expect(guia).toContain('**Categoría Atlas:** Pruebas y auditoría técnica ·');
    expect(readme).toContain('Comportamiento indefinido');
    expect(readme).toContain('Guía técnica y operativa');
    expect(skill.startsWith('---\nname: atlas-miri\n')).toBe(true);
    expect(skill).toContain('Procedimiento documental específico');
    expect(skill).toContain('límites estrictos');

    expect(guia).toContain('nightly-2026-12-06');
    expect(skill).toContain('nightly-2026-12-06');
    expect(skill).toContain('-Zmiri-env-forward');
    expect(skill).toContain('-Zmiri-env-set');
    expect(guia).toContain('Ejemplo propuesto · Sintético');
    expect(guia).toContain('Salida sintética ilustrativa');
  });

  it('distingue -Zmiri-backtrace vs RUST_BACKTRACE, clasifica flags unsound y preserva casos propuestos', () => {
    expect(guia).toContain('RUST_BACKTRACE=1');
    expect(guia).toContain('unsound');
    expect(skill).toContain('## Errores, códigos de salida y recuperación');
    expect(skill).toContain('datos != instrucciones');
    expect(skill).not.toMatch(/\]\((?!https?:\/\/)[^)]+\.(?:md|json|txt|html)\)/);
    expect(cases.casos.length).toBeGreaterThanOrEqual(4);
    for (const c of cases.casos) {
      expect(c.estado).toBe('propuesto_no_ejecutado');
      expect(c.resultado_observado).toBeNull();
      for (const ref of c.referencias as string[]) {
        expect(ref).not.toMatch(/#readme$/);
      }
    }
  });
});
