import { el, isSafeHttpUrl } from '../lib/dom';
import { renderBreadcrumbs } from '../components/breadcrumbs';
import { identityLabel, knowledgeData, shortLicense, skillForTool, getKnowledgeRecord } from '../lib/knowledge-data';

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
        el('span', { className: 'pill pill-muted', text: 'Seguridad: no evaluada' }),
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
  const rows = trust.map((t) =>
    el(
      'tr',
      null,
      el('td', { text: nameOf.get(t.evol_id) ?? t.evol_id }),
      el('td', null, el('span', { className: 'pill pill-muted', text: t.verdict === 'NO_EVALUADO' ? 'No evaluado' : t.verdict })),
      el('td', { text: '—' }),
      el('td', { text: '—' }),
    ),
  );
  container.append(
    pageHeader('Confianza y evidencia', 'Confianza y evidencia', 'Qué se escaneó, con qué cobertura y qué falta. Sin puntuación única.'),
    notice('Ningún escáner ejecutado', 'Un resultado sin hallazgos se leerá siempre «sin hallazgos en la cobertura declarada», nunca «seguro». Una aceptación de riesgo no se transfiere a contenido nuevo.'),
    el(
      'section',
      { className: 'kpi-grid', attrs: { 'aria-label': 'Resumen de confianza' } },
      kpi('Evaluadas', `${totals.trust_evaluated} de ${totals.skills}`),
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
          el('thead', null, el('tr', null, ...['Skill', 'Veredicto', 'Cobertura', 'Severidad máxima'].map((t) => el('th', { attrs: { scope: 'col' }, text: t })))),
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
          row('Skill para agentes', skill ? el('a', { attrs: { href: '#/skills' }, text: skill.name ?? skill.evol_id }) : '—', ' ', el('span', { className: 'pill pill-muted', text: 'Seguridad: no evaluada' })),
          row('Relaciones', el('span', { className: 'pill pill-muted', text: 'Ninguna cargada' })),
        ),
      ),
    ),
  );
}
