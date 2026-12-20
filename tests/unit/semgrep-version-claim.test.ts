/**
 * Coherencia de la versión de Semgrep: la guía solo afirma «verificada» la versión que tiene evidencia PASS.
 */
import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';

const DIR = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..', '02-catalogo', 'testing-y-auditoria', 'semgrep');
const read = (f: string) => fs.readFileSync(path.join(DIR, f), 'utf8');
const meta = JSON.parse(read('metadata.json')) as { version_release_verificada: string; version_actual_oficial: string; fecha_verificacion: string };
const ev = JSON.parse(read('evidencias.json')) as { registros?: { resultado: string; version: string }[]; evidencias?: { resultado: string; version: string }[]; pendientes: string[] };
const guia = read('GUIA.md');

describe('Semgrep · versión verificada frente a versión anunciada', () => {
  const rows = ev.registros ?? ev.evidencias ?? [];
  const passVersions = rows.filter((r) => r.resultado === 'PASS').map((r) => r.version);
  it('la versión verificada de la guía es la de la evidencia PASS y la de metadata.json', () => {
    expect(passVersions.length).toBeGreaterThan(0);
    const claimed = /\*\*Versión de referencia verificada:\*\* (\d+\.\d+\.\d+)/.exec(guia)?.[1];
    expect(claimed).toBe(meta.version_release_verificada);
    expect(passVersions).toContain(claimed);
  });
  it('la versión anunciada más nueva se presenta como no verificada y la guía no la fija en la imagen', () => {
    if (meta.version_actual_oficial !== meta.version_release_verificada) {
      expect(guia).toMatch(new RegExp(`Última versión anunciada, sin verificar:\\*\\* ${meta.version_actual_oficial.replace(/\./g, '\\.')}`));
      expect(ev.pendientes.join(' ')).toContain(meta.version_actual_oficial);
    }
    const tags = [...guia.matchAll(/semgrep\/semgrep:(\S+)/g)].map((m) => m[1]);
    expect(tags.length).toBeGreaterThan(0);
    for (const t of tags) expect(t).toBe(meta.version_release_verificada);
  });
  it('la fecha de verificación de la guía es la de metadata.json', () => {
    expect(guia).toContain(`**Fecha de verificación documental:** ${meta.fecha_verificacion}`);
  });
  it('la guía no contiene «; su»: el escáner lo lee como un su encadenado', () => {
    expect(guia).not.toMatch(/;\s*su\b/);
  });
});
