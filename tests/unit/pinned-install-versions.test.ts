/**
 * D018 · Las guías de cargo-mutants y semgrep fijan la versión en cada instalación (sin «última disponible»).
 * La versión fijada es la de referencia verificada de la propia guía.
 */
import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const guia = (d: string) => fs.readFileSync(path.join(ROOT, '02-catalogo', d, 'GUIA.md'), 'utf8');
const verified = (g: string) => /Versión de referencia verificada:\*\* (\d+\.\d+\.\d+)/.exec(g)![1]!;

describe('D018 · instalaciones con versión fijada', () => {
  it('cargo-mutants: todo `cargo install` lleva --locked y --version de la versión verificada', () => {
    const g = guia('pruebas-tecnicas/cargo-mutants');
    const cmds = g.split('\n').filter((l) => /^cargo install\b/.test(l));
    expect(cmds.length).toBe(3);
    for (const c of cmds) expect(c).toBe(`cargo install --locked cargo-mutants --version ${verified(g)}`);
  });
  it('semgrep: todo `pip install semgrep` fija ==versión verificada; `brew` y Docker se documentan aparte', () => {
    const g = guia('testing-y-auditoria/semgrep');
    const cmds = g.split('\n').filter((l) => /pip install\b/.test(l));
    expect(cmds.length).toBe(2);
    for (const c of cmds) expect(c).toMatch(new RegExp(`semgrep==${verified(g).replace(/\./g, '\\.')}$`));
    expect(g).toContain(`semgrep/semgrep:${verified(g)} semgrep scan`); // la imagen Docker ya iba fijada
  });
});
