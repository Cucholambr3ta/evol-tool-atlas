export interface MarkdownLinkTarget {
  href: string;
  external: boolean;
  fragment: boolean;
  catalogPath?: string;
}

export type MarkdownInlineNode =
  | { type: 'text'; value: string }
  | { type: 'break' }
  | { type: 'code'; value: string }
  | { type: 'strong'; children: MarkdownInlineNode[] }
  | { type: 'em'; children: MarkdownInlineNode[] }
  | { type: 'del'; children: MarkdownInlineNode[] }
  | {
      type: 'link';
      href: string;
      external: boolean;
      fragment: boolean;
      catalogPath?: string;
      children: MarkdownInlineNode[];
    };

export type MarkdownBlockNode =
  | { type: 'heading'; level: number; inlines: MarkdownInlineNode[] }
  | { type: 'paragraph'; inlines: MarkdownInlineNode[] }
  | { type: 'hr' }
  | { type: 'codeBlock'; lang: string; code: string }
  | { type: 'blockquote'; blocks: MarkdownBlockNode[] }
  | { type: 'list'; ordered: boolean; start: number; items: Array<{ inlines: MarkdownInlineNode[] }> }
  | {
      type: 'table';
      aligns: Array<'left' | 'center' | 'right'>;
      headers: MarkdownInlineNode[][];
      rows: MarkdownInlineNode[][][];
    };

export interface ParsedFrontmatter {
  raw: string;
  hasFrontmatter: boolean;
  frontmatter: Array<{ key: string; value: string }>;
  body: string;
}

export interface GuideSectionSplit {
  mode: 'split' | 'full';
  preamble: string;
  installMarkdown: string;
  usageMarkdown: string;
  fullMarkdown: string;
  installSections: string[];
  usageSections: string[];
  totalSections: number;
  lineCount: number;
}

export function sanitizeMarkdownHref(
  rawHref: string | null | undefined,
  options?: { toolDir?: string },
): MarkdownLinkTarget | null;

export function parseFrontmatter(raw: string): ParsedFrontmatter;

export function parseMarkdownInlines(
  text: string,
  options?: { toolDir?: string },
): MarkdownInlineNode[];

export function parseMarkdownBlocks(
  markdown: string,
  options?: { toolDir?: string },
): MarkdownBlockNode[];

export function splitGuideSections(markdown: string): GuideSectionSplit;

export function renderMarkdownToHtml(
  blocks: MarkdownBlockNode[],
  options?: { headingOffset?: number; resolveCatalogHref?: (rel: string) => string },
): string;
