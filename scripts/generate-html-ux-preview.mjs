#!/usr/bin/env node
/**
 * Generate standalone UX-01 preview HTML variants under `public/ux-01-preview/`
 * for visual approval without touching `02-catalogo/` or historical checksums.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluateToolSafe } from './lib/atds/evaluate.mjs';
import { buildAtdsSummary } from './lib/atds/pwa-summary.mjs';
import { renderAutonomousFichaHtml } from './lib/html-ux-renderer.mjs';
import { scanHtml } from './lib/html-scan.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const TARGETS_FILE = path.join(__dirname, 'ux-01-preview-targets.json');
const OUT_DIR_REL = 'ux-01-preview';
const OUT_DIR = path.join(ROOT, 'public', OUT_DIR_REL);

function main() {
  const catalogo = JSON.parse(fs.readFileSync(path.join(ROOT, 'catalogo.json'), 'utf8'));
  const targetsDoc = JSON.parse(fs.readFileSync(TARGETS_FILE, 'utf8'));
  const byId = new Map(catalogo.herramientas.map((t) => [t.id, t]));
  const catsByNum = new Map(catalogo.categorias.map((c) => [Number(c.numero), c]));

  fs.mkdirSync(OUT_DIR, { recursive: true });

  const variants = {};
  for (const id of targetsDoc.ids) {
    const tool = byId.get(id);
    if (!tool) throw new Error(`UX-01 preview target not found in catalogo.json: ${id}`);
    const category = catsByNum.get(Number(tool.cat));
    if (!category) throw new Error(`Missing category ${tool.cat} for ${id}`);

    const targetRel = `${OUT_DIR_REL}/${id}.html`;
    const atdsResult = evaluateToolSafe({ id: tool.id, href: tool.href, cat: Number(tool.cat) }, { root: ROOT });
    const atdsSummary = buildAtdsSummary({ id: tool.id, href: tool.href }, atdsResult, ROOT);
    const html = renderAutonomousFichaHtml({
      rootDir: ROOT,
      tool,
      category,
      atdsResult,
      atdsSummary,
      targetRel,
    });

    const scan = scanHtml(html, {
      file: targetRel,
      resolveLocal: (href) => {
        const clean = href.split('#')[0].split('?')[0];
        if (!clean) return true;
        const resolvedRel = path.posix.normalize(path.posix.join(OUT_DIR_REL, clean));
        if (resolvedRel === 'index.html') return true;
        return fs.existsSync(path.join(ROOT, resolvedRel));
      },
    });
    if (scan.blocking.length > 0) {
      throw new Error(`Security scan blocking findings in ${targetRel}:\n  ${scan.blocking.join('\n  ')}`);
    }
    if (scan.stats.styleAttributes > 0) {
      throw new Error(`Unexpected inline style attribute(s) in ${targetRel}: ${scan.stats.styleAttributes}`);
    }

    fs.writeFileSync(path.join(ROOT, 'public', targetRel), html, 'utf8');
    variants[id] = targetRel;
  }

  const manifest = {
    schema: 'evol-tool-atlas/ux-01-preview-manifest/1',
    variants,
  };
  fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  console.log(`Generated ${Object.keys(variants).length} UX-01 standalone HTML preview variants in public/${OUT_DIR_REL}/.`);
}

main();
