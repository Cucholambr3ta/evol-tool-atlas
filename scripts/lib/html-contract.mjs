/**
 * HTML contract certification for migrated pages (pilot of PR #6).
 *
 * The advisory validator (`html-structure.mjs`) reports every rule on the whole corpus
 * and never blocks. Certification is different: it takes an explicit, validated list
 * of target files, applies **every mandatory rule of the selected contract** (not only
 * P1) plus contract-only checks, and blocks on any failure. Pages outside the list stay
 * advisory.
 *
 * Exit semantics used by the CLI: 0 = PASS, 1 = certification FAIL, 2 = operational
 * error (bad selection, missing ATDS results, unreadable files). An operational error
 * never turns into a PASS.
 *
 * Read-only: it never writes to `02-catalogo/`.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'node-html-parser';
import { evaluateToolSafe } from './atds/evaluate.mjs';
import { ATDS_BADGE_SELECTOR, atdsLookupFromReport, fileContext, validateHtml } from './html-structure.mjs';
import { isPublishedPath } from './static-publish.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const CONTRACT_TEMPLATE_DIR = path.resolve(__dirname, '..', 'contracts');

/** Deployment bases every contract link must work under. */
export const CONTRACT_BASE_PATHS = Object.freeze(['/', '/evol-tool-atlas/']);

export const TARGETS_SCHEMA = 'evol-tool-atlas/html-certification-targets/1';

export class HtmlOperationalError extends Error {
  constructor(message) {
    super(message);
    this.name = 'HtmlOperationalError';
    this.exitCode = 2;
  }
}

// ============================================================
// ATDS source
// ============================================================

/**
 * Create the ATDS lookup used for badges.
 *
 * - `evaluate` (default): computes the official result in-process with the same
 *   `evaluateToolSafe()` the build uses for `tool.atds` (build-catalog-index.mjs). It
 *   needs no generated artifact, so it works on a clean checkout.
 * - `report`: reads `reports/atds-validation.json` (gitignored, produced by
 *   `npm run validate:atds`). A missing or unreadable report is an operational error.
 *
 * With `required: true` (certification), a tool without an official result, or whose
 * evaluation failed, raises an operational error instead of returning null.
 *
 * @param {{ source?: 'evaluate' | 'report', rootDir: string, reportPath?: string, required?: boolean }} options
 */
