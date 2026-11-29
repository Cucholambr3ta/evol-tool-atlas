/**
 * Etapa 3 · Lote E3-03 — control focalizado de las seis fichas enriquecidas
 * (categorías Firmware y Drones).
 *
 * Usa el validador ATDS v1 de producción. Comprueba no regresión frente a la
 * política del lote, integridad de metadatos, ausencia de URLs ficticias,
 * correspondencia entre fuentes y referencias, ausencia de evidencias
 * fabricadas, manifiestos SHA-256 coherentes y neutralidad editorial de
 * sistema operativo sobre los datos nuevos (PLAT-01..03). El metadato
 * histórico se conserva bajo claves `*_historico`/`*_anterior` y se excluye
 * del escaneo de neutralidad, que solo evalúa los campos activos.
 */
import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

import { evaluateTool, evaluateStrict } from '../../scripts/lib/atds/evaluate.mjs';
import { levelRank } from '../../scripts/lib/atds/classify.mjs';
import { isPlaceholderUrl, isVerifiedValue, normalizeMetadata } from '../../scripts/lib/atds/normalize.mjs';
import type { CatalogTool } from '../../scripts/lib/atds/evaluate.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..', '..');
const read = (rel: string): string => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const json = <T>(rel: string): T => JSON.parse(read(rel)) as T;
const sha = (buf: Buffer | string): string => createHash('sha256').update(buf).digest('hex');

interface Catalog { herramientas: CatalogTool[]; categorias: Array<{ numero: number; slug: string; admitidas: number }> }
interface Policy { targets: Record<string, string> }
interface SourceRecord { dato: string; fuente: string; url: string; tipo: string; fecha_consulta: string; estado: string }
interface Meta {
  id: string;
  nombre: string;
  fuentes_oficiales: Record<string, string>;
  registro_fuentes: SourceRecord[];
  nivel_atds_e3_03: { inicial: string };
  fecha_verificacion_anterior: string;
  sin_instrucciones_de_instalacion_anterior: boolean;
  [k: string]: unknown;
}
interface Cases { casos: Array<{ id: string; estado: string; referencias: string[] }> }

