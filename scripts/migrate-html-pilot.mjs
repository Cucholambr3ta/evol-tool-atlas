#!/usr/bin/env node
/**
 * PR #6 — HTML pilot migration (scripts/html-contracts.md §8).
 *
 * Renders exactly the 11 targets of `scripts/html-pilot-targets.json` from the canonical
 * contracts (`scripts/contracts/`) and the pilot content (`scripts/html-pilot/content.mjs`).
 * No other page is touched.
 *
 *   node scripts/migrate-html-pilot.mjs           # check: exit 1 if a page or manifest differs
 *   node scripts/migrate-html-pilot.mjs --write   # write the 11 pages and their manifests
 *
 * For each migrated ficha, only the `index.html` line of its `SHA256SUMS.txt` is replaced;
 * every other line stays byte-for-byte, and the whole manifest is then verified against
 * disk. The Scanner index directory has no manifest. The root `SHA256SUMS.txt` does not list
 * HTML pages and is not modified. Derived indices and the offline manifest are regenerated
 * by `npm run generate:data` (never edited here).
 *
 * Exit codes: 0 = up to date / written, 1 = differences in check mode, 2 = operational error.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createContext } from './lib/html-structure.mjs';
import {
  HtmlOperationalError,
  categoryContractVars,
  createAtdsLookup,
  fichaContractVars,
  loadTargets,
  renderContract,
} from './lib/html-contract.mjs';
import { FICHAS, SCANNER_INDEX } from './html-pilot/content.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(__dirname, '..');

/** Date of the HTML normalization shown on the pages (fixed so the output is reproducible). */
export const PILOT_DATE = '2026-11-28';

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

/**
 * Render the 11 pilot pages in memory.
 *
 * @param {string} [rootDir]
 * @returns {Array<{ file: string, contract: string, html: string }>}
 */
export function renderPilot(rootDir = REPO) {
  const catalogo = JSON.parse(fs.readFileSync(path.join(rootDir, 'catalogo.json'), 'utf8'));
  const lookup = createAtdsLookup({ rootDir, required: true });
  const base = createContext({ rootDir, catalogo, atdsLookup: lookup });
  const selection = loadTargets(path.join(rootDir, 'scripts', 'html-pilot-targets.json'), { rootDir, catalogo });
  const pages = [];
  const used = new Set();
  for (const target of selection.targets) {
    if (target.contract === 'ficha') {
      const tool = base.toolsByHref.get(target.file);
      const spec = FICHAS[tool.id];
      if (!spec) throw new HtmlOperationalError(`No pilot content for ${tool.id}`);
      used.add(tool.id);
      const meta = JSON.parse(fs.readFileSync(path.join(rootDir, path.posix.dirname(target.file), 'metadata.json'), 'utf8'));
      let description;
      if (spec.descriptionFromMetadata) {
        if (String(tool.description ?? '').trim()) {
          throw new HtmlOperationalError(`${tool.id} has a catalogo.json description; do not override it`);
        }
        description = String(meta.descripcion ?? '').trim();
        if (!description) throw new HtmlOperationalError(`${tool.id} has no verified metadata.json descripcion`);
      }
      const vars = fichaContractVars(target.file, base, lookup, {
        date: PILOT_DATE,
        description,
        footerNote: spec.footerNote,
        contentSectionsHtml: spec.sections(meta).join('\n\n'),
      });
      pages.push({ ...target, html: renderContract('ficha', vars) });
    } else {
      if (target.file !== SCANNER_INDEX.file) throw new HtmlOperationalError(`No pilot content for index ${target.file}`);
      const provenance = JSON.parse(fs.readFileSync(path.join(rootDir, SCANNER_INDEX.provenanceFile), 'utf8')).labels;
      const vars = categoryContractVars(target.file, base, lookup, {
        date: PILOT_DATE,
        introHtml: SCANNER_INDEX.introHtml,
        introDetailsHtml: SCANNER_INDEX.introDetailsHtml,
        footerNote: SCANNER_INDEX.footerNote,
        provenance,
      });
      pages.push({ ...target, html: renderContract('category-index', vars) });
    }
  }
  const unused = Object.keys(FICHAS).filter((id) => !used.has(id));
  if (unused.length) throw new HtmlOperationalError(`Pilot content for tools outside the selection: ${unused.join(', ')}`);
  return pages;
}