export function createAtdsLookup({ source = 'evaluate', rootDir, reportPath, required = false }) {
  let base;
  if (source === 'evaluate') {
    const cache = new Map();
    base = (tool) => {
      if (!cache.has(tool.id)) {
        const r = evaluateToolSafe(tool, { root: rootDir });
        cache.set(tool.id, {
          level: r.validatedLevel,
          candidateLevel: r.candidateLevel,
          status: r.status,
          // evaluateToolSafe() turns an exception into status ERROR + issue EVALUATION_ERROR.
          // A plain ERROR (e.g. MISSING_METADATA -> NONE) is a legitimate official result.
          evaluationError: Array.isArray(r.issues) && r.issues.includes('EVALUATION_ERROR'),
          limitations: r.limitations ?? [],
        });
      }
      return cache.get(tool.id);
    };
  } else if (source === 'report') {
    const file = reportPath ?? path.join(rootDir, 'reports', 'atds-validation.json');
    if (!fs.existsSync(file)) {
      throw new HtmlOperationalError(
        `ATDS results not found: ${file}. Run \`npm run validate:atds\` first or use --atds-source=evaluate.`,
      );
    }
    let doc;
    try {
      doc = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (e) {
      throw new HtmlOperationalError(`ATDS results unreadable: ${file}: ${e.message}`);
    }
    base = atdsLookupFromReport(doc);
    if (!base) throw new HtmlOperationalError(`ATDS results have no tools[] list: ${file}`);
  } else {
    throw new HtmlOperationalError(`Unknown ATDS source: ${String(source)} (use evaluate or report)`);
  }
  if (!required) return base;
  return (tool) => {
    const official = base(tool);
    if (!official) {
      throw new HtmlOperationalError(`No official ATDS result for ${tool.id} (${source}); certification cannot decide the badge`);
    }
    if (official.evaluationError) {
      throw new HtmlOperationalError(
        `ATDS evaluation failed for ${tool.id}: ${(official.limitations ?? []).join('; ') || 'unknown error'}`,
      );
    }
    return official;
  };
}

// ============================================================
// Contracts
// ============================================================

const COMMON_REQUIRED = Object.freeze([
  'dl-valid',
  'skip-link',
  'main-id',
  'header-footer-landmarks',
  'nav-present',
  'nav-named',
  'section-heading',
  'focus-visible',
  'link-text',
  'meta-description',
  'no-inline-style',
]);

/**
 * Every validator rule is classified for every contract: either mandatory or not
 * applicable (with the reason). A test enforces that a new rule cannot be left out.
 * `skip-link` is mandatory **as a contract obligation** of the migrated template; in the
 * advisory corpus it stays a P2 WCAG candidate.
 */
export const CONTRACTS = Object.freeze({
  ficha: Object.freeze({
    id: 'ficha',
    title: 'Contrato A — Ficha de herramienta',
    template: 'ficha.template.html',
    requiredRules: Object.freeze([...COMMON_REQUIRED, 'internal-link', 'category-link', 'resource-links', 'atds-badge']),
    notApplicable: Object.freeze({}),
    checks: Object.freeze([
      'single-h1',
      'h1-matches-catalog',
      'atds-badge-required',
      'no-external-stylesheet',
      'no-web-fonts',
      'external-link-rel',
      'local-links-resolve',
      'fragment-links-resolve',
      'platform-neutral',
      'compatibility-section',
    ]),
  }),
  'category-index': Object.freeze({
    id: 'category-index',
    title: 'Contrato B — Índice de categoría',
    template: 'category-index.template.html',
    requiredRules: COMMON_REQUIRED,
    notApplicable: Object.freeze({
      'internal-link': 'ficha-only rule',
      'category-link': 'ficha-only rule',
      'resource-links': 'ficha-only rule',
      'atds-badge': 'ficha-only rule; card badges are checked by card-badges-match-atds',
    }),
    checks: Object.freeze([
      'single-h1',
      'h1-matches-catalog',
      'no-external-stylesheet',
      'no-web-fonts',
      'external-link-rel',
      'local-links-resolve',
      'fragment-links-resolve',
      'platform-neutral',
      'tool-grid-list',
      'tool-cards-valid',
      'links-every-tool',
      'card-badges-match-atds',
    ]),
  }),
});

function check(id, message, context = '') {
  return { check: id, message, context: String(context).slice(0, 160) };
}

function textOf(el) {
  return el?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
}

const EXTERNAL_RE = /^(https?:|mailto:|tel:|data:|javascript:)/i;

function hasClass(el, name) {
  return (el.getAttribute?.('class') ?? '').split(/\s+/).includes(name);
}

/** Direct <li> children of the grid (nested lists are not grid items). */
function gridItems(grid) {
  return grid ? grid.childNodes.filter((n) => n.tagName === 'LI') : [];
}

/** article.tool-card elements that are direct children of a grid item. */
function gridCards(grid) {
  return gridItems(grid).flatMap((li) => li.childNodes.filter((n) => n.tagName === 'ARTICLE' && hasClass(n, 'tool-card')));
}

/**
 * Resolve an href the way a browser does, for a page served at `basePath + rel`.
 * Returns the repository-relative target, or an error string.
 *
 * @param {string} rel repository-relative page path
 * @param {string} href
 * @param {string} basePath '/' or '/sub/'
 * @returns {{ target: string } | { error: string } | null} null for external/fragment links
 */
export function resolveBrowserHref(rel, href, basePath) {
  const raw = String(href ?? '').trim();
  if (!raw || raw.startsWith('#') || EXTERNAL_RE.test(raw)) return null;
  if (raw.startsWith('/')) return { error: `root-absolute href breaks under another base path: ${raw}` };
  const origin = 'https://atlas.invalid';
  const page = new URL(`${basePath}${rel}`, origin);
  const url = new URL(raw, page);
  if (url.origin !== origin) return { error: `href leaves the site: ${raw}` };
  if (!url.pathname.startsWith(basePath)) {
    return { error: `href escapes the base path ${basePath}: ${raw} -> ${url.pathname}` };
  }
  let target = decodeURIComponent(url.pathname.slice(basePath.length));
  if (target === '' || target.endsWith('/')) target += 'index.html';
  return { target };
}

// ============================================================
// Editorial requirements (PLAT-01..04, PR #6)
// ============================================================

/**
 * Platform neutrality (PLAT-01/03). The Atlas is a documentary catalogue for users of any
 * operating system: no page may present EVOL, Evol OS, CachyOS or another single
 * environment as the platform the catalogue is for. The brand "EVOL Tool Atlas" is the
 * product identity and is allowed.
 *
 * Legitimate mentions (historical provenance, original evidence, concrete integration
 * examples, PLAT-04) are kept verbatim inside an element that declares its context with
 * `data-editorial-context` and carries a visible label (a heading or `.context-label`).
 * Text inside those elements is not checked.
 */
export const EDITORIAL_CONTEXTS = Object.freeze({
  historical: 'Procedencia histórica o registro original',
  'integration-example': 'Ejemplo específico de integración',
});

const BRAND_RE = /\bEVOL Tool Atlas\b/gi;

/** Terms that, outside a declared context, present one environment as the catalogue's platform. */
export const PLATFORM_SCOPED_TERMS = Object.freeze([
  ['CachyOS', /\bCachyOS\b/i],
  ['Evol OS', /\bEvol\s*OS\b/i],
  ['EVOL', /\bEVOL\b/i],
  ['Memory Engine', /\bMemory Engine\b/i],
]);

/** Headings and labels must not scope the content to one operating system ("Instalación en CachyOS"). */
const OS_NAMES = 'CachyOS|Arch(?:\\s+Linux)?|Evol\\s*OS|EVOL|Linux|GNU/Linux|Windows|macOS|BSD|FreeBSD|OpenBSD|Debian|Ubuntu|Fedora';
const SCOPED_HEADING_RE = new RegExp(`\\b(?:en|para|sobre|bajo|in|on|for)\\s+(?:el\\s+)?(?:entorno\\s+|laboratorio\\s+|sistema\\s+)?(?:${OS_NAMES})\\b`, 'i');

/**
 * Platform compatibility (PLAT-02). Fixed rows, in this order; `inferred` is optional.
 * Each row declares one state. Install and run can only be "not-verified" until an
 * evidence contract exists: the Atlas has no verified installation or execution record.
 * Compatibility is documentary: it is not an ATDS level.
 */
export const COMPATIBILITY_ROWS = Object.freeze([
  Object.freeze({ key: 'official', label: 'Plataformas oficialmente soportadas', states: ['declared', 'unavailable'] }),
  Object.freeze({ key: 'mentioned', label: 'Sistemas o arquitecturas mencionados en las fuentes', states: ['declared', 'unavailable'] }),
  Object.freeze({ key: 'inferred', label: 'Inferencia documental (no declarada por el proyecto)', states: ['inferred'], optional: true }),
  Object.freeze({ key: 'requirements', label: 'Requisitos y dependencias conocidos', states: ['declared', 'unavailable'] }),
  Object.freeze({ key: 'install', label: 'Instalación comprobada', states: ['not-verified'] }),
  Object.freeze({ key: 'run', label: 'Ejecución comprobada', states: ['not-verified'] }),
]);

export const COMPATIBILITY_STATE_LABELS = Object.freeze({
  declared: 'Según fuente',
  inferred: 'Inferido, no declarado',
  unavailable: 'No disponible o no verificado',
  'not-verified': 'No comprobada',
});

const COMPATIBILITY_UNAVAILABLE_TEXT = 'Sin información verificada en las fuentes registradas por el Atlas.';

export const COMPATIBILITY_NOTE =
  'Compatibilidad documental: reproduce lo que declaran las fuentes registradas, sin ampliarlo. Una plataforma mencionada no implica soporte en todas sus distribuciones, versiones o arquitecturas. No es una certificación ATDS.';

/**
 * Render the compatibility section (Contract A, PLAT-02). Every value is plain text from a
 * verified record of the repository; a missing value renders the neutral "unavailable" state.
 *
 * @param {{ official?: string, mentioned?: string, inferred?: string, requirements?: string | string[], install: string, run: string }} spec
 */
export function compatibilitySectionHtml(spec) {
  const I = '      ';
  const rows = [];
  for (const row of COMPATIBILITY_ROWS) {
    let value = spec[row.key];
    if (Array.isArray(value)) value = value.filter(Boolean);
    const has = Array.isArray(value) ? value.length > 0 : Boolean(String(value ?? '').trim());
    if (row.optional && !has) continue;
    let state;
    if (row.key === 'install' || row.key === 'run') {
      if (!has) throw new HtmlOperationalError(`Compatibility row ${row.key} needs a text`);
      state = 'not-verified';
    } else if (row.key === 'inferred') state = 'inferred';
    else state = has ? 'declared' : 'unavailable';
    const text = has
      ? Array.isArray(value)
        ? value.map((v) => escapeHtml(v)).join('<br>')
        : escapeHtml(value)
      : escapeHtml(COMPATIBILITY_UNAVAILABLE_TEXT);
    rows.push(
      `${I}    <div data-compat="${row.key}" data-compat-state="${state}"><dt>${escapeHtml(row.label)}</dt><dd><span class="compat-state compat-state--${state}">${escapeHtml(COMPATIBILITY_STATE_LABELS[state])}</span> ${text}</dd></div>`,
    );
  }
  return [
    `${I}<section aria-labelledby="compatibilidad-h" class="panel" data-contract="compatibility">`,
    `${I}  <h2 id="compatibilidad-h">Compatibilidad y plataformas</h2>`,
    `${I}  <dl class="facts" data-compat-list aria-label="Compatibilidad por plataforma">`,
    ...rows,
    `${I}  </dl>`,
    `${I}  <p class="note compat-note">${escapeHtml(COMPATIBILITY_NOTE)}</p>`,
    `${I}</section>`,
  ].join('\n');
}

/** Visible text and labelling attributes of a document, minus declared editorial contexts. */
function neutralityScope(root) {
  const copy = parse(root.toString(), { lowerCaseTagName: true, comment: false });
  for (const el of copy.querySelectorAll('[data-editorial-context], style, script')) el.remove();
  const attrs = copy
    .querySelectorAll('[content], [aria-label], [title], [alt]')
    .flatMap((el) => ['content', 'aria-label', 'title', 'alt'].map((a) => el.getAttribute(a)).filter(Boolean));
  // Text nodes are joined with a space: textContent would glue "<dt>…CachyOS</dt><dd>Sin…" into one word.
  const texts = [];
  const walk = (node) => {
    for (const child of node.childNodes) {
      if (child.nodeType === 3) texts.push(child.text);
      else walk(child);
    }
  };
  walk(copy);
  const text = [...texts, ...attrs].join(' \n ').replace(BRAND_RE, ' ');
  return { copy, text };
}

const CONTRACT_CHECKS = {
  'single-h1'({ root }) {
    const n = root.querySelectorAll('h1').length;
    return n === 1 ? [] : [check('single-h1', `Expected exactly one <h1>, found ${n}`)];
  },
  'h1-matches-catalog'({ root, tool, categoryRecord }) {
    const expected = tool ? tool.name : categoryRecord?.nombre;
    const actual = textOf(root.querySelector('h1'));
    if (!expected || actual === String(expected)) return [];
    return [check('h1-matches-catalog', `<h1> "${actual}" does not match catalogo.json "${expected}"`)];
  },
  'atds-badge-required'({ root, tool, atdsLookup }) {
    // The validated and the candidate level are shown separately (two badges) or together
    // (one badge carrying both attributes). Either way both must be declared, exactly once.
    const badges = root.querySelectorAll(ATDS_BADGE_SELECTOR);
    const validated = badges.filter((b) => b.getAttribute('data-atds-validated'));
    const candidate = badges.filter((b) => b.getAttribute('data-atds-candidate'));
    if (validated.length === 0 || candidate.length === 0) {
      return [check('atds-badge-required', 'Migrated ficha must declare the ATDS level with data-atds-validated and data-atds-candidate')];
    }
    if (validated.length > 1 || candidate.length > 1) {
      return [check('atds-badge-required', `Migrated ficha declares the ATDS level more than once (${validated.length} validated, ${candidate.length} candidate)`)];
    }
    atdsLookup(tool); // operational error if the official result is missing
    return [];
  },
  'no-external-stylesheet'({ root }) {
    const out = [];
    for (const link of root.querySelectorAll('link')) {
      if (/\bstylesheet\b/i.test(link.getAttribute('rel') ?? '')) {
        out.push(check('no-external-stylesheet', 'External stylesheet is blocked by the DOCUMENT CSP (style-src has no \'self\'); embed it in <style>', link.toString()));
      }
    }
    for (const style of root.querySelectorAll('style')) {
      if (/@import\b/i.test(style.textContent ?? '')) {
        out.push(check('no-external-stylesheet', '@import is blocked by the DOCUMENT CSP', '@import'));
      }
    }
    return out;
  },
  'no-web-fonts'({ root }) {
    return root.querySelectorAll('style').some((s) => /@font-face\b/i.test(s.textContent ?? ''))
      ? [check('no-web-fonts', '@font-face is blocked by the DOCUMENT CSP (default-src \'none\', no font-src)')]
      : [];
  },
  'external-link-rel'({ root }) {
    const out = [];
    for (const a of root.querySelectorAll('a[target]')) {
      if ((a.getAttribute('target') ?? '').toLowerCase() !== '_blank') continue;
      const rel = (a.getAttribute('rel') ?? '').toLowerCase().split(/\s+/);
      if (!rel.includes('noopener') || !rel.includes('noreferrer')) {
        out.push(check('external-link-rel', 'target="_blank" requires rel="noopener noreferrer"', a.toString()));
      }
    }
    return out;
  },
  'local-links-resolve'({ root, rel, rootDir }) {
    const out = [];
    for (const a of root.querySelectorAll('a[href]')) {
      const href = a.getAttribute('href');
      for (const base of CONTRACT_BASE_PATHS) {
        const r = resolveBrowserHref(rel, href, base);
        if (!r) continue;
        if ('error' in r) {
          out.push(check('local-links-resolve', `[base ${base}] ${r.error}`, href));
        } else if (!fs.existsSync(path.join(rootDir, r.target))) {
          out.push(check('local-links-resolve', `[base ${base}] ${href} -> ${r.target} does not exist`, href));
        } else if (!isPublishedPath(r.target)) {
          out.push(check('local-links-resolve', `[base ${base}] ${href} -> ${r.target} is not copied to dist/`, href));
        }
      }
    }
    return out;
  },
  'fragment-links-resolve'({ root }) {
    const ids = new Set(root.querySelectorAll('[id]').map((el) => el.getAttribute('id')));
    const out = [];
    for (const a of root.querySelectorAll('a[href^="#"]')) {
      const id = decodeURIComponent(a.getAttribute('href').slice(1));
      if (!id || !ids.has(id)) out.push(check('fragment-links-resolve', `In-page link ${a.getAttribute('href')} has no target id`, a.toString()));
    }
    return out;
  },
  'platform-neutral'({ root }) {
    const out = [];
    for (const el of root.querySelectorAll('[data-editorial-context]')) {
      const kind = el.getAttribute('data-editorial-context');
      if (!Object.hasOwn(EDITORIAL_CONTEXTS, kind)) {
        out.push(check('platform-neutral', `Unknown data-editorial-context "${kind}" (use ${Object.keys(EDITORIAL_CONTEXTS).join(' or ')})`, el.toString()));
        continue;
      }
      const label = el.querySelector('h2, h3, .context-label');
      if (!textOf(label)) {
        out.push(check('platform-neutral', `Editorial context "${kind}" needs a visible label (h2, h3 or .context-label)`, el.toString()));
      }
    }
    const { copy, text } = neutralityScope(root);
    for (const [term, re] of PLATFORM_SCOPED_TERMS) {
      const m = re.exec(text);
      if (m) {
        const at = text.slice(Math.max(0, m.index - 60), m.index + 40).replace(/\s+/g, ' ').trim();
        out.push(check('platform-neutral', `"${term}" outside a declared editorial context presents one environment as the catalogue's platform`, at));
      }
    }
    for (const el of copy.querySelectorAll('h1, h2, h3, h4, dt, th, caption, legend, nav')) {
      const label = el.tagName === 'NAV' ? el.getAttribute('aria-label') : textOf(el);
      if (label && SCOPED_HEADING_RE.test(label)) {
        out.push(check('platform-neutral', `Heading or label scopes the content to one operating system: "${label}"`, el.toString()));
      }
    }
    return out;
  },
  'compatibility-section'({ root }) {
    const sections = root.querySelectorAll('[data-contract="compatibility"]');
    if (sections.length !== 1) {
      return [check('compatibility-section', `Ficha needs exactly one compatibility section [data-contract="compatibility"] (found ${sections.length})`)];
    }
    const out = [];
    const lists = sections[0].querySelectorAll('dl[data-compat-list]');
    if (lists.length !== 1) return [check('compatibility-section', `Compatibility section needs exactly one dl[data-compat-list] (found ${lists.length})`)];
    const rows = lists[0].querySelectorAll('[data-compat]');
    const expected = COMPATIBILITY_ROWS.filter((r) => !r.optional || rows.some((x) => x.getAttribute('data-compat') === r.key)).map((r) => r.key);
    const actual = rows.map((r) => r.getAttribute('data-compat'));
    if (actual.join(',') !== expected.join(',')) {
      out.push(check('compatibility-section', `Compatibility rows must be ${expected.join(', ')} in this order (found ${actual.join(', ')})`));
    }
    for (const r of rows) {
      const key = r.getAttribute('data-compat');
      const state = r.getAttribute('data-compat-state');
      const spec = COMPATIBILITY_ROWS.find((x) => x.key === key);
      if (!spec) continue;
      if (!spec.states.includes(state)) {
        out.push(check('compatibility-section', `Compatibility row ${key} has state "${state}"; allowed: ${spec.states.join(', ')}`, r.toString()));
      }
      const badge = textOf(r.querySelector('.compat-state'));
      if (badge !== COMPATIBILITY_STATE_LABELS[state]) {
        out.push(check('compatibility-section', `Compatibility row ${key} must show its state as "${COMPATIBILITY_STATE_LABELS[state] ?? '?'}"`, r.toString()));
      }
      if (textOf(r.querySelector('dt')) !== spec.label) {
        out.push(check('compatibility-section', `Compatibility row ${key} must be labelled "${spec.label}"`, r.toString()));
      }
    }
    if (!textOf(sections[0].querySelector('.compat-note'))) {
      out.push(check('compatibility-section', 'Compatibility section must state that compatibility is documentary and not an ATDS level (.compat-note)'));
    }
    return out;
  },
  'tool-grid-list'({ root }) {
    const grids = root.querySelectorAll('ul.tool-grid');
    if (grids.length !== 1 || grids[0].getAttribute('role') !== 'list') {
      return [check('tool-grid-list', `Category index needs exactly one <ul class="tool-grid" role="list"> (found ${grids.length})`)];
    }
    return [];
  },
  /**
   * PILOT-01 (cards -> catalogue): every card is a grid item, names one catalogued tool of
   * this category through a single link with an accessible name, and no tool has two cards.
   */
  'tool-cards-valid'({ root, rel, toolsByHref, categoryRecord }) {
    const out = [];
    const grid = root.querySelector('ul.tool-grid');
    const items = gridItems(grid);
    for (const card of root.querySelectorAll('.tool-card')) {
      if (!items.some((li) => li.childNodes.includes(card))) {
        out.push(check('tool-cards-valid', 'Tool card outside ul.tool-grid > li (cards and links outside the grid do not count)', card.toString()));
      }
    }
    const seen = new Map();
    for (const [i, li] of items.entries()) {
      const cards = li.childNodes.filter((n) => n.tagName === 'ARTICLE' && hasClass(n, 'tool-card'));
      if (cards.length !== 1) {
        out.push(check('tool-cards-valid', `Grid item #${i + 1} must contain exactly one article.tool-card (found ${cards.length})`, li.toString()));
        continue;
      }
      const card = cards[0];
      const cardId = card.getAttribute('data-tool-id') ?? '';
      const links = card.querySelectorAll('a[href]');
      const toolLinks = links
        .map((a) => ({ a, r: resolveBrowserHref(rel, a.getAttribute('href'), '/') }))
        .filter(({ r }) => r && 'target' in r && toolsByHref.has(r.target));
      if (toolLinks.length !== 1) {
        out.push(check('tool-cards-valid', `Card ${cardId || `#${i + 1}`} must link exactly one catalogued ficha (found ${toolLinks.length})`, card.toString()));
        continue;
      }
      const { a, r } = toolLinks[0];
      const tool = toolsByHref.get(r.target);
      const name = textOf(a) || (a.getAttribute('aria-label') ?? '').trim();
      if (!name) out.push(check('tool-cards-valid', `Card link for ${tool.id} has no accessible name`, a.toString()));
      else if (name !== String(tool.name)) {
        out.push(check('tool-cards-valid', `Card link name "${name}" does not match catalogo.json "${tool.name}"`, a.toString()));
      }
      if (cardId !== tool.id) {
        out.push(check('tool-cards-valid', `Card data-tool-id "${cardId}" does not identify the linked tool ${tool.id}`, card.toString()));
      }
      if (Number(tool.cat) !== Number(categoryRecord?.numero)) {
        out.push(check('tool-cards-valid', `Card for ${tool.id} belongs to category ${tool.cat}, not ${categoryRecord?.numero}`));
      }
      if (seen.has(tool.id)) out.push(check('tool-cards-valid', `Duplicate card for ${tool.id} (grid items #${seen.get(tool.id)} and #${i + 1})`));
      else seen.set(tool.id, i + 1);
    }
    return out;
  },
  /**
   * PILOT-01 (catalogue -> cards): exactly one grid card per admitted tool. Only cards
   * inside the grid count; a plain list of links elsewhere on the page does not.
   */
  'links-every-tool'({ root, rel, categoryRecord, catalogo, toolsByHref }) {
    const counts = new Map();
    for (const card of gridCards(root.querySelector('ul.tool-grid'))) {
      for (const a of card.querySelectorAll('a[href]')) {
        const r = resolveBrowserHref(rel, a.getAttribute('href'), '/');
        if (r && 'target' in r && toolsByHref.has(r.target)) counts.set(r.target, (counts.get(r.target) ?? 0) + 1);
      }
    }
    const admitted = catalogo.herramientas.filter((t) => Number(t.cat) === Number(categoryRecord.numero));
    const out = [];
    for (const t of admitted) {
      const n = counts.get(t.href) ?? 0;
      if (n === 0) out.push(check('links-every-tool', `Category index has no grid card for ${t.id} (${t.href})`));
      else if (n > 1) out.push(check('links-every-tool', `Category index has ${n} grid cards for ${t.id}`));
    }
    const declared = categoryRecord.admitidas;
    if (Number.isInteger(declared) && declared !== admitted.length) {
      out.push(check('links-every-tool', `catalogo.json declares ${declared} admitted tools for ${categoryRecord.slug} but lists ${admitted.length}`));
    }
    const cards = gridCards(root.querySelector('ul.tool-grid')).length;
    if (cards !== admitted.length) {
      out.push(check('links-every-tool', `Grid has ${cards} cards for ${admitted.length} admitted tools`));
    }
    return out;
  },
  'card-badges-match-atds'({ root, rel, toolsByHref, atdsLookup }) {
    const out = [];
    for (const card of gridCards(root.querySelector('ul.tool-grid'))) {
      const tool = card
        .querySelectorAll('a[href]')
        .map((a) => resolveBrowserHref(rel, a.getAttribute('href'), '/'))
        .map((r) => (r && 'target' in r ? toolsByHref.get(r.target) : null))
        .find(Boolean);
      if (!tool) continue; // reported by tool-cards-valid
      const badges = card.querySelectorAll(ATDS_BADGE_SELECTOR);
      const v = badges.map((b) => b.getAttribute('data-atds-validated')).filter(Boolean);
      const c = badges.map((b) => b.getAttribute('data-atds-candidate')).filter(Boolean);
      if (v.length !== 1 || c.length !== 1) {
        out.push(check('card-badges-match-atds', `Card for ${tool.id} must declare one validated and one candidate ATDS level (found ${v.length}/${c.length})`));
        continue;
      }
      const official = atdsLookup(tool);
      if (v[0] !== official.level || c[0] !== official.candidateLevel) {
        out.push(
          check(
            'card-badges-match-atds',
            `Card badge for ${tool.id} (${v[0]}/${c[0]}) != official ATDS (${official.level}/${official.candidateLevel})`,
          ),
        );
      }
    }
    return out;
  },
};

export const CONTRACT_CHECK_IDS = Object.freeze(Object.keys(CONTRACT_CHECKS));

// ============================================================
// Targets
// ============================================================

const TOP_KEYS = new Set(['schema', 'description', 'expectedCount', 'targets']);
const TARGET_KEYS = new Set(['file', 'contract', 'note']);

/**
 * Load and validate a certification targets file. Every problem is an operational
 * error: no target is ever skipped silently.
 *
 * Format:
 *   { "schema": TARGETS_SCHEMA, "expectedCount": N,
 *     "targets": [ { "file": "02-catalogo/.../index.html", "contract": "ficha" | "category-index" } ] }
 *
 * @param {string} targetsPath
 * @param {{ rootDir: string, catalogo: any }} ctx
 */
export function loadTargets(targetsPath, { rootDir, catalogo }) {
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(targetsPath, 'utf8'));
  } catch (e) {
    throw new HtmlOperationalError(`Targets file unreadable: ${targetsPath}: ${e.message}`);
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new HtmlOperationalError('Targets file must be an object');
  }
  for (const key of Object.keys(raw)) {
    if (!TOP_KEYS.has(key)) throw new HtmlOperationalError(`Targets file has unknown key: ${key}`);
  }
  if (raw.schema !== TARGETS_SCHEMA) {
    throw new HtmlOperationalError(`Targets file schema must be ${TARGETS_SCHEMA}, got ${JSON.stringify(raw.schema)}`);
  }
  if (!Array.isArray(raw.targets) || raw.targets.length === 0) {
    throw new HtmlOperationalError('Targets file must declare a non-empty targets array');
  }
  if (!Number.isInteger(raw.expectedCount) || raw.expectedCount !== raw.targets.length) {
    throw new HtmlOperationalError(
      `expectedCount (${JSON.stringify(raw.expectedCount)}) must equal the number of targets (${raw.targets.length})`,
    );
  }
  const tools = new Map(catalogo.herramientas.map((t) => [t.href, t]));
  const categories = new Map(catalogo.categorias.map((c) => [c.href, c]));
  const seen = new Set();
  const targets = raw.targets.map((entry, i) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      throw new HtmlOperationalError(`Target #${i} must be an object { file, contract }`);
    }
    for (const key of Object.keys(entry)) {
      if (!TARGET_KEYS.has(key)) throw new HtmlOperationalError(`Target #${i} has unknown key: ${key}`);
    }
    const file = entry.file;
    if (typeof file !== 'string' || !file) throw new HtmlOperationalError(`Target #${i} has no file`);
    if (path.posix.isAbsolute(file) || file.includes('\\') || path.posix.normalize(file) !== file || file.split('/').includes('..')) {
      throw new HtmlOperationalError(`Target #${i} must be a normalized repository-relative path: ${file}`);
    }
    if (!file.startsWith('02-catalogo/') || !file.endsWith('.html')) {
      throw new HtmlOperationalError(`Target #${i} is not a catalogue HTML page: ${file}`);
    }
    if (seen.has(file)) throw new HtmlOperationalError(`Duplicate target: ${file}`);
    seen.add(file);
    const abs = path.join(rootDir, file);
    if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
      throw new HtmlOperationalError(`Target does not exist: ${file}`);
    }
    const kind = tools.has(file) ? 'ficha' : categories.has(file) ? 'category-index' : null;
    if (!kind) throw new HtmlOperationalError(`Target is not a ficha or category index in catalogo.json: ${file}`);
    if (!Object.hasOwn(CONTRACTS, entry.contract)) {
      throw new HtmlOperationalError(`Target ${file} has unknown contract: ${JSON.stringify(entry.contract)}`);
    }
    if (entry.contract !== kind) {
      throw new HtmlOperationalError(`Target ${file} is a ${kind} in catalogo.json but declares contract ${entry.contract}`);
    }
    return { file, contract: entry.contract };
  });
  return { schema: raw.schema, description: raw.description ?? null, expectedCount: raw.expectedCount, targets };
}