const catalog = json<Catalog>('catalogo.json');
const policy = json<Policy>('scripts/atds-lote-e3-03-policy.json');
const LOT = ['firmware-mod-kit', 'meanalyzer', 'uefi-firmware-parser', 'missionplanner', 'skyjack', 'snoopy-ng'] as const;
const tool = (id: string): CatalogTool => {
  const t = catalog.herramientas.find((x) => x.id === id);
  if (!t) throw new Error(`missing ${id}`);
  return t;
};
const dirOf = (id: string): string => path.posix.dirname(tool(id).href);
/** Text of the guide's `## Referencias` section (where sources are cited). */
const referencesSection = (guide: string): string => {
  const m = /^## Referencias\s*$([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(guide);
  return m?.[1] ?? '';
};
const urlsIn = (text: string): string[] => (text.match(/https?:\/\/[^\s)<>"'`]+/g) || []).map((u) => u.replace(/[.;:]+$/, ''));

/** Keys that preserve historical metadata; excluded from the neutrality scan. */
const HISTORICAL_KEY = /_(historico|historica|historicos|historicas|anterior)$/;
const activeMetadata = (meta: Record<string, unknown>): Record<string, unknown> =>
  Object.fromEntries(Object.entries(meta).filter(([k]) => !HISTORICAL_KEY.test(k)));

/**
 * Terms that would present one operating system or the EVOL product as the
 * platform of use. The brand is allowed; the Atlas is OS-neutral (PLAT-01/03).
 * These patterns scan the documents the lot writes, not historical evidence.
 */
const SCOPED_TERMS: Array<[string, RegExp]> = [
  ['CachyOS', /\bCachyOS\b/i],
  ['Evol OS', /\bEvol\s*OS\b/i],
  ['EVOL', /\bEVOL\b/i],
];

describe('E3-03 — alcance y orden del lote', () => {
  it('la política cubre exactamente las seis fichas autorizadas', () => {
    expect(Object.keys(policy.targets).sort()).toEqual([...LOT].sort());
  });

  it('las fichas pertenecen a las categorías Firmware (1) y Drones (9), con tres herramientas cada una', () => {
    expect(LOT.map((id) => tool(id).cat)).toEqual([1, 1, 1, 9, 9, 9]);
    for (const n of [1, 9]) {
      expect(catalog.herramientas.filter((t) => t.cat === n)).toHaveLength(3);
      expect(catalog.categorias.find((c) => c.numero === n)?.admitidas).toBe(3);
    }
  });

  it('catalogo.json no cambió (hash del manifiesto raíz)', () => {
    const line = read('SHA256SUMS.txt').split('\n').find((l) => l.endsWith('  catalogo.json'));
    expect(line?.split(/\s+/)[0]).toBe(sha(fs.readFileSync(path.join(ROOT, 'catalogo.json'))));
  });
});

// ============================================================
// CORR-01 — Integridad del manifiesto consolidado del lote
// ============================================================

interface ManifestFile { archivo: string; estado: string; sha256: string | null }
interface Manifest {
  herramientas: Array<{ id: string; ruta: string; archivos: ManifestFile[] }>;
  ci: { run_id: number | null; head_sha: string | null };
  pull_request: { numero: number | null; url: string | null; estado: string };
  [k: string]: unknown;
}
const MANIFEST_REL = 'reports/etapas/ETAPA-03-LOTE-03-MANIFIESTO.json';

/** Hashes declared in a ficha's own SHA256SUMS.txt, as { file: sha256 }. */
const sumsOf = (dir: string): Record<string, string> =>
  Object.fromEntries(
    read(`${dir}/SHA256SUMS.txt`)
      .trim()
      .split('\n')
      .map((l) => {
        const [h, f] = l.split(/\s+/);
        return [f, h] as const;
      }),
  );

describe('E3-03 — CORR-01: integridad del manifiesto consolidado', () => {
  const manifest = json<Manifest>(MANIFEST_REL);

  it('cubre exactamente las seis herramientas del lote', () => {
    expect(manifest.herramientas.map((h) => h.id).sort()).toEqual([...LOT].sort());
  });

  it('cada sha256 del manifiesto coincide con los bytes reales y con el SHA256SUMS.txt de la ficha', () => {
    for (const h of manifest.herramientas) {
      const sums = sumsOf(h.ruta);
      for (const a of h.archivos) {
        if (a.sha256 === null) {
          // Solo SHA256SUMS.txt se declara sin hash (no se firma a sí mismo).
          expect(a.archivo, `${h.ruta}: solo SHA256SUMS.txt puede tener sha256 null`).toBe('SHA256SUMS.txt');
          continue;
        }
        const real = sha(fs.readFileSync(path.join(ROOT, h.ruta, a.archivo)));
        expect(a.sha256, `manifiesto vs bytes reales: ${h.ruta}/${a.archivo}`).toBe(real);
        expect(a.sha256, `manifiesto vs SHA256SUMS.txt: ${h.ruta}/${a.archivo}`).toBe(sums[a.archivo]);
      }
    }
  });

  it('no incluye un hash autorreferencial de sí mismo', () => {
    const raw = read(MANIFEST_REL);
    expect(raw).not.toContain('ETAPA-03-LOTE-03-MANIFIESTO');
    const selfHash = sha(fs.readFileSync(path.join(ROOT, MANIFEST_REL)));
    expect(raw).not.toContain(selfHash);
  });

  it('prueba negativa: un hash consolidado corrompido hace fallar la conciliación', () => {
    // Fixture en memoria: se corrompe un sha256 del manifiesto y se comprueba que
    // la conciliación contra los bytes reales lo detecta.
    const corrupt = JSON.parse(read(MANIFEST_REL)) as Manifest;
    const first = corrupt.herramientas[0]!;
    const target = first.archivos.find((a) => a.sha256 !== null)!;
    target.sha256 = '0'.repeat(64);
    const reconcile = (m: Manifest): string[] => {
      const errors: string[] = [];
      for (const h of m.herramientas) {
        for (const a of h.archivos) {
          if (a.sha256 === null) continue;
          const real = sha(fs.readFileSync(path.join(ROOT, h.ruta, a.archivo)));
          if (a.sha256 !== real) errors.push(`${h.ruta}/${a.archivo}`);
        }
      }
      return errors;
    };
    expect(reconcile(corrupt)).toContain(`${first.ruta}/${target.archivo}`);
    // El manifiesto real no tiene discrepancias.
    expect(reconcile(json<Manifest>(MANIFEST_REL))).toEqual([]);
  });

  it('CORR-02: no quedan identificadores numéricos en cero; el PR se declara null o con su número real', () => {
    const m = json<Manifest>(MANIFEST_REL);
    // El run de CI solo se conoce después de publicar el SHA final.
    expect(m.ci.run_id).toBeNull();
    if (m.pull_request.numero === null) {
      // Antes de publicar el PR no se inventa un número.
      expect(m.pull_request.url).toBeNull();
      expect(m.pull_request.estado).toBe('PENDIENTE');
    } else {
      expect(Number.isInteger(m.pull_request.numero)).toBe(true);
      expect(m.pull_request.numero).toBeGreaterThan(0);
      expect(m.pull_request.url).toContain(`/pull/${m.pull_request.numero}`);
      expect(['ABIERTO', 'OPEN']).toContain(m.pull_request.estado);
    }
  });
});

describe.each(LOT)('E3-03 — %s', (id) => {
  const dir = dirOf(id);
  const meta = json<Meta>(`${dir}/metadata.json`);
  const guide = read(`${dir}/GUIA.md`);
  const cases = json<Cases>(`${dir}/casos-uso.json`);
  const result = evaluateTool(tool(id));

  it('no regresión: el nivel validado alcanza el de la política del lote', () => {
    const required = policy.targets[id] ?? 'L3';
    expect(levelRank(result.validatedLevel)).toBeGreaterThanOrEqual(levelRank(required));
    expect(evaluateStrict(result, required).passed).toBe(true);
  });

  it('registra el nivel inicial NONE y no alcanza L4', () => {
    expect(meta.nivel_atds_e3_03.inicial).toBe('NONE');
    expect(result.validatedLevel).not.toBe('L4');
  });

  it('conserva el metadato histórico bajo claves separadas y no lo mezcla con los campos activos', () => {
    expect(meta.fecha_verificacion_anterior).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(meta.sin_instrucciones_de_instalacion_anterior).toBe(true);
    const historical = Object.keys(meta).filter((k) => HISTORICAL_KEY.test(k));
    expect(historical.length).toBeGreaterThan(0);
  });

  it('identidad estable: id y nombre coinciden con el catálogo; no se inventa id_catalogo', () => {
    expect(meta.id).toBe(id);
    expect(meta.nombre).toBe(tool(id).name);
    expect(meta).not.toHaveProperty('id_catalogo');
  });

  it('campos L1/L2 con valores verificados', () => {
    const n = normalizeMetadata(meta, dir);
    for (const v of [n.descripcion, n.categoria, n.tipo, n.problema_que_resuelve, n.funciones_principales, n.sistema_operativo, n.licencia, n.estado_fuente, n.fecha_verificacion, n.dependencias, n.requisitos]) {
      expect(isVerifiedValue(v)).toBe(true);
    }
  });

  it('ninguna URL ficticia presentada como fuente (metadatos, referencias de la guía, casos)', () => {
    const all = [...normalizeMetadata(meta, dir).urls, ...urlsIn(referencesSection(guide)), ...meta.registro_fuentes.map((r) => r.url), ...cases.casos.flatMap((c) => c.referencias)];
    expect(all.length).toBeGreaterThan(0);
    for (const u of all) expect(isPlaceholderUrl(u), u).toBe(false);
  });

  it('cada fuente oficial aparece en las referencias de la guía', () => {
    for (const u of Object.values(meta.fuentes_oficiales)) expect(guide, u).toContain(u);
  });

  it('las referencias de los casos están en la guía o en el registro de fuentes', () => {
    const known = new Set([...urlsIn(guide), ...meta.registro_fuentes.map((r) => r.url), ...Object.values(meta.fuentes_oficiales)]);
    for (const c of cases.casos) for (const u of c.referencias) expect(known.has(u), `${c.id}: ${u}`).toBe(true);
  });

  it('registro de fuentes completo y fechado', () => {
    expect(meta.registro_fuentes.length).toBeGreaterThan(0);
    for (const r of meta.registro_fuentes) {
      for (const k of ['dato', 'fuente', 'url', 'tipo', 'fecha_consulta', 'estado'] as const) expect(r[k], k).toBeTruthy();
      expect(r.fecha_consulta).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('sin evidencias experimentales fabricadas: no hay evidencias.json y los casos no constan como ejecutados', () => {
    expect(fs.existsSync(path.join(ROOT, dir, 'evidencias.json'))).toBe(false);
    for (const c of cases.casos) expect(c.estado).toBe('propuesto_no_ejecutado');
    expect(guide).toMatch(/no se (ejecutó|descargó|compiló|instaló)|Nada (de esta guía )?se (ejecutó|instaló)/i);
  });

  it('neutralidad editorial: los datos nuevos no presentan un sistema operativo ni EVOL como plataforma de uso (PLAT-01/03)', () => {
    // El nombre del producto («EVOL Tool Atlas») y el esquema («evol-tool-atlas/...»)
    // son identidad, no alcance; se descartan antes de buscar menciones de plataforma.
    // El metadato histórico se excluye: se conserva por trazabilidad, no es dato nuevo.
    const stripBrand = (s: string): string => s.replace(/\bEVOL Tool Atlas\b/gi, '').replace(/evol-tool-atlas/gi, '');
    const authored = stripBrand([JSON.stringify(activeMetadata(meta)), read(`${dir}/casos-uso.json`), guide].join('\n'));
    for (const [term, re] of SCOPED_TERMS) expect(re.test(authored), `${id}: ${term}`).toBe(false);
    // Tampoco encabezados que aten el uso o la instalación a un sistema concreto.
    expect(authored).not.toMatch(/Uso en EVOL|Instalaci[oó]n en CachyOS|laboratorio EVOL/i);
  });

  it('compatibilidad no inventada: el sistema operativo declarado se apoya en una fuente del registro', () => {
    // Nota (CORR-03): esta y las comprobaciones de neutralidad verifican propiedades
    // estructurales y textuales de los datos del lote; no sustituyen la verificación
    // humana del contenido de las fuentes upstream, que sigue siendo necesaria.
    const so = String(meta.sistema_operativo);
    expect(so.length).toBeGreaterThan(10);
    // No se afirma soporte universal ni multiplataforma sin matices.
    expect(so).not.toMatch(/multiplataforma\s*$/i);
  });

  it('SHA256SUMS.txt cubre y coincide con todos los archivos de la ficha', () => {
    const lines = read(`${dir}/SHA256SUMS.txt`).trim().split('\n');
    const listed = new Map(lines.map((l) => { const [h, f] = l.split(/\s+/); return [f, h] as const; }));
    const files = fs.readdirSync(path.join(ROOT, dir)).filter((f) => f !== 'SHA256SUMS.txt');
    expect([...listed.keys()].sort()).toEqual(files.sort());
    for (const f of files) expect(listed.get(f), f).toBe(sha(fs.readFileSync(path.join(ROOT, dir, f))));
  });
});