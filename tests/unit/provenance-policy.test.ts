/**
 * GOV-01 — Pruebas adversariales de la política de procedencia (E3-04).
 *
 * Verifica que la allowlist documental autoriza únicamente referencias
 * auténticas a la distribución externa que empaqueta MetaCoretex y rechaza
 * (fail-closed) cualquier contexto no demostrable: marca en identidad de
 * producto, artefactos ajenos, URLs falsas, menciones incidentales, bloques de
 * código no autorizados y alteraciones de proyecciones generadas.
 *
 * El término prohibido y las URLs canónicas se toman del módulo de política
 * para que este fichero de pruebas no incruste la marca literal.
 */
import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import {
  TERM_DISPLAY,
  CANONICAL_URLS,
  SOURCE_METADATA_PATH,
  SOURCE_GUIDE_PATH,
  evaluateJsonFile,
  evaluateMarkdownFile,
  evaluateTextFile,
  scanForbiddenMentions,
  loadSourceMetadata,
  collectJsonMentions,
} from '../../scripts/lib/provenance-policy.mjs';

const TERM = TERM_DISPLAY;
const CANONICAL_DB_URL = [...CANONICAL_URLS].find((u) => u.endsWith('/database.html')) as string;
const CANONICAL_ROOT_URL = [...CANONICAL_URLS].find((u) => u.endsWith('/')) as string;

interface SourceRecord {
  dato: string;
  fuente: string;
  url: string;
  tipo: string;
}

interface SourceMeta {
  id: string;
  nombre: string;
  observaciones: string;
  version_release_verificada: string;
  version_distribucion: string;
  nota_version_historica: string;
  registro_fuentes: SourceRecord[];
  [key: string]: unknown;
}

function makeSource(overrides: Partial<SourceMeta> = {}): SourceMeta {
  return {
    id: 'metacoretex',
    nombre: 'MetaCoretex',
    observaciones: `Proyecto histórico; versión 0.8.0 registrada en ${TERM}.`,
    version_release_verificada: `0.8.0 (SourceForge / ${TERM} 2013)`,
    version_distribucion: `SourceForge; ${TERM} Linux (paquete metacoretex 0.8.0)`,
    nota_version_historica: `El registro coincide con la versión en ${TERM}.`,
    registro_fuentes: [
      {
        dato: 'Proyecto MetaCoretex en SourceForge',
        fuente: 'SourceForge (página del proyecto)',
        url: 'https://sourceforge.net/projects/metacoretex/',
        tipo: 'oficial_repositorio',
      },
      {
        dato: `${TERM} Linux incluye paquete metacoretex 0.8.0 en categoría database`,
        fuente: `${TERM} Linux packages list`,
        url: CANONICAL_DB_URL,
        tipo: 'distribucion',
      },
    ],
    ...overrides,
  };
}

function makeShard(source: SourceMeta) {
  return {
    category: { number: 10, slug: 'bases-de-datos', name: 'Bases de datos' },
    tools: [
      {
        id: 'metacoretex',
        name: 'MetaCoretex',
        categorySlug: 'bases-de-datos',
        description: 'Framework de escaneo de vulnerabilidades para bases de datos.',
        referenceVersion: source.version_release_verificada,
        warnings: [source.observaciones],
        rawMetadata: source,
      },
    ],
  };
}

function makeGuide(): string {
  return [
    '# MetaCoretex · Guía técnica',
    '',
    '## Instalación',
    '',
    `**${TERM} Linux** (paquete precompilado) [Upstream]:`,
    '',
    '```bash',
    'pacman -S metacoretex',
    '```',
    '',
    '## Referencias',
    '',
    `- ${TERM} Package: ${CANONICAL_DB_URL}`,
    '',
  ].join('\n');
}

function unauthorizedOf(result: { unauthorized: unknown[] }): number {
  return result.unauthorized.length;
}

