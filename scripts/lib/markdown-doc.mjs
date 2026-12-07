/**
 * Zero-dependency safe Markdown parser, guide splitter, frontmatter extractor,
 * and HTML renderer shared between the PWA (DOM builder) and Node generators.
 *
 * Security invariants:
 *  - No raw HTML is interpreted: tags like <script>, <img>, <iframe>, <svg>
 *    stay inert literal text in every surface.
 *  - Links allow strictly http:, https:, safe #fragment anchors, or (when toolDir
 *    is given) normalized catalog-relative paths inside that tool's directory.
 *  - Inline images ![alt](url) never embed remote active media; they degrade to
 *    safe descriptive text.
 *  - Fenced code blocks are tokenized before heading detection, so shell `#`
 *    comments or Rust `#[test]` attributes are never treated as headings.
 */

const SAFE_FRAGMENT_RE = /^#[a-zA-Z0-9._:-]+$/;
const CATALOG_ROOT_RE = /^(02-catalogo|05-referencias|skills|docs\/atds)\//;

function hasControlOrNull(value) {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code < 32 || code === 127) return true;
  }
  return false;
}

function stripAsciiControlsAndSpaces(value) {
  let out = '';
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code <= 32 || code === 127) continue;
    out += value[i];
  }
  return out;
}

function decodeHtmlEntities(value) {
  let current = value;
  for (let pass = 0; pass < 2; pass++) {
    const next = current
      .replace(/&#x([0-9a-f]+);?/gi, (_, hex) => {
        const cp = Number.parseInt(hex, 16);
        return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
      })
      .replace(/&#(\d+);?/g, (_, dec) => {
        const cp = Number.parseInt(dec, 10);
        return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
      })
      .replace(/&colon;/gi, ':')
      .replace(/&tab;/gi, '\t')
      .replace(/&newline;/gi, '\n')
      .replace(/&amp;/gi, '&');
    if (next === current) break;
    current = next;
  }
  return current;
}

function normalizePosix(posixPath) {
  const parts = posixPath.split('/');
  const stack = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') {
      if (stack.length === 0) return null;
      stack.pop();
    } else {
      stack.push(part);
    }
  }
  return stack.join('/');
}

/**
 * Sanitize a Markdown link target. Returns null if disallowed.
 *
 * @param {string | null | undefined} rawHref
 * @param {{ toolDir?: string }} [options]
 * @returns {{ href: string, external: boolean, fragment: boolean, catalogPath?: string } | null}
 */