// ============================================================
// Certification
// ============================================================

/**
 * Certify one HTML document against a contract.
 *
 * @param {string} html
 * @param {object} ctx a fileContext() whose atdsLookup is a *required* lookup
 * @param {keyof typeof CONTRACTS} contractId
 */
export function certifyHtml(html, ctx, contractId) {
  const contract = CONTRACTS[contractId];
  if (!contract) throw new HtmlOperationalError(`Unknown contract: ${contractId}`);
  const required = new Set(contract.requiredRules);
  const blocking = [];
  const advisory = [];
  for (const f of validateHtml(html, ctx)) {
    if (required.has(f.rule)) {
      // P1 is a normative HTML failure; anything else blocks as a contract obligation.
      const message =
        f.rule === 'skip-link'
          ? `The contract template requires the skip link (contract obligation, not an automatic WCAG 2.4.1 verdict): ${f.message}`
          : f.message;
      blocking.push({ source: 'rule', id: f.rule, basis: f.priority === 'P1' ? 'normative-html' : 'contract', message, context: f.context });
    } else {
      advisory.push({ source: 'rule', id: f.rule, message: f.message });
    }
  }
  const root = parse(html, { lowerCaseTagName: true, comment: false });
  const categoryRecord = ctx.categoriesByHref.get(ctx.rel) ?? null;
  for (const id of contract.checks) {
    for (const c of CONTRACT_CHECKS[id]({ ...ctx, root, categoryRecord })) {
      blocking.push({ source: 'contract-check', id: c.check, basis: 'contract', message: c.message, context: c.context });
    }
  }
  return { contract: contractId, status: blocking.length === 0 ? 'PASS' : 'FAIL', blocking, advisory };
}

