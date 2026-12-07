import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveOutDir } from './lib/out-dir.mjs';
import { STATIC_CATALOG_ITEMS } from './lib/static-publish.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const { relPath: DIST_REL, absPath: DIST } = resolveOutDir(ROOT);

// DOC-01: docs/ is not copied wholesale; only documents the app links to are published.
// The list lives in scripts/lib/static-publish.mjs so the HTML contract checks use the same set.
const ITEMS_TO_COPY = STATIC_CATALOG_ITEMS;

function copyEntry(src, dest) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyEntry(path.join(src, entry), path.join(dest, entry));
    }
  } else {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
  }
}

function main() {
  if (!fs.existsSync(DIST)) {
    throw new Error(`${DIST_REL}/ does not exist; run vite build first.`);
  }
  for (const item of ITEMS_TO_COPY) {
    const src = path.join(ROOT, item);
    if (!fs.existsSync(src)) {
      throw new Error(`Missing required static catalog item: ${item}`);
    }
    copyEntry(src, path.join(DIST, item));
  }
  console.log(`Copied static catalog directories and manifests into ${DIST_REL}/.`);
}

main();