export function sanitizeMarkdownHref(rawHref, options = {}) {
  if (typeof rawHref !== 'string') return null;
  const trimmed = rawHref.trim();
  if (!trimmed || hasControlOrNull(trimmed)) return null;

  const decoded = decodeHtmlEntities(trimmed);
  if (hasControlOrNull(decoded)) return null;

  const schemeProbe = stripAsciiControlsAndSpaces(decoded).toLowerCase();
  if (schemeProbe.startsWith('//')) return null;

  const schemeMatch = /^([a-z][a-z0-9+.-]*):/.exec(schemeProbe);
  if (schemeMatch) {
    const scheme = schemeMatch[1];
    if (scheme !== 'http' && scheme !== 'https') return null;
    if (/[\s"'<>\\]/.test(trimmed)) return null;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
      return { href: trimmed, external: true, fragment: false };
    } catch {
      return null;
    }
  }

  if (trimmed.startsWith('#')) {
    return SAFE_FRAGMENT_RE.test(trimmed)
      ? { href: trimmed, external: false, fragment: true }
      : null;
  }

  // Relative path: only allowed when anchored inside an explicit catalog toolDir.
  if (!options.toolDir) return null;
  if (trimmed.startsWith('/') || trimmed.includes('\\') || /%(2e|2f|5c|00)/i.test(trimmed)) {
    return null;
  }
  const hashIdx = trimmed.indexOf('#');
  const queryIdx = trimmed.indexOf('?');
  if (queryIdx !== -1) return null;
  const filePart = hashIdx === -1 ? trimmed : trimmed.slice(0, hashIdx);
  const fragPart = hashIdx === -1 ? '' : trimmed.slice(hashIdx);
  if (fragPart && !SAFE_FRAGMENT_RE.test(fragPart)) return null;
  if (!filePart) return null;

  const cleanToolDir = normalizePosix(options.toolDir.replace(/^\/+|\/+$/g, ''));
  if (!cleanToolDir || !CATALOG_ROOT_RE.test(`${cleanToolDir}/`)) return null;

  const resolved = normalizePosix(`${cleanToolDir}/${filePart}`);
  if (!resolved || (!resolved.startsWith(`${cleanToolDir}/`) && resolved !== cleanToolDir)) {
    return null;
  }
  if (!/^[a-z0-9._/-]+$/i.test(resolved)) return null;

  return {
    href: `${resolved}${fragPart}`,
    catalogPath: resolved,
    external: false,
    fragment: false,
  };
}

/**
 * Extract initial YAML frontmatter without losing the original raw string.
 *
 * @param {string} raw
 */
export function parseFrontmatter(raw) {
  const normalized = String(raw ?? '').replace(/\r\n?/g, '\n');
  const match = /^---\n([\s\S]*?)\n---(?:\n([\s\S]*))?$/.exec(normalized);
  if (!match) {
    return {
      raw: String(raw ?? ''),
      hasFrontmatter: false,
      frontmatter: [],
      body: normalized,
    };
  }
  const block = match[1] ?? '';
  const body = match[2] ?? '';
  const frontmatter = [];
  for (const line of block.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const colonIdx = trimmed.indexOf(':');
    if (colonIdx <= 0) continue;
    const key = trimmed.slice(0, colonIdx).trim();
    const value = trimmed.slice(colonIdx + 1).trim();
    frontmatter.push({ key, value });
  }
  return {
    raw: String(raw ?? ''),
    hasFrontmatter: true,
    frontmatter,
    body,
  };
}

/**
 * Parse inline Markdown spans into safe AST tokens.
 *
 * @param {string} text
 * @param {{ toolDir?: string }} [options]
 */
export function parseMarkdownInlines(text, options = {}) {
  const src = String(text ?? '');
  const nodes = [];
  let i = 0;

  const pushText = (value) => {
    if (!value) return;
    const prev = nodes[nodes.length - 1];
    if (prev && prev.type === 'text') prev.value += value;
    else nodes.push({ type: 'text', value });
  };

  while (i < src.length) {
    const ch = src[i];

    // Escaped ASCII punctuation: \* \[ etc.
    if (ch === '\\' && i + 1 < src.length && /[\\`*_{}[\]()#+\-.!|>~]/.test(src[i + 1])) {
      pushText(src[i + 1]);
      i += 2;
      continue;
    }

    // Inline code span (supports `code` or ``code``)
    if (ch === '`') {
      let tickLen = 1;
      while (src[i + tickLen] === '`') tickLen++;
      const fence = '`'.repeat(tickLen);
      const closeIdx = src.indexOf(fence, i + tickLen);
      if (closeIdx !== -1 && (closeIdx + tickLen >= src.length || src[closeIdx + tickLen] !== '`')) {
        nodes.push({ type: 'code', value: src.slice(i + tickLen, closeIdx) });
        i = closeIdx + tickLen;
        continue;
      }
      pushText(fence);
      i += tickLen;
      continue;
    }

    // Image syntax ![alt](url) — neutralized completely into inert text (no remote media)
    if (ch === '!' && src[i + 1] === '[') {
      const closeBracket = src.indexOf(']', i + 2);
      if (closeBracket !== -1 && src[closeBracket + 1] === '(') {
        const closeParen = findClosingParen(src, closeBracket + 2);
        if (closeParen !== -1) {
          const alt = src.slice(i + 2, closeBracket).trim();
          pushText(alt ? `[Imagen no incrustada: ${alt}]` : '[Imagen no incrustada]');
          i = closeParen + 1;
          continue;
        }
      }
    }

    // Standard Markdown link [label](url)
    if (ch === '[') {
      const closeBracket = findClosingBracket(src, i + 1);
      if (closeBracket !== -1 && src[closeBracket + 1] === '(') {
        const closeParen = findClosingParen(src, closeBracket + 2);
        if (closeParen !== -1) {
          const rawLabel = src.slice(i + 1, closeBracket);
          let rawUrl = src.slice(closeBracket + 2, closeParen).trim();
          // Strip optional title "..." or '...' at end of link target
          rawUrl = rawUrl.replace(/\s+(?:"[^"]*"|'[^']*')\s*$/, '').replace(/^<|>$/g, '').trim();
          const safe = sanitizeMarkdownHref(rawUrl, options);
          if (safe) {
            nodes.push({
              type: 'link',
              href: safe.href,
              external: safe.external,
              fragment: safe.fragment,
              catalogPath: safe.catalogPath,
              children: parseMarkdownInlines(rawLabel, options),
            });
          } else {
            pushText(rawLabel);
          }
          i = closeParen + 1;
          continue;
        }
      }
    }

    // Angle-bracket autolink <https://...> (never treats arbitrary <tag> as link)
    if (ch === '<') {
      const autoMatch = /^<(https?:\/\/[^\s<>]+)>/i.exec(src.slice(i));
      if (autoMatch) {
        const safe = sanitizeMarkdownHref(autoMatch[1], options);
        if (safe) {
          nodes.push({
            type: 'link',
            href: safe.href,
            external: true,
            fragment: false,
            children: [{ type: 'text', value: safe.href }],
          });
          i += autoMatch[0].length;
          continue;
        }
      }
    }

    // Bare HTTP(S) URL in text
    if (ch === 'h' && (src.startsWith('https://', i) || src.startsWith('http://', i))) {
      const prev = i > 0 ? src[i - 1] : '';
      if (!prev || /[\s([:>,]/.test(prev)) {
        const urlMatch = /^https?:\/\/[^\s<>]+/.exec(src.slice(i));
        if (urlMatch) {
          let candidate = urlMatch[0];
          // Trim trailing sentence punctuation; keep balanced parentheses if present
          while (candidate.length > 8 && /[.,:;!?'"`]/.test(candidate[candidate.length - 1])) {
            candidate = candidate.slice(0, -1);
          }
          while (candidate.endsWith(')') && countChar(candidate, ')') > countChar(candidate, '(')) {
            candidate = candidate.slice(0, -1);
          }
          const safe = sanitizeMarkdownHref(candidate, options);
          if (safe) {
            nodes.push({
              type: 'link',
              href: safe.href,
              external: true,
              fragment: false,
              children: [{ type: 'text', value: safe.href }],
            });
            i += candidate.length;
            continue;
          }
        }
      }
    }

    // Strikethrough ~~text~~
    if (ch === '~' && src[i + 1] === '~') {
      const close = src.indexOf('~~', i + 2);
      if (close > i + 2) {
        nodes.push({ type: 'del', children: parseMarkdownInlines(src.slice(i + 2, close), options) });
        i = close + 2;
        continue;
      }
    }

    // Bold + Italic ***text*** or ___text___
    if ((ch === '*' || ch === '_') && src[i + 1] === ch && src[i + 2] === ch) {
      const delim = ch.repeat(3);
      const close = src.indexOf(delim, i + 3);
      if (close > i + 3) {
        nodes.push({
          type: 'strong',
          children: [{ type: 'em', children: parseMarkdownInlines(src.slice(i + 3, close), options) }],
        });
        i = close + 3;
        continue;
      }
    }

    // Strong **text** or __text__
    if ((ch === '*' || ch === '_') && src[i + 1] === ch) {
      const delim = ch.repeat(2);
      const close = src.indexOf(delim, i + 2);
      if (close > i + 2 && (ch !== '_' || isWordBoundaryForUnderscore(src, i, close + 2))) {
        nodes.push({ type: 'strong', children: parseMarkdownInlines(src.slice(i + 2, close), options) });
        i = close + 2;
        continue;
      }
    }

    // Emphasis *text* or _text_
    if ((ch === '*' || ch === '_') && i + 1 < src.length && !/\s/.test(src[i + 1])) {
      const close = findClosingEmphasis(src, i + 1, ch);
      if (close > i + 1 && (ch !== '_' || isWordBoundaryForUnderscore(src, i, close + 1))) {
        nodes.push({ type: 'em', children: parseMarkdownInlines(src.slice(i + 1, close), options) });
        i = close + 1;
        continue;
      }
    }

    pushText(ch);
    i++;
  }

  return nodes;
}

function countChar(str, target) {
  let count = 0;
  for (let i = 0; i < str.length; i++) {
    if (str[i] === target) count++;
  }
  return count;
}

function isWordBoundaryForUnderscore(src, start, end) {
  const before = start > 0 ? src[start - 1] : ' ';
  const after = end < src.length ? src[end] : ' ';
  return !/[a-z0-9]/i.test(before) && !/[a-z0-9]/i.test(after);
}

function findClosingBracket(src, start) {
  let depth = 0;
  for (let i = start; i < src.length; i++) {
    if (src[i] === '\\') {
      i++;
      continue;
    }
    if (src[i] === '`') {
      const nextTick = src.indexOf('`', i + 1);
      if (nextTick !== -1) i = nextTick;
      continue;
    }
    if (src[i] === '[') depth++;
    else if (src[i] === ']') {
      if (depth === 0) return i;
      depth--;
    }
  }
  return -1;
}

function findClosingParen(src, start) {
  let depth = 0;
  for (let i = start; i < src.length; i++) {
    if (src[i] === '\\') {
      i++;
      continue;
    }
    if (src[i] === '(') depth++;
    else if (src[i] === ')') {
      if (depth === 0) return i;
      depth--;
    } else if (src[i] === '\n') {
      return -1;
    }
  }
  return -1;
}

function findClosingEmphasis(src, start, marker) {
  for (let i = start; i < src.length; i++) {
    if (src[i] === '\\') {
      i++;
      continue;
    }
    if (src[i] === '`') {
      const nextTick = src.indexOf('`', i + 1);
      if (nextTick !== -1) i = nextTick;
      continue;
    }
    if (src[i] === '\n') return -1;
    if (src[i] === marker && src[i - 1] !== ' ' && src[i + 1] !== marker) {
      return i;
    }
  }
  return -1;
}

function parseTableCells(line) {
  let trimmed = line.trim();
  if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
  if (trimmed.endsWith('|') && !trimmed.endsWith('\\|')) trimmed = trimmed.slice(0, -1);
  const cells = [];
  let cur = '';
  let inCode = false;
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === '\\' && i + 1 < trimmed.length && trimmed[i + 1] === '|') {
      cur += '|';
      i++;
      continue;
    }
    if (ch === '`') inCode = !inCode;
    if (ch === '|' && !inCode) {
      cells.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cells.push(cur.trim());
  return cells;
}

function parseTableSeparator(line) {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return null;
  const cells = parseTableCells(trimmed);
  if (cells.length === 0) return null;
  const aligns = [];
  for (const cell of cells) {
    if (!/^:?-{3,}:?$/.test(cell)) return null;
    if (cell.startsWith(':') && cell.endsWith(':')) aligns.push('center');
    else if (cell.endsWith(':')) aligns.push('right');
    else aligns.push('left');
  }
  return aligns;
}

function isHorizontalRule(line) {
  const trimmed = line.trim();
  return /^([-*_])(?:\s*\1){2,}$/.test(trimmed);
}

function parseHeading(line) {
  const m = /^(#{1,6})\s+(.+?)\s*#*\s*$/.exec(line);
  if (!m) return null;
  return { level: m[1].length, text: m[2] };
}

function parseFenceOpen(line) {
  const m = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
  if (!m) return null;
  const fenceChar = m[1][0];
  const fenceLen = m[1].length;
  const info = m[2].trim().split(/\s+/)[0] ?? '';
  if (fenceChar === '`' && m[2].includes('`')) return null;
  return { char: fenceChar, len: fenceLen, lang: info };
}

function isFenceClose(line, open) {
  const trimmed = line.trim();
  if (!trimmed) return false;
  for (let i = 0; i < trimmed.length; i++) {
    if (trimmed[i] !== open.char) return false;
  }
  return trimmed.length >= open.len;
}

function isListStart(line) {
  return /^( *)[-*+]\s+(.*)$/.exec(line) || /^( *)(\d{1,4})[.)]\s+(.*)$/.exec(line);
}

/**
 * Parse a Markdown string into structural block AST nodes.
 *
 * @param {string} markdown
 * @param {{ toolDir?: string }} [options]
 */
export function parseMarkdownBlocks(markdown, options = {}) {
  const lines = String(markdown ?? '').replace(/\r\n?/g, '\n').split('\n');
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (line.trim() === '') {
      i++;
      continue;
    }

    // Fenced code blocks
    const fence = parseFenceOpen(line);
    if (fence) {
      const codeLines = [];
      i++;
      while (i < lines.length && !isFenceClose(lines[i], fence)) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push({ type: 'codeBlock', lang: fence.lang, code: codeLines.join('\n') });
      continue;
    }

    // Headings
    const heading = parseHeading(line);
    if (heading) {
      blocks.push({
        type: 'heading',
        level: heading.level,
        inlines: parseMarkdownInlines(heading.text, options),
      });
      i++;
      continue;
    }

    // Horizontal rule
    if (isHorizontalRule(line)) {
      blocks.push({ type: 'hr' });
      i++;
      continue;
    }

    // Blockquote
    if (/^ {0,3}>/.test(line)) {
      const quoteLines = [];
      while (i < lines.length && /^ {0,3}>/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^ {0,3}>\s?/, ''));
        i++;
      }
      blocks.push({
        type: 'blockquote',
        blocks: parseMarkdownBlocks(quoteLines.join('\n'), options),
      });
      continue;
    }

    // GFM Table
    if (line.includes('|') && i + 1 < lines.length) {
      const aligns = parseTableSeparator(lines[i + 1]);
      if (aligns) {
        const headers = parseTableCells(line).map((cell) => parseMarkdownInlines(cell, options));
        const rows = [];
        i += 2;
        while (i < lines.length) {
          const rowLine = lines[i];
          if (!rowLine.trim() || !rowLine.includes('|') || parseFenceOpen(rowLine) || parseHeading(rowLine)) break;
          rows.push(parseTableCells(rowLine).map((cell) => parseMarkdownInlines(cell, options)));
          i++;
        }
        blocks.push({ type: 'table', aligns, headers, rows });
        continue;
      }
    }

    // Lists (unordered and ordered)
    const ulFirst = /^ {0,3}([-*+])\s+(.*)$/.exec(line);
    const olFirst = !ulFirst ? /^ {0,3}(\d{1,4})[.)]\s+(.*)$/.exec(line) : null;
    if (ulFirst || olFirst) {
      const ordered = Boolean(olFirst);
      const start = olFirst ? Number.parseInt(olFirst[1], 10) : 1;
      const items = [];

      while (i < lines.length) {
        const curLine = lines[i];
        const curMatch = ordered
          ? /^ {0,3}\d{1,4}[.)]\s+(.*)$/.exec(curLine)
          : /^ {0,3}[-*+]\s+(.*)$/.exec(curLine);
        if (!curMatch) break;

        const itemLines = [curMatch[1]];
        i++;

        while (i < lines.length) {
          const nextLine = lines[i];
          if (nextLine.trim() === '') {
            if (i + 1 < lines.length && /^ {2,}/.test(lines[i + 1]) && !parseFenceOpen(lines[i + 1])) {
              itemLines.push('');
              i++;
              continue;
            }
            break;
          }
          if (parseFenceOpen(nextLine) || parseHeading(nextLine) || isHorizontalRule(nextLine) || /^ {0,3}>/.test(nextLine)) {
            break;
          }
          if (/^ {0,3}(?:[-*+]|\d{1,4}[.)])\s+/.test(nextLine)) {
            break;
          }
          itemLines.push(nextLine.trimStart());
          i++;
        }

        const textJoined = itemLines.join(' ').replace(/\s+/g, ' ').trim();
        items.push({ inlines: parseMarkdownInlines(textJoined, options) });
      }

      blocks.push({ type: 'list', ordered, start, items });
      continue;
    }

    // Paragraph (coalesce contiguous plain lines until blank/block boundary)
    const paraLines = [];
    while (i < lines.length) {
      const pLine = lines[i];
      if (pLine.trim() === '') break;
      if (
        paraLines.length > 0 &&
        (parseFenceOpen(pLine) ||
          parseHeading(pLine) ||
          isHorizontalRule(pLine) ||
          /^ {0,3}>/.test(pLine) ||
          isListStart(pLine) ||
          (pLine.includes('|') && i + 1 < lines.length && parseTableSeparator(lines[i + 1])))
      ) {
        break;
      }
      paraLines.push(pLine.trimEnd());
      i++;
    }

    const joined = paraLines.join('\n').replace(/ {2}\n/g, '\n');
    const paraInlines = [];
    const splitBreaks = joined.split('\n');
    splitBreaks.forEach((segment, idx) => {
      if (idx > 0) paraInlines.push({ type: 'break' });
      paraInlines.push(...parseMarkdownInlines(segment, options));
    });
    blocks.push({ type: 'paragraph', inlines: paraInlines });
  }

  return blocks;
}