/**
 * Certify a validated target selection. Files outside the selection are not certified
 * (they stay advisory); the caller reports them separately.
 *
 * @param {{ base: object, selection: ReturnType<typeof loadTargets> }} input
 */
export function certifyTargets({ base, selection }) {
  const results = [];
  for (const t of selection.targets) {
    const abs = path.join(base.rootDir, t.file);
    let html;
    try {
      html = fs.readFileSync(abs, 'utf8');
    } catch (e) {
      throw new HtmlOperationalError(`Cannot read target ${t.file}: ${e.message}`);
    }
    results.push({ file: t.file, ...certifyHtml(html, fileContext(base, abs), t.contract) });
  }
  if (results.length !== selection.expectedCount) {
    throw new HtmlOperationalError(`Certified ${results.length} files but the selection declares ${selection.expectedCount}`);
  }
  const failed = results.filter((r) => r.status === 'FAIL').length;
  return { certified: results.length, passed: results.length - failed, failed, results };
}

// ============================================================
// Templates (canonical, publishable contracts)
// ============================================================

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Render a contract template. Keys ending in `_HTML` are inserted verbatim (already
 * built from escaped parts); every other value is HTML-escaped. A placeholder without a
 * value, or a value without a placeholder, is an error.
 *
 * @param {keyof typeof CONTRACTS} contractId
 * @param {Record<string, string | number>} vars
 */
