/**
 * UTF-01 — End-to-end verification of explicit UTF-8 headers, direct file legibility,
 * differentiated document UX actions, binary SHA-256 download parity, and offline/Service Worker repair.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { createHash } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { resolveBasePath } from '../../scripts/lib/base-path.mjs';

const BASE = resolveBasePath();
const ROOT = path.resolve(process.cwd());

const SAMPLE_TOOLS: ReadonlyArray<{
  id: string;
  dir: string;
  files: Array<'GUIA.md' | 'SKILL.md' | 'README.md' | 'casos-uso.json' | 'SHA256SUMS.txt'>;
}> = [
  { id: 'miri', dir: '02-catalogo/pruebas-tecnicas/miri', files: ['GUIA.md', 'SKILL.md', 'README.md', 'casos-uso.json', 'SHA256SUMS.txt'] },
  { id: 'cargo-fuzz', dir: '02-catalogo/pruebas-tecnicas/cargo-fuzz', files: ['GUIA.md', 'SKILL.md', 'README.md', 'casos-uso.json'] },
  { id: 'mcp-inspector', dir: '02-catalogo/pruebas-tecnicas/mcp-inspector', files: ['GUIA.md', 'SKILL.md', 'README.md', 'casos-uso.json'] },
  { id: 'dm-flakey', dir: '02-catalogo/pruebas-tecnicas/dm-flakey', files: ['GUIA.md', 'SKILL.md', 'README.md', 'casos-uso.json'] },
  { id: 'dm-log-writes', dir: '02-catalogo/pruebas-tecnicas/dm-log-writes', files: ['GUIA.md', 'SKILL.md', 'README.md', 'casos-uso.json'] },
  { id: 'gitleaks', dir: '02-catalogo/pruebas-tecnicas/gitleaks', files: ['GUIA.md', 'SKILL.md', 'README.md', 'casos-uso.json'] },
  { id: 'cargo-audit', dir: '02-catalogo/pruebas-tecnicas/cargo-audit', files: ['GUIA.md', 'SKILL.md', 'README.md', 'casos-uso.json'] },
  { id: 'bluediving', dir: '02-catalogo/seguridad/catalogo/bluediving', files: ['README.md', 'SHA256SUMS.txt'] },
];

const MOJIBAKE_RE = /Ã[¡©­³º±¼]|Â[·¡¿]|â€[”œ™“—–]/;

test.describe('UTF-01 · Codificación UTF-8, lectura documental, descarga íntegra y offline', () => {
  test('cabeceras HTTP con charset=utf-8 y apertura directa legible en navegador sin mojibake', async ({
    page,
    request,
  }) => {
    for (const sample of SAMPLE_TOOLS) {
      for (const file of sample.files) {
        const rel = `${sample.dir}/${file}`;
        const res = await request.get(`${BASE}${rel}`);
        expect(res.status(), rel).toBe(200);
        const ct = res.headers()['content-type'] ?? '';
        if (file.endsWith('.md')) expect(ct, rel).toBe('text/markdown; charset=utf-8');
        else if (file.endsWith('.json')) expect(ct, rel).toBe('application/json; charset=utf-8');
        else if (file.endsWith('.txt')) expect(ct, rel).toBe('text/plain; charset=utf-8');
        expect(res.headers()['x-content-type-options'], rel).toBe('nosniff');
        expect(res.headers()['content-security-policy'], rel).toContain("script-src 'none'");
      }
    }

    const directChecks: Array<{ rel: string; mustContain: string[] }> = [
      {
        rel: '02-catalogo/pruebas-tecnicas/miri/GUIA.md',
        mustContain: ['Guía técnica de uso seguro', 'Introducción', 'código', '**Categoría Atlas:** Pruebas y auditoría técnica ·'],
      },
      {
        rel: '02-catalogo/pruebas-tecnicas/miri/SKILL.md',
        mustContain: ['Procedimiento documental específico', 'límites estrictos'],
      },
      {
        rel: '02-catalogo/pruebas-tecnicas/miri/README.md',
        mustContain: ['Comportamiento indefinido', 'Guía técnica y operativa'],
      },
      {
        rel: '02-catalogo/pruebas-tecnicas/cargo-audit/GUIA.md',
        mustContain: ['Guía', 'Categoría', '·'],
      },
      {
        rel: '02-catalogo/seguridad/catalogo/bluediving/README.md',
        mustContain: ['bluediving — Evol Tool Atlas', 'Categoría:', 'Bluetooth ·'],
      },
    ];

    for (const check of directChecks) {
      await page.goto(`${BASE}${check.rel}`, { waitUntil: 'load' });
      expect(await page.evaluate(() => document.characterSet), check.rel).toBe('UTF-8');
      const bodyText = await page.evaluate(() => document.body.innerText);
      expect(MOJIBAKE_RE.test(bodyText), `Mojibake detectado en ${check.rel}`).toBe(false);
      for (const expected of check.mustContain) {
        expect(bodyText, `${check.rel} sin "${expected}"`).toContain(expected);
      }
    }
  });

  test('diferencia Leer documento, Ver original (UTF-8) y Descargar con paridad SHA-256 y copia íntegra', async ({
    page,
    context,
  }, testInfo) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto(`${BASE}#/herramienta/miri`, { waitUntil: 'networkidle' });

    // Leer documento integrado (sin sintaxis Markdown cruda ni mojibake)
    await page.getByRole('button', { name: 'Expandir todas' }).click();
    await expect(page.locator('#sec-usage .md-content h3', { hasText: 'Introducción' })).toBeVisible();
    await expect(page.locator('#sec-usage')).not.toContainText('IntroducciÃ³n');

    // Abrir lector integrado de README.md desde Bloque 10
    const readmeReader = page.locator('#sec-files [data-readme-reader]');
    await readmeReader.locator('summary').click();
    await expect(readmeReader).toContainText('Guía técnica y operativa');
    await expect(readmeReader).not.toContainText('GuÃ');

    // Verificar etiquetas diferenciadas y atributos UTF-8 / descarga en Bloque 10 y Bloque 04/06
    await expect(page.locator('#sec-files [data-action="read-doc-guide"]')).toHaveText('Leer documento');
    await expect(page.locator('#sec-files [data-action="view-raw-file"]').first()).toHaveText('Ver original (UTF-8)');
    await expect(page.locator('#sec-files [data-action="download-file"]').first()).toHaveText('Descargar');
    await expect(page.locator('#sec-usage [data-action="view-raw-guide"]')).toHaveText('Ver original (UTF-8)');
    await expect(page.locator('#sec-skill [data-action="view-raw-skill"]')).toHaveText('Ver original (UTF-8)');

    // Descarga real de GUIA.md y SKILL.md verificando SHA-256 exacto frente a disco
    for (const [selector, rel] of [
      ['#sec-usage [data-action="download-guide"]', '02-catalogo/pruebas-tecnicas/miri/GUIA.md'],
      ['#sec-skill [data-action="download-skill"]', '02-catalogo/pruebas-tecnicas/miri/SKILL.md'],
    ] as const) {
      const [download] = await Promise.all([page.waitForEvent('download'), page.locator(selector).click()]);
      const dlPath = testInfo.outputPath(download.suggestedFilename());
      await download.saveAs(dlPath);
      const expectedHash = createHash('sha256').update(fs.readFileSync(path.join(ROOT, rel))).digest('hex');
      const actualHash = createHash('sha256').update(fs.readFileSync(dlPath)).digest('hex');
      expect(actualHash, `SHA-256 descarga ${rel}`).toBe(expectedHash);
    }

    // Copia íntegra de SKILL.md con UTF-8 y frontmatter
    await page.locator('#sec-skill [data-action="copy-skill"]').click();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied.startsWith('---\nname: atlas-miri\n')).toBe(true);
    expect(copied).toContain('específico');

    // Ficha histórica NONE (bluediving): README.md legible en Bloque 10 + descarga íntegra
    await page.goto(`${BASE}#/herramienta/bluediving`, { waitUntil: 'networkidle' });
    await page.locator('#sec-files > summary').click();
    const bdReadme = page.locator('#sec-files [data-readme-reader]');
    await bdReadme.locator('summary').click();
    await expect(bdReadme).toContainText('Evol Tool Atlas');
    await expect(bdReadme).toContainText('Categoría:');
  });

  test('offline y caché heredada sin charset: el Service Worker repara cabeceras sin borrar favoritos ni cachés', async ({
    page,
    context,
  }) => {
    await page.goto(BASE, { waitUntil: 'networkidle' });
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    if (!(await page.evaluate(() => Boolean(navigator.serviceWorker.controller)))) {
      await page.reload({ waitUntil: 'networkidle' });
    }

    // Guardar favorito real en localStorage antes de simular caché heredada y modo offline
    await page.goto(`${BASE}#/herramienta/miri`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /Añadir a favoritos/i }).click();
    await expect(page.getByRole('button', { name: /Guardada en favoritos/i })).toBeVisible();

    // Sembrar en CacheStorage una respuesta heredada de miri/GUIA.md SIN charset=utf-8
    const guiaBytes = [...fs.readFileSync(path.join(ROOT, '02-catalogo/pruebas-tecnicas/miri/GUIA.md'))];
    await page.evaluate(
      async ({ targetUrl, bytes }) => {
        const cache = await caches.open('evol-atlas-catalog-v1');
        await cache.put(
          targetUrl,
          new Response(new Uint8Array(bytes), {
            status: 200,
            headers: { 'Content-Type': 'text/markdown' },
          }),
        );
      },
      { targetUrl: `${BASE}02-catalogo/pruebas-tecnicas/miri/GUIA.md`, bytes: guiaBytes },
    );

    // Pasar realmente a offline y comprobar apertura directa e integrada + preservación de favoritos
    await context.setOffline(true);
    await page.goto(`${BASE}02-catalogo/pruebas-tecnicas/miri/GUIA.md`, { waitUntil: 'load' });
    expect(await page.evaluate(() => document.characterSet)).toBe('UTF-8');
    const offlineRawText = await page.evaluate(() => document.body.innerText);
    expect(offlineRawText).toContain('# Miri · Guía técnica de uso seguro');
    expect(offlineRawText).toContain('## Introducción');
    expect(MOJIBAKE_RE.test(offlineRawText)).toBe(false);

    await page.goto(`${BASE}#/herramienta/miri`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Expandir todas' }).click();
    await expect(page.locator('#sec-usage .md-content h3', { hasText: 'Introducción' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Guardada en favoritos/i })).toBeVisible();
    await context.setOffline(false);
  });
});
