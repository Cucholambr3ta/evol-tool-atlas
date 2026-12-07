export const DEFAULT_OUT_DIR: string;
export const PREVIEW_OUT_DIR: string;

export interface OutDirResolution {
  relPath: string;
  absPath: string;
  isDefault: boolean;
}

export function normalizeOutDir(raw: string | undefined | null): string;
export function resolveOutDir(workspaceRoot: string, env?: Record<string, string | undefined>): OutDirResolution;