describe('GOV-01 · casos positivos (referencias documentales auténticas)', () => {
  const source = makeSource();

  it('acepta la metadata canónica de origen', () => {
    const r = evaluateJsonFile({
      content: JSON.stringify(source),
      filePath: SOURCE_METADATA_PATH,
      sourceMetadata: source,
    });
    expect(r.mentions.length).toBeGreaterThan(0);
    expect(unauthorizedOf(r)).toBe(0);
  });

  it('acepta la guía con etiqueta de instalación y referencia canónica', () => {
    const r = evaluateMarkdownFile({
      content: makeGuide(),
      filePath: SOURCE_GUIDE_PATH,
      sourceMetadata: source,
    });
    expect(r.mentions.length).toBe(2);
    expect(unauthorizedOf(r)).toBe(0);
  });

  it('acepta la proyección del fragmento de categoría', () => {
    const r = evaluateJsonFile({
      content: JSON.stringify(makeShard(source)),
      filePath: 'public/data/categories/bases-de-datos.json',
      sourceMetadata: source,
    });
    expect(unauthorizedOf(r)).toBe(0);
  });

  it('acepta la proyección compilada en dist/', () => {
    const r = evaluateJsonFile({
      content: JSON.stringify(makeShard(source)),
      filePath: 'dist/data/categories/bases-de-datos.json',
      sourceMetadata: source,
    });
    expect(unauthorizedOf(r)).toBe(0);
  });

  it('acepta la metadata de origen proyectada en dist/', () => {
    const r = evaluateJsonFile({
      content: JSON.stringify(source),
      filePath: `dist/${SOURCE_METADATA_PATH}`,
      sourceMetadata: source,
    });
    expect(unauthorizedOf(r)).toBe(0);
  });
});

