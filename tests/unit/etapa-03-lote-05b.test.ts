/**
 * Etapa 3 · Lote E3-05b (Tanda 2, piloto EVOL Knowledge Standard v1.0) —
 * control focalizado de las seis fichas autorizadas de pruebas-tecnicas:
 * cargo-fuzz (AT-SEC-003), mcp-inspector (AT-SEC-004), dm-flakey (AT-SEC-007),
 * dm-log-writes (AT-SEC-008), gitleaks (AT-SEC-009) y miri (AT-SEC-010).
 */
import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

import { evaluateTool, evaluateStrict } from '../../scripts/lib/atds/evaluate.mjs';
import { levelRank } from '../../scripts/lib/atds/classify.mjs';
import { isPlaceholderUrl, isVerifiedValue, normalizeMetadata } from '../../scripts/lib/atds/normalize.mjs';
import type { CatalogTool } from '../../scripts/lib/atds/evaluate.mjs';
import type { CategoryShard, OfflineManifest } from '../../src/types/catalog';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..', '..');
const read = (rel: string): string => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const json = <T>(rel: string): T => JSON.parse(read(rel)) as T;
const sha = (buf: Buffer | string): string => createHash('sha256').update(buf).digest('hex');

interface Catalog { herramientas: CatalogTool[]; categorias: Array<{ numero: number; slug: string; admitidas: number; excluidas: number }> }
interface Policy { targets: Record<string, string> }
interface SourceRecord { dato: string; fuente: string; url: string; tipo: string; fecha_consulta: string; estado: string }
interface Meta {
  id: string;
  id_catalogo: string;
  nombre: string;
  fuentes_oficiales: Record<string, string>;
  registro_fuentes: SourceRecord[];
  nivel_atds_e3_05b: { inicial: string; objetivo_justificado: string };
  fecha_verificacion_anterior: string;
  [k: string]: unknown;
}
interface Cases { id_catalogo: string; casos: Array<{ id: string; estado: string; resultado_observado?: unknown; referencias: string[] }> }
interface ManifestFile { archivo: string; estado: string; sha256: string | null }
interface Manifest {
  lote: string;
  tanda: string;
  herramientas: Array<{ id: string; ruta: string; archivos: ManifestFile[] }>;
  ci: { run_id: number | null; head_sha: string | null; conclusion?: string };
  pull_request: { numero: number | null; url: string | null; estado: string };
  [k: string]: unknown;
}

const catalog = json<Catalog>('catalogo.json');
const policy = json<Policy>('scripts/atds-lote-e3-05b-policy.json');
const LOT = ['cargo-fuzz', 'mcp-inspector', 'dm-flakey', 'dm-log-writes', 'gitleaks', 'miri'] as const;
const EXPECTED_INITIAL: Record<(typeof LOT)[number], 'L1'> = {
  'cargo-fuzz': 'L1',
  'mcp-inspector': 'L1',
  'dm-flakey': 'L1',
  'dm-log-writes': 'L1',
  gitleaks: 'L1',
  miri: 'L1',
};
const EXPECTED_CATALOG_ID: Record<(typeof LOT)[number], string> = {
  'cargo-fuzz': 'AT-SEC-003',
  'mcp-inspector': 'AT-SEC-004',
  'dm-flakey': 'AT-SEC-007',
  'dm-log-writes': 'AT-SEC-008',
  gitleaks: 'AT-SEC-009',
  miri: 'AT-SEC-010',
};

