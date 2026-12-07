import {
  parseFrontmatter,
  parseMarkdownBlocks,
  splitGuideSections,
  type MarkdownBlockNode,
  type MarkdownInlineNode,
} from '../../scripts/lib/markdown-doc.mjs';
import { el, isSafeCatalogPath, isSafeHttpUrl, withBase } from './dom';

export { parseFrontmatter, parseMarkdownBlocks, splitGuideSections };

export interface DomMarkdownOptions {
  headingOffset?: number;
}

function renderInlineNodes(inlines: MarkdownInlineNode[]): DocumentFragment {
  const frag = document.createDocumentFragment();
  for (const node of inlines) {
    switch (node.type) {
      case 'text':
        frag.append(document.createTextNode(node.value));
        break;
      case 'break':
        frag.append(document.createElement('br'));
        break;
      case 'code':
        frag.append(el('code', { text: node.value }));
        break;
      case 'strong': {
        const strong = el('strong');
        strong.append(renderInlineNodes(node.children));
        frag.append(strong);
        break;
      }
      case 'em': {
        const em = el('em');
        em.append(renderInlineNodes(node.children));
        frag.append(em);
        break;
      }
      case 'del': {
        const del = el('del');
        del.append(renderInlineNodes(node.children));
        frag.append(del);
        break;
      }
      case 'link': {
        if (node.external && isSafeHttpUrl(node.href)) {
          const a = el('a', {
            attrs: { href: node.href, target: '_blank', rel: 'noopener noreferrer' },
          });
          a.append(renderInlineNodes(node.children));
          frag.append(a);
        } else if (node.fragment && /^#[a-zA-Z0-9._:-]+$/.test(node.href)) {
          const a = el('a', { attrs: { href: node.href } });
          a.append(renderInlineNodes(node.children));
          frag.append(a);
        } else if (node.catalogPath && isSafeCatalogPath(node.catalogPath)) {
          const a = el('a', {
            attrs: { href: withBase(node.catalogPath), target: '_blank', rel: 'noopener noreferrer' },
          });
          a.append(renderInlineNodes(node.children));
          frag.append(a);
        } else {
          frag.append(renderInlineNodes(node.children));
        }
        break;
      }
    }
  }
  return frag;
}

/**
 * Render parsed Markdown AST blocks into DOM elements safely (zero innerHTML).
 */
export function renderMarkdownBlocksToDom(
  blocks: MarkdownBlockNode[],
  options: DomMarkdownOptions = {},
): HTMLElement {
  const headingOffset = options.headingOffset ?? 2;
  const wrapper = el('div', { className: 'md-content' });

  for (const block of blocks) {
    switch (block.type) {
      case 'heading': {
        const level = Math.min(6, Math.max(2, block.level + headingOffset));
        const tag = (`h${level}`) as 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
        const h = el(tag);
        h.append(renderInlineNodes(block.inlines));
        wrapper.append(h);
        break;
      }
      case 'paragraph': {
        const p = el('p');
        p.append(renderInlineNodes(block.inlines));
        wrapper.append(p);
        break;
      }
      case 'hr':
        wrapper.append(el('hr', { className: 'md-hr' }));
        break;
      case 'codeBlock': {
        const codeAttrs = block.lang ? { className: `language-${block.lang}` } : null;
        wrapper.append(el('pre', { className: 'md-pre mono' }, el('code', codeAttrs, block.code)));
        break;
      }
      case 'blockquote': {
        const quote = el('blockquote', { className: 'md-blockquote' });
        const inner = renderMarkdownBlocksToDom(block.blocks, options);
        while (inner.firstChild) quote.append(inner.firstChild);
        wrapper.append(quote);
        break;
      }
      case 'list': {
        const listEl = block.ordered
          ? el('ol', { attrs: block.start !== 1 ? { start: block.start } : undefined })
          : el('ul');
        for (const item of block.items) {
          const li = el('li');
          li.append(renderInlineNodes(item.inlines));
          listEl.append(li);
        }
        wrapper.append(listEl);
        break;
      }
      case 'table': {
        const theadRow = el(
          'tr',
          null,
          ...block.headers.map((headerCell) => {
            const th = el('th');
            th.append(renderInlineNodes(headerCell));
            return th;
          }),
        );
        const tbodyRows = block.rows.map((row) =>
          el(
            'tr',
            null,
            ...block.headers.map((_, colIdx) => {
              const td = el('td');
              td.append(renderInlineNodes(row[colIdx] ?? []));
              return td;
            }),
          ),
        );
        wrapper.append(
          el(
            'div',
            { className: 'table-wrap' },
            el('table', { className: 'evol-table' }, el('thead', null, theadRow), el('tbody', null, ...tbodyRows)),
          ),
        );
        break;
      }
    }
  }

  return wrapper;
}
