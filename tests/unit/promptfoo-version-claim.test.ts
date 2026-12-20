/**
 * Coherencia de la versión de promptfoo: lo verificado sigue siendo lo fijado en los comandos; lo anunciado consta como pendiente.
 */
import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';

const DIR = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..', '02-catalogo', 'seguridad', 'catalogo', 'promptfoo');
const read = (f: string) => fs.readFileSync(path.join(DIR, f), 'utf8');
const meta = JSON.parse(read('metadata.json')) as { version_release_verificada: string; version_actual: string };
const ev = JSON.parse(read('evidencias.json')) as { pendientes: string[] };
const guia = read('GUIA.md');

describe('promptfoo · versión verificada frente a versión anunciada', () => {
  it('la guía fija en los comandos la versión verificada y nunca la anunciada ni latest', () => {
    expect(guia).toContain(`**Versión de referencia verificada:** ${meta.version_release_verificada}`);
    const pins = [...guia.matchAll(/promptfoo@(\d+\.\d+\.\d+|latest|\w+)/g)].map((m) => m[1]);
    expect(pins.length).toBeGreaterThan(0);
    for (const p of pins) expect(p).toBe(meta.version_release_verificada);
  });
  it('la versión anunciada consta como sin verificar en la guía, el README y los pendientes', () => {
    expect(meta.version_actual).not.toBe('NO_COMPROBADA');
    expect(meta.version_actual).not.toBe(meta.version_release_verificada);
    expect(guia).toContain(`**Última versión anunciada, sin verificar:** ${meta.version_actual}`);
    expect(read('README.md')).toContain(`\`${meta.version_actual}\`, sin verificar ni probar`);
    expect(ev.pendientes.join(' ')).toContain(meta.version_actual);
  });
  it('la guía no contiene «; su»: el escáner lo lee como un su encadenado', () => {
    expect(guia).not.toMatch(/;\s*su\b/);
  });
});