const tool = (id: string): CatalogTool => {
  const t = catalog.herramientas.find((x) => x.id === id);
  if (!t) throw new Error(`missing ${id}`);
  return t;
};
const dirOf = (id: string): string => path.posix.dirname(tool(id).href);
const referencesSection = (guide: string): string => {
  const m = /^## Referencias oficiales\s*$([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(guide);
  return m?.[1] ?? '';
};
const urlsIn = (text: string): string[] => (text.match(/https?:\/\/[^\s)<>"'`]+/g) || []).map((u) => u.replace(/[.;:]+$/, ''));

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

const HISTORICAL_KEY = /_(historico|historica|historicos|historicas|anterior)$/;
const activeMetadata = (meta: Record<string, unknown>): Record<string, unknown> =>
  Object.fromEntries(Object.entries(meta).filter(([k]) => !HISTORICAL_KEY.test(k)));

const SCOPED_TERMS: Array<[string, RegExp]> = [
  ['CachyOS', /\bCachyOS\b/i],
  ['Evol OS', /\bEvol\s*OS\b/i],
  ['EVOL', /\bEVOL\b/i],
];

const MANIFEST_REL = 'reports/etapas/ETAPA-03-LOTE-05B-MANIFIESTO.json';

describe('E3-05b (Tanda 2) — alcance y preservación de catálogo', () => {
  it('la política cubre exactamente las 6 herramientas autorizadas en L3', () => {
    expect(policy.targets).toEqual({
      'cargo-fuzz': 'L3',
      'mcp-inspector': 'L3',
      'dm-flakey': 'L3',
      'dm-log-writes': 'L3',
      gitleaks: 'L3',
      miri: 'L3',
    });
  });

  it('las seis fichas pertenecen a la categoría 49 (pruebas-tecnicas) sin alterar sus 10 herramientas', () => {
    expect(LOT.map((id) => tool(id).cat)).toEqual([49, 49, 49, 49, 49, 49]);
    const cat = catalog.categorias.find((c) => c.numero === 49);
    expect(cat?.slug).toBe('pruebas-tecnicas');
    expect(cat?.admitidas).toBe(10);
    expect(catalog.herramientas.filter((t) => t.cat === 49)).toHaveLength(10);
  });

  it('catalogo.json y políticas previas permanecen intactos', () => {
    const line = read('SHA256SUMS.txt').split('\n').find((l) => l.endsWith('  catalogo.json'));
    expect(line?.split(/\s+/)[0]).toBe(sha(fs.readFileSync(path.join(ROOT, 'catalogo.json'))));
    expect(json<Policy>('scripts/atds-strict-policy.json').targets).toMatchObject({
      'cargo-fuzz': 'L1',
      'mcp-inspector': 'L1',
      'dm-flakey': 'L1',
      'dm-log-writes': 'L1',
      gitleaks: 'L1',
      miri: 'L1',
    });
  });
});

describe('E3-05b (Tanda 2) — CORR-01/02 integridad del manifiesto consolidado', () => {
  it('cubre exactamente las 6 herramientas sin discrepancias ni autorreferencia', () => {
    const manifest = json<Manifest>(MANIFEST_REL);
    expect(manifest.lote).toBe('E3-05b');
    expect(manifest.tanda).toBe('Tanda 2');
    expect(manifest.herramientas.map((h) => h.id).sort()).toEqual([...LOT].sort());

    for (const h of manifest.herramientas) {
      const sums = Object.fromEntries(
        read(`${h.ruta}/SHA256SUMS.txt`)
          .trim()
          .split('\n')
          .map((l) => {
            const parts = l.split(/\s+/);
            return [parts.slice(1).join(' '), parts[0]] as const;
          }),
      );
      for (const a of h.archivos) {
        if (a.sha256 === null) {
          expect(a.archivo).toBe('SHA256SUMS.txt');
          continue;
        }
        const real = sha(fs.readFileSync(path.join(ROOT, h.ruta, a.archivo)));
        expect(a.sha256, `bytes reales: ${h.ruta}/${a.archivo}`).toBe(real);
        expect(a.sha256, `SHA256SUMS.txt: ${h.ruta}/${a.archivo}`).toBe(sums[a.archivo]);
      }
    }

    const raw = read(MANIFEST_REL);
    expect(raw).not.toContain(sha(fs.readFileSync(path.join(ROOT, MANIFEST_REL))));
    expect(manifest.ci.run_id).toBeNull();
    expect(manifest.ci.head_sha).toBeNull();
    expect(manifest.pull_request.numero).not.toBe(0);
  });
});

describe.each(LOT)('E3-05b (Tanda 2) — %s', (id) => {
  const dir = dirOf(id);
  const meta = json<Meta>(`${dir}/metadata.json`);
  const guide = read(`${dir}/GUIA.md`);
  const readme = read(`${dir}/README.md`);
  const skill = read(`${dir}/SKILL.md`);
  const cases = json<Cases>(`${dir}/casos-uso.json`);
  const result = evaluateTool(tool(id));

  it('alcanza L3 en STRICT con L3_SKILL PASS y L3_CASOS PASS, sin L4 fabricado', () => {
    const required = policy.targets[id] ?? 'L3';
    expect(levelRank(result.validatedLevel)).toBeGreaterThanOrEqual(levelRank(required));
    expect(evaluateStrict(result, required).passed).toBe(true);
    expect(result.checks.L2_GUIA).toBe('PASS');
    expect(result.checks.L3_SKILL).toBe('PASS');
    expect(result.checks.L3_CASOS).toBe('PASS');
    expect(result.validatedLevel).toBe('L3');
    expect(result.issues.filter((i) => /^L[123]_/.test(i))).toEqual([]);
    expect(result.warnings.filter((w) => /^L[123]_/.test(w))).toEqual([]);
    expect(result.verifiedEvidenceRefs).toEqual([]);
    expect(result.evidenceRefs).toEqual([]);
  });

  it('registra nivel inicial L1 y conserva metadatos previos bajo *_anterior', () => {
    expect(meta.nivel_atds_e3_05b.inicial).toBe(EXPECTED_INITIAL[id]);
    expect(meta.fecha_verificacion_anterior).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const historical = Object.keys(meta).filter((k) => HISTORICAL_KEY.test(k));
    expect(historical.length).toBeGreaterThan(0);
  });

  it('conserva identidad estable (id, nombre e id_catalogo intacto)', () => {
    expect(meta.id).toBe(id);
    expect(meta.nombre).toBe(tool(id).name);
    expect(meta.id_catalogo).toBe(EXPECTED_CATALOG_ID[id]);
    expect(cases.id_catalogo).toBe(EXPECTED_CATALOG_ID[id]);
    expect(skill).toContain(EXPECTED_CATALOG_ID[id]);
    expect(skill).toContain(tool(id).name);
  });

  it('contiene campos L1/L2 verificados, diferencia resultado esperado vs observado y cumple PLAT-01/03', () => {
    const n = normalizeMetadata(meta, dir);
    for (const v of [n.descripcion, n.categoria, n.tipo, n.problema_que_resuelve, n.funciones_principales, n.sistema_operativo, n.licencia, n.estado_fuente, n.fecha_verificacion, n.dependencias, n.requisitos]) {
      expect(isVerifiedValue(v)).toBe(true);
    }
    const allUrls = [...n.urls, ...urlsIn(referencesSection(guide)), ...meta.registro_fuentes.map((r) => r.url), ...cases.casos.flatMap((c) => c.referencias)];
    expect(allUrls.length).toBeGreaterThan(0);
    for (const u of allUrls) expect(isPlaceholderUrl(u), u).toBe(false);

    for (const u of Object.values(meta.fuentes_oficiales)) expect(guide, u).toContain(u);
    const known = new Set([...urlsIn(guide), ...meta.registro_fuentes.map((r) => r.url), ...Object.values(meta.fuentes_oficiales)]);
    for (const c of cases.casos) {
      expect(c.estado).toBe('propuesto_no_ejecutado');
      expect(c.resultado_observado).toBeNull();
      for (const u of c.referencias) expect(known.has(u), `${c.id}: ${u}`).toBe(true);
    }

    expect(meta.registro_fuentes.length).toBeGreaterThanOrEqual(5);
    for (const r of meta.registro_fuentes) {
      for (const k of ['dato', 'fuente', 'url', 'tipo', 'fecha_consulta', 'estado'] as const) expect(r[k], k).toBeTruthy();
      expect(r.fecha_consulta).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }

    const stripBrand = (s: string): string => s.replace(/\bEVOL Tool Atlas\b/gi, '').replace(/evol-tool-atlas/gi, '');
    const authored = stripBrand([JSON.stringify(activeMetadata(meta)), JSON.stringify(cases), readme, guide, skill].join('\n'));
    for (const [term, re] of SCOPED_TERMS) expect(re.test(authored), `${id}: ${term}`).toBe(false);
  });

  it('SHA256SUMS.txt cubre recursivamente todos los archivos de la ficha sin discrepancias', () => {
    const listed = new Map(
      read(`${dir}/SHA256SUMS.txt`)
        .trim()
        .split('\n')
        .map((l) => {
          const parts = l.split(/\s+/);
          return [parts.slice(1).join(' '), parts[0]] as const;
        }),
    );
    const files = listFilesRecursive(path.join(ROOT, dir));
    expect([...listed.keys()].sort()).toEqual(files);
    for (const f of files) expect(listed.get(f), f).toBe(sha(fs.readFileSync(path.join(ROOT, dir, f))));
  });

  it('controles negativos aislados: degradar GUIA.md hace perder L3 y degradar SKILL.md marca FAIL', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), `e3-05b-neg-${id}-`));
    try {
      const target = tool(id);
      fs.cpSync(path.join(ROOT, dir), path.join(tmp, dir), { recursive: true });
      fs.writeFileSync(path.join(tmp, 'catalogo.json'), JSON.stringify({ categorias: catalog.categorias, herramientas: [target] }));

      fs.writeFileSync(path.join(tmp, dir, 'SKILL.md'), '# Skill incompleta\n[TODO]');
      const badSkill = evaluateTool(target, { root: tmp });
      expect(badSkill.checks.L3_SKILL).toBe('FAIL');

      fs.rmSync(path.join(tmp, dir, 'GUIA.md'));
      const noGuide = evaluateTool(target, { root: tmp });
      expect(noGuide.validatedLevel).not.toBe('L3');
      expect(evaluateStrict(noGuide, 'L3').passed).toBe(false);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('es descubierta como L3 con GUIA, SKILL y casos en public/data y en el manifiesto offline', () => {
    const shard = json<CategoryShard>('public/data/categories/pruebas-tecnicas.json');
    const manifest = json<OfflineManifest>('public/data/offline-manifest.json');
    const offlineUrls = new Set(manifest.items.map((i) => i.url));
    const d = shard.tools.find((x) => x.id === id);
    expect(d, `PWA shard missing ${id}`).toBeDefined();
    expect(d?.atds.validatedLevel).toBe('L3');
    expect(d?.atds.resources.find((r) => r.kind === 'guide')?.check).toBe('PASS');
    expect(d?.atds.resources.find((r) => r.kind === 'skill')?.check).toBe('PASS');
    expect(d?.atds.resources.find((r) => r.kind === 'cases')?.check).toBe('PASS');
    for (const file of ['metadata.json', 'GUIA.md', 'SKILL.md', 'casos-uso.json', 'evidencias.json']) {
      expect(offlineUrls.has(`${dir}/${file}`), `offline manifest missing ${dir}/${file}`).toBe(true);
    }
  });
});
