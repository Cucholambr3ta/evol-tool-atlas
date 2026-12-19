import {
  appendChildren,
  el,
  formatFactValue,
  isSafeCatalogPath,
  isSafeHttpUrl,
  isSafePreviewHtmlPath,
  withBase,
} from '../lib/dom';
import { loadToolJsonResource, loadToolTextResource, loadUxPreviewManifest, OfflineUnavailableError } from '../lib/data';
import { renderBreadcrumbs } from '../components/breadcrumbs';
import { renderToolKnowledgeSection } from './knowledge';
import { isFavorite, toggleFavorite } from '../lib/favorites';
import { createFineLineIcon } from '../lib/icons';
import { buildHashUrl } from '../lib/router';
import { evidenceGroupLabel } from '../components/cards';
import {
  ARTIFACT_STATUS_LABELS,
  ATDS_LEVEL_LABELS,
  EVIDENCE_RESULT_LABELS,
  INTEGRITY_LABELS,
  REASON_LABELS,
  RESOURCE_LABELS,
  SCOPE_LABELS,
  SOURCE_KIND_LABELS,
  evidenceStatusLabel,
  formatIsoDate,
  isVerifiedLicense,
  plural,
  resourceStateLabel,
  skillStatusSummary,
  useCaseStateLabel,
} from '../lib/labels';
import {
  parseFrontmatter,
  parseMarkdownBlocks,
  renderMarkdownBlocksToDom,
  splitGuideSections,
} from '../lib/markdown-dom';
import {
  SECTION_DEFINITIONS,
  extractCompatibilityFacts,
  extractGeneralDocInfo,
  extractHistoricalEntries,
  extractSecurityAndLimits,
  extractSourceRecords,
  normalizeEvidenceDocumentExtras,
  normalizeUseCasesDocument,
  type EnrichedUseCase,
  type EvidenceDocumentExtras,
  type SectionDefinition,
} from '../../scripts/lib/doc-presentation.mjs';
import type { AtdsEvidenceRecord, AtdsLevel, AtdsSummary, ToolDetail } from '../types/catalog';

interface AccordionSlot {
  def: SectionDefinition;
  details: HTMLDetailsElement;
  summary: HTMLElement;
  meta: HTMLElement;
  body: HTMLElement;
}

function completenessSummaryFor(atds: AtdsSummary): { label: string; accent: boolean } {
  const lvl: AtdsLevel = atds.validatedLevel;
  if (lvl === 'NONE') return { label: 'Documentación incompleta · sin nivel ATDS', accent: false };
  if (lvl === 'L1') return { label: 'Documentación parcial · guía pendiente', accent: false };
  if (lvl === 'L2') return { label: 'Guía documentada · aplicación L3 pendiente', accent: false };
  if (lvl === 'L3') return { label: 'Sin evidencia experimental acreditada (L4)', accent: false };
  return { label: 'Con evidencia experimental acreditada (L4)', accent: true };
}

async function copyTextSafely(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below for restricted clipboard permissions
    }
  }
  if (typeof document === 'undefined') return false;
  const area = document.createElement('textarea');
  area.value = text;
  area.className = 'sr-only';
  area.setAttribute('readonly', '');
  document.body.appendChild(area);
  area.select();
  let ok = false;
  try {
    ok = typeof document.execCommand === 'function' ? document.execCommand('copy') : false;
  } catch {
    ok = false;
  } finally {
    area.remove();
  }
  return ok;
}

function renderResourceFetchFailure(err: unknown, relPath: string, onRetry: () => void): HTMLElement {
  const isOffline = err instanceof OfflineUnavailableError;
  const box = el(
    'div',
    { className: 'notice-box', attrs: { role: 'status' } },
    createFineLineIcon(isOffline ? 'offline' : 'warning'),
    el(
      'div',
      null,
      el('p', {
        text: isOffline
          ? `Este recurso (${relPath}) no está guardado todavía en la caché sin conexión.`
          : err instanceof Error
            ? err.message
            : `No se pudo cargar ${relPath}.`,
      }),
      el(
        'div',
        { className: 'pill-row detail-inline-actions' },
        isOffline ? el('a', { className: 'btn btn-sm', attrs: { href: '#/offline' }, text: 'Centro offline' }) : null,
        el(
          'button',
          {
            className: 'btn btn-sm',
            attrs: { type: 'button' },
            on: { click: onRetry },
          },
          'Reintentar carga',
        ),
      ),
    ),
  );
  return box;
}