export function renderContract(contractId, vars) {
  const contract = CONTRACTS[contractId];
  if (!contract) throw new HtmlOperationalError(`Unknown contract: ${contractId}`);
  const template = fs.readFileSync(path.join(CONTRACT_TEMPLATE_DIR, contract.template), 'utf8');
  const used = new Set();
  const out = template.replace(/\{\{([A-Z0-9_]+)\}\}/g, (_, key) => {
    if (!Object.hasOwn(vars, key)) throw new Error(`Template ${contract.template}: no value for {{${key}}}`);
    used.add(key);
    return key.endsWith('_HTML') ? String(vars[key]) : escapeHtml(vars[key]);
  });
  for (const key of Object.keys(vars)) {
    if (!used.has(key)) throw new Error(`Template ${contract.template}: unused value ${key}`);
  }
  return out;
}

/** `../` repeated once per directory level of a repository-relative page path. */
export function rootPrefix(rel) {
  return '../'.repeat(path.posix.dirname(rel).split('/').length);
}

/** Relative href from one repository-relative page to another file. */
export function relativeHref(fromRel, toRel) {
  return path.posix.relative(path.posix.dirname(fromRel), toRel);
}

/** Same wording as the PWA (src/lib/labels.ts, ATDS_LEVEL_LABELS). */
export const ATDS_LEVEL_LABELS = Object.freeze({
  NONE: 'Sin nivel ATDS',
  L1: 'L1 · Identificación verificable',
  L2: 'L2 · Guía técnica',
  L3: 'L3 · Conocimiento aplicado',
  L4: 'L4 · Evidencia experimental',
});