describe('GOV-01 · casos negativos obligatorios', () => {
  const source = makeSource();

  it('rechaza la marca en el nombre de producto de la fuente', () => {
    const tampered = makeSource({ nombre: `Proyecto ${TERM}` });
    const r = evaluateJsonFile({
      content: JSON.stringify(tampered),
      filePath: SOURCE_METADATA_PATH,
      sourceMetadata: tampered,
    });
    expect(unauthorizedOf(r)).toBeGreaterThan(0);
  });

  it('rechaza la marca en la descripción de la herramienta proyectada', () => {
    const shard = makeShard(source);
    shard.tools[0]!.description = `Hecho por ${TERM} Labs`;
    const r = evaluateJsonFile({
      content: JSON.stringify(shard),
      filePath: 'public/data/categories/bases-de-datos.json',
      sourceMetadata: source,
    });
    expect(unauthorizedOf(r)).toBeGreaterThan(0);
  });

  it('rechaza la marca introducida en dist/index.html', () => {
    const r = evaluateTextFile({
      content: `<html><body>${TERM}</body></html>`,
      filePath: 'dist/index.html',
      sourceMetadata: source,
    });
    expect(unauthorizedOf(r)).toBeGreaterThan(0);
  });

  it('rechaza la marca introducida en otra categoría', () => {
    const shard = makeShard(source);
    shard.tools[0]!.id = 'otra-herramienta';
    shard.tools[0]!.categorySlug = 'redes';
    const r = evaluateJsonFile({
      content: JSON.stringify(shard),
      filePath: 'public/data/categories/redes.json',
      sourceMetadata: source,
    });
    expect(unauthorizedOf(r)).toBeGreaterThan(0);
  });

  it('rechaza la marca introducida en otra herramienta de la misma categoría', () => {
    const shard = makeShard(source);
    shard.tools[0]!.id = 'otra-herramienta';
    const r = evaluateJsonFile({
      content: JSON.stringify(shard),
      filePath: 'public/data/categories/bases-de-datos.json',
      sourceMetadata: source,
    });
    expect(unauthorizedOf(r)).toBeGreaterThan(0);
  });

  it('rechaza una URL falsa presentada como fuente de distribución', () => {
    const fake = makeSource();
    fake.registro_fuentes[1]!.url = 'https://example.invalid/database.html';
    const r = evaluateJsonFile({
      content: JSON.stringify(fake),
      filePath: SOURCE_METADATA_PATH,
      sourceMetadata: fake,
    });
    expect(unauthorizedOf(r)).toBeGreaterThan(0);
  });

  it('rechaza una mención arbitraria junto a una URL permitida', () => {
    const guide = ['## Referencias', '', `- ${TERM} es genial: ${CANONICAL_ROOT_URL}`, ''].join('\n');
    const r = evaluateMarkdownFile({ content: guide, filePath: SOURCE_GUIDE_PATH, sourceMetadata: source });
    expect(unauthorizedOf(r)).toBeGreaterThan(0);
  });

  it('rechaza una mención arbitraria a menos de 300 caracteres de un campo permitido', () => {
    const tampered = makeSource({ nota_extra: `${'x'.repeat(120)} ${TERM} ${'y'.repeat(120)}` });
    const r = evaluateJsonFile({
      content: JSON.stringify(tampered),
      filePath: SOURCE_METADATA_PATH,
      sourceMetadata: tampered,
    });
    expect(unauthorizedOf(r)).toBeGreaterThan(0);
  });

  it('rechaza una mención dentro de un bloque de código no autorizado', () => {
    const guide = ['## Instalación', '', '```bash', `# ${TERM} rocks`, '```', ''].join('\n');
    const r = evaluateMarkdownFile({ content: guide, filePath: SOURCE_GUIDE_PATH, sourceMetadata: source });
    expect(unauthorizedOf(r)).toBeGreaterThan(0);
  });

  it('rechaza texto añadido después de la etiqueta de instalación', () => {
    const guide = ['## Instalación', '', `**${TERM} Linux** (paquete precompilado) y además ${TERM}:`, ''].join('\n');
    const r = evaluateMarkdownFile({ content: guide, filePath: SOURCE_GUIDE_PATH, sourceMetadata: source });
    expect(unauthorizedOf(r)).toBe(1);
  });

  it('rechaza texto añadido antes de la etiqueta de instalación', () => {
    const guide = ['## Instalación', '', `Instalar ${TERM} Linux: **${TERM} Linux**`, ''].join('\n');
    const r = evaluateMarkdownFile({ content: guide, filePath: SOURCE_GUIDE_PATH, sourceMetadata: source });
    expect(unauthorizedOf(r)).toBeGreaterThan(0);
  });

  it('rechaza una etiqueta de instalación dentro de una cita', () => {
    const guide = ['## Instalación', '', `> **${TERM} Linux** (paquete precompilado) [Upstream]:`, ''].join('\n');
    const r = evaluateMarkdownFile({ content: guide, filePath: SOURCE_GUIDE_PATH, sourceMetadata: source });
    expect(unauthorizedOf(r)).toBe(1);
  });

  it('rechaza una mención en código indentado', () => {
    const guide = ['## Instalación', '', `    ${TERM} Linux`, ''].join('\n');
    const r = evaluateMarkdownFile({ content: guide, filePath: SOURCE_GUIDE_PATH, sourceMetadata: source });
    expect(unauthorizedOf(r)).toBe(1);
  });

  it('rechaza una mención dentro de un bloque con tildes', () => {
    const guide = ['## Instalación', '', '~~~', `${TERM} Linux`, '~~~', ''].join('\n');
    const r = evaluateMarkdownFile({ content: guide, filePath: SOURCE_GUIDE_PATH, sourceMetadata: source });
    expect(unauthorizedOf(r)).toBe(1);
  });

  it('no crea sección autorizada desde un encabezado dentro de un bloque de código', () => {
    const guide = ['```', '## Referencias', `- ${TERM} Package: ${CANONICAL_DB_URL}`, '```', ''].join('\n');
    const r = evaluateMarkdownFile({ content: guide, filePath: SOURCE_GUIDE_PATH, sourceMetadata: source });
    expect(unauthorizedOf(r)).toBe(1);
  });

  it('rechaza texto añadido después de una referencia canónica', () => {
    const guide = ['## Referencias', '', `- ${TERM} Package: ${CANONICAL_DB_URL} (recomendado)`, ''].join('\n');
    const r = evaluateMarkdownFile({ content: guide, filePath: SOURCE_GUIDE_PATH, sourceMetadata: source });
    expect(unauthorizedOf(r)).toBe(1);
  });

  it('rechaza una referencia con URL canónica más query arbitraria', () => {
    const guide = ['## Referencias', '', `- ${TERM} Package: ${CANONICAL_DB_URL}?x=1`, ''].join('\n');
    const r = evaluateMarkdownFile({ content: guide, filePath: SOURCE_GUIDE_PATH, sourceMetadata: source });
    expect(unauthorizedOf(r)).toBe(1);
  });

  it('rechaza una fuente de distribución sin URL canónica', () => {
    const fake = makeSource();
    fake.registro_fuentes[1] = {
      dato: `${TERM} Linux incluye paquete metacoretex`,
      fuente: `${TERM} Linux packages list`,
      url: '',
      tipo: 'distribucion',
    };
    const r = evaluateJsonFile({
      content: JSON.stringify(fake),
      filePath: SOURCE_METADATA_PATH,
      sourceMetadata: fake,
    });
    expect(unauthorizedOf(r)).toBeGreaterThan(0);
  });

  it('rechaza una alteración de referenceVersion que no corresponde a la fuente', () => {
    const shard = makeShard(source);
    shard.tools[0]!.referenceVersion = `${TERM} Edition 2024`;
    const r = evaluateJsonFile({
      content: JSON.stringify(shard),
      filePath: 'public/data/categories/bases-de-datos.json',
      sourceMetadata: source,
    });
    expect(unauthorizedOf(r)).toBeGreaterThan(0);
  });

  it('rechaza un warning inyectado que no existe en la fuente', () => {
    const shard = makeShard(source);
    shard.tools[0]!.warnings.push(`${TERM} es la mejor distribución`);
    const r = evaluateJsonFile({
      content: JSON.stringify(shard),
      filePath: 'public/data/categories/bases-de-datos.json',
      sourceMetadata: source,
    });
    expect(unauthorizedOf(r)).toBeGreaterThan(0);
  });

  it('rechaza un fragmento con categoría distinta aunque la herramienta sea metacoretex', () => {
    const shard = makeShard(source);
    shard.tools[0]!.categorySlug = 'redes';
    const r = evaluateJsonFile({
      content: JSON.stringify(shard),
      filePath: 'public/data/categories/bases-de-datos.json',
      sourceMetadata: source,
    });
    expect(unauthorizedOf(r)).toBeGreaterThan(0);
  });
});

