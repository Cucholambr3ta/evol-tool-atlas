/**
 * EVOL Tool Atlas — D018-T04 · Caché externa acotada (24 h, ≤ 50 entradas, ≤ 1 MB por entrada).
 * Vive fuera del repositorio. Guarda solo el registro normalizado; nunca cabeceras ni credenciales.
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { CACHE_MAX_ENTRIES, CACHE_TTL_MS } from './github-adapter.mjs';

export function defaultCacheDir() {
  const base = process.env.XDG_CACHE_HOME && path.isAbsolute(process.env.XDG_CACHE_HOME) ? process.env.XDG_CACHE_HOME : path.join(os.homedir(), '.cache');
  return path.join(base, 'evol-tool-atlas', 'knowledge-github');
}

export function createFileCache(dir, repoRoot) {
  const abs = path.resolve(dir); const root = path.resolve(repoRoot);
  const rel = path.relative(root, abs);
  if (!rel.startsWith('..') && !path.isAbsolute(rel)) throw new Error('La caché debe estar fuera del repositorio');
  const file = (key) => path.join(abs, `${createHash('sha256').update(key).digest('hex')}.json`);
  const purge = (now) => {
    if (!fs.existsSync(abs)) return;
    const entries = fs.readdirSync(abs).filter((f) => f.endsWith('.json')).map((f) => { const p = path.join(abs, f); let t = 0; try { t = JSON.parse(fs.readFileSync(p, 'utf8')).stored_at; } catch { /* corrupta */ } return { p, t }; });
    for (const e of entries) if (!(now - e.t < CACHE_TTL_MS)) fs.rmSync(e.p, { force: true });
    const keep = entries.filter((e) => fs.existsSync(e.p)).sort((a, b) => b.t - a.t);
    for (const e of keep.slice(CACHE_MAX_ENTRIES)) fs.rmSync(e.p, { force: true });
  };
  return {
    get(key, now) {
      try {
        const e = JSON.parse(fs.readFileSync(file(key), 'utf8'));
        return typeof e.stored_at === 'number' && now - e.stored_at < CACHE_TTL_MS ? e.value : null;
      } catch { return null; }
    },
    set(key, value, now) {
      const text = JSON.stringify({ stored_at: now, value });
      if (text.length > 1048576) return;
      fs.mkdirSync(abs, { recursive: true, mode: 0o700 });
      fs.writeFileSync(file(key), text, { mode: 0o600 });
      purge(now);
    },
  };
}
