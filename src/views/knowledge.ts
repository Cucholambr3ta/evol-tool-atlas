import { el, isSafeHttpUrl } from '../lib/dom';
import { renderBreadcrumbs } from '../components/breadcrumbs';
import { coverageLabel, identityLabel, knowledgeData, severityLabel, shortLicense, skillForTool, getKnowledgeRecord, trustFor, verdictLabel } from '../lib/knowledge-data';

const notMeasured = (): HTMLElement => el('span', { className: 'pill pill-muted', text: 'No medido' });

function pageHeader(label: string, title: string, subtitle: string): HTMLElement {
  return el(
    'header',
    { className: 'surface-window' },
    renderBreadcrumbs([{ label: 'Inicio', href: '#/' }, { label }]),
    el('h1', { text: title }),
    el('p', { className: 'section-subtitle', text: subtitle }),
  );
}

function notice(title: string, text: string): HTMLElement {
  return el('section', { className: 'notice-box' }, el('div', null, el('h2', { text: title }), el('p', { text })));
}

/** Etiquetas de seguridad de una skill: veredicto del escaneo y, si las hay, supresiones. Nunca «seguro». */
function trustPills(toolId: string): HTMLElement[] {
  const t = trustFor(toolId);
  if (!t || t.verdict === 'NO_EVALUADO') return [el('span', { className: 'pill pill-muted', text: t?.stale ? 'Seguridad: registro obsoleto' : 'Seguridad: no evaluada' })];
  const pills = [el('span', { className: 'pill pill-muted', text: `Escaneo: ${verdictLabel(t.verdict).toLowerCase()}` })];
  const scan = t.scan;
  if (scan && scan.active_findings > 0) pills.push(el('span', { className: 'pill pill-accent', text: `${scan.active_findings} hallazgos activos` }));
  if (scan && scan.suppressed_findings > 0) pills.push(el('span', { className: 'pill pill-muted', text: `${scan.suppressed_findings} suprimidos con excepción` }));
  return pills;
}

function identityPill(status: Parameters<typeof identityLabel>[0]): HTMLElement {
  return el('span', { className: status === 'CONFIRMADA' ? 'pill pill-accent' : 'pill', text: identityLabel(status) });
}

export function renderKnowledgeView(): HTMLElement {
  const { records } = knowledgeData;
  const container = el('div', { className: 'detail-stack' });
  const rows = records.map((r) =>
    el(
      'tr',
      null,
      el('td', null, el('a', { attrs: { href: `#/herramienta/${encodeURIComponent(r.id)}` }, text: r.name })),
      el('td', { className: 'mono', text: r.persistent_id ?? '—' }),
      el('td', null, identityPill(r.identity_status)),
      el('td', { className: 'mono', text: r.documented_version ?? '—' }),
      el('td', null, r.tested_version ? el('span', { className: 'mono', text: r.tested_version }) : notMeasured()),
      el('td', { text: shortLicense(r.license_declared) }),
    ),
  );
  container.append(
    pageHeader('Conocimiento', 'Biblioteca de conocimiento', 'Identidad de origen y versión de las fichas con capa de conocimiento (L1), con su nivel de confianza.'),
    notice('Propuesto no equivale a verificado', 'Una identidad solo pasa a «Confirmada» con evidencia de origen revisada. Las fichas con capa de conocimiento están en «Propuesta» o «Desconocida».'),
    el(
      'section',
      { className: 'surface-window' },
      el('div', { className: 'section-header' }, el('h2', { text: 'Fichas con capa de conocimiento' })),
      records.length === 0
        ? el('p', { className: 'section-subtitle', text: 'Aún no hay fichas con capa de conocimiento.' })
        : el(
            'div',
            { className: 'table-wrap' },
            el(
              'table',
              { className: 'evol-table' },
              el('caption', { className: 'kpi-label', text: `${records.length} fichas con capa de conocimiento` }),
              el(
                'thead',
                null,
                el(
                  'tr',
                  null,
                  ...['Herramienta', 'ID persistente', 'Identidad', 'Versión documentada', 'Versión probada', 'Licencia declarada'].map((t) =>
                    el('th', { attrs: { scope: 'col' }, text: t }),
                  ),
                ),
              ),
              el('tbody', null, ...rows),
            ),
          ),
    ),
  );
  return container;
}

