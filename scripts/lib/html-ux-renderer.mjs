/**
 * Reusable standalone HTML generator for UX-01 individual tool variants.
 *
 * Produces CSP-strict (`script-src 'none'`, `default-src 'none'`, `style-src 'unsafe-inline'`),
 * offline-capable HTML5 documents sharing the exact canonical documentary sources
 * and 10-section conceptual architecture of the PWA view (`src/views/tool-detail.ts`).
 *
 * Never modifies historical sheets under `02-catalogo/` and imposes zero
 * assumptions on catalog totals.
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  SECTION_DEFINITIONS,
  extractCompatibilityFacts,
  extractGeneralDocInfo,
  extractHistoricalEntries,
  extractSecurityAndLimits,
  extractSourceRecords,
  normalizeEvidenceDocumentExtras,
  normalizeUseCasesDocument,
} from './doc-presentation.mjs';
import {
  parseFrontmatter,
  parseMarkdownBlocks,
  renderMarkdownToHtml,
  splitGuideSections,
} from './markdown-doc.mjs';
import { ATDS_LEVEL_LABELS, relativeHref, rootPrefix } from './html-contract.mjs';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function isSafeHttpUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function isVerifiedLicense(license) {
  if (typeof license !== 'string') return false;
  const trimmed = license.trim();
  if (!trimmed) return false;
  return !/^(?:por[\s_]+verificar|no[\s_]+verificad|desconocid|pendiente|sin\s+verificar|n\/a)/i.test(trimmed);
}

function readJsonSafe(filePath) {
  if (!fs.existsSync(filePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

function readTextSafe(filePath) {
  if (!fs.existsSync(filePath)) return null;
  try {
    return fs.readFileSync(filePath, 'utf8');
  } catch {
    return null;
  }
}

function pickStr(meta, keys) {
  for (const k of keys) {
    const v = meta?.[k];
    if (typeof v === 'string' && v.trim()) return v.trim();
  }
  return null;
}

function pickPrimaryUrl(meta) {
  const direct = [
    'sitio_oficial',
    'repositorio',
    'fuente_repositorio',
    'fuente_proyecto_verificada',
    'fuente_proyecto_contrastada',
    'fuente_proyecto',
    'fuente_distribucion',
    'fuente_historica',
    'referencia_web_verificada',
    'upstream',
    'sitio_web',
  ];
  for (const k of direct) {
    const v = meta?.[k];
    if (isSafeHttpUrl(v)) return v.trim();
  }
  if (meta?.fuentes_oficiales && typeof meta.fuentes_oficiales === 'object') {
    for (const v of Object.values(meta.fuentes_oficiales)) {
      if (isSafeHttpUrl(v)) return v.trim();
    }
  }
  return null;
}

function collectExternalUrls(meta, primaryUrl) {
  const seen = new Set();
  const refs = [];
  const push = (label, url) => {
    if (!isSafeHttpUrl(url)) return;
    const norm = url.trim();
    if (seen.has(norm)) return;
    seen.add(norm);
    refs.push({ label, url: norm });
  };
  if (primaryUrl) push('Fuente principal', primaryUrl);
  for (const [label, key] of [
    ['Sitio oficial', 'sitio_oficial'],
    ['Sitio web', 'sitio_web'],
    ['Repositorio oficial', 'repositorio'],
    ['Repositorio upstream', 'upstream'],
    ['Releases oficiales', 'releases'],
    ['Fuente contrastada', 'fuente_proyecto_contrastada'],
    ['Fuente del proyecto', 'fuente_proyecto'],
    ['Fuente histórica', 'fuente_historica'],
  ]) {
    if (typeof meta?.[key] === 'string') push(label, meta[key]);
  }
  if (meta?.fuentes_oficiales && typeof meta.fuentes_oficiales === 'object') {
    for (const [k, v] of Object.entries(meta.fuentes_oficiales)) {
      if (typeof v === 'string') push(`Oficial (${k})`, v);
    }
  }
  if (Array.isArray(meta?.referencias_oficiales)) {
    for (const item of meta.referencias_oficiales) {
      if (item && typeof item === 'object' && typeof item.url === 'string') {
        push(typeof item.label === 'string' && item.label.trim() ? item.label.trim() : 'Referencia oficial', item.url);
      }
    }
  }
  if (Array.isArray(meta?.fuentes_consultadas)) {
    for (const u of meta.fuentes_consultadas) {
      if (typeof u === 'string') push('Fuente consultada', u);
    }
  }
  return refs;
}

function factsListHtml(label, rows) {
  const valid = rows.filter(Boolean);
  if (valid.length === 0) return '';
  return [
    `<dl class="facts" aria-label="${escapeHtml(label)}">`,
    ...valid.map(([dt, ddHtml]) => `  <div><dt>${escapeHtml(dt)}</dt><dd>${ddHtml}</dd></div>`),
    '</dl>',
  ].join('\n');
}

function resourceStateText(r) {
  if (r.check === 'BLOCKED') {
    if (r.present && !r.valid) return 'Presente · controles no superados (nivel inferior pendiente)';
    return r.present
      ? 'Presente · no evaluado (nivel inferior pendiente)'
      : 'Ausente · no evaluado (nivel inferior pendiente)';
  }
  if (r.check === 'ABSENT_OPTIONAL') return 'Ausente · opcional (el otro recurso L3 es válido)';
  if (!r.present) return 'Ausente · pendiente';
  return r.valid ? 'Presente · controles superados' : 'Presente · controles no superados';
}

function completenessText(validatedLevel) {
  switch (validatedLevel) {
    case 'NONE':
      return 'Documentación incompleta · sin nivel ATDS';
    case 'L1':
      return 'Documentación parcial · guía pendiente';
    case 'L2':
      return 'Guía documentada · aplicación L3 pendiente';
    case 'L3':
      return 'Sin evidencia experimental acreditada (L4)';
    case 'L4':
      return 'Con evidencia experimental acreditada (L4)';
    default:
      return 'Estado documental en revisión';
  }
}

function skillSummaryData(skillRes) {
  if (!skillRes || !skillRes.present) {
    if (skillRes?.check === 'ABSENT_OPTIONAL') {
      return {
        state: 'absent-optional',
        badge: 'Skill: ausente (opcional)',
        detail: 'Ausente · opcional en ATDS L3 cuando los casos de uso son válidos.',
      };
    }
    return {
      state: 'absent',
      badge: 'Skill: ausente',
      detail: 'Ausente · sin archivo SKILL.md registrado en la ficha.',
    };
  }
  if (skillRes.valid && skillRes.check === 'PASS') {
    return {
      state: 'accredited',
      badge: 'Skill: disponible y validada',
      detail: 'Presente · validada en ATDS L3.',
    };
  }
  if (!skillRes.valid) {
    return {
      state: 'failed',
      badge: 'Skill: con hallazgos',
      detail: 'Presente · controles de validación ATDS no superados.',
    };
  }
  if (skillRes.check === 'BLOCKED') {
    return {
      state: 'not-evaluated',
      badge: 'Skill: presente (no evaluada)',
      detail: 'Presente · no evaluada en L3 porque la documentación L2 tiene hallazgos pendientes.',
    };
  }
  return { state: 'present', badge: 'Skill: presente', detail: 'Presente · revisar estado ATDS.' };
}

function accordionHtml(def, summaryMeta, bodyHtml) {
  return [
    `<details class="accordion surface" id="${def.id}"${def.defaultOpen ? ' open' : ''}>`,
    `  <summary class="accordion-summary">`,
    `    <span class="accordion-heading"><span class="accordion-index mono">${escapeHtml(def.index)}</span><span class="accordion-title">${escapeHtml(def.title)}</span></span>`,
    `    <span class="accordion-meta">${escapeHtml(summaryMeta)}</span>`,
    `  </summary>`,
    `  <div class="accordion-body">`,
    bodyHtml,
    `  </div>`,
    `</details>`,
  ].join('\n');
}

const EMBEDDED_CSS = `
:root {
  color-scheme: light dark;
  --canvas: #f6f3ed;
  --surface: #fffdf7;
  --text: #30383c;
  --muted: #4d4b48;
  --accent: #365568;
  --on-accent: #ffffff;
  --border: #9b8793;
  --font-display: "Manrope", system-ui, -apple-system, sans-serif;
  --font-body: "Atkinson Hyperlegible", system-ui, -apple-system, sans-serif;
  --font-mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
@media (prefers-color-scheme: dark) {
  :root {
    --canvas: #191b1e;
    --surface: #27292d;
    --text: #faf8f0;
    --muted: #ccc9c1;
    --accent: #f6f3ed;
    --on-accent: #30383c;
    --border: #a98a9f;
  }
}
* { box-sizing: border-box; }
body {
  margin: 0;
  background: var(--canvas);
  color: var(--text);
  font: 15px/1.6 var(--font-body);
}
h1, h2, h3, h4, h5, h6 {
  font-family: var(--font-display);
  color: var(--text);
  line-height: 1.24;
  margin: 0 0 .5rem;
  overflow-wrap: anywhere;
}
h1 { font-size: clamp(1.75rem, 4.2vw, 2.65rem); font-weight: 700; letter-spacing: -.025em; }
h2 { font-size: 1.18rem; font-weight: 700; }
h3 { font-size: 1.04rem; font-weight: 700; }
p { margin: 0 0 .75rem; max-width: 78ch; overflow-wrap: anywhere; }
a { color: var(--accent); text-underline-offset: 3px; overflow-wrap: anywhere; }
:focus-visible { outline: 3px solid var(--accent); outline-offset: 3px; border-radius: 3px; }
code, .mono { font-family: var(--font-mono); font-size: .9em; overflow-wrap: anywhere; }
code { background: var(--canvas); border: 1px solid var(--border); padding: 1px 5px; border-radius: 5px; }
ul, ol { margin: 0 0 .75rem; padding-left: 1.35rem; }
li { margin-bottom: .35rem; overflow-wrap: anywhere; }
.skip-link {
  position: absolute; left: 1rem; top: -12rem;
  padding: .5rem 1rem; background: var(--accent); color: var(--on-accent);
  border-radius: 8px; font-weight: 700; text-decoration: none;
}
.skip-link:focus, .skip-link:focus-visible { position: static; display: inline-block; margin: .5rem 1rem 0; }
.site-header, main, .site-footer { max-width: 64rem; margin: 0 auto; padding: 1rem 1.25rem; }
.site-header { border-bottom: 1px solid var(--border); }
.site-footer { border-top: 1px solid var(--border); margin-top: 1.5rem; color: var(--muted); }
.brand { margin: 0 0 .25rem; font-size: .78rem; font-weight: 700; letter-spacing: .18em; text-transform: uppercase; }
.breadcrumb { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: .25rem 0; }
.breadcrumb li { display: inline-flex; align-items: baseline; }
.breadcrumb li + li::before { content: "/"; margin: 0 .45rem; color: var(--muted); }
.stack { display: grid; gap: 1rem; }
.surface { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 1.1rem 1.25rem; min-width: 0; }
.variant-banner { border: 1px solid var(--border); border-left: 4px solid var(--accent); border-radius: 14px; background: var(--surface); padding: 1rem 1.25rem; }
.eyebrow { margin: 0 0 .25rem; font-size: .78rem; text-transform: uppercase; letter-spacing: .12em; color: var(--muted); }
.lead { color: var(--muted); font-size: 1.04rem; margin: 0 0 .75rem; }
.fine-line { display: block; width: 100%; height: 28px; margin: .5rem 0 .85rem; color: var(--accent); }
.pill-row { display: flex; flex-wrap: wrap; gap: .45rem; align-items: center; }
.pill {
  display: inline-flex; align-items: center; padding: 2px 10px;
  border-radius: 999px; border: 1px solid var(--border);
  background: var(--canvas); color: var(--text); font-size: .83rem; font-weight: 600;
}
.pill-accent { border-color: var(--accent); background: var(--surface); }
.pill-btn {
  display: inline-flex; align-items: center; min-height: 32px; padding: 4px 12px;
  border-radius: 10px; border: 1px solid var(--border); background: var(--canvas);
  color: var(--text); font-weight: 600; text-decoration: none;
}
.pill-btn:hover { border-color: var(--accent); }
.notice-box {
  border: 1px solid var(--border); border-left: 4px solid var(--accent);
  border-radius: 14px; background: var(--surface); padding: 1rem 1.25rem;
}
.toc { border: 1px solid var(--border); border-radius: 14px; background: var(--surface); padding: .85rem 1.1rem; }
.toc-title { margin: 0 0 .45rem; font-size: .78rem; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; color: var(--muted); }
.toc ol { margin: 0; padding-left: 1.35rem; columns: 2 15rem; column-gap: 1.75rem; }
.toc li { break-inside: avoid; margin-bottom: .25rem; }
.accordion { padding: 0; overflow: hidden; }
.accordion-summary {
  display: flex; align-items: center; justify-content: space-between; gap: .75rem; flex-wrap: wrap;
  padding: .9rem 1.15rem; min-height: 48px; cursor: pointer; list-style: none;
}
.accordion-summary::-webkit-details-marker { display: none; }
.accordion[open] > .accordion-summary { border-bottom: 1px solid var(--border); }
.accordion-heading { display: inline-flex; align-items: baseline; gap: .65rem; min-width: 0; flex: 1 1 14rem; }
.accordion-index {
  display: inline-flex; align-items: center; justify-content: center;
  min-width: 28px; padding: 1px 6px; border-radius: 6px;
  border: 1px solid var(--border); background: var(--canvas); color: var(--muted); font-size: .8rem; font-weight: 700;
}
.accordion-title { font-family: var(--font-display); font-weight: 700; font-size: 1.08rem; }
.accordion-meta { color: var(--muted); font-size: .88rem; overflow-wrap: anywhere; }
.accordion-body { padding: 1rem 1.25rem; display: grid; gap: .85rem; min-width: 0; }
.facts { margin: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); gap: .75rem 1rem; }
.facts div { border-bottom: 1px dotted var(--border); padding-bottom: .45rem; min-width: 0; }
.facts dt { font-size: .78rem; text-transform: uppercase; letter-spacing: .06em; color: var(--muted); margin-bottom: 2px; }
.facts dd { margin: 0; font-weight: 600; overflow-wrap: anywhere; }
.table-wrap { overflow-x: auto; max-width: 100%; }
.evol-table { width: 100%; border-collapse: collapse; font-size: .93rem; }
.evol-table th, .evol-table td { text-align: left; padding: .55rem .65rem; border-bottom: 1px solid var(--border); vertical-align: top; }
.evol-table th { font-family: var(--font-display); font-size: .8rem; text-transform: uppercase; letter-spacing: .05em; color: var(--muted); }
.md-pre, .raw-pre {
  background: var(--canvas); border: 1px solid var(--border); border-radius: 10px;
  padding: .85rem 1rem; overflow-x: auto; max-width: 100%; margin: 0;
  font-family: var(--font-mono); font-size: .88rem; white-space: pre;
}
.md-pre code { border: 0; padding: 0; background: transparent; white-space: pre; }
.md-blockquote { margin: 0; padding: .6rem .95rem; border-left: 3px solid var(--accent); background: var(--canvas); border-radius: 0 10px 10px 0; }
.case-card { border: 1px solid var(--border); border-radius: 10px; background: var(--canvas); padding: .85rem 1rem; display: grid; gap: .45rem; min-width: 0; }
.case-head { display: flex; justify-content: space-between; align-items: flex-start; gap: .5rem; flex-wrap: wrap; }
.sub-disclosure { border: 1px solid var(--border); border-radius: 10px; padding: .65rem .9rem; background: var(--canvas); min-width: 0; }
.sub-disclosure summary { cursor: pointer; font-weight: 600; min-height: 28px; }
.sub-disclosure[open] summary { margin-bottom: .65rem; }
.context-block { border-left: 3px dashed var(--border); padding: .5rem .85rem; }
.context-label { font-size: .8rem; font-weight: 700; color: var(--muted); margin-bottom: .3rem; }
.muted { color: var(--muted); }
@media (max-width: 42rem) {
  .site-header, main, .site-footer { padding: .75rem .9rem; }
  .accordion-body { padding: .85rem .95rem; }
}
`;

/**
 * Render an autonomous standalone UX-01 HTML sheet for a catalog tool.
 *
 * @param {{
 *   rootDir: string,
 *   tool: { id: string, name: string, cat: number, href: string, description?: string, evidence?: string, origin?: string },
 *   category: { numero: number, slug: string, nombre: string, href: string },
 *   atdsResult: any,
 *   atdsSummary: any,
 *   targetRel: string,
 *   generatedDate?: string,
 * }} input
 */
