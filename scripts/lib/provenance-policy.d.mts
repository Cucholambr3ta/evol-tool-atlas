export type JsonPath = Array<string | number>;

export interface MentionDecision {
  filePath: string;
  kind: 'source' | 'shard' | 'guide' | 'opaque' | 'path';
  path?: JsonPath;
  line?: number;
  section?: string | null;
  index?: number;
  value?: string;
  allowed: boolean;
  reason: string;
}

export interface EvaluationResult {
  filePath: string;
  mentions: MentionDecision[];
  unauthorized: MentionDecision[];
}

export interface ScanResult {
  mentions: MentionDecision[];
  unauthorized: MentionDecision[];
  total: number;
  allowed: number;
}

export const FORBIDDEN_TERM_RE: RegExp;
export const FORBIDDEN_TERM_RE_GLOBAL: RegExp;
export const TERM_DISPLAY: string;
export const CANONICAL_URLS: Set<string>;
export const ALLOWED_TOOL_ID: string;
export const ALLOWED_CATEGORY_SLUG: string;
export const SOURCE_METADATA_PATH: string;
export const SOURCE_GUIDE_PATH: string;

export function collectJsonMentions(
  node: unknown,
  basePath?: JsonPath,
  out?: Array<{ path: JsonPath; value: string }>,
): Array<{ path: JsonPath; value: string }>;

export function evaluateSourcePath(
  pathArray: JsonPath,
  value: string,
  sourceMetadata: unknown,
): { allowed: boolean; reason: string };

export function collectAllowedSourceValues(sourceMetadata: unknown): Set<string>;

export function evaluateSourceMetadata(content: string, filePath?: string): EvaluationResult;

export function evaluateShard(content: string, filePath: string, sourceMetadata: unknown): EvaluationResult;

export function evaluateGuide(content: string, filePath?: string): EvaluationResult;

export function evaluateJsonFile(args: {
  content: string;
  filePath: string;
  sourceMetadata?: unknown;
}): EvaluationResult;

export function evaluateMarkdownFile(args: {
  content: string;
  filePath: string;
  sourceMetadata?: unknown;
}): EvaluationResult;

export function evaluateOpaqueFile(args: { content: string; filePath: string }): EvaluationResult;

export function evaluateTextFile(args: {
  content: string;
  filePath: string;
  sourceMetadata?: unknown;
}): EvaluationResult;

export function loadSourceMetadata(root: string): Record<string, unknown> | null;

export function scanForbiddenMentions(args: {
  root: string;
  files: string[];
  sourceMetadata?: unknown;
}): ScanResult;
