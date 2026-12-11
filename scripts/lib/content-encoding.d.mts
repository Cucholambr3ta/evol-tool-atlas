export const UTF8_MIME_BY_EXT: Record<string, string>;
export function extractExtFromUrl(urlOrPath: string | null | undefined): string;
export function isUtf8TextualMediaType(mediaType: string): boolean;
export function ensureUtf8ContentType(
  contentType: string | null | undefined,
  urlOrPath?: string | null | undefined,
): string | null;
export function normalizeNodeHeaders<T>(
  headers: T,
  urlOrPath?: string | null | undefined,
): T;