function levelLabel(level) {
  const label = ATDS_LEVEL_LABELS[level];
  if (!label) throw new HtmlOperationalError(`Unknown ATDS level: ${String(level)}`);
  return label;
}

function footerNoteHtml(note) {
  const text = String(note ?? '').trim();
  return text ? `    <p class="muted"><small>${escapeHtml(text)}</small></p>` : '';
}

/**
 * In-page index of a ficha (VIS-FIX-04): one link per content section `<h2 id>`, plus the
 * technical resources section of the template. Built from the rendered sections, so it can
 * never point to a section that does not exist (`fragment-links-resolve` checks it too).
 */
function tableOfContentsHtml(contentSectionsHtml) {
  const entries = [...String(contentSectionsHtml).matchAll(/<h2 id="([^"]+)">([^<]+)<\/h2>/g)].map((m) => [m[1], m[2]]);
  entries.push(['recursos-h', 'Recursos técnicos disponibles']);
  return [
    '        <nav class="toc" aria-label="Contenido de la ficha">',
    '          <p class="toc-title">En esta ficha</p>',
    '          <ol>',
    ...entries.map(([id, title]) => `            <li><a href="#${id}">${title}</a></li>`),
    '          </ol>',
    '        </nav>',
  ].join('\n');
}

/** Short level shown on index cards; the raw level stays in the data attribute (VIS-FIX-02). */
export const ATDS_SHORT_LABELS = Object.freeze({ NONE: 'Sin nivel', L1: 'L1', L2: 'L2', L3: 'L3', L4: 'L4' });