export function renderSkillsView(): HTMLElement {
  const { skills } = knowledgeData;
  const container = el('div', { className: 'detail-stack' });
  const cards = skills.map((s) =>
    el(
      'article',
      { className: 'card' },
      el('h3', { className: 'tool-card-title', text: s.name ?? s.evol_id }),
      el('p', { className: 'tool-card-desc', text: s.description }),
      el(
        'div',
        { className: 'pill-row' },
        ...trustPills(s.evol_id),
        el('span', { className: 'pill pill-muted', text: 'Ejecución: no concedida' }),
        el('a', { className: 'btn btn-sm', attrs: { href: `#/herramienta/${encodeURIComponent(s.evol_id)}` }, text: 'Ver ficha' }),
      ),
    ),
  );
  container.append(
    pageHeader('Skills para agentes', 'Skills para agentes', `Las ${skills.length} skills publicadas. Activar una skill no autoriza ejecutar la herramienta.`),
    notice('Documentación, no ejecución', 'Las skills describen procedimientos para agentes. Esta aplicación no ejecuta herramientas ni concede permisos de ejecución o distribución.'),
    el('section', null, el('div', { className: 'cards-grid' }, ...cards)),
  );
  return container;
}

export function renderTrustView(): HTMLElement {
  const { trust, totals, skills } = knowledgeData;
  const container = el('div', { className: 'detail-stack' });
  const nameOf = new Map(skills.map((s) => [s.evol_id, s.name ?? s.evol_id]));
  const kpi = (label: string, value: string) =>
    el('article', { className: 'card' }, el('span', { className: 'kpi-label', text: label }), el('span', { className: 'kpi-sub' }, el('strong', { text: value })));
  const reviewed = trust.filter((t) => t.scan?.manual_review === 'REVISADO').length;
  const licenseReviewed = trust.filter((t) => t.scan?.license_review === 'REVISADO').length;
  const rows = trust.map((t) =>
    el(
      'tr',
      null,
      el('td', null, el('a', { attrs: { href: `#/herramienta/${encodeURIComponent(t.evol_id)}` }, text: nameOf.get(t.evol_id) ?? t.evol_id })),
      el(
        'td',
        null,
        el('strong', { text: verdictLabel(t.verdict, t.stale) }),
        ...(t.scan ? [el('div', { className: 'kpi-sub', text: `${t.scan.provider} ${t.scan.version} · ${t.scan.date}` })] : []),
      ),
      el('td', { text: coverageLabel(t.scan) }),
      el('td', { text: t.scan ? String(t.scan.active_findings) : '—' }),
      el('td', { text: t.scan ? (t.scan.suppressed_findings > 0 ? `${t.scan.suppressed_findings} (máx. ${severityLabel(t.scan.suppressed_max_severity).toLowerCase()})` : '0') : '—' }),
      el('td', { text: t.scan ? severityLabel(t.scan.active_max_severity) : '—' }),
    ),
  );
  container.append(
    pageHeader('Confianza y evidencia', 'Confianza y evidencia', 'Qué se escaneó, con qué cobertura y qué falta. Sin puntuación única.'),
    notice(
      'Un escaneo estático no es una acreditación',
      'Resultados de un escáner estático sin modelo de lenguaje, sobre el contenido exacto de cada skill. «Sin hallazgos en la cobertura declarada» no significa «seguro». Un hallazgo suprimido con excepción no se considera ausente, y una excepción no se transfiere a contenido nuevo: si la skill cambia, el registro deja de valer. La revisión humana y la de licencia no se han acreditado. El aislamiento de red solo dice que el propio escaneo corrió sin salida a la red; no dice nada del comportamiento de la skill.',
    ),
    el(
      'section',
      { className: 'kpi-grid', attrs: { 'aria-label': 'Resumen de confianza' } },
      kpi('Con escaneo registrado', `${totals.trust_evaluated} de ${totals.skills}`),
      kpi('Con hallazgos activos', `${totals.trust_with_active_findings} de ${totals.skills}`),
      kpi('Suprimidos con excepción', String(totals.trust_suppressed_findings)),
      kpi('Escaneo sin salida a la red verificado', `${totals.trust_egress_verified} de ${totals.skills}`),
      kpi('Revisión humana hecha', `${reviewed} de ${totals.skills}`),
      kpi('Revisión de licencia hecha', `${licenseReviewed} de ${totals.skills}`),
      kpi('Relaciones verificadas', '0'),
      kpi('Relaciones propuestas', '0'),
    ),
    el(
      'section',
      { className: 'surface-window' },
      el(
        'div',
        { className: 'table-wrap' },
        el(
          'table',
          { className: 'evol-table' },
          el('caption', { className: 'kpi-label', text: 'Estado de confianza por skill' }),
          el('thead', null, el('tr', null, ...['Skill', 'Veredicto', 'Cobertura', 'Hallazgos activos', 'Suprimidos con excepción', 'Severidad máxima activa'].map((t) => el('th', { attrs: { scope: 'col' }, text: t })))),
          el('tbody', null, ...rows),
        ),
      ),
    ),
  );
  return container;
}