/**
 * Manifest of a ficha directory with the `index.html` line replaced by `html`'s hash.
 * Returns null when the directory has no manifest (the Scanner index).
 */
export function updatedManifest(rootDir, file, html) {
  const manifest = path.join(rootDir, path.posix.dirname(file), 'SHA256SUMS.txt');
  if (!fs.existsSync(manifest)) return null;
  const lines = fs.readFileSync(manifest, 'utf8').split('\n');
  let replaced = 0;
  const out = lines.map((line) => {
    if (/^[a-f0-9]{64} {2}index\.html$/.test(line)) {
      replaced++;
      return `${sha256(html)}  index.html`;
    }
    return line;
  });
  if (replaced !== 1) throw new HtmlOperationalError(`${manifest}: expected one index.html line, found ${replaced}`);
  return { path: manifest, content: out.join('\n') };
}

/** Every line of a manifest must match the file on disk (`sha256sum -c`). */
export function verifyManifest(manifestPath) {
  const dir = path.dirname(manifestPath);
  const errors = [];
  for (const line of fs.readFileSync(manifestPath, 'utf8').split('\n').filter(Boolean)) {
    const m = /^([a-f0-9]{64}) {2}(.+)$/.exec(line);
    if (!m) {
      errors.push(`malformed line: ${line}`);
      continue;
    }
    const target = path.join(dir, m[2]);
    if (!fs.existsSync(target)) errors.push(`missing: ${m[2]}`);
    else if (sha256(fs.readFileSync(target)) !== m[1]) errors.push(`hash mismatch: ${m[2]}`);
  }
  return errors;
}

function run() {
  const args = process.argv.slice(2);
  for (const a of args) if (a !== '--write') throw new HtmlOperationalError(`Unknown argument: ${a}`);
  const write = args.includes('--write');
  const pages = renderPilot(REPO);
  let differences = 0;
  for (const page of pages) {
    const abs = path.join(REPO, page.file);
    const current = fs.readFileSync(abs, 'utf8');
    const manifest = updatedManifest(REPO, page.file, page.html);
    const pageDiffers = current !== page.html;
    const manifestDiffers = manifest ? fs.readFileSync(manifest.path, 'utf8') !== manifest.content : false;
    if (write) {
      if (pageDiffers) fs.writeFileSync(abs, page.html);
      if (manifest && manifestDiffers) fs.writeFileSync(manifest.path, manifest.content);
      const errors = manifest ? verifyManifest(manifest.path) : [];
      if (errors.length) throw new HtmlOperationalError(`${manifest.path}: ${errors.join('; ')}`);
      console.log(`${pageDiffers ? 'WROTE' : 'SAME '} ${page.file}${manifest ? ` (SHA256SUMS ${manifestDiffers ? 'updated' : 'unchanged'}, verified)` : ' (no manifest)'}`);
    } else {
      const status = pageDiffers || manifestDiffers ? 'DIFF ' : 'OK   ';
      if (pageDiffers || manifestDiffers) differences++;
      console.log(`${status} ${page.file}${pageDiffers ? ' [page]' : ''}${manifestDiffers ? ' [SHA256SUMS]' : ''}`);
    }
  }
  if (!write) console.log(differences ? `\n${differences} pilot page(s) differ from the rendered contract` : '\nAll 11 pilot pages match the rendered contract');
  return write || differences === 0 ? 0 : 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = run();
  } catch (e) {
    console.error(`[PILOT] OPERATIONAL ERROR: ${e?.stack ?? e}`);
    process.exitCode = 2;
  }
}
