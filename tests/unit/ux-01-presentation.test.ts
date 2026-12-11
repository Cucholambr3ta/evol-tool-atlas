/**
 * UX-01 — Presentación documental segura, renderizado Markdown sin dependencias,
 * estados veraces y variante HTML individual autónoma.
 */
import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SECTION_DEFINITIONS,
  extractCompatibilityFacts,
  extractHistoricalEntries,
  normalizeUseCasesDocument,
} from '../../scripts/lib/doc-presentation.mjs';
import {
  parseFrontmatter,
  parseMarkdownBlocks,
  renderMarkdownToHtml,
  sanitizeMarkdownHref,
  splitGuideSections,
} from '../../scripts/lib/markdown-doc.mjs';
import { scanHtml } from '../../scripts/lib/html-scan.mjs';
import { createContext, fileContext, validateHtml } from '../../scripts/lib/html-structure.mjs';
import { DOCUMENT_CSP_HEADER, policyForPath } from '../../scripts/lib/security-headers.mjs';
import { isSafePreviewHtmlPath } from '../../src/lib/dom';
import { isVerifiedLicense, resourceStateLabel, skillStatusSummary } from '../../src/lib/labels';
import type { CategoryShard, ToolDetail } from '../../src/types/catalog';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const readCatalogFile = (rel: string) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function loadDetailFromShard(categorySlug: string, toolId: string): ToolDetail {
  const shard = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'public', 'data', 'categories', `${categorySlug}.json`), 'utf8'),
  ) as CategoryShard;
  const tool = shard.tools.find((t) => t.id === toolId);
  if (!tool) throw new Error(`No tool ${toolId} in shard ${categorySlug}`);
  return tool;
}