function shortLevel(level) {
  const label = ATDS_SHORT_LABELS[level];
  if (!label) throw new HtmlOperationalError(`Unknown ATDS level: ${String(level)}`);
  return label;
}

const RESOURCE_LINKS = Object.freeze([
  ['README.md', 'README'],
  ['metadata.json', 'Metadatos JSON'],
  ['SHA256SUMS.txt', 'SHA-256'],
  ['GUIA.md', 'Guía técnica'],
  ['casos-uso.json', 'Casos de uso'],
  ['SKILL.md', 'Skill reutilizable'],
  ['evidencias.json', 'Registro de evidencias'],
]);

/**
 * Template values for a ficha at its real path. Resource links are emitted only for
 * files that exist; the ATDS badge comes from the official lookup, never from
 * catalogo.json.evidence.
 *
 * @param {string} rel
 * @param {object} base createContext() result
 * @param {(tool: any) => { level: string, candidateLevel: string }} atdsLookup
 * @param {{ date: string, contentSectionsHtml?: string, description?: string, footerNote?: string }} options
 */
export function fichaContractVars(rel, base, atdsLookup, { date, contentSectionsHtml = '', description, footerNote = '' }) {
  const tool = base.toolsByHref.get(rel);
  if (!tool) throw new HtmlOperationalError(`Not a catalogued ficha: ${rel}`);
  const text = String(description ?? tool.description ?? '').trim();
  if (!text) {
    throw new HtmlOperationalError(`Ficha ${tool.id} has no description in catalogo.json; the contract needs one (pass options.description)`);
  }
  const category = base.categoriesByNumber.get(Number(tool.cat));
  if (!category) throw new HtmlOperationalError(`Ficha ${tool.id} has no category ${tool.cat}`);
  const official = atdsLookup(tool);
  const dir = path.posix.dirname(rel);
  const links = RESOURCE_LINKS.filter(([file]) => fs.existsSync(path.join(base.rootDir, dir, file))).map(
    ([file, label]) => `          <a href="${escapeHtml(file)}">${escapeHtml(label)}</a>`,
  );
  return {
    DESCRIPTION: text,
    TOC_HTML: tableOfContentsHtml(contentSectionsHtml),
    TOOL_NAME: tool.name,
    TOOL_ID: tool.id,
    ROOT: rootPrefix(rel),
    CATEGORY_HREF: relativeHref(rel, category.href),
    CATEGORY_NAME: category.nombre,
    ATDS_VALIDATED: official.level,
    ATDS_CANDIDATE: official.candidateLevel,
    ATDS_VALIDATED_LABEL: levelLabel(official.level),
    ATDS_CANDIDATE_LABEL: levelLabel(official.candidateLevel),
    DATE: date,
    CONTENT_SECTIONS_HTML: contentSectionsHtml,
    RESOURCE_LINKS_HTML: links.join('\n'),
    FOOTER_NOTE_HTML: footerNoteHtml(footerNote),
  };
}

