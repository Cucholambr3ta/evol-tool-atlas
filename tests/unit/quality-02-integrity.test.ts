/**
 * D014 QUALITY-02 — Invariantes de preservación y trazabilidad de las siete
 * fichas refinadas. Comprueba identidad estable, estados sin resultados
 * fabricados, ausencia de enlaces relativos rotos, frontmatter canónico y
 * coherencia byte a byte con `SHA256SUMS.txt` (incluidos subdirectorios).
 */
import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const BASE = path.join(ROOT, '02-catalogo', 'pruebas-tecnicas');

/** tool → id de catálogo esperado (identidad estable e inmutable del lote). */
const TOOLS: Record<string, string> = {
  'cargo-fuzz': 'AT-SEC-003',
  'mcp-inspector': 'AT-SEC-004',
  loom: 'AT-SEC-006',
  'dm-flakey': 'AT-SEC-007',
  'dm-log-writes': 'AT-SEC-008',
  gitleaks: 'AT-SEC-009',
  proptest: 'AT-SEC-012',
};

const read = (tool: string, rel: string): string =>
  fs.readFileSync(path.join(BASE, tool, rel), 'utf8');
const json = <T>(tool: string, rel: string): T => JSON.parse(read(tool, rel)) as T;
const sha = (buf: Buffer | string): string => createHash('sha256').update(buf).digest('hex');

const listFilesRecursive = (baseAbs: string, relPrefix = ''): string[] => {
  const out: string[] = [];
  for (const entry of fs.readdirSync(baseAbs, { withFileTypes: true })) {
    const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
    const abs = path.join(baseAbs, entry.name);
    if (entry.isDirectory()) out.push(...listFilesRecursive(abs, rel));
    else if (entry.isFile() && rel !== 'SHA256SUMS.txt') out.push(rel);
  }
  return out.sort();
};

const manifestOf = (tool: string): Map<string, string> =>
  new Map(
    read(tool, 'SHA256SUMS.txt')
      .trim()
      .split('\n')
      .map((line): [string, string] => {
        const parts = line.split(/\s+/);
        return [parts.slice(1).join(' '), parts[0] ?? ''];
      }),
  );

interface Meta {
  id: string;
  id_catalogo: string;
  nombre: string;
  fecha_verificacion: string;
  version_actual: string;
  [k: string]: unknown;
}
interface Cases {
  id_catalogo: string;
  fecha_actualizacion: string;
  casos: Array<{
    id: string;
    estado: string;
    resultado_observado: unknown;
    estado_observacion: string;
    pasos: string[];
    interpretacion: string;
    evidencia_requerida: string[];
    referencias: string[];
    riesgo: string;
    prerequisitos: unknown;
    [k: string]: unknown;
  }>;
}

describe.each(Object.entries(TOOLS))('QUALITY-02 integridad · %s', (tool, catalogId) => {
  const meta = json<Meta>(tool, 'metadata.json');
  const cases = json<Cases>(tool, 'casos-uso.json');
  const guia = read(tool, 'GUIA.md');
  const skill = read(tool, 'SKILL.md');

  it('conserva la identidad estable del catálogo', () => {
    expect(meta.id).toBe(tool);
    expect(meta.id_catalogo).toBe(catalogId);
    expect(cases.id_catalogo).toBe(catalogId);
    expect(skill).toContain(`name: atlas-${tool}`);
    expect(guia).toContain(`**ID de catálogo:** ${catalogId}`);
  });

  it('mantiene la fecha de verificación y la versión resueltas', () => {
    expect(meta.fecha_verificacion).toMatch(/^2026-12-0[78]$/);
    expect(typeof meta.version_actual).toBe('string');
    expect(meta.version_actual.length).toBeGreaterThan(0);
    expect(cases.fecha_actualizacion).toBe('2026-12-08');
  });

  it('preserva los casos como propuestos sin observación fabricada', () => {
    expect(cases.casos.length).toBeGreaterThanOrEqual(3);
    const ids = new Set<string>();
    for (const c of cases.casos) {
      expect(ids.has(c.id), `id duplicado ${c.id}`).toBe(false);
      ids.add(c.id);
      expect(c.id.startsWith(`CU-${catalogId}-`)).toBe(true);
      expect(c.estado).toBe('propuesto_no_ejecutado');
      expect(c.resultado_observado).toBeNull();
      expect(c.estado_observacion).toMatch(/No ejecutado/i);
      expect(Array.isArray(c.pasos) && c.pasos.length >= 3).toBe(true);
      expect(typeof c.interpretacion).toBe('string');
      expect(c.interpretacion.length).toBeGreaterThan(0);
      expect(Array.isArray(c.evidencia_requerida)).toBe(true);
      expect(c.evidencia_requerida.length).toBeGreaterThan(0);
      expect(Array.isArray(c.referencias)).toBe(true);
      expect(typeof c.riesgo).toBe('string');
      expect(c.prerequisitos).toBeTruthy();
    }
  });

  it('no introduce evidencia L4 ni PASS autoatribuido en los casos', () => {
    const raw = read(tool, 'casos-uso.json');
    expect(raw).not.toMatch(/"estado"\s*:\s*"L4"/);
    expect(raw).not.toMatch(/autoverificad|autoevaluad/i);
    for (const c of cases.casos) {
      expect(String(c.estado)).not.toMatch(/^(PASS|L4|verificado)$/i);
    }
  });

  it('no deja placeholders ni enlaces relativos rotos en la documentación', () => {
    for (const doc of [guia, skill]) {
      expect(doc).not.toMatch(/(^|\s)(TODO|FIXME)(\s|$|[.,;:])/);
      expect(doc).not.toMatch(/\[PENDIENTE\]|\[TODO\]|\bPLACEHOLDER\b/i);
      expect(doc).not.toMatch(/\]\((?!https?:\/\/)[^)]+\.(?:md|json|txt|html)\)/);
    }
  });

  it('coincide byte a byte con SHA256SUMS.txt, incluidos subdirectorios', () => {
    const listed = manifestOf(tool);
    const files = listFilesRecursive(path.join(BASE, tool));
    expect([...listed.keys()].sort()).toEqual(files);
    for (const f of files) {
      expect(listed.get(f), f).toBe(sha(fs.readFileSync(path.join(BASE, tool, f))));
    }
  });
});