export function renderAutonomousFichaHtml({
  rootDir,
  tool,
  category,
  atdsResult,
  atdsSummary,
  targetRel,
  generatedDate = '2026-12-07',
}) {
  const toolDirRel = path.posix.dirname(tool.href);
  const toolDirAbs = path.join(rootDir, toolDirRel);
  const rootRel = rootPrefix(targetRel);

  const meta = readJsonSafe(path.join(toolDirAbs, 'metadata.json')) ?? {};
  const rawGuide = readTextSafe(path.join(toolDirAbs, 'GUIA.md'));
  const rawSkill = readTextSafe(path.join(toolDirAbs, 'SKILL.md'));
  const rawReadme = readTextSafe(path.join(toolDirAbs, 'README.md'));
  const rawCasesJson = readJsonSafe(path.join(toolDirAbs, 'casos-uso.json'));
  const rawEvidencesJson = readJsonSafe(path.join(toolDirAbs, 'evidencias.json'));

  const generalInfo = extractGeneralDocInfo(meta);
  const compatInfo = extractCompatibilityFacts(meta);
  const metaWarnings = [];
  for (const k of ['advertencia', 'advertencias', 'restriccion', 'restricciones', 'nota_estado']) {
    if (typeof meta[k] === 'string' && meta[k].trim()) metaWarnings.push(meta[k].trim());
    else if (Array.isArray(meta[k])) meta[k].forEach((x) => { if (typeof x === 'string' && x.trim()) metaWarnings.push(x.trim()); });
  }
  const securityInfo = extractSecurityAndLimits(meta, metaWarnings, []);
  const sourceRecords = extractSourceRecords(meta);
  const historicalEntries = extractHistoricalEntries(meta);
  const casesDoc = normalizeUseCasesDocument(rawCasesJson);
  const evidenceExtras = normalizeEvidenceDocumentExtras(rawEvidencesJson);

  const description =
    String(tool.description ?? '').trim() ||
    pickStr(meta, ['descripcion', 'descripcion_original_catalogo', 'descripcion_historica', 'descripcion_editorial']) ||
    'El registro de origen no incluye una descripción extensa para esta herramienta.';

  const primaryUrl = pickPrimaryUrl(meta);
  const externalRefs = collectExternalUrls(meta, primaryUrl);
  const verifiedVersion = pickStr(meta, [
    'version_release_verificada',
    'version_publicacion_verificada',
    'version_actual_confirmada',
    'version_actual',
  ]);
  const historicalVersion = pickStr(meta, ['version_historica', 'version_dataset']);
  const license = pickStr(meta, ['licencia']);
  const maintenance = pickStr(meta, ['mantenimiento_actual', 'estado_mantenimiento', 'mantenimiento']);
  const operationalStatus = pickStr(meta, ['estado_operativo_evol', 'estado_instalacion', 'estado_vigencia']);
  const evidenceCode = pickStr(meta, ['evidencia_fuente', 'estado_fuente', 'estado', 'nivel_evidencia']) ?? tool.evidence ?? 'DOCUMENTAL';
  const verifDates = [
    pickStr(meta, ['fecha_verificacion', 'verificacion_fecha', 'fecha_referencia_primaria', 'fecha_verificacion_expediente']),
    pickStr(meta, ['fecha_revision', 'fecha_revision_documental', 'fecha_revision_editorial']),
  ].filter(Boolean);

  const skillRes = atdsSummary.resources.find((r) => r.kind === 'skill');
  const guideRes = atdsSummary.resources.find((r) => r.kind === 'guide');
  const skillMeta = skillSummaryData(skillRes);

  const linkToRoot = (repoRel) => escapeHtml(relativeHref(targetRel, repoRel));
  const linkToExternal = (url, label) => {
    const shown = url.replace(/^https?:\/\//, '').replace(/\/$/, '');
    const text = label && label !== url ? label : shown || url;
    return `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(text)}</a>${label && label !== url ? ` <span class="mono muted">${escapeHtml(shown)}</span>` : ''}`;
  };

  // Essential security warnings visible
  const essentialWarnings = securityInfo.warnings.slice(0, 3);
  if (essentialWarnings.length === 0 && securityInfo.condiciones.length > 0) {
    essentialWarnings.push(...securityInfo.condiciones.slice(0, 2).map((c) => `Condición previa: ${c}`));
  }
  if (essentialWarnings.length === 0) {
    essentialWarnings.push('Sin instalación ni validación funcional demostrada. Verificar licencia, dependencias y seguridad en entorno aislado.');
  }

  // 01: Info general
  const evolUseText = pickStr(meta, ['uso_evol', 'caso_uso_evol', 'uso_evol_propuesto', 'aplicacion_evol']);
  const infoBody = [
    `<p>${escapeHtml(description)}</p>`,
    generalInfo.problemSolved ? `<p><strong>Problema que resuelve:</strong> ${escapeHtml(generalInfo.problemSolved)}</p>` : '',
    generalInfo.mainFunctions ? `<p><strong>Funciones principales:</strong> ${escapeHtml(generalInfo.mainFunctions)}</p>` : '',
    generalInfo.intendedUse ? `<p><strong>Uso previsto:</strong> ${escapeHtml(generalInfo.intendedUse)}</p>` : '',
    evolUseText
      ? `<div class="context-block" data-editorial-context="integration-example"><p class="context-label">Contexto editorial EVOL</p><p>${escapeHtml(evolUseText)}</p></div>`
      : '',
    factsListHtml('Metadatos generales', [
      ['Nombre', escapeHtml(tool.name)],
      ['Categoría', `<a href="${linkToRoot(category.href)}">${escapeHtml(category.nombre)}</a>`],
      ['Identificador', `<code>${escapeHtml(tool.id)}</code>${generalInfo.catalogId ? ` · <code>${escapeHtml(generalInfo.catalogId)}</code>` : ''}`],
      [
        'Fuente / proyecto principal',
        primaryUrl ? linkToExternal(primaryUrl, `Proyecto ${tool.name}`) : 'Referencia externa no disponible o retirada; requiere verificación manual.',
      ],
      ['Versión verificada', escapeHtml(verifiedVersion ?? 'No confirmada individualmente')],
      ['Versión histórica', escapeHtml(historicalVersion ?? 'No consignada')],
      ['Estado documental', `<code>${escapeHtml(evidenceCode)}</code>`],
      ['Estado operativo registrado', escapeHtml(operationalStatus ?? 'Solo ficha documental')],
      ['Mantenimiento', escapeHtml(maintenance ?? 'No determinado')],
      ['Licencia registrada', escapeHtml(license ?? 'Por verificar')],
      ['Fechas registradas', escapeHtml(verifDates.join(' · ') || 'No registradas')],
    ]),
  ]
    .filter(Boolean)
    .join('\n');

  // 02: Compatibilidad y requisitos
  const rawInstalled =
    meta.instalado_en_cachyos !== undefined
      ? meta.instalado_en_cachyos
      : meta.instalado_en_host !== undefined
        ? meta.instalado_en_host
        : meta.estado_instalacion !== undefined
          ? meta.estado_instalacion
          : null;
  const rawTested =
    meta.probado_en_cachyos !== undefined
      ? meta.probado_en_cachyos
      : meta.probado_en_host !== undefined
        ? meta.probado_en_host
        : meta.estado_prueba_funcional !== undefined
          ? meta.estado_prueba_funcional
          : null;
  const formatHostFact = (val) =>
    val === null || val === undefined || val === '' ? 'No especificado' : val === true ? 'Sí' : val === false ? 'No' : String(val);

  const compatBody = [
    factsListHtml('Compatibilidad y requisitos', [
      ['Plataformas o sistemas mencionados', escapeHtml(compatInfo.platforms ?? 'No disponible o no verificado en fuentes registradas')],
      ['Dependencias conocidas', escapeHtml(compatInfo.dependencies ?? 'No especificadas o pendientes de verificación')],
      ['Requisitos conocidos', escapeHtml(compatInfo.requirements ?? 'No especificados o pendientes de verificación')],
      compatInfo.formats ? ['Formatos / interfaz', escapeHtml(compatInfo.formats)] : null,
      compatInfo.frameworks.length > 0 ? ['Marcos registrados', escapeHtml(compatInfo.frameworks.join(' · '))] : null,
      ['Instalación comprobada en host', escapeHtml(formatHostFact(rawInstalled))],
      ['Prueba funcional comprobada en host', escapeHtml(formatHostFact(rawTested))],
    ]),
    `<p class="muted">Compatibilidad documental: reproduce las fuentes registradas sin certificar soporte ni ejecución en un entorno concreto.</p>`,
  ].join('\n');

  // 03 & 04: Guía técnica (GUIA.md)
  let installMeta = 'Sin guía técnica (documentación pendiente)';
  let usageMeta = 'Sin manual técnico (documentación pendiente)';
  let installBody = '<p class="muted">Documentación pendiente: esta ficha histórica no dispone de archivo GUIA.md.</p>';
  let usageBody = '<p class="muted">Documentación pendiente: esta ficha histórica no dispone de archivo GUIA.md.</p>';

  if (rawGuide !== null) {
    const guideRel = `${toolDirRel}/GUIA.md`;
    const guideToolbar = [
      '<div class="pill-row">',
      `  <a class="pill-btn" href="${linkToRoot(guideRel)}" target="_blank" rel="noopener noreferrer">Ver original (UTF-8)</a>`,
      `  <a class="pill-btn" href="${linkToRoot(guideRel)}" download="${escapeHtml(`${tool.id}-GUIA.md`)}">Descargar GUIA.md</a>`,
      '</div>',
    ].join('\n');
    const split = splitGuideSections(rawGuide);
    const guideWarn = !guideRes?.valid
      ? '<div class="notice-box"><p>Esta guía presenta hallazgos estructurales en el validador ATDS L2 (ver sección 09).</p></div>'
      : '';
    const linkOpts = { headingOffset: 1, toolDir: toolDirRel, resolveCatalogHref: (rel) => linkToRoot(rel) };
    if (split.mode === 'split') {
      installMeta = `${split.installSections.length} secciones · GUIA.md`;
      usageMeta = `${split.usageSections.length} secciones · GUIA.md`;
      installBody = `${guideWarn}\n${renderMarkdownToHtml(parseMarkdownBlocks(split.installMarkdown, { toolDir: toolDirRel }), linkOpts)}\n${guideToolbar}`;
      usageBody = `${guideWarn}\n${renderMarkdownToHtml(parseMarkdownBlocks(split.usageMarkdown, { toolDir: toolDirRel }), linkOpts)}\n${guideToolbar}`;
    } else {
      installMeta = 'Guía íntegra sin separación · ver sección 04';
      usageMeta = `Documento completo · ${split.lineCount} líneas`;
      installBody = `${guideWarn}\n<p class="muted">La estructura original de esta guía no separa instalación y uso; consulta el documento íntegro en <a href="#sec-usage">Manual de utilización (04)</a>.</p>\n${guideToolbar}`;
      usageBody = `${guideWarn}\n${renderMarkdownToHtml(parseMarkdownBlocks(split.fullMarkdown, { toolDir: toolDirRel }), linkOpts)}\n${guideToolbar}`;
    }
  }

  // 05: Casos de uso
  const casesMeta = casesDoc.casos.length > 0
    ? `${casesDoc.casos.length} casos registrados · sin ejecución automática`
    : 'Sin casos de uso registrados';
  const casesBody =
    casesDoc.casos.length > 0
      ? [
          casesDoc.nota ? `<p class="muted">${escapeHtml(casesDoc.nota)}</p>` : '',
          '<p class="muted">El Atlas no ejecuta estos casos. Un caso solo cuenta como ejecutado cuando su ficha lo registra con evidencia.</p>',
          ...casesDoc.casos.map((uc) => {
            const refs = uc.referencias.filter(isSafeHttpUrl);
            return [
              '<article class="case-card">',
              `  <div class="case-head"><strong>${escapeHtml(uc.id)} · ${escapeHtml(uc.titulo)}</strong><span class="pill">${escapeHtml(uc.estado ?? 'Sin estado')}</span></div>`,
              uc.escenario ? `  <p><strong>Escenario:</strong> ${escapeHtml(uc.escenario)}</p>` : '',
              uc.objetivo ? `  <p><strong>Objetivo:</strong> ${escapeHtml(uc.objetivo)}</p>` : '',
              uc.prerequisitos.length > 0
                ? `  <div><strong>Prerrequisitos</strong><ul>${uc.prerequisitos.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul></div>`
                : '',
              uc.pasos.length > 0
                ? `  <div><strong>Pasos</strong><ol>${uc.pasos.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ol></div>`
                : '',
              uc.resultadoEsperado ? `  <p><strong>Resultado esperado:</strong> ${escapeHtml(uc.resultadoEsperado)}</p>` : '',
              uc.interpretacion ? `  <p><strong>Interpretación:</strong> ${escapeHtml(uc.interpretacion)}</p>` : '',
              uc.limitesYAdvertencias.length > 0
                ? `  <ul>${uc.limitesYAdvertencias.map((l) => `<li>Límite: ${escapeHtml(l)}</li>`).join('')}</ul>`
                : '',
              uc.evidenciaRequerida.length > 0
                ? `  <div><strong>Evidencia requerida</strong><ul>${uc.evidenciaRequerida.map((ev) => `<li>${escapeHtml(ev)}</li>`).join('')}</ul></div>`
                : '',
              uc.riesgo ? `  <p class="muted">Riesgo: ${escapeHtml(uc.riesgo)}</p>` : '',
              refs.length > 0
                ? `  <div class="pill-row">${refs.map((u, idx) => `<a class="pill-btn" href="${escapeHtml(u)}" target="_blank" rel="noopener noreferrer">Referencia ${idx + 1}</a>`).join('')}</div>`
                : '',
              '</article>',
            ]
              .filter(Boolean)
              .join('\n');
          }),
        ]
          .filter(Boolean)
          .join('\n')
      : '<p class="muted">Documentación pendiente: no existe archivo casos-uso.json para esta herramienta.</p>';

  // 06: Skill para agentes de IA
  const skillParts = [
    '<div class="notice-box"><p><strong>Recurso estrictamente documental para agentes de IA.</strong> Una skill no concede permisos de ejecución ni introduce runners, agentes ejecutores o servidores MCP.</p></div>',
    `<p><span class="pill">${escapeHtml(skillMeta.detail)}</span> <a href="#sec-validation">Ir a Validación ATDS (09)</a></p>`,
  ];
  if (rawSkill !== null) {
    const skillRel = `${toolDirRel}/SKILL.md`;
    skillParts.push(
      [
        '<div class="pill-row">',
        `  <a class="pill-btn" href="${linkToRoot(skillRel)}" target="_blank" rel="noopener noreferrer">Ver original (UTF-8)</a>`,
        `  <a class="pill-btn" href="${linkToRoot(skillRel)}" download="${escapeHtml(`${tool.id}-SKILL.md`)}">Descargar SKILL.md</a>`,
        '</div>',
      ].join('\n'),
    );
    const fm = parseFrontmatter(rawSkill);
    if (fm.hasFrontmatter && fm.frontmatter.length > 0) {
      skillParts.push(factsListHtml('Frontmatter de SKILL.md', fm.frontmatter.map((e) => [e.key, escapeHtml(e.value)])));
    }
    skillParts.push(
      renderMarkdownToHtml(parseMarkdownBlocks(fm.body, { toolDir: toolDirRel }), {
        headingOffset: 1,
        toolDir: toolDirRel,
        resolveCatalogHref: (rel) => linkToRoot(rel),
      }),
    );
    skillParts.push(
      [
        '<details class="sub-disclosure">',
        '  <summary>Texto original completo de SKILL.md (incluye frontmatter YAML)</summary>',
        `  <pre class="raw-pre mono">${escapeHtml(rawSkill)}</pre>`,
        '</details>',
      ].join('\n'),
    );
  }
  const skillBody = skillParts.join('\n');

  // 07: Seguridad y limitaciones
  const combinedLimites = [...new Set([...securityInfo.limites, ...evidenceExtras.limitacionesGenerales])];
  const secTotal = securityInfo.warnings.length + combinedLimites.length + securityInfo.condiciones.length + securityInfo.pendientes.length;
  const secMeta = secTotal > 0 ? `${secTotal} puntos registrados` : 'Sin notas específicas · revisar antes de usar';
  const secBody = [
    securityInfo.warnings.length > 0
      ? `<h3>Advertencias</h3><ul>${securityInfo.warnings.map((w) => `<li>${escapeHtml(w)}</li>`).join('')}</ul>`
      : '',
    combinedLimites.length > 0
      ? `<h3>Limitaciones conocidas</h3><ul>${combinedLimites.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ul>`
      : '',
    securityInfo.condiciones.length > 0
      ? `<h3>Condiciones previas al uso</h3><ul>${securityInfo.condiciones.map((c) => `<li>${escapeHtml(c)}</li>`).join('')}</ul>`
      : '',
    securityInfo.pendientes.length > 0
      ? `<h3>Validaciones pendientes</h3><ul>${securityInfo.pendientes.map((p) => `<li>${escapeHtml(p)}</li>`).join('')}</ul>`
      : '',
    secTotal === 0
      ? '<p class="muted">La ficha histórica no detalla limitaciones adicionales. Evaluar en entorno aislado antes de cualquier uso.</p>'
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  // 08: Fuentes y referencias
  const sourcesMeta = `${externalRefs.length} enlaces${sourceRecords.length > 0 ? ` · ${sourceRecords.length} registros` : ''}`;
  const sourcesBody = [
    '<p class="muted">Enlaces tal como los consigna la ficha. El Atlas no comprueba su vigencia por red; la etiqueta de cada uno es la del registro de origen.</p>',
    externalRefs.length > 0
      ? `<ul>${externalRefs.map((r) => `<li><strong>${escapeHtml(r.label)}:</strong> ${linkToExternal(r.url, r.label)}</li>`).join('')}</ul>`
      : '<p class="muted">No hay enlaces externos activos en esta ficha.</p>',
    sourceRecords.length > 0
      ? `<h3>Registro estructurado de fuentes</h3><ul>${sourceRecords
          .map((sr) => {
            const urlPart = sr.url && isSafeHttpUrl(sr.url) ? ` — ${linkToExternal(sr.url, sr.fuente ?? 'Fuente consultada')}` : '';
            return `<li><strong>${escapeHtml(sr.fuente ?? 'Fuente')}</strong>${sr.fechaConsulta ? ` (${escapeHtml(sr.fechaConsulta)})` : ''}: ${escapeHtml(sr.dato ?? '')}${urlPart}</li>`;
          })
          .join('')}</ul>`
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  // 09: Validación y evidencias técnicas
  const evRecords = atdsSummary.evidence?.records ?? [];
  const valMeta = `ATDS ${atdsSummary.validatedLevel} (candidato ${atdsSummary.candidateLevel}) · ${atdsSummary.blockingCount} bloqueantes · ${evRecords.length} evidencias`;
  const resourceRows = atdsSummary.resources
    .map((r) => {
      const fileCell = r.href ? `<a href="${linkToRoot(r.href)}"><code>${escapeHtml(r.file)}</code></a>` : `<code>${escapeHtml(r.file)}</code>`;
      return `<tr><td>${escapeHtml(r.kind)}</td><td>${fileCell}</td><td>${escapeHtml(resourceStateText(r))}</td></tr>`;
    })
    .join('');

  const evHtml = atdsSummary.evidence
    ? [
        `<p class="muted">${evRecords.length} registro(s) · ${atdsSummary.evidence.verifiedCount} con integridad verificada de ${atdsSummary.evidence.declaredCount} declarado(s). El Atlas no ejecuta pruebas.</p>`,
        evRecords.length > 0
          ? `<ul>${evRecords
              .map((rec) => {
                const extra = evidenceExtras.byRecordId[rec.id];
                return `<li><strong>${escapeHtml(rec.id)}</strong> <span class="pill">${escapeHtml(rec.resultado)}</span> <span class="pill">${escapeHtml(rec.integrity)}</span>${rec.resumen ? `<p>${escapeHtml(rec.resumen)}</p>` : ''}${extra?.comando ? `<p class="muted">Comando: <code>${escapeHtml(extra.comando)}</code></p>` : ''}</li>`;
              })
              .join('')}</ul>`
          : '<p class="muted">No hay registros de evidencia.</p>',
      ].join('\n')
    : '<p class="muted">No existe evidencias.json; no se acreditan pruebas experimentales L4.</p>';

  const histSection =
    historicalEntries.length > 0
      ? [
          '<details class="sub-disclosure" data-editorial-context="historical">',
          `  <summary>Campos históricos conservados (${historicalEntries.length})</summary>`,
          factsListHtml('Campos históricos conservados', historicalEntries.map((h) => [h.label, escapeHtml(h.value)])),
          '</details>',
        ].join('\n')
      : '';

  const valBody = [
    factsListHtml('Evaluación ATDS v1', [
      ['Nivel validado', `<span class="atds-badge" data-atds-validated="${escapeHtml(atdsSummary.validatedLevel)}">${escapeHtml(ATDS_LEVEL_LABELS[atdsSummary.validatedLevel])}</span>`],
      ['Nivel candidato (recursos presentes)', `<span class="atds-badge" data-atds-candidate="${escapeHtml(atdsSummary.candidateLevel)}">${escapeHtml(ATDS_LEVEL_LABELS[atdsSummary.candidateLevel])}</span>`],
      ['Hallazgos', `${atdsSummary.blockingCount} bloqueantes · ${atdsSummary.warningCount} advertencias`],
    ]),
    '<div class="table-wrap"><table class="evol-table"><thead><tr><th>Recurso</th><th>Archivo</th><th>Estado</th></tr></thead><tbody>' +
      resourceRows +
      '</tbody></table></div>',
    atdsSummary.findings.length > 0
      ? `<details class="sub-disclosure"><summary>Hallazgos del validador (${atdsSummary.findings.length})</summary><ul>${atdsSummary.findings.map((f) => `<li class="mono">${escapeHtml(`${f.level} · ${f.doc} · ${f.code}${f.blocking ? ' (bloqueante)' : ''}`)}</li>`).join('')}</ul></details>`
      : '',
    '<h3>Evidencia registrada</h3>',
    evHtml,
    histSection,
    `<details class="sub-disclosure"><summary>Registro metadata.json completo de origen</summary><pre class="raw-pre mono">${escapeHtml(JSON.stringify(meta, null, 2))}</pre></details>`,
  ]
    .filter(Boolean)
    .join('\n');

  // 10: Archivos originales
  const readmeRel = `${toolDirRel}/README.md`;
  const guideRel = `${toolDirRel}/GUIA.md`;
  const skillRel = `${toolDirRel}/SKILL.md`;
  const casesRel = `${toolDirRel}/casos-uso.json`;
  const evidenceRel = `${toolDirRel}/evidencias.json`;
  const metaRel = `${toolDirRel}/metadata.json`;

  const candidateFiles = [
    ['Ficha HTML histórica original', tool.href, 'HTML histórico preservado'],
    ['Metadatos canónicos (metadata.json)', metaRel, 'Fuente estructural L1'],
    ['README documental', readmeRel, 'Resumen de carpeta'],
    ['Guía técnica (GUIA.md)', guideRel, 'Fuente de instalación y uso'],
    ['Skill para agentes de IA (SKILL.md)', skillRel, 'Recurso reutilizable'],
    ['Casos de uso (casos-uso.json)', casesRel, 'Casos estructurados'],
    ['Registro de evidencias (evidencias.json)', evidenceRel, 'Evidencias L4'],
    ['Manifiesto SHA-256 local', `${toolDirRel}/SHA256SUMS.txt`, 'Sumas criptográficas de la ficha'],
  ].filter(([, rel]) => fs.existsSync(path.join(rootDir, rel)));

  const renderStandaloneFileItem = ([label, rel, note]) => {
    const fileName = rel.split('/').pop() ?? 'archivo';
    const downloadName = `${tool.id}-${fileName}`;
    let readLink = '';
    if (rel === guideRel) readLink = '<a class="pill-btn" href="#sec-usage">Leer documento</a>';
    else if (rel === skillRel) readLink = '<a class="pill-btn" href="#sec-skill">Leer documento</a>';
    else if (rel === casesRel) readLink = '<a class="pill-btn" href="#sec-cases">Leer documento</a>';
    else if (rel === evidenceRel || rel === metaRel) readLink = '<a class="pill-btn" href="#sec-validation">Leer en ficha</a>';

    let readmeBlock = '';
    if (rel === readmeRel && rawReadme !== null) {
      const fmReadme = parseFrontmatter(rawReadme);
      const renderedReadme = renderMarkdownToHtml(parseMarkdownBlocks(fmReadme.body, { toolDir: toolDirRel }), {
        headingOffset: 2,
        toolDir: toolDirRel,
        resolveCatalogHref: (r) => linkToRoot(r),
      });
      readmeBlock = [
        '\n  <details class="sub-disclosure" data-readme-reader="1">',
        '    <summary>Leer documento (README.md interpretado)</summary>',
        `    ${renderedReadme}`,
        '  </details>',
      ].join('\n');
    }

    return [
      '<li>',
      `  <strong>${escapeHtml(label)}</strong> · <code>${escapeHtml(rel)}</code> — ${escapeHtml(note)}`,
      '  <div class="pill-row">',
      readLink ? `    ${readLink}` : '',
      `    <a class="pill-btn" href="${linkToRoot(rel)}" target="_blank" rel="noopener noreferrer">Ver original (UTF-8)</a>`,
      `    <a class="pill-btn" href="${linkToRoot(rel)}" download="${escapeHtml(downloadName)}">Descargar</a>`,
      '  </div>',
      readmeBlock,
      '</li>',
    ]
      .filter(Boolean)
      .join('\n');
  };

  const filesBody = [
    '<p class="muted">Diferencia entre lectura documental integrada, apertura directa del archivo original en UTF-8 y descarga íntegra.</p>',
    `<ul>${candidateFiles.map(renderStandaloneFileItem).join('\n')}</ul>`,
  ].join('\n');

  // Section list in official 01..10 order
  const sectionsHtml = [
    accordionHtml(SECTION_DEFINITIONS[0], `${category.nombre} · ${verifiedVersion ?? historicalVersion ?? 'Sin versión'}`, infoBody),
    accordionHtml(SECTION_DEFINITIONS[1], compatInfo.platforms || compatInfo.requirements ? 'Según fuentes · sin prueba en host' : 'Sin compatibilidad verificada', compatBody),
    accordionHtml(SECTION_DEFINITIONS[2], installMeta, installBody),
    accordionHtml(SECTION_DEFINITIONS[3], usageMeta, usageBody),
    accordionHtml(SECTION_DEFINITIONS[4], casesMeta, casesBody),
    accordionHtml(SECTION_DEFINITIONS[5], skillMeta.detail, skillBody),
    accordionHtml(SECTION_DEFINITIONS[6], secMeta, secBody),
    accordionHtml(SECTION_DEFINITIONS[7], sourcesMeta, sourcesBody),
    accordionHtml(SECTION_DEFINITIONS[8], valMeta, valBody),
    accordionHtml(SECTION_DEFINITIONS[9], `${candidateFiles.length} archivos originales`, filesBody),
  ].join('\n\n');

  const tocHtml = [
    '<nav class="toc" aria-label="Contenido de la ficha">',
    '  <p class="toc-title">Secciones de esta ficha</p>',
    '  <ol>',
    ...SECTION_DEFINITIONS.map((d) => `    <li><a href="#${d.id}">${escapeHtml(d.index)} · ${escapeHtml(d.title)}</a></li>`),
    '  </ol>',
    '</nav>',
  ].join('\n');

  const headerPills = [
    `<span class="pill pill-accent">ATDS validado: ${escapeHtml(atdsResult.validatedLevel)}</span>`,
    `<span class="pill">${escapeHtml(completenessText(atdsResult.validatedLevel))}</span>`,
    verifiedVersion ? `<span class="pill pill-accent">Versión verificada: ${escapeHtml(verifiedVersion)}</span>` : '',
    isVerifiedLicense(license) ? `<span class="pill">Licencia: ${escapeHtml(license)}</span>` : '',
    `<a class="pill-btn" href="#sec-skill">${escapeHtml(skillMeta.badge)}</a>`,
    `<span class="pill">Fuente: <code>${escapeHtml(evidenceCode)}</code></span>`,
  ]
    .filter(Boolean)
    .join('\n          ');

  const pwaToolHref = `${rootRel}index.html#/herramienta/${encodeURIComponent(tool.id)}`;

  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <meta name="description" content="${escapeHtml(description)}">
  <title>${escapeHtml(tool.name)} · Variante UX-01 · Evol Tool Atlas</title>
  <style>${EMBEDDED_CSS}</style>
</head>
<body>
  <a href="#main-content" class="skip-link">Saltar al contenido principal</a>

  <header class="site-header" role="banner">
    <p class="brand">Evol Tool Atlas · Variante HTML autónoma (UX-01)</p>
    <nav aria-label="Ruta de navegación">
      <ol class="breadcrumb">
        <li><a href="${escapeHtml(rootRel)}index.html">Inicio PWA</a></li>
        <li><a href="${linkToRoot(category.href)}">${escapeHtml(category.nombre)}</a></li>
        <li><span aria-current="page">${escapeHtml(tool.name)}</span></li>
      </ol>
    </nav>
  </header>

  <main id="main-content">
    <article class="stack">
      <section class="variant-banner" aria-labelledby="variant-h">
        <h2 id="variant-h">Variante HTML autónoma de prueba (UX-01)</h2>
        <p>Vista individual autónoma sin JavaScript generada desde las fuentes canónicas para aprobación visual. No sustituye todavía a la ficha histórica preservada en <code>02-catalogo/</code>.</p>
        <div class="pill-row">
          <a class="pill-btn" href="${escapeHtml(pwaToolHref)}">Ver ficha integrada en PWA</a>
          <a class="pill-btn" href="${linkToRoot(tool.href)}">Abrir ficha HTML histórica preservada</a>
          <a class="pill-btn" href="${linkToRoot(category.href)}">Índice de ${escapeHtml(category.nombre)}</a>
        </div>
      </section>

      <div class="surface">
        <p class="eyebrow">${escapeHtml(category.nombre)} · ${escapeHtml(tool.id)}${generalInfo.catalogId ? ` · ${escapeHtml(generalInfo.catalogId)}` : ''}</p>
        <h1>${escapeHtml(tool.name)}</h1>
        <p class="lead">${escapeHtml(description)}</p>
        <svg class="fine-line" viewBox="0 0 780 40" preserveAspectRatio="none" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg"><path d="M0 28 C120 28 130 6 250 6 S410 36 540 22 690 5 780 12" stroke="currentColor" stroke-width="1.4" fill="none" vector-effect="non-scaling-stroke"/></svg>
        <div class="pill-row">
          ${headerPills}
        </div>
      </div>

      <section class="notice-box" aria-labelledby="warnings-h">
        <h2 id="warnings-h">Advertencias de mantenimiento, compatibilidad y uso seguro</h2>
        <p>Esta variante es estrictamente documental. No incluye scripts, no accede a la red y no ejecuta ni instala ninguna herramienta ni skill.</p>
        <ul>${essentialWarnings.map((w) => `<li>${escapeHtml(w)}</li>`).join('')}</ul>
      </section>

      ${tocHtml}

      ${sectionsHtml}
    </article>
  </main>

  <footer class="site-footer" role="contentinfo">
    <p><small>Fine Line Premium · Evol Tool Atlas · Variante HTML autónoma UX-01 · ${escapeHtml(generatedDate)} · <a href="${linkToRoot('docs/atds/ATDS-v1.md')}">ATDS v1</a></small></p>
  </footer>
</body>
</html>
`;
}