/**
 * Template values for a category index at its real path. One card per admitted tool
 * (catalogo.json order), each with its identity (`data-tool-id`), a single link whose
 * accessible name is the catalogued name, and the official validated and candidate
 * ATDS levels shown separately. Historical provenance labels, when given, are rendered
 * apart from the ATDS levels and never influence them.
 *
 * @param {string} rel
 * @param {object} base createContext() result
 * @param {(tool: any) => { level: string, candidateLevel: string }} atdsLookup
 * @param {{ date: string, introHtml?: string, introDetailsHtml?: string, footerNote?: string, provenance?: Record<string, string> }} options
 */
export function categoryContractVars(rel, base, atdsLookup, { date, introHtml = '', introDetailsHtml = '', footerNote = '', provenance = {} }) {
  const category = base.categoriesByHref.get(rel);
  if (!category) throw new HtmlOperationalError(`Not a catalogued category index: ${rel}`);
  const tools = base.catalogo.herramientas.filter((t) => Number(t.cat) === Number(category.numero));
  for (const id of Object.keys(provenance)) {
    if (!tools.some((t) => t.id === id)) throw new HtmlOperationalError(`Provenance label for ${id}, which is not a tool of ${category.slug}`);
  }
  const cards = tools.map((t) => {
    const o = atdsLookup(t);
    const desc = String(t.description ?? '').trim();
    const origin = String(provenance[t.id] ?? '').trim();
    return [
      '        <li>',
      `          <article class="tool-card" data-tool-id="${escapeHtml(t.id)}">`,
      `            <h3><a href="${escapeHtml(relativeHref(rel, t.href))}">${escapeHtml(t.name)}</a></h3>`,
      ...(desc ? [`            <p class="muted">${escapeHtml(desc)}</p>`] : []),
      ...(origin ? [`            <p class="provenance">Procedencia histórica: ${escapeHtml(origin)}</p>`] : []),
      '            <p class="card-atds">',
      `              <span class="atds-badge atds-badge--validated" data-atds-validated="${escapeHtml(o.level)}" title="${escapeHtml(levelLabel(o.level))}">Validado: ${escapeHtml(shortLevel(o.level))}</span>`,
      `              <span class="atds-badge atds-badge--candidate" data-atds-candidate="${escapeHtml(o.candidateLevel)}" title="${escapeHtml(levelLabel(o.candidateLevel))}">Candidato: ${escapeHtml(shortLevel(o.candidateLevel))}</span>`,
      '            </p>',
      '          </article>',
      '        </li>',
    ].join('\n');
  });
  const readme = fs.existsSync(path.join(base.rootDir, path.posix.dirname(rel), 'README.md'))
    ? '      <a href="README.md">Criterios de la categoría</a>'
    : '';
  const lead = `Índice de las ${tools.length} fichas documentales de la categoría, en el orden del catálogo.`;
  const stats = [
    Number.isInteger(category.entradas) ? ['Entradas en la guía documental', category.entradas] : null,
    ['Fichas en este índice', tools.length],
    Number.isInteger(category.excluidas) ? ['Entradas fuera del índice', category.excluidas] : null,
  ].filter(Boolean);
  const statsHtml = [
    '      <dl class="index-stats" aria-label="Cifras de la categoría">',
    ...stats.map(([k, v]) => `        <div><dt>${escapeHtml(k)}</dt><dd>${escapeHtml(v)}</dd></div>`),
    '      </dl>',
  ].join('\n');
  return {
    TOOL_COUNT: tools.length,
    CATEGORY_NAME: category.nombre,
    CATEGORY_NUMBER: category.numero,
    LEAD: lead,
    STATS_HTML: statsHtml,
    ROOT: rootPrefix(rel),
    DATE: date,
    INTRO_HTML: introHtml,
    INTRO_DETAILS_HTML: introDetailsHtml,
    CATEGORY_README_LINK_HTML: readme,
    TOOL_CARDS_HTML: cards.join('\n'),
    FOOTER_NOTE_HTML: footerNoteHtml(footerNote),
  };
}
