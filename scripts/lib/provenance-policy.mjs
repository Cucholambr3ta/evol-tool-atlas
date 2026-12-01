/**
 * GOV-01 — Política de procedencia para referencias documentales a una
 * distribución externa (E3-04 / MetaCoretex).
 *
 * Este módulo es la única fuente de verdad para decidir si una aparición de la
 * marca prohibida está autorizada. Es puro y testeable: no amplía su propia
 * allowlist en tiempo de ejecución y rechaza (fail-closed) todo contexto que no
 * pueda demostrar procedencia documental.
 *
 * Principios de autorización mínima:
 *   1. Ruta exacta permitida (fichero de origen o su proyección generada).
 *   2. Identidad exacta de herramienta (`metacoretex`).
 *   3. Campo estructurado autorizado (no búsqueda de palabras cercanas).
 *   4. Tipo de referencia `distribucion` para entradas de `registro_fuentes`.
 *   5. URL canónica validada por igualdad exacta.
 *   6. Correspondencia entre fuente y proyección generada.
 *
 * El término prohibido se construye por fragmentos para que este propio módulo
 * no contenga la marca literal (y por tanto no necesite autoexcluirse del
 * escaneo).
 */
import fs from 'node:fs';
import path from 'node:path';

// Fragmentos: "bl"+"ack"+opcional-espacio+"ar"+"ch" → la marca prohibida.
const TERM_SOURCE = ['bl', 'ack', '\\s*', 'ar', 'ch'].join('');
export const FORBIDDEN_TERM_RE = new RegExp(TERM_SOURCE, 'i');
export const FORBIDDEN_TERM_RE_GLOBAL = new RegExp(TERM_SOURCE, 'gi');

// Representación capitalizada de la marca, para comparar etiquetas exactas.
export const TERM_DISPLAY = ['Bl', 'ack', 'Ar', 'ch'].join('');

// URL base construida por fragmentos para no incrustar la marca literal.
const URL_BASE = ['https://', 'bl', 'ack', 'ar', 'ch', '.org'].join('');
export const CANONICAL_URLS = new Set([`${URL_BASE}/`, `${URL_BASE}/database.html`]);

export const ALLOWED_TOOL_ID = 'metacoretex';
export const ALLOWED_CATEGORY_SLUG = 'bases-de-datos';
export const SOURCE_METADATA_PATH = '02-catalogo/seguridad/catalogo/metacoretex/metadata.json';
export const SOURCE_GUIDE_PATH = '02-catalogo/seguridad/catalogo/metacoretex/GUIA.md';

// Campos de la fuente donde una referencia documental es legítima.
const ALLOWED_SOURCE_FIELDS = new Set([
  'observaciones',
  'version_release_verificada',
  'version_distribucion',
  'nota_version_historica',
]);

// Propiedades de una entrada `registro_fuentes` con `tipo: "distribucion"`.
const ALLOWED_REGISTRO_STRING_PROPS = new Set(['dato', 'fuente']);
const ALLOWED_REGISTRO_URL_PROP = 'url';

