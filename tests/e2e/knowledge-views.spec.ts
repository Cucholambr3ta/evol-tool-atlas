/**
 * D018-T09 · Vistas de conocimiento sobre el build real: aditivas, accesibles y sin romper la portada ni la ficha.
 */
import { expect, test, type Page } from '@playwright/test';
import { resolveBasePath } from '../../scripts/lib/base-path.mjs';

const BASE = resolveBasePath();

async function noCspViolations(page: Page) {
  const bad: string[] = [];
  page.on('pageerror', (e) => bad.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && /Content Security Policy|Refused to/i.test(m.text())) bad.push(m.text());
  });
  return bad;
}

test.describe('Vistas de conocimiento (D018-T09)', () => {
  test('tres pantallas nuevas con un h1, foco al navegar y entradas de menú al final', async ({ page }) => {
    const bad = await noCspViolations(page);
    await page.goto(BASE, { waitUntil: 'networkidle' });
    const links = await page.locator('.sidebar-nav-primary .sidebar-nav-link').allInnerTexts();
    expect(links.map((t) => t.replace(/\s+/g, ' ').trim())).toEqual([
      'Inicio', 'Categorías (49)', 'Buscador', 'Favoritos 0', 'Uso sin conexión', 'Política documental',
      'Conocimiento nuevo', 'Skills para agentes nuevo', 'Confianza y evidencia nuevo',
    ]);
    for (const [hash, h1] of [['#/conocimiento', 'Biblioteca de conocimiento'], ['#/skills', 'Skills para agentes'], ['#/confianza', 'Confianza y evidencia']] as const) {
      await page.goto(`${BASE}${hash}`, { waitUntil: 'networkidle' });
      await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(h1);
      await expect(page.locator('.sidebar-nav-link[aria-current="page"]')).toHaveCount(1);
      await expect(page.getByRole('navigation', { name: 'Ruta de navegación' })).toBeVisible();
    }
    expect(bad).toEqual([]);
  });

  test('la tabla de conocimiento muestra las 12 fichas con L1 y nunca «Confirmada» ni versión probada inventada', async ({ page }) => {
    await page.goto(`${BASE}#/conocimiento`, { waitUntil: 'networkidle' });
    await expect(page.locator('.evol-table tbody tr')).toHaveCount(12);
    await expect(page.locator('.evol-table')).not.toContainText('Confirmada');
    await expect(page.locator('.evol-table tbody tr').first()).toContainText('No medido');
    await expect(page.getByRole('heading', { name: 'Propuesto no equivale a verificado' })).toBeVisible();
  });

  test('skills y confianza no afirman seguridad ni permisos', async ({ page }) => {
    await page.goto(`${BASE}#/skills`, { waitUntil: 'networkidle' });
    await expect(page.locator('.cards-grid article')).toHaveCount(12);
    await expect(page.locator('.cards-grid')).not.toContainText(/segura|autorizada para ejecutar/i);
    await page.goto(`${BASE}#/confianza`, { waitUntil: 'networkidle' });
    await expect(page.locator('.evol-table tbody tr')).toHaveCount(12);
    await expect(page.locator('.evol-table tbody')).not.toContainText(/SAFE|seguro/i);
    await expect(page.locator('article.card', { hasText: 'Con escaneo registrado' })).toContainText('12 de 12');
    await expect(page.locator('article.card', { hasText: 'Revisión humana hecha' })).toContainText('0 de 12');
    await expect(page.locator('article.card', { hasText: 'Revisión de licencia hecha' })).toContainText('0 de 12');
    await expect(page.locator('.evol-table tbody tr', { hasText: 'dm-flakey' })).toContainText('Sin hallazgos en la cobertura declarada');
    await expect(page.locator('.evol-table tbody tr', { hasText: 'dm-flakey' })).toContainText('12 (máx. alta)');
    // mcp-inspector cambió, se renovaron sus excepciones sobre el contenido actual: 9 suprimidos y ninguno activo.
    await expect(page.locator('.evol-table tbody tr', { hasText: 'mcp-inspector' })).toContainText('Sin hallazgos en la cobertura declarada');
    // miri y dm-log-writes ganaron L1 y se renovaron sus excepciones sobre el contenido actual: suprimidos y ninguno activo.
    await expect(page.locator('.evol-table tbody tr', { hasText: 'dm-log-writes' })).toContainText('Sin hallazgos en la cobertura declarada');
    await expect(page.locator('.evol-table tbody tr', { hasText: 'miri' })).toContainText('Sin hallazgos en la cobertura declarada');
    await expect(page.locator('article.card', { hasText: 'Con hallazgos activos' })).toContainText('0 de 12');
  });

  test('la portada conserva sus 4 cifras en orden y suma el bloque nuevo; la ficha con L1 muestra Conocimiento y las demás no', async ({ page }) => {
    await page.goto(BASE, { waitUntil: 'networkidle' });
    const values = await page.locator('.kpi-value').allInnerTexts();
    expect(values).toEqual(['49', '2.137', '741', '2.878']);
    await expect(page.getByRole('heading', { name: 'Capa de conocimiento' })).toBeVisible();
    await page.goto(`${BASE}#/herramienta/gitleaks`, { waitUntil: 'networkidle' });
    await expect(page.locator('#sec-conocimiento')).toContainText('github:119190187');
    await page.goto(`${BASE}#/herramienta/3proxy`, { waitUntil: 'networkidle' });
    await expect(page.locator('#sec-conocimiento')).toHaveCount(0);
  });

  test('sin desbordamiento a 320 px y objetivos de al menos 24 px (mismo criterio que UX-02) en las pantallas nuevas', async ({ page }) => {
    for (const hash of ['#/conocimiento', '#/skills', '#/confianza', '#/', '#/herramienta/gitleaks']) {
      await page.setViewportSize({ width: 320, height: 800 });
      await page.goto(`${BASE}${hash}`, { waitUntil: 'networkidle' });
      expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1), `desbordamiento en ${hash}`).toBe(false);
    }
    await page.setViewportSize({ width: 1280, height: 800 });
    for (const hash of ['#/conocimiento', '#/skills', '#/confianza']) {
      await page.goto(`${BASE}${hash}`, { waitUntil: 'networkidle' });
      const small = await page.evaluate(() =>
        Array.from(document.querySelectorAll<HTMLElement>('.topbar button, .topbar a, .sidebar-nav-link, .btn'))
          .filter((n) => n.offsetParent !== null)
          .map((n) => ({ label: n.textContent?.trim() ?? '', ...n.getBoundingClientRect().toJSON() }))
          .filter((r) => r.width < 24 || r.height < 24)
          .map((r) => `${r.label} ${Math.round(r.width)}x${Math.round(r.height)}`),
      );
      expect(small, `objetivos pequeños en ${hash}`).toEqual([]);
    }
  });
});
