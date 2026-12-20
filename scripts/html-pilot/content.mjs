/**
 * Content of the PR #6 HTML pilot (scripts/html-contracts.md §8).
 *
 * Rules applied to every ficha:
 *  - Every technical statement of the legacy page is kept (wording unchanged, only the
 *    markup changes). Where PLAT-03 rewrites a use case for any user, the original wording
 *    is kept verbatim in a labelled example block. Nothing here comes from outside the
 *    repository.
 *  - For the E3-01 fichas, the data verified in that lot is read from the ficha's own
 *    `metadata.json` (the source of truth the ATDS validator evaluates). The legacy text
 *    of 2026-11-22 is kept in a separate "Procedencia histórica" section, because parts of
 *    it were superseded by E3-01 (for example "Versión actual ... no comprobados").
 *  - Historical states (expediente, inventario antiguo, estado editorial) are always shown
 *    apart from the official ATDS levels, which the template renders from the validator.
 *  - No execution, test, version, licence or evidence is added.
 *
 *  - Platform neutrality (PLAT-01..04, scripts/html-contracts.md §10): the Atlas serves users of
 *    any operating system. Use cases are written for any user; EVOL-specific examples and
 *    CachyOS records are kept verbatim inside a labelled `data-editorial-context` block
 *    (historical record or integration example), never as the catalogue's platform.
 *  - Compatibility (PLAT-02) only reproduces verified records of the repository; a missing
 *    value is shown as "not available or not verified", never filled in.
 *
 * Exports one entry per pilot ficha: `{ description?, footerNote, sections(meta) }`, and the
 * category index options. `description` is only set when catalogo.json has none; it is the
 * verified `metadata.json → descripcion` (docs/atds/METODOLOGIA-ENRIQUECIMIENTO-INCREMENTAL.md §10).
 */

import { compatibilitySectionHtml } from '../lib/html-contract.mjs';

const e = (value) =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const I = '      ';

/** `<section>` with a labelled `<h2>`. `body` is already-escaped HTML lines. */
/** Sections that hold historical records are always a declared editorial context (PLAT-04). */
const HISTORICAL_SECTIONS = new Set(['procedencia', 'evidencia']);

function section(id, title, body, { panel = true, context = HISTORICAL_SECTIONS.has(id) ? 'historical' : undefined } = {}) {
  return [
    `${I}<section aria-labelledby="${id}-h"${panel ? ' class="panel"' : ''}${context ? ` data-editorial-context="${context}"` : ''}>`,
    `${I}  <h2 id="${id}-h">${e(title)}</h2>`,
    ...body.map((line) => `${I}  ${line}`),
    `${I}</section>`,
  ].join('\n');
}

/** Valid `<dl>`: every dt/dd pair wrapped in a `<div>` inside the `<dl>`. */
function facts(label, rows) {
  return [
    `<dl class="facts" aria-label="${e(label)}">`,
    ...rows.filter(Boolean).map(([dt, ddHtml]) => `  <div><dt>${e(dt)}</dt><dd>${ddHtml}</dd></div>`),
    '</dl>',
  ];
}

const p = (text, cls) => `<p${cls ? ` class="${cls}"` : ''}>${text}</p>`;
const t = (text) => e(text);
const code = (text) => `<code>${e(text)}</code>`;