export function renderToolDetailView(
  tool: ToolDetail,
  onFavoriteChange: () => void,
): HTMLElement {
  const container = el('div', { className: 'detail-stack' });
  const statusLabel = evidenceStatusLabel(tool.evidenceStatus);
  const catHash = buildHashUrl(`/categoria/${encodeURIComponent(tool.categorySlug)}`);

  const metaObj = tool.rawMetadata;
  const generalInfo = extractGeneralDocInfo(metaObj);
  const compatInfo = extractCompatibilityFacts(metaObj);
  const securityInfo = extractSecurityAndLimits(metaObj, tool.warnings, tool.conditions);
  const sourceRecords = extractSourceRecords(metaObj);
  const historicalEntries = extractHistoricalEntries(metaObj);

  const guideRes = tool.atds.resources.find((r) => r.kind === 'guide');
  const skillRes = tool.atds.resources.find((r) => r.kind === 'skill');
  const casesRes = tool.atds.resources.find((r) => r.kind === 'cases');
  const evidenceRes = tool.atds.resources.find((r) => r.kind === 'evidence');

  const skillSummary = skillStatusSummary(skillRes);
  const completeness = completenessSummaryFor(tool.atds);

  const toolDir = tool.htmlHref.slice(0, Math.max(0, tool.htmlHref.lastIndexOf('/')));
  const guideHref = guideRes?.href && isSafeCatalogPath(guideRes.href) ? guideRes.href : null;
  const skillHref = skillRes?.href && isSafeCatalogPath(skillRes.href) ? skillRes.href : null;
  const casesHref = casesRes?.href && isSafeCatalogPath(casesRes.href) ? casesRes.href : null;
  const evidenceHref = evidenceRes?.href && isSafeCatalogPath(evidenceRes.href) ? evidenceRes.href : null;

  // Map all 10 collapsible slots so cross-links ("open section X") work deterministically
  const slots = new Map<SectionDefinition['key'], AccordionSlot>();
  const statusCounterEl = el('span', { className: 'detail-controls-status', attrs: { 'data-accordion-status': '' } });

  const updateAccordionStatus = () => {
    const total = slots.size;
    let openCount = 0;
    for (const slot of slots.values()) {
      if (slot.details.open) openCount++;
    }
    statusCounterEl.textContent = `${total} secciones · ${openCount} ${plural(openCount, 'abierta', 'abiertas')} · ${total - openCount} ${plural(total - openCount, 'plegada', 'plegadas')}`;
  };

  const openAndFocusSection = (key: SectionDefinition['key']) => {
    const slot = slots.get(key);
    if (!slot) return;
    slot.details.open = true;
    updateAccordionStatus();
    slot.summary.focus();
    if (typeof slot.details.scrollIntoView === 'function') {
      slot.details.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const setAllSections = (open: boolean) => {
    for (const slot of slots.values()) {
      slot.details.open = open;
    }
    updateAccordionStatus();
  };

  // Favorites button
  let favActive = isFavorite(tool.id);
  const favLabel = el('span', {
    text: favActive ? 'Guardada en favoritos' : 'Añadir a favoritos',
  });
  const favBtn = el(
    'button',
    {
      className: 'btn',
      attrs: {
        type: 'button',
        'aria-pressed': String(favActive),
      },
      on: {
        click: () => {
          favActive = toggleFavorite({
            id: tool.id,
            name: tool.name,
            categorySlug: tool.categorySlug,
            categoryName: tool.categoryName,
          });
          favBtn.setAttribute('aria-pressed', String(favActive));
          favLabel.textContent = favActive ? 'Guardada en favoritos' : 'Añadir a favoritos';
          onFavoriteChange();
        },
      },
    },
    createFineLineIcon('favorite'),
    favLabel,
  );

  // 1. Compact header
  const eyebrowText = [
    `Categoría ${String(tool.categoryNumber).padStart(2, '0')}`,
    tool.categoryName,
    tool.id,
    generalInfo.catalogId,
  ]
    .filter(Boolean)
    .join(' · ');

  const headerPills = el(
    'div',
    { className: 'pill-row detail-header-pills' },
    el('span', {
      className: tool.atds.validatedLevel === 'NONE' ? 'pill pill-muted' : 'pill pill-accent',
      text: `ATDS validado: ${tool.atds.validatedLevel}`,
      attrs: { title: ATDS_LEVEL_LABELS[tool.atds.validatedLevel] },
    }),
    el('span', {
      className: completeness.accent ? 'pill pill-accent' : 'pill pill-muted',
      text: completeness.label,
    }),
    tool.referenceVersion
      ? el('span', { className: 'pill pill-accent', text: `Versión verificada: ${tool.referenceVersion}` })
      : null,
    isVerifiedLicense(tool.license)
      ? el('span', { className: 'pill', text: `Licencia: ${tool.license}` })
      : null,
    el(
      'button',
      {
        className: `pill ${skillSummary.accent ? 'pill-accent' : 'pill-muted'} pill-btn`,
        attrs: { type: 'button', 'data-jump-section': 'sec-skill', title: skillSummary.label },
        on: { click: () => openAndFocusSection('skill') },
      },
      skillSummary.shortBadge,
    ),
    el('span', {
      className: tool.evidenceGroup === 'verificada' ? 'pill pill-accent' : 'pill',
      text: evidenceGroupLabel(tool.evidenceGroup),
    }),
    el('span', {
      className: 'pill pill-muted',
      text: statusLabel.label,
      attrs: { title: `Código: ${tool.evidenceStatus}` },
    }),
    tool.sourceCheckedOn
      ? el('span', { className: 'pill', text: `Contraste de fuente: ${formatIsoDate(tool.sourceCheckedOn)}` })
      : null,
    tool.historicalFlag && tool.evidenceGroup !== 'historica'
      ? el('span', { className: 'pill', text: 'Referencia histórica' })
      : null,
  );

  const header = el(
    'header',
    { className: 'surface-window detail-compact-header' },
    renderBreadcrumbs([
      { label: 'Inicio', href: '#/' },
      { label: 'Categorías', href: '#/categorias' },
      { label: tool.categoryName, href: catHash },
      { label: tool.name },
    ]),
    el(
      'div',
      { className: 'detail-header' },
      el(
        'div',
        { className: 'detail-heading-wrap' },
        el('span', { className: 'kpi-label', text: eyebrowText }),
        el('h1', { className: 'detail-title', text: tool.name }),
        el('p', {
          className: 'detail-lead',
          text:
            tool.description ||
            'El registro de origen no incluye una descripción breve para esta herramienta. Consulta los metadatos y referencias más abajo.',
        }),
      ),
      el(
        'div',
        { className: 'pill-row detail-header-actions' },
        el(
          'a',
          { className: 'btn', attrs: { href: catHash } },
          createFineLineIcon('prev'),
          `Volver a ${tool.categoryName}`,
        ),
        favBtn,
      ),
    ),
    headerPills,
  );

  // 2. Always-visible essential security warnings
  const essentialItems = securityInfo.warnings.slice(0, 3);
  if (essentialItems.length === 0 && securityInfo.condiciones.length > 0) {
    essentialItems.push(...securityInfo.condiciones.slice(0, 2).map((c) => `Condición previa: ${c}`));
  }
  if (essentialItems.length === 0) {
    essentialItems.push(
      'Sin instalación ni validación funcional demostrada. Verificar licencia, dependencias y seguridad en entorno aislado antes de cualquier uso.',
    );
  }
  const extraSecurityTotal =
    securityInfo.warnings.length + securityInfo.limites.length + securityInfo.condiciones.length + securityInfo.pendientes.length;

  const warningBox = el(
    'section',
    { className: 'notice-box', attrs: { 'aria-label': 'Advertencias de mantenimiento y compatibilidad' } },
    createFineLineIcon('warning'),
    el(
      'div',
      null,
      el('h2', { text: 'Advertencias de mantenimiento, compatibilidad y uso seguro' }),
      el('p', {
        text: 'Esta ficha es estrictamente documental. La aplicación no descarga, instala ni ejecuta ninguna herramienta del catálogo ni concede permisos de ejecución a agentes.',
      }),
      el('ul', { className: 'warning-list' }, ...essentialItems.map((item) => el('li', { text: item }))),
      extraSecurityTotal > essentialItems.length
        ? el(
            'div',
            { className: 'detail-inline-actions' },
            el(
              'button',
              {
                className: 'btn btn-sm',
                attrs: { type: 'button' },
                on: { click: () => openAndFocusSection('security') },
              },
              `Ver seguridad y limitaciones completas (${extraSecurityTotal})`,
            ),
          )
        : null,
    ),
  );

  // 3. Accordion expand/collapse controls
  const controlsBar = el(
    'div',
    { className: 'detail-controls-bar', attrs: { role: 'region', 'aria-label': 'Controles de secciones de la ficha' } },
    statusCounterEl,
    el(
      'div',
      { className: 'pill-row' },
      el(
        'button',
        {
          className: 'btn btn-sm',
          attrs: { type: 'button', 'data-action': 'expand-all' },
          on: { click: () => setAllSections(true) },
        },
        'Expandir todas',
      ),
      el(
        'button',
        {
          className: 'btn btn-sm',
          attrs: { type: 'button', 'data-action': 'collapse-all' },
          on: { click: () => setAllSections(false) },
        },
        'Plegar todas',
      ),
    ),
  );

  // Create the 10 standardized collapsible sections
  const makeAccordion = (def: SectionDefinition, initialMeta: string): AccordionSlot => {
    const metaEl = el('span', {
      className: 'detail-accordion-meta',
      text: initialMeta,
      attrs: { 'data-section-meta': def.key },
    });
    const summaryEl = el(
      'summary',
      { className: 'detail-accordion-summary' },
      el(
        'span',
        { className: 'detail-accordion-heading' },
        el('span', { className: 'detail-accordion-index mono', text: def.index }),
        el('span', { className: 'detail-accordion-title', text: def.title }),
      ),
      metaEl,
    );
    const bodyEl = el('div', { className: 'detail-accordion-body' });
    const detailsEl = el(
      'details',
      {
        id: def.id,
        className: 'surface-window detail-accordion',
        attrs: {
          'data-ux-section': def.key,
          ...(def.defaultOpen ? { open: true } : {}),
        },
        on: { toggle: () => updateAccordionStatus() },
      },
      summaryEl,
      bodyEl,
    );
    const slot: AccordionSlot = { def, details: detailsEl, summary: summaryEl, meta: metaEl, body: bodyEl };
    slots.set(def.key, slot);
    return slot;
  };

  // --- Section 01: Información general ---
  const infoMeta = [
    tool.categoryName,
    tool.referenceVersion ? `v${tool.referenceVersion}` : tool.historicalVersion ? `Histórica ${tool.historicalVersion}` : 'Sin versión confirmada',
  ].join(' · ');
  const infoSlot = makeAccordion(SECTION_DEFINITIONS[0]!, infoMeta);
  const sourceValueNode = isSafeHttpUrl(tool.sourceUrl)
    ? el(
        'a',
        { attrs: { href: tool.sourceUrl, target: '_blank', rel: 'noopener noreferrer' } },
        tool.sourceUrl,
      )
    : el('span', {
        text: 'Referencia externa no disponible o retirada por política editorial; requiere verificación manual.',
      });

  appendChildren(infoSlot.body, [
    el('h2', { text: 'Descripción documental' }),
    el('p', {
      text:
        tool.description ||
        'El registro de origen no incluye una descripción extensa para esta herramienta. Consulta las referencias y metadatos conservados más abajo.',
    }),
    generalInfo.problemSolved
      ? el('p', null, el('strong', { text: 'Problema que resuelve: ' }), generalInfo.problemSolved)
      : null,
    generalInfo.mainFunctions
      ? el('p', null, el('strong', { text: 'Funciones principales: ' }), generalInfo.mainFunctions)
      : null,
    generalInfo.intendedUse
      ? el('p', null, el('strong', { text: 'Uso previsto: ' }), generalInfo.intendedUse)
      : null,
    tool.useCaseEvol
      ? el(
          'p',
          { attrs: { 'data-editorial-context': 'integration-example' } },
          el('strong', { text: 'Uso documentado para EVOL (contexto editorial): ' }),
          tool.useCaseEvol,
        )
      : null,
    tool.editorialNote ? el('p', { className: 'section-subtitle', text: `Nota de procedencia: ${tool.editorialNote}` }) : null,
    el(
      'dl',
      { className: 'facts-grid' },
      el('div', { className: 'fact-item' }, el('dt', { text: 'Nombre' }), el('dd', { text: tool.name })),
      el(
        'div',
        { className: 'fact-item' },
        el('dt', { text: 'Categoría' }),
        el('dd', null, el('a', { attrs: { href: catHash }, text: tool.categoryName })),
      ),
      generalInfo.toolType
        ? el('div', { className: 'fact-item' }, el('dt', { text: 'Tipo técnico' }), el('dd', { text: generalInfo.toolType }))
        : null,
      el('div', { className: 'fact-item' }, el('dt', { text: 'Fuente / proyecto principal' }), el('dd', null, sourceValueNode)),
      el(
        'div',
        { className: 'fact-item' },
        el('dt', { text: 'Versión de referencia confirmada' }),
        el('dd', { text: tool.referenceVersion ?? 'No confirmada individualmente' }),
      ),
      el(
        'div',
        { className: 'fact-item' },
        el('dt', { text: 'Versión histórica del registro' }),
        el('dd', { text: tool.historicalVersion ?? 'No consignada' }),
      ),
      el(
        'div',
        { className: 'fact-item' },
        el('dt', { text: 'Estado documental' }),
        el(
          'dd',
          null,
          `${statusLabel.label} · ${SOURCE_KIND_LABELS[statusLabel.kind]}`,
          el('br'),
          el('span', {
            className: 'mono section-subtitle',
            text: tool.evidenceDetail ? `${tool.evidenceStatus} (${tool.evidenceDetail})` : tool.evidenceStatus,
          }),
        ),
      ),
      el(
        'div',
        { className: 'fact-item' },
        el('dt', { text: 'Estado operativo EVOL' }),
        el('dd', { text: tool.operationalStatus ?? 'Solo ficha documental' }),
      ),
      el(
        'div',
        { className: 'fact-item' },
        el('dt', { text: 'Mantenimiento' }),
        el('dd', { text: tool.maintenanceStatus ?? 'No determinado' }),
      ),
      el(
        'div',
        { className: 'fact-item' },
        el('dt', { text: 'Licencia registrada' }),
        el('dd', { text: tool.license ?? 'Por verificar' }),
      ),
      el(
        'div',
        { className: 'fact-item' },
        el('dt', { text: 'Fechas de verificación / revisión' }),
        el('dd', { text: [tool.verificationDate, tool.reviewDate].filter(Boolean).join(' · ') || 'No registradas' }),
      ),
    ),
  ]);

  // --- Section 02: Compatibilidad y requisitos ---
  const hasCompatData = Boolean(compatInfo.platforms || compatInfo.dependencies || compatInfo.requirements);
  const compatSlot = makeAccordion(
    SECTION_DEFINITIONS[1]!,
    hasCompatData ? 'Declarada según fuentes · no comprobada en host' : 'Sin compatibilidad verificada en fuentes',
  );
  compatSlot.body.append(
    el(
      'dl',
      { className: 'facts-grid' },
      el(
        'div',
        { className: 'fact-item' },
        el('dt', { text: 'Plataformas o sistemas mencionados' }),
        el('dd', { text: compatInfo.platforms ?? 'No disponible o no verificado en fuentes registradas' }),
      ),
      el(
        'div',
        { className: 'fact-item' },
        el('dt', { text: 'Dependencias conocidas' }),
        el('dd', { text: compatInfo.dependencies ?? 'No especificadas o pendientes de verificación' }),
      ),
      el(
        'div',
        { className: 'fact-item' },
        el('dt', { text: 'Requisitos conocidos' }),
        el('dd', { text: compatInfo.requirements ?? 'No especificados o pendientes de verificación' }),
      ),
      compatInfo.formats
        ? el('div', { className: 'fact-item' }, el('dt', { text: 'Formatos / interfaz' }), el('dd', { text: compatInfo.formats }))
        : null,
      compatInfo.frameworks.length > 0
        ? el(
            'div',
            { className: 'fact-item' },
            el('dt', { text: 'Marcos de análisis registrados' }),
            el('dd', { text: compatInfo.frameworks.join(' · ') }),
          )
        : null,
      el(
        'div',
        { className: 'fact-item' },
        el('dt', { text: 'Instalación comprobada en host' }),
        el('dd', { text: formatFactValue(tool.cachyosInstalled) }),
      ),
      el(
        'div',
        { className: 'fact-item' },
        el('dt', { text: 'Prueba funcional comprobada en host' }),
        el('dd', { text: formatFactValue(tool.cachyosTested) }),
      ),
    ),
    el('p', {
      className: 'section-subtitle',
      text: 'Compatibilidad documental: reproduce lo consignado en las fuentes registradas sin certificar soporte ni ejecución real en un entorno concreto.',
    }),
  );

  // --- Section 03 & 04: Instalación y configuración / Manual de utilización (desde GUIA.md real) ---
  const installSlot = makeAccordion(
    SECTION_DEFINITIONS[2]!,
    guideHref ? (guideRes?.valid ? 'Guía disponible · cargando…' : 'Guía con hallazgos · cargando…') : 'Sin guía técnica (documentación pendiente)',
  );
  const usageSlot = makeAccordion(
    SECTION_DEFINITIONS[3]!,
    guideHref ? (guideRes?.valid ? 'Manual disponible · cargando…' : 'Manual con hallazgos · cargando…') : 'Sin manual técnico (documentación pendiente)',
  );

  const renderMissingGuide = () => {
    installSlot.body.replaceChildren(
      el('p', {
        className: 'section-subtitle',
        text: 'Documentación pendiente: esta ficha histórica no dispone de archivo GUIA.md con procedimientos de instalación o configuración verificados.',
      }),
    );
    usageSlot.body.replaceChildren(
      el('p', {
        className: 'section-subtitle',
        text: 'Documentación pendiente: esta ficha histórica no dispone de archivo GUIA.md con manual de utilización.',
      }),
    );
  };

  const loadAndRenderGuide = async () => {
    if (!guideHref) {
      renderMissingGuide();
      return;
    }
    installSlot.body.replaceChildren(el('p', { className: 'section-subtitle', text: 'Cargando secciones de instalación desde GUIA.md…' }));
    usageSlot.body.replaceChildren(el('p', { className: 'section-subtitle', text: 'Cargando manual desde GUIA.md…' }));
    try {
      const rawGuide = await loadToolTextResource(guideHref);
      if (!container.isConnected) return;
      const split = splitGuideSections(rawGuide);

      const createGuideWarningNodes = (): HTMLElement[] =>
        guideRes?.valid
          ? []
          : [
              el(
                'div',
                { className: 'notice-box' },
                createFineLineIcon('warning'),
                el(
                  'div',
                  null,
                  el('p', {
                    text: 'Esta guía está presente pero no supera todos los controles estructurales de ATDS L2. Consulta el detalle en Validación y evidencias técnicas.',
                  }),
                  el(
                    'button',
                    {
                      className: 'btn btn-sm',
                      attrs: { type: 'button' },
                      on: { click: () => openAndFocusSection('validation') },
                    },
                    'Ver hallazgos ATDS',
                  ),
                ),
              ),
            ];

      const createGuideToolbar = (): HTMLElement =>
        el(
          'div',
          { className: 'pill-row detail-inline-actions' },
          el(
            'a',
            {
              className: 'btn btn-sm',
              attrs: {
                href: withBase(guideHref),
                target: '_blank',
                rel: 'noopener noreferrer',
                'data-action': 'view-raw-guide',
              },
            },
            createFineLineIcon('docOpen'),
            'Ver original (UTF-8)',
          ),
          el(
            'a',
            {
              className: 'btn btn-sm',
              attrs: {
                href: withBase(guideHref),
                download: `${tool.id}-GUIA.md`,
                'data-action': 'download-guide',
              },
            },
            createFineLineIcon('download'),
            'Descargar GUIA.md',
          ),
        );

      if (split.mode === 'split') {
        installSlot.meta.textContent = `${split.installSections.length} ${plural(split.installSections.length, 'sección', 'secciones')} · GUIA.md`;
        usageSlot.meta.textContent = `${split.usageSections.length} ${plural(split.usageSections.length, 'sección', 'secciones')} · GUIA.md`;

        installSlot.body.replaceChildren(
          ...createGuideWarningNodes(),
          el('p', {
            className: 'section-subtitle',
            text: 'Documentación estática procedente de GUIA.md. El Atlas no ejecuta instalaciones.',
          }),
          renderMarkdownBlocksToDom(parseMarkdownBlocks(split.installMarkdown, { toolDir }), { headingOffset: 1 }),
          createGuideToolbar(),
        );
        usageSlot.body.replaceChildren(
          ...createGuideWarningNodes(),
          renderMarkdownBlocksToDom(parseMarkdownBlocks(split.usageMarkdown, { toolDir }), { headingOffset: 1 }),
          createGuideToolbar(),
        );
      } else {
        installSlot.meta.textContent = 'Guía íntegra sin separación · ver sección 04';
        usageSlot.meta.textContent = `Documento completo · ${split.lineCount} líneas`;

        installSlot.body.replaceChildren(
          ...createGuideWarningNodes(),
          el('p', {
            className: 'section-subtitle',
            text: 'La estructura de esta guía histórica no separa bloques independientes de instalación y utilización. El documento completo se muestra íntegro en la sección 04 sin recortes.',
          }),
          el(
            'div',
            { className: 'pill-row detail-inline-actions' },
            el(
              'button',
              {
                className: 'btn btn-sm',
                attrs: { type: 'button' },
                on: { click: () => openAndFocusSection('usage') },
              },
              'Abrir manual íntegro (04)',
            ),
            el(
              'a',
              {
                className: 'btn btn-sm',
                attrs: {
                  href: withBase(guideHref),
                  target: '_blank',
                  rel: 'noopener noreferrer',
                  'data-action': 'view-raw-guide',
                },
              },
              createFineLineIcon('docOpen'),
              'Ver original (UTF-8)',
            ),
            el(
              'a',
              {
                className: 'btn btn-sm',
                attrs: {
                  href: withBase(guideHref),
                  download: `${tool.id}-GUIA.md`,
                  'data-action': 'download-guide',
                },
              },
              createFineLineIcon('download'),
              'Descargar GUIA.md',
            ),
          ),
        );

        usageSlot.body.replaceChildren(
          ...createGuideWarningNodes(),
          el('p', {
            className: 'section-subtitle',
            text: 'Documento GUIA.md mostrado íntegro sin perder secciones ni inventar estructura adicional.',
          }),
          renderMarkdownBlocksToDom(parseMarkdownBlocks(split.fullMarkdown, { toolDir }), { headingOffset: 1 }),
          createGuideToolbar(),
        );
      }
    } catch (err) {
      if (!container.isConnected) return;
      installSlot.meta.textContent = 'Error o sin caché sin conexión';
      usageSlot.meta.textContent = 'Error o sin caché sin conexión';
      installSlot.body.replaceChildren(renderResourceFetchFailure(err, guideHref, () => void loadAndRenderGuide()));
      usageSlot.body.replaceChildren(renderResourceFetchFailure(err, guideHref, () => void loadAndRenderGuide()));
    }
  };

  // --- Section 05: Casos de uso ---
  const casesMeta = tool.useCases.length > 0
    ? `${tool.useCases.length} ${plural(tool.useCases.length, 'caso registrado', 'casos registrados')} · no ejecutados`
    : casesRes?.present
      ? 'Archivo presente · sin casos en índice'
      : 'Sin casos de uso registrados';
  const casesSlot = makeAccordion(SECTION_DEFINITIONS[4]!, casesMeta);

  const renderUseCaseCard = (uc: EnrichedUseCase): HTMLElement => {
    const safeCaseRefs = uc.referencias.filter((url) => isSafeHttpUrl(url));
    return el(
      'article',
      { className: 'case-card', attrs: { 'data-case-id': uc.id } },
      el(
        'header',
        { className: 'case-card-head' },
        el('strong', { text: `${uc.id || 'CU'} · ${uc.titulo}` }),
        el('span', {
          className: 'pill pill-muted',
          text: useCaseStateLabel(uc.estado),
          attrs: uc.estado ? { title: `Estado registrado: ${uc.estado}` } : {},
        }),
      ),
      uc.escenario ? el('p', null, el('strong', { text: 'Escenario: ' }), uc.escenario) : null,
      uc.objetivo ? el('p', null, el('strong', { text: 'Objetivo: ' }), uc.objetivo) : null,
      uc.prerequisitos.length > 0
        ? el(
            'div',
            { className: 'case-subblock' },
            el('strong', { text: 'Prerrequisitos' }),
            el('ul', { className: 'ref-list' }, ...uc.prerequisitos.map((item) => el('li', { text: item }))),
          )
        : null,
      uc.pasos.length > 0
        ? el(
            'div',
            { className: 'case-subblock' },
            el('strong', { text: 'Pasos documentados' }),
            el('ol', { className: 'ref-list' }, ...uc.pasos.map((step) => el('li', { text: step }))),
          )
        : null,
      uc.resultadoEsperado
        ? el('p', null, el('strong', { text: 'Resultado esperado: ' }), uc.resultadoEsperado)
        : null,
      uc.interpretacion ? el('p', null, el('strong', { text: 'Interpretación: ' }), uc.interpretacion) : null,
      uc.limitesYAdvertencias.length > 0
        ? el(
            'ul',
            { className: 'warning-list' },
            ...uc.limitesYAdvertencias.map((w) => el('li', { text: `Límite / advertencia: ${w}` })),
          )
        : null,
      uc.evidenciaRequerida.length > 0
        ? el(
            'div',
            { className: 'case-subblock' },
            el('strong', { text: 'Evidencia requerida para acreditación' }),
            el('ul', { className: 'ref-list' }, ...uc.evidenciaRequerida.map((ev) => el('li', { text: ev }))),
          )
        : null,
      uc.riesgo ? el('p', { className: 'section-subtitle', text: `Riesgo: ${uc.riesgo}` }) : null,
      safeCaseRefs.length > 0
        ? el(
            'div',
            { className: 'pill-row' },
            ...safeCaseRefs.map((url, idx) =>
              el('a', {
                className: 'btn btn-sm',
                attrs: { href: url, target: '_blank', rel: 'noopener noreferrer' },
                text: `Referencia ${idx + 1}`,
              }),
            ),
          )
        : null,
    );
  };

  const renderInitialUseCases = () => {
    if (tool.useCases.length === 0) {
      casesSlot.body.replaceChildren(
        el('p', {
          className: 'section-subtitle',
          text: casesHref
            ? 'El archivo casos-uso.json existe pero no contiene casos estructurados.'
            : 'Documentación pendiente: esta ficha no dispone de archivo casos-uso.json.',
        }),
      );
      return;
    }
    casesSlot.body.replaceChildren(
      el('h2', { text: `Casos de uso propuestos (${tool.useCases.length})` }),
      el('p', {
        className: 'section-subtitle',
        text: 'El Atlas no ejecuta estos casos. Un caso solo cuenta como ejecutado cuando su ficha lo registra con evidencia.',
      }),
      el(
        'div',
        { className: 'cases-list' },
        ...tool.useCases.map((uc) =>
          renderUseCaseCard({
            id: uc.id,
            titulo: uc.titulo,
            escenario: null,
            objetivo: uc.objetivo,
            prerequisitos: [],
            pasos: [],
            resultadoEsperado: null,
            interpretacion: null,
            limitesYAdvertencias: [],
            referencias: [],
            evidenciaRequerida: uc.evidenciaRequerida,
            riesgo: uc.riesgo,
            estado: uc.estado,
          }),
        ),
      ),
    );
  };
  renderInitialUseCases();

  const loadAndEnrichCases = async () => {
    if (!casesHref) return;
    try {
      const rawJson = await loadToolJsonResource(casesHref);
      if (!container.isConnected) return;
      const doc = normalizeUseCasesDocument(rawJson);
      if (doc.casos.length === 0) return;
      casesSlot.meta.textContent = `${doc.casos.length} ${plural(doc.casos.length, 'caso registrado', 'casos registrados')} · sin ejecución en Atlas`;
      const casesChildren: HTMLElement[] = [
        el('h2', { text: `Casos de uso propuestos (${doc.casos.length})` }),
      ];
      if (doc.nota) {
        casesChildren.push(
          el('p', {
            className: 'section-subtitle',
            text: `${doc.nota}${doc.fechaActualizacion ? ` (${formatIsoDate(doc.fechaActualizacion)})` : ''}`,
          }),
        );
      }
      casesChildren.push(
        el('p', {
          className: 'section-subtitle',
          text: 'El Atlas no ejecuta estos casos. Un caso solo cuenta como ejecutado cuando su ficha lo registra con evidencia.',
        }),
        el('div', { className: 'cases-list' }, ...doc.casos.map(renderUseCaseCard)),
      );
      casesSlot.body.replaceChildren(...casesChildren);
    } catch {
      // Keep the reliable shard summary silently if extended JSON cannot load offline
    }
  };

  // --- Section 06: Skill para agentes de IA ---
  const skillSlot = makeAccordion(SECTION_DEFINITIONS[5]!, skillSummary.label);
  const skillContentHost = el('div', { className: 'skill-rendered-host' });
  const copyFeedbackEl = el('span', {
    className: 'section-subtitle skill-copy-feedback',
    attrs: { role: 'status', 'aria-live': 'polite', 'data-skill-copy-feedback': '' },
  });

  const skillGuardrail = el(
    'div',
    { className: 'notice-box' },
    createFineLineIcon('warning'),
    el(
      'div',
      null,
      el('strong', { text: 'Recurso estrictamente documental para agentes de IA.' }),
      el('p', {
        text: 'Una skill no concede permisos de ejecución ni habilita runners, agentes ejecutores o servidores MCP en Evol Tool Atlas.',
      }),
    ),
  );

  const skillStatusBanner = el(
    'div',
    { className: 'skill-status-banner', attrs: { 'data-skill-state': skillSummary.state } },
    el(
      'div',
      { className: 'pill-row' },
      el('span', { className: skillSummary.accent ? 'pill pill-accent' : 'pill pill-muted', text: skillSummary.label }),
      el('span', {
        className: 'pill pill-muted',
        text: resourceStateLabel(Boolean(skillRes?.present), Boolean(skillRes?.valid), skillRes?.check ?? 'BLOCKED'),
      }),
    ),
    skillSummary.state === 'failed'
      ? el('p', {
          text: 'Atención: este archivo SKILL.md está presente en el catálogo, pero NO supera los controles de validación ATDS actuales (ver hallazgos en sección 09).',
        })
      : skillSummary.state === 'not-evaluated'
        ? el('p', {
            text: 'Este archivo SKILL.md existe, pero aún no está evaluado en ATDS L3 porque la documentación previa (L2) presenta hallazgos bloqueantes.',
          })
        : skillSummary.state === 'absent-optional'
          ? el('p', {
              text: 'Esta herramienta no incluye archivo SKILL.md. En ATDS L3 este recurso es opcional cuando los casos de uso superan los controles.',
            })
          : skillSummary.state === 'absent'
            ? el('p', {
                text: 'No existe un archivo SKILL.md registrado para esta herramienta (documentación de skill pendiente o ficha histórica sin skill).',
              })
            : el('p', {
                text: 'Esta skill documental supera los controles estructurales ATDS L3 registrados al compilar el catálogo.',
              }),
    el(
      'button',
      {
        className: 'btn btn-sm',
        attrs: { type: 'button' },
        on: { click: () => openAndFocusSection('validation') },
      },
      'Ver validación ATDS completa',
    ),
  );

  let rawSkillTextCache: string | null = null;
  let skillLoadPromise: Promise<string> | null = null;

  const ensureSkillLoaded = async (): Promise<void> => {
    if (!skillHref) return;
    skillContentHost.replaceChildren(el('p', { className: 'section-subtitle', text: 'Cargando SKILL.md original…' }));
    try {
      if (!skillLoadPromise) skillLoadPromise = loadToolTextResource(skillHref);
      const rawSkill = await skillLoadPromise;
      rawSkillTextCache = rawSkill;
      if (!container.isConnected) return;

      const fm = parseFrontmatter(rawSkill);
      const frontmatterCard = fm.hasFrontmatter && fm.frontmatter.length > 0
        ? el(
            'dl',
            { className: 'facts-grid skill-frontmatter', attrs: { 'aria-label': 'Metadatos frontmatter de la skill' } },
            ...fm.frontmatter.map((entry) =>
              el('div', { className: 'fact-item' }, el('dt', { text: entry.key }), el('dd', { text: entry.value })),
            ),
          )
        : null;

      const rawPreDisclosure = el(
        'details',
        { className: 'sub-disclosure' },
        el('summary', { text: 'Inspeccionar texto crudo original de SKILL.md (incluye frontmatter YAML)' }),
        el('pre', { className: 'raw-pre mono', attrs: { 'data-skill-raw-pre': '' }, text: rawSkill }),
      );

      const skillNodes: HTMLElement[] = [];
      if (frontmatterCard) skillNodes.push(frontmatterCard);
      skillNodes.push(renderMarkdownBlocksToDom(parseMarkdownBlocks(fm.body, { toolDir }), { headingOffset: 1 }), rawPreDisclosure);
      skillContentHost.replaceChildren(...skillNodes);
    } catch (err) {
      skillLoadPromise = null;
      if (!container.isConnected) return;
      skillSlot.meta.textContent = `${skillSummary.label} · error o sin caché`;
      skillContentHost.replaceChildren(renderResourceFetchFailure(err, skillHref, () => void ensureSkillLoaded()));
    }
  };

  if (skillHref) {
    const copyBtn = el(
      'button',
      {
        className: 'btn btn-primary btn-sm',
        attrs: { type: 'button', 'data-action': 'copy-skill' },
        on: {
          click: async () => {
            try {
              const raw = rawSkillTextCache ?? (await (skillLoadPromise ??= loadToolTextResource(skillHref)));
              rawSkillTextCache = raw;
              const ok = await copyTextSafely(raw);
              copyFeedbackEl.textContent = ok
                ? `Copiado SKILL.md original íntegro con frontmatter (${raw.length} caracteres).`
                : 'No se pudo acceder al portapapeles automático; usa «Inspeccionar texto crudo» o «Descargar SKILL.md».';
            } catch {
              copyFeedbackEl.textContent = 'No se pudo recuperar el texto original de SKILL.md sin conexión.';
            }
          },
        },
      },
      'Copiar SKILL.md original',
    );
    const downloadLink = el(
      'a',
      {
        className: 'btn btn-sm',
        attrs: {
          href: withBase(skillHref),
          download: `${tool.id}-SKILL.md`,
          'data-action': 'download-skill',
        },
      },
      createFineLineIcon('download'),
      'Descargar SKILL.md',
    );
    const openRawLink = el(
      'a',
      {
        className: 'btn btn-sm',
        attrs: {
          href: withBase(skillHref),
          target: '_blank',
          rel: 'noopener noreferrer',
          'data-action': 'view-raw-skill',
        },
      },
      createFineLineIcon('docOpen'),
      'Ver original (UTF-8)',
    );

    skillSlot.body.append(
      skillGuardrail,
      skillStatusBanner,
      el('div', { className: 'skill-toolbar pill-row' }, copyBtn, downloadLink, openRawLink, copyFeedbackEl),
      skillContentHost,
    );
  } else {
    skillSlot.body.append(skillGuardrail, skillStatusBanner);
  }

  // --- Section 07: Seguridad y limitaciones ---
  const securityCount =
    securityInfo.warnings.length + securityInfo.limites.length + securityInfo.condiciones.length + securityInfo.pendientes.length;
  const securitySlot = makeAccordion(
    SECTION_DEFINITIONS[6]!,
    securityCount > 0 ? `${securityCount} ${plural(securityCount, 'punto registrado', 'puntos registrados')}` : 'Sin notas específicas · revisar antes de usar',
  );
  const renderSecuritySectionBody = (extraLimits: string[] = []) => {
    const blocks: HTMLElement[] = [
      el('p', {
        className: 'section-subtitle',
        text: 'Resumen de advertencias, límites documentales y condiciones previas recogidas en la ficha y sus evidencias.',
      }),
    ];
    if (securityInfo.warnings.length > 0) {
      blocks.push(
        el('h3', { text: 'Advertencias registradas' }),
        el('ul', { className: 'warning-list' }, ...securityInfo.warnings.map((w) => el('li', { text: w }))),
      );
    }
    if (securityInfo.limites.length > 0 || extraLimits.length > 0) {
      const combined = [...new Set([...securityInfo.limites, ...extraLimits])];
      blocks.push(
        el('h3', { text: 'Limitaciones conocidas' }),
        el('ul', { className: 'ref-list' }, ...combined.map((l) => el('li', { text: l }))),
      );
    }
    if (securityInfo.condiciones.length > 0) {
      blocks.push(
        el('h3', { text: 'Condiciones antes de cualquier uso' }),
        el('ul', { className: 'ref-list' }, ...securityInfo.condiciones.map((c) => el('li', { text: c }))),
      );
    }
    if (securityInfo.pendientes.length > 0) {
      blocks.push(
        el('h3', { text: 'Validaciones pendientes' }),
        el('ul', { className: 'ref-list' }, ...securityInfo.pendientes.map((p) => el('li', { text: p }))),
      );
    }
    if (blocks.length === 1) {
      blocks.push(
        el('p', {
          text: 'Esta ficha histórica no detalla limitaciones específicas adicionales. Tratar como herramienta sin validación funcional ni garantía de compatibilidad.',
        }),
      );
    }
    securitySlot.body.replaceChildren(...blocks);
  };
  renderSecuritySectionBody();

  // --- Section 08: Fuentes y referencias ---
  const safeRefs = tool.externalReferences.filter((ref) => isSafeHttpUrl(ref.url));
  const sourcesMeta = `${safeRefs.length} ${plural(safeRefs.length, 'enlace', 'enlaces')}${sourceRecords.length > 0 ? ` · ${sourceRecords.length} contrastes registrados` : ''}`;
  const sourcesSlot = makeAccordion(SECTION_DEFINITIONS[7]!, sourcesMeta);
  appendChildren(sourcesSlot.body, [
    el('h2', { text: 'Referencias externas del registro' }),
    el('p', {
      className: 'section-subtitle',
      text: 'Enlaces tal como los consigna la ficha. El Atlas no comprueba su vigencia por red; la etiqueta de cada uno es la del registro de origen.',
    }),
    safeRefs.length > 0
      ? el(
          'ul',
          { className: 'ref-list' },
          ...safeRefs.map((ref) =>
            el(
              'li',
              null,
              el('strong', { text: `${ref.label}: ` }),
              el('a', { attrs: { href: ref.url, target: '_blank', rel: 'noopener noreferrer' } }, ref.url),
            ),
          ),
        )
      : el('p', { className: 'section-subtitle', text: 'No hay enlaces externos activos en esta ficha documental.' }),
    sourceRecords.length > 0
      ? el(
          'div',
          { className: 'detail-subblock' },
          el('h3', { text: `Registro estructurado de fuentes (${sourceRecords.length})` }),
          el(
            'ul',
            { className: 'ref-list' },
            ...sourceRecords.map((rec) =>
              el(
                'li',
                null,
                el('strong', { text: rec.fuente ?? 'Fuente registrada' }),
                rec.tipo || rec.version || rec.fechaConsulta
                  ? ` · ${[rec.tipo, rec.version, rec.fechaConsulta].filter(Boolean).join(' · ')}`
                  : null,
                rec.dato ? el('p', null, rec.dato) : null,
                rec.url && isSafeHttpUrl(rec.url)
                  ? el('p', null, el('a', { attrs: { href: rec.url, target: '_blank', rel: 'noopener noreferrer' } }, rec.url))
                  : null,
                rec.contradicciones
                  ? el('p', { className: 'section-subtitle', text: `Nota o discrepancia: ${rec.contradicciones}` })
                  : null,
              ),
            ),
          ),
        )
      : null,
  ]);

  // --- Section 09: Validación y evidencias técnicas ---
  const evCount = tool.atds.evidence?.records.length ?? 0;
  const validationSlot = makeAccordion(
    SECTION_DEFINITIONS[8]!,
    `ATDS ${tool.atds.validatedLevel} (candidato ${tool.atds.candidateLevel}) · ${tool.atds.blockingCount} bloqueantes · ${evCount} ${plural(evCount, 'evidencia', 'evidencias')}`,
  );
  const evidenceContainer = el('div', { className: 'detail-subblock' });

  const renderEvidenceSection = (extras: EvidenceDocumentExtras | null = null) => {
    const evidence = tool.atds.evidence;
    if (!evidence) {
      evidenceContainer.replaceChildren(
        el('h2', { text: 'Evidencia registrada' }),
        el('p', {
          className: 'section-subtitle',
          text: 'No existe archivo evidencias.json para esta ficha; no se acreditan pruebas experimentales L4.',
        }),
      );
      return;
    }
    const counts = new Map<string, number>();
    for (const r of evidence.records) counts.set(r.resultado, (counts.get(r.resultado) ?? 0) + 1);
    const summary = [...counts.entries()].map(([status, count]) => `${status}: ${count}`).join(' · ');
    const total = evidence.records.length;

    const evNodes: HTMLElement[] = [el('h2', { text: 'Evidencia registrada' })];
    if (extras?.principio) {
      evNodes.push(el('p', { className: 'section-subtitle', text: extras.principio }));
    }
    evNodes.push(
      el('p', {
        className: 'section-subtitle',
        text: `${total} ${plural(total, 'registro', 'registros')} · ${summary || 'sin registros'} · ${evidence.verifiedCount} con integridad verificada de ${evidence.declaredCount} ${plural(evidence.declaredCount, 'declarado', 'declarados')}. El Atlas no ejecuta pruebas.`,
      }),
    );
    if (evidence.schemaStatus === 'INVALID_SCHEMA' || evidence.schemaStatus === 'INVALID_JSON') {
      evNodes.push(el('p', { className: 'notice-box', text: 'El archivo evidencias.json no cumple el esquema; sus registros no se acreditan.' }));
    }
    evNodes.push(
      evidence.records.length > 0
        ? el('ul', { className: 'ref-list' }, ...evidence.records.map((rec) => renderEvidenceRecord(rec, extras?.byRecordId[rec.id])))
        : el('p', { text: 'No hay evidencia registrada para esta herramienta.' }),
    );
    if (evidence.pendientes.length > 0) {
      evNodes.push(
        el(
          'div',
          null,
          el('strong', { text: 'Evidencia pendiente' }),
          el('ul', { className: 'warning-list' }, ...evidence.pendientes.map((item) => el('li', { text: item }))),
        ),
      );
    }
    evidenceContainer.replaceChildren(...evNodes);
  };

  renderEvidenceSection();

  appendChildren(validationSlot.body, [
    ...renderAtdsState(tool.atds),
    evidenceContainer,
    historicalEntries.length > 0
      ? el(
          'details',
          { className: 'sub-disclosure', attrs: { 'data-editorial-context': 'historical' } },
          el('summary', { text: `Campos históricos o previos conservados (${historicalEntries.length})` }),
          el(
            'dl',
            { className: 'facts-grid' },
            ...historicalEntries.map((item) =>
              el('div', { className: 'fact-item' }, el('dt', { text: item.label }), el('dd', { text: item.value })),
            ),
          ),
        )
      : null,
    el(
      'details',
      { className: 'sub-disclosure' },
      el('summary', { text: 'Inspeccionar registro metadata.json completo de origen' }),
      el('pre', { className: 'raw-pre mono', text: JSON.stringify(tool.rawMetadata, null, 2) }),
    ),
  ]);

  // --- Section 10: Archivos originales ---
  const fileItems: Array<{ label: string; href: string; note: string }> = [];
  if (isSafeCatalogPath(tool.htmlHref)) {
    fileItems.push({
      label: 'Ficha HTML original',
      href: tool.htmlHref,
      note: 'Documento HTML histórico preservado del catálogo',
    });
  }
  if (isSafeCatalogPath(tool.metadataHref)) {
    fileItems.push({
      label: 'metadata.json',
      href: tool.metadataHref,
      note: 'Registro canónico de metadatos de la ficha',
    });
  }
  if (tool.readmeHref && isSafeCatalogPath(tool.readmeHref)) {
    fileItems.push({
      label: 'README.md',
      href: tool.readmeHref,
      note: 'Resumen estático de la carpeta documental',
    });
  }
  for (const res of tool.technicalResources) {
    if (!isSafeCatalogPath(res.href)) continue;
    fileItems.push({
      label: res.label,
      href: res.href,
      note: res.href.split('/').pop() ?? res.href,
    });
  }

  const filesSlot = makeAccordion(
    SECTION_DEFINITIONS[9]!,
    `${fileItems.length} ${plural(fileItems.length, 'archivo en catálogo', 'archivos en catálogo')}`,
  );
  const previewVariantHost = el('div', { attrs: { 'data-ux-preview-slot': '' } });

  const renderFileEntry = (item: { label: string; href: string; note: string }): HTMLElement => {
    const fileName = item.href.split('/').pop() ?? 'archivo';
    const downloadName = `${tool.id}-${fileName}`;

    let readTrigger: HTMLElement | null = null;
    if (item.href === guideHref) {
      readTrigger = el(
        'button',
        {
          className: 'btn btn-primary btn-sm',
          attrs: { type: 'button', 'data-action': 'read-doc-guide' },
          on: { click: () => openAndFocusSection('usage') },
        },
        'Leer documento',
      );
    } else if (item.href === skillHref) {
      readTrigger = el(
        'button',
        {
          className: 'btn btn-primary btn-sm',
          attrs: { type: 'button', 'data-action': 'read-doc-skill' },
          on: { click: () => openAndFocusSection('skill') },
        },
        'Leer documento',
      );
    } else if (item.href === casesHref) {
      readTrigger = el(
        'button',
        {
          className: 'btn btn-primary btn-sm',
          attrs: { type: 'button', 'data-action': 'read-doc-cases' },
          on: { click: () => openAndFocusSection('cases') },
        },
        'Leer documento',
      );
    } else if (item.href === evidenceHref || item.href === tool.metadataHref) {
      readTrigger = el(
        'button',
        {
          className: 'btn btn-primary btn-sm',
          attrs: { type: 'button', 'data-action': 'read-doc-validation' },
          on: { click: () => openAndFocusSection('validation') },
        },
        'Leer en ficha',
      );
    }

    let readmeDisclosure: HTMLElement | null = null;
    if (item.href === tool.readmeHref) {
      const readmeHost = el('div', { className: 'detail-subblock' }, el('p', { className: 'section-subtitle', text: 'Pulsa para cargar e interpretar README.md de forma segura…' }));
      let readmeLoaded = false;
      const loadReadme = async () => {
        if (readmeLoaded) return;
        readmeHost.replaceChildren(el('p', { className: 'section-subtitle', text: 'Cargando README.md en UTF-8…' }));
        try {
          const rawReadme = await loadToolTextResource(item.href);
          if (!container.isConnected) return;
          const fm = parseFrontmatter(rawReadme);
          readmeLoaded = true;
          readmeHost.replaceChildren(
            renderMarkdownBlocksToDom(parseMarkdownBlocks(fm.body, { toolDir }), { headingOffset: 2 }),
          );
        } catch (err) {
          if (!container.isConnected) return;
          readmeHost.replaceChildren(renderResourceFetchFailure(err, item.href, () => void loadReadme()));
        }
      };
      readmeDisclosure = el(
        'details',
        {
          className: 'sub-disclosure detail-inline-actions',
          attrs: { 'data-readme-reader': '' },
          on: {
            toggle: (ev) => {
              const target = ev.currentTarget as HTMLDetailsElement | null;
              if (target?.open) void loadReadme();
            },
          },
        },
        el('summary', { text: 'Leer documento (README.md interpretado)' }),
        readmeHost,
      );
    }

    return el(
      'li',
      { attrs: { 'data-file-href': item.href } },
      el('strong', { text: item.label }),
      ' · ',
      el('span', { className: 'mono section-subtitle', text: item.href }),
      el('p', { className: 'section-subtitle', text: item.note }),
      el(
        'div',
        { className: 'pill-row detail-inline-actions' },
        readTrigger,
        el(
          'a',
          {
            className: 'btn btn-sm',
            attrs: {
              href: withBase(item.href),
              target: '_blank',
              rel: 'noopener noreferrer',
              'aria-label': `Ver original (UTF-8) — ${item.label}`,
              'data-action': 'view-raw-file',
            },
          },
          createFineLineIcon('docOpen'),
          'Ver original (UTF-8)',
        ),
        el(
          'a',
          {
            className: 'btn btn-sm',
            attrs: {
              href: withBase(item.href),
              download: downloadName,
              'aria-label': `Descargar ${fileName}`,
              'data-action': 'download-file',
            },
          },
          createFineLineIcon('download'),
          'Descargar',
        ),
      ),
      readmeDisclosure,
    );
  };

  filesSlot.body.append(
    el('p', {
      className: 'section-subtitle',
      text: 'Diferencia entre lectura documental integrada, apertura directa del archivo original en UTF-8 y descarga íntegra.',
    }),
    el('ul', { className: 'ref-list' }, ...fileItems.map(renderFileEntry)),
    previewVariantHost,
  );

  const loadPreviewVariant = async () => {
    const manifest = await loadUxPreviewManifest();
    if (!container.isConnected) return;
    const rel = manifest[tool.id];
    if (!isSafePreviewHtmlPath(rel)) return;
    filesSlot.meta.textContent = `${fileItems.length} archivos en catálogo · + variante HTML UX-01`;
    previewVariantHost.replaceChildren(
      el(
        'div',
        { className: 'notice-box' },
        createFineLineIcon('docOpen'),
        el(
          'div',
          null,
          el('strong', { text: 'Variante HTML autónoma de prueba (UX-01)' }),
          el('p', {
            text: 'Alternativa HTML estática autónoma para revisión visual. No sustituye todavía a la ficha HTML histórica preservada.',
          }),
          el(
            'a',
            {
              className: 'btn btn-sm',
              attrs: { href: withBase(rel), target: '_blank', rel: 'noopener noreferrer' },
            },
            'Abrir variante HTML autónoma (UX-01)',
          ),
        ),
      ),
    );
  };

  const loadAndEnrichEvidence = async () => {
    if (!evidenceHref) return;
    try {
      const rawJson = await loadToolJsonResource(evidenceHref);
      if (!container.isConnected) return;
      const extras = normalizeEvidenceDocumentExtras(rawJson);
      renderEvidenceSection(extras);
      if (extras.limitacionesGenerales.length > 0) {
        renderSecuritySectionBody(extras.limitacionesGenerales);
      }
    } catch {
      // Keep ATDS summary intact when offline or uncached
    }
  };

  const knowledgeSection = renderToolKnowledgeSection(tool.id);
  container.append(
    header,
    warningBox,
    ...(knowledgeSection ? [knowledgeSection] : []),
    controlsBar,
    infoSlot.details,
    compatSlot.details,
    installSlot.details,
    usageSlot.details,
    casesSlot.details,
    skillSlot.details,
    securitySlot.details,
    sourcesSlot.details,
    validationSlot.details,
    filesSlot.details,
  );
  updateAccordionStatus();

  // Trigger non-blocking background resource hydrations
  void loadAndRenderGuide();
  void ensureSkillLoaded();
  void loadAndEnrichCases();
  void loadAndEnrichEvidence();
  void loadPreviewVariant();

  return container;
}

function renderAtdsState(atds: AtdsSummary): HTMLElement[] {
  const rows = atds.resources.map((r) =>
    el(
      'tr',
      null,
      el('td', { text: RESOURCE_LABELS[r.kind] ?? r.kind }),
      el(
        'td',
        null,
        r.href && isSafeCatalogPath(r.href)
          ? el('a', { attrs: { href: withBase(r.href), target: '_blank', rel: 'noopener noreferrer' }, text: RESOURCE_LABELS[r.kind] ?? r.file })
          : el('span', { className: 'mono', text: r.file }),
      ),
      el('td', { text: resourceStateLabel(r.present, r.valid, r.check), attrs: { title: `Control: ${r.check}` } }),
    ),
  );
  const nodes: HTMLElement[] = [
    el('h2', { text: 'Estado ATDS v1' }),
    el(
      'dl',
      { className: 'facts-grid' },
      el('div', { className: 'fact-item' }, el('dt', { text: 'Nivel validado' }), el('dd', { text: ATDS_LEVEL_LABELS[atds.validatedLevel] })),
      el('div', { className: 'fact-item' }, el('dt', { text: 'Nivel candidato (recursos presentes)' }), el('dd', { text: ATDS_LEVEL_LABELS[atds.candidateLevel] })),
      el(
        'div',
        { className: 'fact-item' },
        el('dt', { text: 'Hallazgos' }),
        el('dd', {
          text: `${atds.blockingCount} ${plural(atds.blockingCount, 'bloqueante', 'bloqueantes')} · ${atds.warningCount} ${plural(atds.warningCount, 'advertencia', 'advertencias')}`,
        }),
      ),
    ),
    el('p', {
      className: 'section-subtitle',
      text: 'Calculado por el validador ATDS al construir el catálogo. El nivel candidato solo indica qué recursos existen; el validado exige que sus controles se cumplan. Ningún nivel certifica instalación ni funcionamiento.',
    }),
    el(
      'div',
      { className: 'table-wrap' },
      el(
        'table',
        { className: 'evol-table' },
        el('caption', { className: 'section-subtitle', text: 'Recursos documentales: presencia y controles' }),
        el('thead', null, el('tr', null, el('th', { text: 'Recurso' }), el('th', { text: 'Archivo' }), el('th', { text: 'Estado' }))),
        el('tbody', null, ...rows),
      ),
    ),
  ];
  if (atds.findings.length > 0) {
    nodes.push(
      el(
        'details',
        { className: 'sub-disclosure' },
        el('summary', { text: `Hallazgos principales del validador (${atds.findings.length})` }),
        el(
          'ul',
          { className: 'ref-list' },
          ...atds.findings.map((f) =>
            el('li', { className: 'mono', text: `${f.level} · ${f.doc} · ${f.code}${f.blocking ? ' (bloqueante)' : ''}` }),
          ),
        ),
      ),
    );
  }
  return nodes;
}

function renderEvidenceRecord(
  record: AtdsEvidenceRecord,
  extra?: { comando: string | null; procedencia: { origen: string | null; repositorio: string | null; archivoOriginal: string | null } | null },
): HTMLElement {
  const verified = record.integrity === 'VERIFICADA';
  const facts: Array<[string, string | null]> = [
    ['Tipo', record.tipo],
    ['Objetivo', record.objetivo],
    ['Alcance', SCOPE_LABELS[record.alcance] ?? record.alcance],
    ['Versión', record.version],
    ['Entorno', record.entorno],
    ['Fecha', record.fecha],
    ['Criterio de aceptación', record.criterio],
    ['Resultado observado', record.observado],
  ];
  if (extra?.comando) facts.push(['Comando registrado', extra.comando]);
  if (extra?.procedencia) {
    const procText = [extra.procedencia.repositorio, extra.procedencia.origen, extra.procedencia.archivoOriginal]
      .filter(Boolean)
      .join(' · ');
    if (procText) facts.push(['Procedencia declarada', procText]);
  }
  return el(
    'li',
    null,
    el('span', {
      className: record.resultado === 'PASS' ? 'pill pill-accent' : 'pill pill-muted',
      text: record.resultado,
      attrs: { title: EVIDENCE_RESULT_LABELS[record.resultado] ?? record.resultado },
    }),
    ' ',
    el('strong', { text: record.id }),
    ' ',
    el('span', {
      className: verified ? 'pill pill-accent' : 'pill pill-muted',
      text: INTEGRITY_LABELS[record.integrity] ?? record.integrity,
      attrs: { 'data-integrity': record.integrity },
    }),
    record.resumen ? el('p', { text: record.resumen }) : null,
    record.reasons.length > 0
      ? el('p', { className: 'section-subtitle', text: `No acreditada: ${record.reasons.map((r) => REASON_LABELS[r] ?? r).join('; ')}.` })
      : null,
    el(
      'dl',
      { className: 'facts-grid' },
      ...facts.map(([k, v]) => el('div', { className: 'fact-item' }, el('dt', { text: k }), el('dd', { text: v ?? 'No registrado' }))),
    ),
    record.limitaciones.length > 0
      ? el('ul', { className: 'warning-list' }, ...record.limitaciones.map((l) => el('li', { text: `Limitación: ${l}` })))
      : null,
    record.artifacts.length > 0
      ? el(
          'ul',
          { className: 'ref-list' },
          ...record.artifacts.map((a) => {
            const label = a.nombre ?? (a.role === 'primary' ? 'Artefacto principal' : 'Artefacto');
            const status = ARTIFACT_STATUS_LABELS[a.status] ?? a.status;
            const qualifier = verified ? status : `${status}; registro no acreditado`;
            return el(
              'li',
              null,
              a.href && isSafeCatalogPath(a.href)
                ? el('a', { attrs: { href: withBase(a.href), target: '_blank', rel: 'noopener noreferrer' }, text: label })
                : el('span', { text: label }),
              ` — ${qualifier}`,
            );
          }),
        )
      : null,
  );
}