describe('UX-01 · Renderizado seguro de Markdown y sanitización XSS', () => {
  it('renderiza encabezados, listas, tablas GFM, citas, código e inline de forma segura', () => {
    const md = [
      '# Título principal',
      '',
      '## Uso con `cargo`',
      '',
      '> Nota de laboratorio [RustSec](https://rustsec.org/).',
      '',
      '| Modo | Flag |',
      '| --- | --- |',
      '| Offline | `--no-fetch` |',
      '',
      '1. Paso uno con **énfasis fuerte**.',
      '2. Paso dos con *itálica* y ~~descartado~~.',
      '',
      '```bash',
      '# Alpine Linux',
      'apk add cargo-audit',
      '```',
    ].join('\n');

    const blocks = parseMarkdownBlocks(md);
    expect(blocks.some((b) => b.type === 'codeBlock' && b.code.includes('# Alpine Linux'))).toBe(true);
    expect(blocks.filter((b) => b.type === 'heading')).toHaveLength(2);

    const html = renderMarkdownToHtml(blocks, { headingOffset: 1 });
    expect(html).toContain('<table class="evol-table">');
    expect(html).toContain('<blockquote class="md-blockquote">');
    expect(html).toContain('<pre class="md-pre"><code class="language-bash"># Alpine Linux');
    expect(html).toContain('target="_blank" rel="noopener noreferrer"');
  });

  it('neutraliza scripts, HTML crudo, atributos de eventos, URLs peligrosas y traversal', () => {
    const malicious = [
      '<script>alert(1)</script>',
      '<img src=x onerror=alert(1)>',
      '<iframe src="https://evil.example/payload"></iframe>',
      '<svg onload="alert(2)">',
      '',
      '- [XSS directo](javascript:alert(1))',
      '- [XSS codificado](j&#x61;vascript:alert(1))',
      '- [Data HTML](data:text/html,<script>alert(1)</script>)',
      '- [VBScript](vbscript:msgbox(1))',
      '- [File local](file:///etc/passwd)',
      '- [Traversal](../../package.json)',
      '- [Protocolo relativo](//evil.example/steal)',
      '![rastreador remoto](https://evil.example/pixel.png)',
    ].join('\n');

    const blocks = parseMarkdownBlocks(malicious, { toolDir: '02-catalogo/pruebas-tecnicas/cargo-audit' });
    const html = renderMarkdownToHtml(blocks);

    expect(html).not.toMatch(/<script\b/i);
    expect(html).not.toMatch(/<img\b/i);
    expect(html).not.toMatch(/<iframe\b/i);
    expect(html).not.toMatch(/<svg\b/i);
    expect(html).not.toMatch(/href=["']/i);
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(html).toContain('[Imagen no incrustada: rastreador remoto]');
    expect(html).toContain('XSS directo');

    const scan = scanHtml(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>t</title></head><body>${html}</body></html>`, {
      file: 'test.html',
      resolveLocal: () => false,
    });
    expect(scan.blocking).toEqual([]);
    expect(scan.stats.externalLinks).toBe(0);

    expect(sanitizeMarkdownHref('https://github.com/rustsec/rustsec')?.external).toBe(true);
    expect(sanitizeMarkdownHref('javascript:alert(1)')).toBeNull();
    expect(sanitizeMarkdownHref('  j&#x61;v&#97;script&colon;alert(1) ')).toBeNull();
    expect(sanitizeMarkdownHref('../secrets.txt', { toolDir: '02-catalogo/pruebas-tecnicas/cargo-audit' })).toBeNull();
    expect(
      sanitizeMarkdownHref('evidencias/report.json', { toolDir: '02-catalogo/pruebas-tecnicas/cargo-audit' })?.catalogPath,
    ).toBe('02-catalogo/pruebas-tecnicas/cargo-audit/evidencias/report.json');
  });
});

describe('UX-01 · Separación documental de GUIA.md y preservación de SKILL.md', () => {
  it.each([
    '02-catalogo/pruebas-tecnicas/cargo-audit/GUIA.md',
    '02-catalogo/pruebas-tecnicas/proptest/GUIA.md',
    '02-catalogo/pruebas-tecnicas/loom/GUIA.md',
    '02-catalogo/pruebas-tecnicas/cargo-fuzz/GUIA.md',
    '02-catalogo/pruebas-tecnicas/dm-flakey/GUIA.md',
    '02-catalogo/seguridad/catalogo/threat-dragon/GUIA.md',
  ])('separa instalación y utilización en %s sin falsos encabezados en código', (rel) => {
    const raw = readCatalogFile(rel);
    const split = splitGuideSections(raw);
    expect(split.mode).toBe('split');
    expect(split.installSections.length).toBeGreaterThan(0);
    expect(split.usageSections.length).toBeGreaterThan(0);
    expect(split.installSections.length + split.usageSections.length).toBe(split.totalSections);
    expect(split.installSections.some((s) => s.includes('Alpine') || s.includes('[test]'))).toBe(false);
    expect(split.usageSections.some((s) => s.includes('Alpine') || s.includes('[test]'))).toBe(false);
  });

  it('muestra documento íntegro (mode: full) cuando una guía histórica no separa instalación y uso', () => {
    const legacyGuide = '# Herramienta histórica\n\n## Descripción\nTexto histórico.\n\n## Ejecución básica\nUso directo.\n';
    const split = splitGuideSections(legacyGuide);
    expect(split.mode).toBe('full');
    expect(split.fullMarkdown).toBe(legacyGuide);
    expect(split.usageMarkdown).toContain('Descripción');
    expect(split.usageMarkdown).toContain('Ejecución básica');
  });

  it('conserva íntegro el texto original de SKILL.md incluyendo frontmatter YAML', () => {
    const raw = readCatalogFile('02-catalogo/pruebas-tecnicas/cargo-audit/SKILL.md');
    const fm = parseFrontmatter(raw);
    expect(fm.hasFrontmatter).toBe(true);
    expect(fm.frontmatter.find((x) => x.key === 'name')?.value).toBe('atlas-cargo-audit');
    expect(fm.raw).toBe(raw);
    expect(fm.body).not.toContain('name: atlas-cargo-audit');
    expect(fm.raw.startsWith('---\nname: atlas-cargo-audit\n')).toBe(true);
  });
});

describe('UX-01 · Estados documentales veraces y organización en 10 bloques', () => {
  it('define los 10 bloques oficiales y mantiene la distinción de perfiles de revisión', () => {
    expect(SECTION_DEFINITIONS).toHaveLength(10);
    expect(SECTION_DEFINITIONS[0]?.defaultOpen).toBe(true);
    expect(SECTION_DEFINITIONS.slice(1).every((s) => s.defaultOpen === false)).toBe(true);

    const cargoAudit = loadDetailFromShard('pruebas-tecnicas', 'cargo-audit');
    const cargoFuzz = loadDetailFromShard('pruebas-tecnicas', 'cargo-fuzz');
    const dmFlakey = loadDetailFromShard('pruebas-tecnicas', 'dm-flakey');
    const semgrep = loadDetailFromShard('auditoria-codigo', 'semgrep');
    const threatDragon = loadDetailFromShard('modelado-amenazas', 'threat-dragon');
    const bluediving = loadDetailFromShard('bluetooth', 'bluediving');

    expect(skillStatusSummary(cargoAudit.atds.resources.find((r) => r.kind === 'skill')).state).toBe('accredited');
    expect(skillStatusSummary(cargoFuzz.atds.resources.find((r) => r.kind === 'skill')).state).toBe('accredited');
    expect(skillStatusSummary(dmFlakey.atds.resources.find((r) => r.kind === 'skill')).state).toBe('accredited');
    expect(skillStatusSummary(semgrep.atds.resources.find((r) => r.kind === 'skill')).state).toBe('not-evaluated');
    const failedSkill = {
      kind: 'skill' as const,
      file: 'SKILL.md',
      href: '02-catalogo/fixture/SKILL.md',
      present: true,
      valid: false,
      check: 'FAIL',
    };
    expect(skillStatusSummary(failedSkill).state).toBe('failed');
    expect(resourceStateLabel(failedSkill.present, failedSkill.valid, failedSkill.check)).toMatch(
      /controles no superados/,
    );
    expect(skillStatusSummary(threatDragon.atds.resources.find((r) => r.kind === 'skill')).state).toBe('absent-optional');
    expect(skillStatusSummary(bluediving.atds.resources.find((r) => r.kind === 'skill')).state).toBe('absent');

    expect(isVerifiedLicense(cargoAudit.license)).toBe(true);
    expect(isVerifiedLicense(bluediving.license)).toBe(false);
    expect(extractHistoricalEntries(cargoAudit.rawMetadata).length).toBeGreaterThan(0);
    expect(extractCompatibilityFacts(cargoAudit.rawMetadata).platforms).toContain('Linux');

    const cases = normalizeUseCasesDocument(JSON.parse(readCatalogFile('02-catalogo/pruebas-tecnicas/dm-flakey/casos-uso.json')));
    expect(cases.casos).toHaveLength(3);
    expect(cases.casos.every((c) => c.estado === 'propuesto_no_ejecutado')).toBe(true);
    expect(cases.casos[0]?.escenario).toContain('máquina virtual');
  });
});

describe('UX-01 · Variante HTML individual autónoma y CSP', () => {
  it('genera variantes autónomas válidas, sin scripts y con CSP DOCUMENT para las 7 fichas de revisión', () => {
    const manifestPath = path.join(ROOT, 'public', 'ux-01-preview', 'manifest.json');
    expect(fs.existsSync(manifestPath)).toBe(true);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
      schema: string;
      variants: Record<string, string>;
    };
    const expectedIds = ['cargo-audit', 'proptest', 'loom', 'cargo-fuzz', 'dm-flakey', 'threat-dragon', 'bluediving'];
    expect(Object.keys(manifest.variants).sort()).toEqual([...expectedIds].sort());

    const catalogo = JSON.parse(readCatalogFile('catalogo.json'));
    const ctx = createContext({ rootDir: ROOT, catalogo });

    for (const id of expectedIds) {
      const rel = manifest.variants[id];
      expect(rel).toBeTruthy();
      expect(isSafePreviewHtmlPath(rel)).toBe(true);
      expect(policyForPath(`/evol-tool-atlas/${rel}`, '/evol-tool-atlas/')).toBe('DOCUMENT');
      expect(DOCUMENT_CSP_HEADER).toContain("script-src 'none'");

      const html = fs.readFileSync(path.join(ROOT, 'public', rel!), 'utf8');
      const scan = scanHtml(html, {
        file: rel!,
        resolveLocal: (href) => {
          const clean = href.split('#')[0]?.split('?')[0] ?? '';
          if (!clean) return true;
          const resolvedRel = path.posix.normalize(path.posix.join('ux-01-preview', clean));
          if (resolvedRel === 'index.html') return true;
          return fs.existsSync(path.join(ROOT, resolvedRel));
        },
      });
      expect(scan.blocking, rel).toEqual([]);
      expect(scan.stats.styleAttributes, rel).toBe(0);
      expect(html).not.toMatch(/<script\b/i);
      expect(html).toContain('Variante HTML autónoma de prueba (UX-01)');
      expect(html.match(/<details class="accordion surface"/g)?.length).toBe(10);

      const p1Findings = validateHtml(html, fileContext(ctx, path.join(ROOT, 'public', rel!))).filter(
        (f) => f.priority === 'P1',
      );
      expect(p1Findings, `${rel} P1 findings`).toEqual([]);
    }

    const auditHtml = fs.readFileSync(path.join(ROOT, 'public', manifest.variants['cargo-audit']!), 'utf8');
    expect(auditHtml).toContain('name: atlas-cargo-audit');
    expect(auditHtml).toContain('CU-AT-SEC-005-01');
  });
});
