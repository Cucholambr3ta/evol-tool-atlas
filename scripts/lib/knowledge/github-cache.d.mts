import type { Cache } from './github-adapter.mjs';
export function defaultCacheDir(): string;
export function createFileCache(dir: string, repoRoot: string): Cache;