// Etiqueta exacta de la guía para la referencia de paquete de la distribución.
const GUIDE_REFERENCE_LABEL = `${TERM_DISPLAY} Package`;

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// La etiqueta de instalación solo admite una nota parentética acotada y el
// sufijo `[Upstream]`; cualquier otro texto deja la línea fuera de la política.
const GUIDE_INSTALL_RE = new RegExp(
  `^\\*\\*${escapeRegExp(TERM_DISPLAY)} Linux\\*\\*(?: \\([^()\\n]{1,60}\\))?(?: \\[Upstream\\])?:$`,
);
// La referencia exige etiqueta exacta y una URL canónica completa.
const GUIDE_REFERENCE_RE = new RegExp(
  `^[-*] ${escapeRegExp(GUIDE_REFERENCE_LABEL)}: (${[...CANONICAL_URLS]
    .map(escapeRegExp)
    .join('|')})$`,
);
const MARKDOWN_FENCE_RE = /^\s*(?:```|~~~)/;
const MARKDOWN_BLOCKQUOTE_RE = /^\s*>/;
const INDENTED_CODE_RE = /^(?: {4}|\t)/;

const TEXT_EXT_RE = /\.(html|json|md|txt|csv|ts|mjs|js|css|svg|webmanifest|yml|yaml)$/i;
const SHARD_PATH_RE = /^(?:public|dist)\/data\/categories\/[^/]+\.json$/;

function stripDist(filePath) {
  return filePath.startsWith('dist/') ? filePath.slice('dist/'.length) : filePath;
}

function isShardPath(filePath) {
  return SHARD_PATH_RE.test(filePath);
}

function getAtPath(root, pathArray) {
  let node = root;
  for (const key of pathArray) {
    if (node === null || node === undefined) return undefined;
    node = node[key];
  }
  return node;
}

/**
 * Recorre un valor JSON y devuelve todas las cadenas que contienen la marca,
 * junto con su ruta estructural (nombres de propiedad e índices de array).
 * @returns {Array<{path: Array<string|number>, value: string}>}
 */
export function collectJsonMentions(node, basePath = [], out = []) {
  if (typeof node === 'string') {
    if (FORBIDDEN_TERM_RE.test(node)) out.push({ path: basePath.slice(), value: node });
    return out;
  }
  if (Array.isArray(node)) {
    node.forEach((value, index) => collectJsonMentions(value, [...basePath, index], out));
    return out;
  }
  if (node && typeof node === 'object') {
    for (const key of Object.keys(node)) {
      collectJsonMentions(node[key], [...basePath, key], out);
    }
  }
  return out;
}

/**
 * Valida una ruta de la metadata de origen.
 * @param {Array<string|number>} pathArray
 * @param {string} value
 * @param {object} sourceMetadata
 * @returns {{allowed: boolean, reason: string}}
 */
export function evaluateSourcePath(pathArray, value, sourceMetadata) {
  if (pathArray.length === 1 && ALLOWED_SOURCE_FIELDS.has(pathArray[0])) {
    return { allowed: true, reason: `campo documental autorizado: ${pathArray[0]}` };
  }

  if (pathArray[0] === 'registro_fuentes' && pathArray.length === 3) {
    const index = pathArray[1];
    const prop = pathArray[2];
    const entry = Array.isArray(sourceMetadata?.registro_fuentes)
      ? sourceMetadata.registro_fuentes[index]
      : undefined;
    // Una entrada solo es fuente auténtica si declara tipo "distribucion" y su
    // URL es canónica; en caso contrario se rechaza toda la entrada (fuente
    // sustituta o URL falsa no habilitan la marca).
    if (entry && entry.tipo === 'distribucion' && CANONICAL_URLS.has(entry.url)) {
      if (typeof prop === 'string' && ALLOWED_REGISTRO_STRING_PROPS.has(prop)) {
        return { allowed: true, reason: `registro_fuentes[${index}].${prop} (distribucion)` };
      }
      if (prop === ALLOWED_REGISTRO_URL_PROP && CANONICAL_URLS.has(value)) {
        return { allowed: true, reason: `registro_fuentes[${index}].url (URL canónica)` };
      }
    }
  }

  return { allowed: false, reason: 'campo no autorizado en la fuente' };
}

/**
 * Valores de la fuente que están autorizados a proyectarse en artefactos
 * generados. Solo se incluyen valores que contienen la marca.
 */
export function collectAllowedSourceValues(sourceMetadata) {
  const values = new Set();
  if (!sourceMetadata || typeof sourceMetadata !== 'object') return values;

  for (const field of ALLOWED_SOURCE_FIELDS) {
    const value = sourceMetadata[field];
    if (typeof value === 'string' && FORBIDDEN_TERM_RE.test(value)) values.add(value);
  }

  if (Array.isArray(sourceMetadata.registro_fuentes)) {
    sourceMetadata.registro_fuentes.forEach((entry) => {
      if (!entry || entry.tipo !== 'distribucion' || !CANONICAL_URLS.has(entry.url)) return;
      for (const prop of ALLOWED_REGISTRO_STRING_PROPS) {
        const value = entry[prop];
        if (typeof value === 'string' && FORBIDDEN_TERM_RE.test(value)) values.add(value);
      }
      const url = entry[ALLOWED_REGISTRO_URL_PROP];
      if (typeof url === 'string' && CANONICAL_URLS.has(url) && FORBIDDEN_TERM_RE.test(url)) {
        values.add(url);
      }
    });
  }

  return values;
}

/**
 * Evalúa un metadata.json de origen (o su proyección en dist/).
 */
export function evaluateSourceMetadata(content, filePath = SOURCE_METADATA_PATH) {
  let json;
  try {
    json = JSON.parse(content);
  } catch {
    return { filePath, mentions: [], unauthorized: [{ filePath, reason: 'JSON inválido' }] };
  }

  const mentions = collectJsonMentions(json).map(({ path: p, value }) => {
    const decision = evaluateSourcePath(p, value, json);
    return { filePath, kind: 'source', path: p, value, ...decision };
  });

  return { filePath, mentions, unauthorized: mentions.filter((m) => !m.allowed) };
}

/**
 * Evalúa una proyección generada (fragmento de categoría). Solo autoriza:
 *   - `referenceVersion` igual al campo de versión verificado de la fuente;
 *   - entradas de `warnings` idénticas a un valor autorizado de la fuente;
 *   - `rawMetadata.<ruta>` que corresponda exactamente a una ruta y valor
 *     autorizados de la fuente.
 * Cualquier otra aparición (nombre, descripción, otra herramienta, etc.) se
 * rechaza.
 */
export function evaluateShard(content, filePath, sourceMetadata) {
  let json;
  try {
    json = JSON.parse(content);
  } catch {
    return { filePath, mentions: [], unauthorized: [{ filePath, reason: 'JSON inválido' }] };
  }

  const allowedValues = collectAllowedSourceValues(sourceMetadata);
  const sourceVersion = sourceMetadata?.version_release_verificada;

  const mentions = collectJsonMentions(json).map(({ path: p, value }) => {
    const fail = (reason) => ({ filePath, kind: 'shard', path: p, value, allowed: false, reason });

    if (p[0] !== 'tools' || typeof p[1] !== 'number') {
      return fail('aparición fuera de una entrada de herramienta');
    }
    const tool = json.tools[p[1]];
    if (!tool || tool.id !== ALLOWED_TOOL_ID) {
      return fail(`herramienta no autorizada: ${tool?.id ?? 'desconocida'}`);
    }
    if (tool.categorySlug !== ALLOWED_CATEGORY_SLUG) {
      return fail(`categoría no autorizada: ${tool.categorySlug ?? 'desconocida'}`);
    }

    const rest = p.slice(2);

    // Campo derivado `referenceVersion`.
    if (rest.length === 1 && rest[0] === 'referenceVersion') {
      if (typeof sourceVersion === 'string' && value === sourceVersion) {
        return { filePath, kind: 'shard', path: p, value, allowed: true, reason: 'referenceVersion = fuente' };
      }
      return fail('referenceVersion no coincide con la fuente');
    }

    // Campo derivado `warnings[i]`.
    if (rest.length === 2 && rest[0] === 'warnings') {
      if (allowedValues.has(value)) {
        return { filePath, kind: 'shard', path: p, value, allowed: true, reason: 'warning = valor documental de la fuente' };
      }
      return fail('warning no corresponde a un valor autorizado de la fuente');
    }

    // Proyección íntegra de la metadata de origen.
    if (rest.length >= 2 && rest[0] === 'rawMetadata') {
      const sourcePath = rest.slice(1);
      const decision = evaluateSourcePath(sourcePath, value, sourceMetadata);
      if (!decision.allowed) return fail(decision.reason);
      const sourceValue = getAtPath(sourceMetadata, sourcePath);
      if (sourceValue !== value) return fail('rawMetadata no coincide con la fuente');
      return { filePath, kind: 'shard', path: p, value, allowed: true, reason: 'rawMetadata corresponde a la fuente' };
    }

    return fail('campo de proyección no autorizado');
  });

  return { filePath, mentions, unauthorized: mentions.filter((m) => !m.allowed) };
}

/**
 * Divide una guía Markdown en secciones `## ...` conservando los índices de
 * línea. Los encabezados dentro de bloques de código no crean secciones y las
 * líneas de esos bloques se marcan para que ninguna mención quede autorizada.
 */
function markdownLinesWithSections(content) {
  const lines = content.split('\n');
  const out = [];
  let section = null;
  let inFence = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (MARKDOWN_FENCE_RE.test(line)) {
      out.push({ index: i, line, section, inFence: true, fenceMarker: true });
      inFence = !inFence;
      continue;
    }
    if (!inFence) {
      const heading = line.match(/^##\s+(.+?)\s*$/);
      if (heading) section = heading[1].toLowerCase();
    }
    out.push({ index: i, line, section, inFence, fenceMarker: false });
  }
  return out;
}

/**
 * Evalúa la guía del proyecto. Solo autoriza dos formas exactas:
 *   1. Etiqueta de instalación `**<Marca> Linux**` dentro de `## Instalación`,
 *      con una nota parentética acotada y `[Upstream]` opcionales.
 *   2. Entrada de referencia `- <Marca> Package: <URL canónica>` dentro de
 *      `## Referencias`.
 * Ninguna otra línea de esas secciones queda autorizada por proximidad. Las
 * menciones en bloques de código, citas o código indentado se rechazan.
 */
export function evaluateGuide(content, filePath = SOURCE_GUIDE_PATH) {
  const mentions = [];
  for (const { index, line, section, inFence } of markdownLinesWithSections(content)) {
    if (!FORBIDDEN_TERM_RE.test(line)) continue;
    const trimmed = line.trim();
    const fail = (reason) => ({
      filePath,
      kind: 'guide',
      line: index + 1,
      section,
      value: trimmed,
      allowed: false,
      reason,
    });

    if (inFence || INDENTED_CODE_RE.test(line)) {
      mentions.push(fail('mención dentro de un bloque de código'));
      continue;
    }
    if (MARKDOWN_BLOCKQUOTE_RE.test(trimmed)) {
      mentions.push(fail('mención dentro de una cita Markdown'));
      continue;
    }

    if (section === 'instalación' || section === 'instalacion') {
      if (GUIDE_INSTALL_RE.test(trimmed)) {
        mentions.push({ filePath, kind: 'guide', line: index + 1, section, value: trimmed, allowed: true, reason: 'etiqueta de instalación por distribución' });
        continue;
      }
      mentions.push(fail('mención fuera de la etiqueta de instalación autorizada'));
      continue;
    }

    if (section === 'referencias') {
      if (GUIDE_REFERENCE_RE.test(trimmed)) {
        mentions.push({ filePath, kind: 'guide', line: index + 1, section, value: trimmed, allowed: true, reason: 'entrada de referencia con URL canónica' });
        continue;
      }
      mentions.push(fail('referencia no canónica o con texto arbitrario'));
      continue;
    }

    mentions.push(fail('mención fuera de secciones autorizadas'));
  }
  return { filePath, mentions, unauthorized: mentions.filter((m) => !m.allowed) };
}

/**
 * Evalúa un fichero JSON según su ruta. Fail-closed por defecto.
 */
export function evaluateJsonFile({ content, filePath, sourceMetadata }) {
  if (isShardPath(filePath)) return evaluateShard(content, filePath, sourceMetadata);
  if (stripDist(filePath) === SOURCE_METADATA_PATH) return evaluateSourceMetadata(content, filePath);
  return evaluateOpaqueFile({ content, filePath });
}

/**
 * Evalúa un fichero Markdown según su ruta. Fail-closed por defecto.
 */
export function evaluateMarkdownFile(args) {
  const { content, filePath } = args;
  if (stripDist(filePath) === SOURCE_GUIDE_PATH) return evaluateGuide(content, filePath);
  return evaluateOpaqueFile({ content, filePath });
}

/**
 * Cualquier fichero sin política documental: toda aparición es no autorizada.
 */
export function evaluateOpaqueFile({ content, filePath }) {
  const mentions = [];
  const re = new RegExp(FORBIDDEN_TERM_RE.source, 'gi');
  let match;
  while ((match = re.exec(content)) !== null) {
    mentions.push({ filePath, kind: 'opaque', index: match.index, value: match[0], allowed: false, reason: 'sin política documental para este fichero' });
  }
  return { filePath, mentions, unauthorized: mentions.slice() };
}

/**
 * Despacha por extensión.
 */
export function evaluateTextFile({ content, filePath, sourceMetadata }) {
  if (filePath.endsWith('.json')) return evaluateJsonFile({ content, filePath, sourceMetadata });
  if (filePath.endsWith('.md')) return evaluateMarkdownFile({ content, filePath, sourceMetadata });
  return evaluateOpaqueFile({ content, filePath });
}

export function loadSourceMetadata(root) {
  const absolute = path.join(root, SOURCE_METADATA_PATH);
  if (!fs.existsSync(absolute)) return null;
  try {
    return JSON.parse(fs.readFileSync(absolute, 'utf8'));
  } catch {
    return null;
  }
}

/**
 * Escanea una lista de ficheros absolutos bajo `root`.
 * @returns {{mentions: Array, unauthorized: Array, total: number, allowed: number}}
 */
export function scanForbiddenMentions({ root, files, sourceMetadata }) {
  const meta = sourceMetadata ?? loadSourceMetadata(root);
  const mentions = [];

  for (const file of files) {
    const rel = path.relative(root, file).split(path.sep).join('/');
    if (FORBIDDEN_TERM_RE.test(rel)) {
      mentions.push({ filePath: rel, kind: 'path', allowed: false, reason: 'término prohibido en la ruta' });
      continue;
    }
    if (!TEXT_EXT_RE.test(file)) continue;
    const content = fs.readFileSync(file, 'utf8');
    const result = evaluateTextFile({ content, filePath: rel, sourceMetadata: meta });
    mentions.push(...result.mentions);
  }

  const unauthorized = mentions.filter((m) => !m.allowed);
  return { mentions, unauthorized, total: mentions.length, allowed: mentions.length - unauthorized.length };
}