const INSTALL_CONFIG_HEADING_RE =
  /^(?:\d+\.\s*)?(?:requisitos|dependencias|autenticaci[oó]n|acceso\s+o\s+instalaci[oó]n|instalaci[oó]n|plataformas|verificaci[oó]n|configuraci[oó]n)(?=$|\s|[:·—-])/i;

/**
 * Split a guide's raw Markdown into authentic "Instalación y configuración" and
 * "Manual de utilización" slices using real level-2 headings, honoring fenced
 * code blocks so comments like `# Alpine Linux` or `#[test]` are never matched.
 * Falls back cleanly to `mode: 'full'` when separation is not natural.
 *
 * @param {string} markdown
 */
export function splitGuideSections(markdown) {
  const normalized = String(markdown ?? '').replace(/\r\n?/g, '\n');
  const lines = normalized.split('\n');
  let activeFence = null;
  const preambleLines = [];
  const sections = [];
  let currentSection = null;

  for (const line of lines) {
    if (activeFence) {
      if (isFenceClose(line, activeFence)) activeFence = null;
      if (currentSection) currentSection.lines.push(line);
      else preambleLines.push(line);
      continue;
    }

    const fence = parseFenceOpen(line);
    if (fence) {
      activeFence = fence;
      if (currentSection) currentSection.lines.push(line);
      else preambleLines.push(line);
      continue;
    }

    const h2Match = /^##\s+(.+?)\s*#*\s*$/.exec(line);
    if (h2Match) {
      const title = h2Match[1].trim();
      const bucket = INSTALL_CONFIG_HEADING_RE.test(title) ? 'installConfig' : 'usage';
      currentSection = { title, bucket, lines: [line] };
      sections.push(currentSection);
      continue;
    }

    if (currentSection) currentSection.lines.push(line);
    else preambleLines.push(line);
  }

  const installSections = sections.filter((s) => s.bucket === 'installConfig');
  const usageSections = sections.filter((s) => s.bucket === 'usage');
  const preamble = preambleLines.join('\n').trim();

  if (installSections.length === 0 || usageSections.length === 0) {
    return {
      mode: 'full',
      preamble,
      installMarkdown: '',
      usageMarkdown: normalized,
      fullMarkdown: normalized,
      installSections: installSections.map((s) => s.title),
      usageSections: usageSections.map((s) => s.title),
      totalSections: sections.length,
      lineCount: lines.length,
    };
  }

  const installMarkdown = installSections.map((s) => s.lines.join('\n')).join('\n\n');
  const usageBody = usageSections.map((s) => s.lines.join('\n')).join('\n\n');
  const usageMarkdown = preamble ? `${preamble}\n\n${usageBody}` : usageBody;

  return {
    mode: 'split',
    preamble,
    installMarkdown,
    usageMarkdown,
    fullMarkdown: normalized,
    installSections: installSections.map((s) => s.title),
    usageSections: usageSections.map((s) => s.title),
    totalSections: sections.length,
    lineCount: lines.length,
  };
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderInlinesToHtml(inlines, options) {
  return inlines
    .map((node) => {
      switch (node.type) {
        case 'text':
          return escapeHtml(node.value);
        case 'break':
          return '<br>';
        case 'code':
          return `<code>${escapeHtml(node.value)}</code>`;
        case 'strong':
          return `<strong>${renderInlinesToHtml(node.children, options)}</strong>`;
        case 'em':
          return `<em>${renderInlinesToHtml(node.children, options)}</em>`;
        case 'del':
          return `<del>${renderInlinesToHtml(node.children, options)}</del>`;
        case 'link': {
          const inner = renderInlinesToHtml(node.children, options);
          if (node.external) {
            return `<a href="${escapeHtml(node.href)}" target="_blank" rel="noopener noreferrer">${inner}</a>`;
          }
          if (node.fragment) {
            return `<a href="${escapeHtml(node.href)}">${inner}</a>`;
          }
          if (node.catalogPath && typeof options.resolveCatalogHref === 'function') {
            return `<a href="${escapeHtml(options.resolveCatalogHref(node.href))}">${inner}</a>`;
          }
          return inner;
        }
        default:
          return '';
      }
    })
    .join('');
}

/**
 * Render parsed Markdown blocks to strictly escaped, CSP-safe HTML (no scripts,
 * no inline styles, no event attributes).
 *
 * @param {Array<object>} blocks
 * @param {{ headingOffset?: number, resolveCatalogHref?: (rel: string) => string }} [options]
 * @returns {string}
 */
export function renderMarkdownToHtml(blocks, options = {}) {
  const headingOffset = Number.isInteger(options.headingOffset) ? options.headingOffset : 2;
  const out = [];

  for (const block of blocks) {
    switch (block.type) {
      case 'heading': {
        const level = Math.min(6, Math.max(2, block.level + headingOffset));
        out.push(`<h${level}>${renderInlinesToHtml(block.inlines, options)}</h${level}>`);
        break;
      }
      case 'paragraph':
        out.push(`<p>${renderInlinesToHtml(block.inlines, options)}</p>`);
        break;
      case 'hr':
        out.push('<hr>');
        break;
      case 'codeBlock': {
        const cls = block.lang ? ` class="language-${escapeHtml(block.lang)}"` : '';
        out.push(`<pre class="md-pre"><code${cls}>${escapeHtml(block.code)}</code></pre>`);
        break;
      }
      case 'blockquote':
        out.push(`<blockquote class="md-blockquote">\n${renderMarkdownToHtml(block.blocks, options)}\n</blockquote>`);
        break;
      case 'list': {
        const tag = block.ordered ? 'ol' : 'ul';
        const startAttr = block.ordered && block.start !== 1 ? ` start="${block.start}"` : '';
        const itemsHtml = block.items
          .map((item) => `  <li>${renderInlinesToHtml(item.inlines, options)}</li>`)
          .join('\n');
        out.push(`<${tag}${startAttr}>\n${itemsHtml}\n</${tag}>`);
        break;
      }
      case 'table': {
        const ths = block.headers
          .map((cell) => `<th>${renderInlinesToHtml(cell, options)}</th>`)
          .join('');
        const bodyRows = block.rows
          .map((row) => {
            const tds = block.headers
              .map((_, colIdx) => `<td>${renderInlinesToHtml(row[colIdx] ?? [], options)}</td>`)
              .join('');
            return `      <tr>${tds}</tr>`;
          })
          .join('\n');
        out.push(
          [
            '<div class="table-wrap">',
            '  <table class="evol-table">',
            `    <thead><tr>${ths}</tr></thead>`,
            `    <tbody>\n${bodyRows}\n    </tbody>`,
            '  </table>',
            '</div>',
          ].join('\n'),
        );
        break;
      }
      default:
        break;
    }
  }

  return out.join('\n');
}