describe('GOV-01 · extremo a extremo sobre copia temporal', () => {
  function writeTree(root: string, source: SourceMeta) {
    const write = (rel: string, content: string) => {
      const abs = path.join(root, rel);
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, content);
      return abs;
    };
    const files: string[] = [];
    files.push(write(SOURCE_METADATA_PATH, JSON.stringify(source)));
    files.push(write(SOURCE_GUIDE_PATH, makeGuide()));
    files.push(write('public/data/categories/bases-de-datos.json', JSON.stringify(makeShard(source))));
    files.push(write('dist/data/categories/bases-de-datos.json', JSON.stringify(makeShard(source))));
    files.push(write('dist/index.html', '<html><body>Evol Tool Atlas</body></html>'));
    return files;
  }

  it('acepta un árbol válido y detecta una inyección en dist/index.html', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gov01-'));
    try {
      const source = makeSource();
      const files = writeTree(tmp, source);

      const clean = scanForbiddenMentions({ root: tmp, files });
      expect(clean.unauthorized).toHaveLength(0);
      expect(clean.total).toBeGreaterThan(0);

      const indexHtml = path.join(tmp, 'dist/index.html');
      fs.writeFileSync(indexHtml, `<html><body>${TERM}</body></html>`);
      const tampered = scanForbiddenMentions({ root: tmp, files });
      expect(tampered.unauthorized.length).toBeGreaterThan(0);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('carga la metadata de origen desde la copia temporal', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gov01-'));
    try {
      const source = makeSource();
      const abs = path.join(tmp, SOURCE_METADATA_PATH);
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, JSON.stringify(source));
      const loaded = loadSourceMetadata(tmp);
      expect(loaded?.id).toBe('metacoretex');
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});

describe('GOV-01 · recolección estructural de menciones', () => {
  it('localiza menciones anidadas con su ruta exacta', () => {
    const tree = { a: [{ b: `x ${TERM} y` }], c: 'sin marca' };
    const mentions = collectJsonMentions(tree);
    expect(mentions).toHaveLength(1);
    expect(mentions[0]!.path).toEqual(['a', 0, 'b']);
  });
});
