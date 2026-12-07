/**
 * UX-01 — Estándar de presentación documental en PWA y variante HTML individual autónoma.
 */
import { expect, test } from '@playwright/test';
import { resolveBasePath } from '../../scripts/lib/base-path.mjs';

const BASE = resolveBasePath();

test.describe('UX-01 · Presentación documental plegable, skills y estados veraces', () => {
  test('cargo-audit: cabecera compacta, 10 secciones plegables, guía real, casos y copia íntegra de SKILL.md', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto(`${BASE}#/herramienta/cargo-audit`, { waitUntil: 'networkidle' });

    await expect(page.getByRole('heading', { name: 'cargo-audit', level: 1 })).toBeVisible();
    await expect(page.getByText('ATDS validado: L3')).toBeVisible();
    await expect(page.getByText('Versión verificada: 0.23.0')).toBeVisible();
    await expect(page.getByText('Sin evidencia experimental acreditada (L4)')).toBeVisible();

    // Essential security warning box always visible above collapsed sections
    await expect(page.getByRole('region', { name: /Advertencias de mantenimiento/i })).toBeVisible();
    await expect(page.locator('[data-ux-section]')).toHaveCount(10);
    await expect(page.locator('[data-accordion-status]')).toHaveText(/10 secciones · 1 abierta · 9 plegadas/);

    // Block 01 open, extensive blocks collapsed initially
    await expect(page.locator('#sec-info')).toHaveAttribute('open', '');
    await expect(page.locator('#sec-install')).not.toHaveAttribute('open', '');
    await expect(page.locator('#sec-skill')).not.toHaveAttribute('open', '');

    // Expand all / collapse all controls
    await page.getByRole('button', { name: 'Expandir todas' }).click();
    await expect(page.locator('[data-accordion-status]')).toHaveText(/10 secciones · 10 abiertas · 0 plegadas/);

    // Real rendered GUIA.md split into install & usage without breaking fenced code blocks
    await expect(page.locator('#sec-install')).toContainText('cargo install cargo-audit --locked --version 0.23.0');
    await expect(page.locator('#sec-install pre code', { hasText: '# Alpine Linux' })).toBeVisible();
    await expect(page.locator('#sec-usage')).toContainText('cargo audit --file /ruta/autorizada/Cargo.lock');

    // Structured cases
    await expect(page.locator('#sec-cases [data-case-id="CU-AT-SEC-005-01"]')).toContainText('Prerrequisitos');
    await expect(page.locator('#sec-cases [data-case-id="CU-AT-SEC-005-01"]')).toContainText('Pasos documentados');

    // Primary Agent Skill section: rendered body + raw copy (with frontmatter) + download
    await expect(page.locator('#sec-skill')).toContainText('Guardrails obligatorios');
    await expect(page.locator('#sec-skill [data-action="download-skill"]')).toHaveAttribute(
      'download',
      'cargo-audit-SKILL.md',
    );
    await page.locator('#sec-skill [data-action="copy-skill"]').click();
    await expect(page.locator('[data-skill-copy-feedback]')).toContainText(/Copiado SKILL\.md original íntegro con frontmatter/);
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied.startsWith('---\nname: atlas-cargo-audit\n')).toBe(true);
    expect(copied).toContain('## Referencias');

    // Preview HTML link exposed cleanly in Block 10 Archivos originales
    await expect(page.locator('#sec-files')).toContainText('Abrir variante HTML autónoma (UX-01)');

    // Collapse all and verify keyboard toggle on summary
    await page.getByRole('button', { name: 'Plegar todas' }).click();
    await expect(page.locator('[data-accordion-status]')).toHaveText(/10 secciones · 0 abiertas · 10 plegadas/);
    const installSummary = page.locator('#sec-install > summary');
    await installSummary.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#sec-install')).toHaveAttribute('open', '');
  });

  test('dm-flakey, cargo-fuzz, semgrep, threat-dragon, loom, proptest y bluediving muestran estados veraces', async ({
    page,
  }) => {
    // dm-flakey: promoted to L3 with accredited skill and loopback guardrails
    await page.goto(`${BASE}#/herramienta/dm-flakey`, { waitUntil: 'networkidle' });
    await expect(page.getByText('ATDS validado: L3')).toBeVisible();
    await page.locator('[data-jump-section="sec-skill"]').click();
    await expect(page.locator('#sec-skill')).toHaveAttribute('open', '');
    await expect(page.locator('#sec-skill [data-skill-raw-pre]')).toContainText('name: atlas-dm-flakey');

    // cargo-fuzz: validated L3 primary in header, candidate L4 inside ATDS technical section
    await page.goto(`${BASE}#/herramienta/cargo-fuzz`, { waitUntil: 'networkidle' });
    await expect(page.getByText('ATDS validado: L3')).toBeVisible();
    await expect(page.locator('header.detail-compact-header')).not.toContainText('L4 · Evidencia experimental');
    await page.locator('#sec-validation > summary').click();
    await expect(page.locator('#sec-validation')).toContainText('Nivel candidato (recursos presentes)');
    await expect(page.locator('#sec-validation')).toContainText('L4 · Evidencia experimental');

    // semgrep: validated L1 primary with skill pending re-evaluation against L2/L3
    await page.goto(`${BASE}#/herramienta/semgrep`, { waitUntil: 'networkidle' });
    await expect(page.getByText('ATDS validado: L1')).toBeVisible();
    await page.locator('[data-jump-section="sec-skill"]').click();
    await expect(page.locator('[data-skill-state="not-evaluated"]')).toBeVisible();

    // threat-dragon: optional skill absent
    await page.goto(`${BASE}#/herramienta/threat-dragon`, { waitUntil: 'networkidle' });
    await page.locator('[data-jump-section="sec-skill"]').click();
    await expect(page.locator('[data-skill-state="absent-optional"]')).toContainText(/opcional en ATDS L3/i);

    // loom & proptest: guide & skill content rendered
    for (const id of ['loom', 'proptest']) {
      await page.goto(`${BASE}#/herramienta/${id}`, { waitUntil: 'networkidle' });
      await expect(page.getByText('ATDS validado: L3')).toBeVisible();
      await page.getByRole('button', { name: 'Expandir todas' }).click();
      await expect(page.locator('#sec-skill [data-skill-raw-pre]')).toContainText(`name: atlas-${id}`);
    }

    // bluediving: historical NONE without SKILL.md or optional resources degrades safely
    await page.goto(`${BASE}#/herramienta/bluediving`, { waitUntil: 'networkidle' });
    await expect(page.getByText('ATDS validado: NONE')).toBeVisible();
    await expect(page.getByText('Documentación incompleta · sin nivel ATDS')).toBeVisible();
    await page.getByRole('button', { name: 'Expandir todas' }).click();
    await expect(page.locator('#sec-install')).toContainText(/Documentación pendiente/i);
    await expect(page.locator('#sec-skill [data-skill-state="absent"]')).toBeVisible();
  });

  test('sin desbordamiento horizontal en móviles (320px/390px) ni en tema oscuro con todo expandido', async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      for (const id of ['cargo-audit', 'loom']) {
        await page.goto(`${BASE}#/herramienta/${id}`, { waitUntil: 'networkidle' });
        await page.getByRole('button', { name: 'Expandir todas' }).click();
        await expect(page.locator('#sec-usage .md-content')).toBeVisible();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
        expect(overflow, `Overflow en ${id} a ${width}px`).toBe(false);
      }
    }
  });

  test('variante HTML individual autónoma: CSP sin scripts, 10 desplegables nativos y responsivo', async ({
    page,
    request,
  }) => {
    const violations: string[] = [];
    const pageErrors: string[] = [];
    page.on('pageerror', (e) => pageErrors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error' && /Content Security Policy|Refused to/i.test(m.text())) violations.push(m.text());
    });

    for (const id of ['cargo-audit', 'dm-flakey', 'threat-dragon', 'bluediving']) {
      const url = `${BASE}ux-01-preview/${id}.html`;
      const res = await request.get(url);
      expect(res.status(), url).toBe(200);
      expect(res.headers()['content-security-policy']).toContain("script-src 'none'");

      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto(url, { waitUntil: 'networkidle' });
      await expect(page.getByRole('heading', { name: 'Variante HTML autónoma de prueba (UX-01)' })).toBeVisible();
      await expect(page.locator('details.accordion')).toHaveCount(10);

      // Toggle native details without any JS
      await page.locator('#sec-files > summary').click();
      await expect(page.locator('#sec-files')).toHaveAttribute('open', '');

      // Narrow screen check
      await page.setViewportSize({ width: 390, height: 844 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      expect(overflow, `Overflow en HTML autónomo ${id}`).toBe(false);
    }

    expect(violations).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('recursos documentales de GUIA.md, SKILL.md y casos-uso.json disponibles sin conexión tras visita', async ({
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

    // Visit online so SW caches tool shard + markdown/json resources
    await page.goto(`${BASE}#/herramienta/cargo-audit`, { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Expandir todas' }).click();
    await expect(page.locator('#sec-skill')).toContainText('Guardrails obligatorios');
    await expect(page.locator('#sec-install')).toContainText('cargo install cargo-audit');

    // Switch genuinely offline and reload the ficha
    await context.setOffline(true);
    await page.goto(`${BASE}#/herramienta/cargo-audit`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Expandir todas' }).click();
    await expect(page.locator('#sec-install')).toContainText('cargo install cargo-audit');
    await expect(page.locator('#sec-skill')).toContainText('Guardrails obligatorios');
    await expect(page.locator('#sec-cases')).toContainText('CU-AT-SEC-005-01');
    await context.setOffline(false);
  });
});