/** Inline markup used by the legacy pages: `x` -> <code>x</code>. */
const inline = (text) => e(text).replace(/`([^`]+)`/g, '<code>$1</code>');

function ul(items) {
  return ['<ul>', ...items.map((i) => `  <li>${i}</li>`), '</ul>'];
}

/** External source link with a descriptive name and the visible address (verifiable on paper). */
function source(href, label, note) {
  const shown = href.replace(/^https?:\/\//, '').replace(/\/$/, '');
  return `<a href="${e(href)}" target="_blank" rel="noopener noreferrer">${e(label)}</a> <span class="mono muted">${e(shown)}</span>${note ? ` — ${e(note)}` : ''}`;
}

/**
 * Readable label for an internal status code of the records (VIS-FIX-02). The original value
 * stays visible next to it. Unknown codes are an error: labels are never guessed.
 */
const CODE_LABELS = {
  FUENTE_Y_RELEASE_OFICIALES_VERIFICADOS: 'Fuente y release oficiales verificadas',
  FUENTE_PRIMARIA_VERIFICADA: 'Fuente primaria verificada',
  FUENTE_PRIMARIA_VERIFICADA_HEREDADA: 'Fuente primaria verificada (heredada)',
  DISTRIBUCION_VERIFICADA_HEREDADA: 'Distribución verificada (heredada)',
  OFICIAL_VERIFICADO: 'Fuente oficial verificada',
  'FUENTE EXTERNA COMPROBADA': 'Fuente externa comprobada',
  EVALUACION: 'En evaluación',
  'NO APROBADA / SIN PRUEBA LOCAL': 'No aprobada · sin prueba local',
};

function coded(raw) {
  const label = CODE_LABELS[raw];
  if (!label) throw new Error(`No readable label for code ${raw}`);
  return `${e(label)} <span class="raw-code">(valor original: <code>${e(raw)}</code>)</span>`;
}

/** Labelled block for a legitimate EVOL/CachyOS mention (PLAT-04): kept verbatim, in context. */
function contextBlock(kind, label, lines) {
  return [
    `<div class="context-block" data-editorial-context="${kind}">`,
    `  <p class="context-label">${e(label)}</p>`,
    ...lines.map((l) => `  ${l}`),
    '</div>',
  ];
}

/** Original EVOL-specific use case of the record, shown as an example and not as the only use. */
const evolExample = (paragraphs) =>
  contextBlock('integration-example', 'Ejemplo específico del expediente original (proyectos EVOL)', paragraphs.map((x) => p(t(x))));

const HISTORY_NOTE = p(
  t('Estados del expediente documental anterior, conservados como trazabilidad. No son niveles ATDS: el nivel oficial es el que figura en la cabecera de la ficha.'),
  'provenance-note',
);

// ============================================================
// E3-01 fichas (ATDS L3): verified data from metadata.json
// ============================================================

const SOURCE_LABELS = {
  proyecto_owasp: 'Página de proyecto OWASP',
  repositorio: 'Repositorio oficial',
  release_verificada: 'Release verificada',
  releases: 'Releases oficiales',
  reglas: 'Reglas oficiales (sagan-rules)',
  documentacion: 'Documentación oficial',
  proyecto: 'Página del proyecto (nfc-tools)',
  dependencia_libnfc: 'Dependencia libnfc (repositorio oficial)',
  paquete_debian: 'Paquete Debian (trixie)',
  copyright_debian: 'Archivo copyright de Debian',
  manual_srm: 'Manual de srm (Debian)',
};

function officialSources(meta) {
  return Object.entries(meta.fuentes_oficiales ?? {}).map(([key, href]) => {
    const label = SOURCE_LABELS[key];
    if (!label) throw new Error(`No label for fuentes_oficiales.${key} (${meta.id})`);
    return source(href, label);
  });
}

/**
 * Sections shared by the four E3-01 fichas. `versionRows` and `legacy` are per tool.
 *
 * @param {any} meta metadata.json
 * @param {{ versionRows: Array<[string, string]>, application: string[], restrictions: string[], legacy: { rows: Array<[string, string]>, what: string, sources: string[], closing: string, extra?: string[] } }} spec
 */
function e301Sections(meta, spec) {
  const notRun = 'No realizada: ningún procedimiento se ejecutó en el Atlas.';
  return [
    section('estado', 'Estado de la información', [
      ...facts('Estado de la información verificada', [
        ['Estado de la fuente', coded(meta.estado_fuente)],
        ['Verificación documental (lote E3-01)', t(meta.fecha_verificacion)],
        ['Mantenimiento', t(meta.estado_mantenimiento)],
        ...spec.versionRows,
        ['Licencia', t(meta.licencia)],
      ]),
    ]),
    section('identificacion', 'Identificación técnica', [
      ...facts('Identificación técnica', [
        ['Tipo', t(meta.tipo)],
        ['Problema que resuelve', t(meta.problema_que_resuelve)],
        ['Funciones principales', t(meta.funciones_principales)],
      ]),
    ]),
    compatibilitySectionHtml({
      ...spec.platforms,
      requirements: [`Dependencias: ${meta.dependencias}`, `Requisitos: ${meta.requisitos}`],
      install: notRun,
      run: notRun,
    }),
    section('aplicaciones', 'Posibles aplicaciones', [
      ...spec.application.map((x) => p(t(x))),
      ...(spec.example ? evolExample(spec.example) : []),
    ]),
    section('limitaciones', 'Limitaciones y advertencias', [
      ...ul(meta.limites.map((x) => t(x))),
      ...spec.restrictions.flatMap((x) => contextBlock('historical', 'Advertencia del registro documental (redacción original)', [p(t(x), 'warning')])),
    ]),
    section('fuentes', 'Fuentes oficiales verificadas', [
      ...ul(officialSources(meta)),
      p(t('Fuentes registradas en metadata.json (registro_fuentes) y consultadas externamente; no se descargó ni instaló software.'), 'note'),
    ]),
    section('procedencia', 'Procedencia histórica', [
      HISTORY_NOTE,
      p(t(`Registro del expediente del ${spec.legacy.date}, con su redacción original. Los datos verificados de E3-01 (arriba) lo actualizan cuando difieren.`), 'note'),
      ...facts('Estados en el expediente anterior', spec.legacy.rows),
      `<h3>${t('Descripción del expediente')}</h3>`,
      p(t(spec.legacy.what)),
      ...(spec.legacy.extra ?? []),
      `<h3>${t('Fuentes consultadas en el expediente')}</h3>`,
      ...ul(spec.legacy.sources),
      p(t(spec.legacy.closing), 'muted'),
    ]),
  ];
}

/** Wording of the records of promptfoo and ART ("NO APROBADA / SIN PRUEBA LOCAL"). */
const NO_LOCAL_TEST = 'Sin prueba local registrada.';

const E301_FOOTER = 'Catálogo editorial basado en fuentes verificadas. Una referencia no es una instalación ni una prueba funcional.';

// ============================================================
// Priority fichas (E2 template): legacy content preserved
// ============================================================

const PRIORITY_FOOTER = 'Esta ficha documenta disponibilidad de fuente; no certifica la herramienta ni su presencia en el host.';

/**
 * @param {{ classification: string, catalogId?: string, checked: string, version: string, hostNote: string,
 *   platforms?: { mentioned?: string, requirements?: string }, application: string[], example?: string[],
 *   technical?: Array<[string, string]>, sources: Array<[string, string]>, sourcesNote: string, security: string[],
 *   history?: Array<[string, string]> }} spec
 */
function prioritySections({ classification, catalogId, checked, version, hostNote, platforms = {}, application, example, technical, sources, sourcesNote, security, history }) {
  return [
    section('estado', 'Estado de la información', [
      ...facts('Estado de la información', [
        ['Clasificación', t(classification)],
        catalogId ? ['Identificador de catálogo', code(catalogId)] : null,
        ['Estado del proyecto', t('Fuente y publicación oficial verificadas')],
        ['Comprobación documental', t(checked)],
        ['Versión de publicación consultada', t(version)],
      ]),
    ]),
    compatibilitySectionHtml({ ...platforms, install: hostNote, run: hostNote }),
    section('aplicaciones', 'Aplicaciones y escenarios de uso', [
      ...application.map((x) => p(t(x))),
      ...(example ? evolExample(example) : []),
    ]),
    ...(technical ? [section('datos', 'Datos técnicos', facts('Datos técnicos', technical.map(([k, v]) => [k, t(v)])))] : []),
    section('fuentes', 'Fuentes primarias', [...ul(sources.map(([href, label]) => source(href, label))), p(t(sourcesNote), 'note')]),
    section('limitaciones', 'Seguridad y limitaciones', security.map((x) => p(inline(x)))),
    ...(history
      ? [
          section('procedencia', 'Procedencia histórica', [
            HISTORY_NOTE,
            p(t('Redacción original del expediente documental, conservada como trazabilidad. No amplía ni reduce lo comprobado.'), 'note'),
            ...facts('Registro en el expediente anterior', history.map(([k, v]) => [k, t(v)])),
          ]),
        ]
      : []),
  ];
}

// ============================================================
// Pilot fichas
// ============================================================

export const FICHAS = {
  'threat-dragon': {
    footerNote: E301_FOOTER,
    sections: (meta) =>
      e301Sections(meta, {
        versionRows: [
          ['Release verificada', t(`${meta.version_release_verificada} (publicada ${meta.version_release_publicada})`)],
          ['Versión histórica (expediente v2.3.2)', `${code(meta.version_historica)} ${t('· histórica, no actual')}`],
        ],
        platforms: { mentioned: meta.sistema_operativo },
        application: [
          'Modelar las amenazas de una aplicación o sistema antes de implementar cambios sensibles, con diagramas, límites de confianza, flujos de datos y mitigaciones. Puede apoyar sesiones de revisión de arquitectura; no sustituye pruebas de seguridad.',
          'Permite documentar las amenazas con marcos como STRIDE y LINDDUN.',
        ],
        example: [
          'Modelar amenazas de Evol Guard, Evol Core y Memory Engine antes de implementar cambios sensibles. Puede apoyar sesiones de revisión de arquitectura; no sustituye pruebas de seguridad.',
          'Permite documentar las amenazas con marcos como STRIDE y LINDDUN, pero no implica que exista integración automática con Evol Guard.',
        ],
        restrictions: [],
        legacy: {
          date: '2026-11-22',
          rows: [
            ['Estado verificado', t('Repositorio y release oficiales')],
            ['Fecha', t('2026-11-22')],
            ['Versión oficial', t('2.6.2')],
            ['Instalación en CachyOS', t('No verificada')],
          ],
          what: 'Aplicación de modelado de amenazas para diagramas, límites de confianza, flujos de datos y mitigaciones.',
          extra: [
            p(t('La versión de la guía (2.2.0) es histórica. OWASP registra release 2.6.2. No se ha descargado ni ejecutado la aplicación y no se recomienda publicar diagramas confidenciales en servicios de terceros.')),
            p(`${t('Versión histórica registrada en el expediente documental v2.3.2:')} ${code('2.2.0')}.`),
          ],
          sources: [
            source('https://owasp.org/projects/threat-dragon', 'Página de proyecto OWASP'),
            source('https://github.com/OWASP/threat-dragon', 'Repositorio oficial'),
            source('https://github.com/OWASP/threat-dragon/releases', 'Releases verificadas'),
          ],
          closing: 'Fine Line Premium · Evol Tool Atlas',
        },
      }),
  },

  sagan: {
    footerNote: E301_FOOTER,
    descriptionFromMetadata: true,
    sections: (meta) =>
      e301Sections(meta, {
        versionRows: [
          ['Release verificada', t(`${meta.version_release_verificada} (publicada ${meta.version_release_publicada})`)],
          ['Versión del inventario antiguo', `${code('2.0.2')} ${t('· coincide con la release verificada')}`],
        ],
        platforms: { mentioned: meta.sistema_operativo },
        application: [
          'Estudiar correlación y clasificación de eventos sintéticos de servicios locales, sin capturar información privada ni activar supervisión persistente.',
        ],
        restrictions: [meta.advertencia],
        legacy: {
          date: '2026-11-22',
          rows: [
            ['Estado editorial', coded('FUENTE_PRIMARIA_VERIFICADA')],
            ['Versión del inventario antiguo', t('2.0.2 · no actual confirmada')],
            ['Prueba local', t('No realizada')],
            ['Fecha fuentes', t('2026-11-22')],
          ],
          what: 'Motor de análisis de eventos de seguridad basado en registros. Evalúa patrones sobre logs y puede complementar la observabilidad de un laboratorio Linux.',
          extra: [
            p(t('La advertencia del expediente sigue vigente sin cambios y se muestra en «Limitaciones y advertencias».'), 'note'),
          ],
          sources: [
            source('https://github.com/quadrantsec/sagan', 'Repositorio quadrantsec/sagan'),
            source('https://github.com/beave/sagan', 'Repositorio anterior beave/sagan', 'según registro_fuentes, solo contiene aviso de traslado'),
          ],
          closing:
            'Versión actual y mantenimiento no comprobados. Esta ficha documenta el proyecto, pero no valida instalaciones, binarios descargados ni seguridad del software.',
        },
      }),
  },

  nfcutils: {
    footerNote: E301_FOOTER,
    descriptionFromMetadata: true,
    sections: (meta) =>
      e301Sections(meta, {
        versionRows: [
          ['Versión declarada', `${code(meta.version_declarada)} ${t(`· ${meta.version_declarada_fuente}`)}`],
          ['Versión del inventario antiguo', `${code('61.49aa178')} ${t(`· ${meta.nota_version_historica}`)}`],
        ],
        platforms: { inferred: meta.sistema_operativo },
        application: [
          'Documentar pruebas de interoperabilidad en dispositivos NFC propios, con hardware autorizado y datos de prueba.',
        ],
        restrictions: [meta.advertencia],
        legacy: {
          date: '2026-11-22',
          rows: [
            ['Estado editorial', coded('FUENTE_PRIMARIA_VERIFICADA_HEREDADA')],
            ['Versión del inventario antiguo', t('61.49aa178 · no actual confirmada')],
            ['Prueba local', t('No realizada')],
            ['Fecha fuentes', t('2026-11-22')],
          ],
          what: 'Utilidad simple para enumerar etiquetas NFC detectadas por un dispositivo compatible. Pertenece al ecosistema de herramientas nfc-tools.',
          extra: [
            p(t('La advertencia del expediente sigue vigente sin cambios y se muestra en «Limitaciones y advertencias».'), 'note'),
          ],
          sources: [
            source('https://nfc-tools.github.io/projects/nfcutils/', 'Página del proyecto (nfc-tools)'),
            source('https://github.com/nfc-tools/nfcutils', 'Repositorio nfc-tools/nfcutils'),
          ],
          closing:
            'Proyecto histórico; no consta mantenimiento actual. Esta ficha documenta el proyecto, pero no valida instalaciones, binarios descargados ni seguridad del software.',
        },
      }),
  },

  'secure-delete': {
    footerNote: E301_FOOTER,
    descriptionFromMetadata: true,
    sections: (meta) =>
      e301Sections(meta, {
        versionRows: [
          ['Versión upstream', code(meta.version_upstream)],
          [
            'Versión de distribución',
            t(`Debian trixie ${meta.version_distribucion.debian_trixie} · Debian sid ${meta.version_distribucion.debian_sid}`),
          ],
          ['Versión del inventario antiguo', `${code('1.b63d814')} ${t(`· ${meta.nota_version_historica}`)}`],
        ],
        platforms: { mentioned: meta.sistema_operativo },
        application: [
          'Comparar mecanismos de eliminación de datos y documentar limitaciones frente a cifrado por volumen, borrado criptográfico y retención de snapshots.',
        ],
        restrictions: [meta.advertencia],
        legacy: {
          date: '2026-11-22',
          rows: [
            ['Estado editorial', coded('DISTRIBUCION_VERIFICADA_HEREDADA')],
            ['Versión del inventario antiguo', t('1.b63d814 · no actual confirmada')],
            ['Prueba local', t('No realizada')],
            ['Fecha fuentes', t('2026-11-22')],
          ],
          what: 'Conjunto histórico de utilidades para sobrescritura de archivos y espacios libres en determinados soportes. Se conserva como referencia de análisis de sanitización.',
          extra: [
            p(t('No prometer borrado irrecuperable en SSD, Btrfs, snapshots, copy-on-write, remapeo de bloques o backups. No ejecutar sobre el disco anfitrión ni sobre recuerdos reales. El sitio THC del catálogo no identifica el recurso; se verificó espejo histórico y paquete Debian.'), 'warning'),
          ],
          sources: [source('https://packages.debian.org/trixie/secure-delete', 'Paquete Debian (trixie)')],
          closing:
            'Utilidad heredada; la fuente GitHub consultada es un espejo, no upstream. Esta ficha documenta el proyecto, pero no valida instalaciones, binarios descargados ni seguridad del software.',
        },
      }),
  },

  semgrep: {
    footerNote: PRIORITY_FOOTER,
    sections: () =>
      prioritySections({
        classification: 'Auditoría · SAST · Ficha individual',
        checked: 'Comprobación documental del 22 de noviembre de 2026.',
        version: '1.186.0',
        hostNote: 'No verificada: el Atlas no instaló ni ejecutó la herramienta.',
        application: [
          'Auditoría automatizada de repositorios de software y comprobaciones en integración continua (CI) mediante reglas explícitas de análisis estático.',
        ],
        example: [
          'Auditoría automatizada de repositorios EVOL y comprobaciones en CI con reglas explícitas.',
          'Candidata para análisis estático de los repositorios de Evol OS, Evol Guard y Evol Memory Engine.',
        ],
        history: [['Instalación y funcionamiento', 'Instalación y funcionamiento en CachyOS: no verificados.']],
        sources: [
          ['https://github.com/semgrep/semgrep', 'Repositorio oficial'],
          ['https://github.com/semgrep/semgrep/releases', 'Publicaciones oficiales'],
        ],
        sourcesNote: 'Las fuentes fueron consultadas externamente; no se descargó ni instaló software.',
        security: [
          'Los hallazgos requieren revisión humana. Comprobar política de telemetría y la configuración elegida antes de conectar repositorios privados.',
          'La guía documental registra 1.183.0; la fuente oficial presenta 1.186.0 como versión reciente el 18-11-2026. No se validó instalación local.',
        ],
      }),
  },

  'cargo-fuzz': {
    footerNote: PRIORITY_FOOTER,
    sections: () =>
      prioritySections({
        classification: 'Pruebas y auditoría técnica · Fuzzing · Ficha individual',
        catalogId: 'AT-SEC-003',
        checked: 'Comprobación documental del 7 de diciembre de 2026.',
        version: '0.13.2',
        hostNote: 'Instalación y funcionamiento en el host: no verificados.',
        platforms: {
          official: 'Linux y macOS (x86-64 y AArch64); Windows no soportado oficialmente.',
          mentioned: 'Linux y macOS (x86-64 y AArch64); Windows no soportado oficialmente',
          requirements: 'Rust nightly, LLVM con soporte de sanitizers, compilador C++ con C++11.',
        },
        application: ['Fuzzing de parsers y rutas de entrada no confiable en proyectos Rust.'],
        example: ['Fuzzing de parsers y rutas de entrada no confiable en componentes Rust de EVOL.'],
        technical: [
          ['Licencia', 'MIT OR Apache-2.0'],
          ['Mantenimiento', 'ACTIVO · última release 0.13.2 (2026-06-09)'],
        ],
        sources: [
          ['https://github.com/rust-fuzz/cargo-fuzz', 'Repositorio oficial'],
          ['https://rust-fuzz.github.io/book/cargo-fuzz.html', 'Rust Fuzz Book'],
          ['https://crates.io/crates/cargo-fuzz', 'Registro en crates.io'],
          ['https://github.com/rust-fuzz/cargo-fuzz/blob/0.13.2/src/main.rs', 'Código CLI en el tag 0.13.2'],
        ],
        sourcesNote: 'Las fuentes fueron consultadas externamente; no se descargó ni instaló software durante la compilación del Atlas.',
        security: [
          'Ejecutar en un entorno aislado y con límites de CPU, memoria, tiempo y disco.',
          'Disponibilidad y versión verificadas externamente; la evidencia disponible solo confirma `cargo-fuzz 0.13.2`, no una campaña de fuzzing.',
        ],
      }),
  },

  'mcp-inspector': {
    footerNote: PRIORITY_FOOTER,
    sections: () =>
      prioritySections({
        classification: 'Pruebas y auditoría técnica · MCP · Ficha individual',
        catalogId: 'AT-SEC-004',
        checked: 'Comprobación documental del 7 de diciembre de 2026.',
        version: '2.18.0',
        hostNote: 'Instalación y funcionamiento en el host: no verificados.',
        platforms: {
          mentioned: 'Linux, macOS y Windows con Node.js 22.23.4+, 24.22.1+ o 26.12.1+',
          requirements: 'Node.js y npm/npx; servidor MCP local o remoto.',
        },
        application: ['Verificar contratos, herramientas y recursos de servidores MCP antes de conectarlos a agentes.'],
        example: ['Verificar contratos, herramientas y recursos de servidores MCP de EVOL antes de conectarlos a agentes.'],
        technical: [
          ['Licencia', 'Apache-2.0 (transición desde MIT; revisar LICENSE)'],
          ['Mantenimiento', 'ACTIVO · última release 2.18.0 (2026-12-05)'],
        ],
        sources: [
          ['https://github.com/modelcontextprotocol/inspector', 'Repositorio oficial'],
          ['https://www.npmjs.com/package/@modelcontextprotocol/inspector', 'Paquete npm'],
          ['https://modelcontextprotocol.io/', 'Documentación MCP'],
        ],
        sourcesNote: 'Las fuentes fueron consultadas externamente; no se descargó ni instaló software durante la compilación del Atlas.',
        security: [
          'Un servidor MCP puede exponer herramientas con efectos destructivos; inspeccionar primero el contrato y usar un servidor de pruebas.',
          'No se localizó evidencia de ejecución de MCP Inspector en los espacios de trabajo revisados.',
        ],
      }),
  },

  promptfoo: {
    footerNote: 'Documentación estática · sin instalaciones ni scripts externos · 2026-11-22',
    sections: () => [
      section('procedencia', 'Procedencia histórica', [
        HISTORY_NOTE,
        ...facts('Estados en el expediente anterior', [
          ['Referencia del expediente', code('FICHA / 13')],
          ['Estado de fuente', coded('FUENTE EXTERNA COMPROBADA')],
          ['Mantenimiento', coded('EVALUACION')],
          ['Versión del inventario antiguo', t('0.120.20 · no confirmada como actual')],
          ['Estado operativo EVOL', coded('NO APROBADA / SIN PRUEBA LOCAL')],
        ]),
      ]),
      compatibilitySectionHtml({ install: NO_LOCAL_TEST, run: NO_LOCAL_TEST }),
      section('aplicaciones', 'Posibles aplicaciones', [
        p(t('Pruebas de regresión de prompts, flujos y defensas de agentes y aplicaciones LLM.')),
        ...evolExample(['Regresiones de prompts, flujos y defensas de agentes EVOL.']),
      ]),
      section('fuentes', 'Fuente comprobada', ul([source('https://github.com/promptfoo/promptfoo', 'Repositorio promptfoo/promptfoo')])),
      section('limitaciones', 'Restricciones', [
        p(t('Configurar explícitamente el uso offline para evitar envío no deseado de datos.'), 'warning'),
      ]),
      section('integracion', 'Verificaciones pendientes', [
        p(t('La existencia de un repositorio o canal de distribución no demuestra mantenimiento actual, licencia adecuada, seguridad ni compatibilidad con un sistema operativo determinado.'), 'muted'),
      ]),
    ],
  },

  'adversarial-robustness-toolbox': {
    footerNote: 'Documentación estática · sin instalaciones ni scripts externos · 2026-11-22',
    sections: () => [
      section('procedencia', 'Procedencia histórica', [
        HISTORY_NOTE,
        ...facts('Estados en el expediente anterior', [
          ['Referencia del expediente', code('FICHA / 13')],
          ['Estado de fuente', coded('FUENTE EXTERNA COMPROBADA')],
          ['Mantenimiento', coded('EVALUACION')],
          ['Versión del inventario antiguo', t('1.20.1.r258.ge8cfffd · no confirmada como actual')],
          ['Estado operativo EVOL', coded('NO APROBADA / SIN PRUEBA LOCAL')],
        ]),
      ]),
      compatibilitySectionHtml({ install: NO_LOCAL_TEST, run: NO_LOCAL_TEST }),
      section('aplicaciones', 'Posibles aplicaciones', [
        p(t('Pruebas de robustez de modelos de aprendizaje automático, con corpus sintéticos.')),
        ...evolExample(['Pruebas de robustez en modelos del laboratorio, con corpus sintéticos.']),
      ]),
      section(
        'fuentes',
        'Fuente comprobada',
        ul([source('https://github.com/Trusted-AI/adversarial-robustness-toolbox', 'Repositorio Trusted-AI/adversarial-robustness-toolbox')]),
      ),
      section('limitaciones', 'Restricciones', [p(t('Confirmar versión y licencias de dependencias antes del uso.'), 'warning')]),
      section('integracion', 'Verificaciones pendientes', [
        p(t('La existencia de un repositorio o canal de distribución no demuestra mantenimiento actual, licencia adecuada, seguridad ni compatibilidad con un sistema operativo determinado.'), 'muted'),
      ]),
    ],
  },

  '0trace': {
    footerNote: 'EVOL Tool Atlas · Catálogo documental · 2026-11-22',
    sections: () => [
      section('estado', 'Estado de la información', [
        p(`${t('Ficha documental de')} <strong>Scanner</strong>. ${t('El registro documental la describe como: «A hop enumeration tool.».')}`),
        ...facts('Estado de la información', [
          ['Fuente', t('Identidad registrada en expediente previo')],
          ['Versión del expediente', t('1.5 (no necesariamente vigente)')],
          ['Estado de verificación', t('Sin instalación ni prueba funcional')],
          ['Licencia', t('No verificada individualmente')],
        ]),
        p(
          `<strong>${t('Alcance de validación.')}</strong> ${t('Procedencia reflejada en expediente v2.3.2, no revalidada públicamente en esta entrega. Disponibilidad actual, compatibilidad y seguridad de instalación no demostradas. Esta ficha no representa aprobación de uso productivo.')}`,
          'notice',
        ),
      ]),
      compatibilitySectionHtml({ install: 'Sin instalación ni prueba funcional.', run: 'Sin instalación ni prueba funcional.' }),
      section('procedencia', 'Procedencia', [
        ...ul([source('https://jon.oberheide.org/0trace/', 'Abrir fuente identificada')]),
        p(`<strong>${t('Dirección histórica de referencia:')}</strong> <span class="mono">${t('http://jon.oberheide.org/0trace/')}</span>`),
      ]),
      section('uso', 'Uso y revisión', [
        p(t('Consultar documentación oficial y licencia; evaluar el origen, dependencias, fechas de publicación y vulnerabilidades antes de ejecutar. Probar exclusivamente en un laboratorio aislado o sistemas autorizados.')),
      ]),
      section('evidencia', 'Evidencia archivada', [
        HISTORY_NOTE,
        p(`${t('Tipo de fuente:')} ${coded('OFICIAL_VERIFICADO')}. ${t('Comprobación del expediente:')} ${code('2026-11-21')}. ${t('Versión histórica declarada:')} ${code('1.5')}.`),
        p(t('Redacción original del expediente: «Estado en CachyOS: Sin instalación ni prueba funcional».'), 'note'),
      ]),
    ],
  },
};

// ============================================================
// Category index (Scanner)
// ============================================================

export const SCANNER_INDEX = {
  file: '02-catalogo/seguridad/catalogo/scanner/index.html',
  /** Always visible: the absence of functional certification (VIS-CLOSE-02). */
  introHtml:
    '      <p class="notice">La inclusión de una ficha no acredita instalación, funcionamiento ni seguridad del programa en ningún sistema operativo. Las entradas no verificadas o históricas se excluyeron del índice operativo.</p>',
  /** Secondary explanation, inside the disclosure before the legend. */
  introDetailsHtml:
    '        <p>Cada tarjeta muestra por separado el nivel ATDS validado, el nivel candidato y la procedencia histórica de la entrada:</p>',
  footerNote: 'Fuente documental v2.3.2 · Documentación offline',
  /** Historical provenance labels of the legacy cards (scripts/html-pilot/scanner-provenance.json). */
  provenanceFile: 'scripts/html-pilot/scanner-provenance.json',
};