/** Bloque «Conocimiento» de la ficha: solo existe si la ficha tiene capa de conocimiento. */
export function renderToolKnowledgeSection(toolId: string): HTMLElement | null {
  const r = getKnowledgeRecord(toolId);
  if (!r) return null;
  const skill = skillForTool(toolId);
  const row = (label: string, ...value: Array<Node | string>) => el('tr', null, el('th', { attrs: { scope: 'row' }, text: label }), el('td', null, ...value));
  return el(
    'section',
    { className: 'surface-window', id: 'sec-conocimiento', attrs: { 'aria-labelledby': 'sec-conocimiento-title' } },
    el('div', { className: 'section-header' }, el('h2', { id: 'sec-conocimiento-title', text: 'Conocimiento' }), el('span', { className: 'pill pill-accent', text: 'nuevo' })),
    el('p', { className: 'section-subtitle', text: 'Solo aparece en fichas con capa de conocimiento. En el resto, la ficha queda como siempre.' }),
    el(
      'div',
      { className: 'table-wrap' },
      el(
        'table',
        { className: 'evol-table' },
        el(
          'tbody',
          null,
          row(
            'Origen upstream',
            r.upstream_url && isSafeHttpUrl(r.upstream_url)
              ? el('a', { attrs: { href: r.upstream_url, rel: 'noopener noreferrer' }, text: r.upstream_url.replace(/^https:\/\//, '') })
              : '—',
            ' ',
            identityPill(r.identity_status),
          ),
          row('ID persistente', el('span', { className: 'mono', text: r.persistent_id ?? '—' })),
          row('Versión documentada', el('span', { className: 'mono', text: r.documented_version ?? '—' })),
          row('Versión probada', r.tested_version ? el('span', { className: 'mono', text: r.tested_version }) : notMeasured()),
          row('Licencia declarada', r.license_declared ?? '—', ' ', r.license_verified ? el('span', { className: 'pill', text: 'Verificada' }) : el('span', { className: 'pill pill-muted', text: 'Sin verificar con evidencia' })),
          row('Skill para agentes', skill ? el('a', { attrs: { href: '#/skills' }, text: skill.name ?? skill.evol_id }) : '—', ' ', ...trustPills(toolId), ' ', el('a', { attrs: { href: '#/confianza' }, text: 'Ver confianza' })),
          row('Relaciones', el('span', { className: 'pill pill-muted', text: 'Ninguna cargada' })),
        ),
      ),
    ),
  );
}
