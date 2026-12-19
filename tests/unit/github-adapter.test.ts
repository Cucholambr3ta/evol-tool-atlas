/**
 * D018-T04 · Adaptador de GitHub. Gate G6: solo GET, solo hosts de la política, caché acotada,
 * sin credenciales persistidas. Todos los tests usan transporte simulado: ninguno abre red.
 */
import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import type { Policy } from '../../scripts/lib/knowledge/github-adapter.mjs';
import { ADAPTER_CONTRACT, CACHE_MAX_ENTRIES, CACHE_TTL_MS, fetchIdentities, narrowPolicy, normalizeRepo, parseGithubRepo, proposeL1Fields } from '../../scripts/lib/knowledge/github-adapter.mjs';
import { createFileCache } from '../../scripts/lib/knowledge/github-cache.mjs';
import { validateProviderContract, validatePolicy } from '../../scripts/lib/knowledge/network-policy.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const base = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'knowledge-network-policy.json'), 'utf8')) as Policy;
base.schema_version ??= 'evol-tool-atlas/network-policy/1';
const policy = narrowPolicy(base);
const body = (o: object = {}) => JSON.stringify({ id: 42, full_name: 'gitleaks/gitleaks', html_url: 'https://github.com/gitleaks/gitleaks', default_branch: 'master', license: { spdx_id: 'MIT' }, archived: false, fork: false, pushed_at: '2026-12-01T00:00:00Z', secret_extra: 'x', ...o });
const tools = [{ evol_id: 'gitleaks', upstream: 'https://github.com/gitleaks/gitleaks' }, { evol_id: 'dm-flakey', upstream: 'https://docs.kernel.org/x' }];

describe('D018-T04 · contrato y política', () => {
  it('el contrato del adaptador es válido y la política base sigue sin autorizar', () => {
    expect(validateProviderContract(ADAPTER_CONTRACT).ok).toBe(true);
    expect(base.authorized).toBe(false);
  });
  it('la política estrecha es válida, solo GitHub y solo en memoria', () => {
    expect(validatePolicy(policy).ok).toBe(true);
    expect(policy.entries).toHaveLength(1);
    expect(policy.entries[0]).toMatchObject({ host: 'api.github.com', methods: ['GET'], routes: ['/repos/{owner}/{repo}'], purpose: 'identity' });
  });
  it('parseGithubRepo solo acepta https://github.com/{owner}/{repo}', () => {
    expect(parseGithubRepo('https://github.com/a/b')).toEqual({ owner: 'a', repo: 'b' });
    expect(parseGithubRepo('https://github.com/a/b.git')).toEqual({ owner: 'a', repo: 'b' });
    for (const bad of ['http://github.com/a/b', 'https://evil.com/a/b', 'https://github.com/a', 'https://github.com/../b', 'https://user@github.com/a/b', null]) expect(parseGithubRepo(bad as never), String(bad)).toBeNull();
  });
});

describe('D018-T04 · recuperación (transporte simulado)', () => {
  it('solo GET a api.github.com/repos; omite upstreams que no son GitHub; propone sin confirmar', async () => {
    const seen: { url: string; method: string }[] = [];
    const r = await fetchIdentities({ policy, tools, transport: async (q: { url: string; method: string }) => { seen.push(q); return { status: 200, body: body() }; } });
    expect(seen).toEqual([{ url: 'https://api.github.com/repos/gitleaks/gitleaks', method: 'GET', redirect: 'manual' }]);
    expect(r.retrieval_status).toBe('COMPLETE');
    expect(r.omitted).toBe(1);
    expect(r.results.find((x) => x.evol_id === 'dm-flakey')).toMatchObject({ status: 'OMITIDA' });
    const ok = r.results.find((x) => x.evol_id === 'gitleaks')!;
    expect(ok.record).toMatchObject({ upstream_persistent_id: 'github:42', license_spdx_id: 'MIT', version: null, version_status: 'NO_OBTENIDO' });
    expect(JSON.stringify(ok.record)).not.toContain('secret_extra');
    expect(proposeL1Fields(ok)).toMatchObject({ identity_status: 'PROPOSED' });
  });
  it('un fallo no se maquilla: HTTP, redirección, identidad distinta y JSON inválido', async () => {
    const run = (t: () => Promise<{ status: number; body: string }>) => fetchIdentities({ policy, tools: [tools[0]!], transport: t });
    expect((await run(async () => ({ status: 404, body: '' }))).results[0]).toMatchObject({ status: 'FALLIDA', reason: 'HTTP_404' });
    expect((await run(async () => ({ status: 301, body: '' }))).results[0]).toMatchObject({ reason: 'REDIRECT_NO_SEGUIDA' });
    expect((await run(async () => ({ status: 200, body: body({ full_name: 'otro/otro' }) }))).results[0]).toMatchObject({ reason: 'IDENTITY_MISMATCH' });
    expect((await run(async () => ({ status: 200, body: 'no json' }))).results[0]).toMatchObject({ reason: 'RESPONSE_NOT_JSON' });
    expect((await run(async () => { throw new Error('boom'); })).retrieval_status).toBe('FAILED');
  });
  it('rechaza antes del transporte con la política base sin autorizar', async () => {
    let called = false;
    const r = await fetchIdentities({ policy: base, tools: [tools[0]!], transport: async () => { called = true; return { status: 200, body: body() }; } });
    expect(called).toBe(false);
    expect(r.results[0]).toMatchObject({ status: 'FALLIDA', reason: 'NETWORK_NOT_AUTHORIZED' });
  });
  it('respeta el máximo de peticiones', async () => {
    const many = Array.from({ length: 8 }, (_, i) => ({ evol_id: `t${i}`, upstream: `https://github.com/o/r${i}` }));
    let n = 0;
    const r = await fetchIdentities({ policy, tools: many, maxRequests: 6, transport: async () => { n += 1; return { status: 404, body: '' }; } });
    expect(n).toBe(6);
    expect(r.results.filter((x) => x.reason === 'MAX_REQUESTS')).toHaveLength(2);
  });
  it('normalizeRepo exige id positivo y full_name', () => {
    expect(normalizeRepo('{"id":-1,"full_name":"a/b"}', { owner: 'a', repo: 'b' }).ok).toBe(false);
    expect(normalizeRepo('[]', { owner: 'a', repo: 'b' }).ok).toBe(false);
  });
});

describe('D018-T04 · estado del lote', () => {
  it('un fallo real sí hace parcial el lote; las omitidas no', async () => {
    const two = [{ evol_id: 'a', upstream: 'https://github.com/o/a' }, { evol_id: 'b', upstream: 'https://github.com/o/b' }, tools[1]!];
    let n = 0;
    const r = await fetchIdentities({ policy, tools: two, transport: async () => { n += 1; return n === 1 ? { status: 200, body: body({ full_name: 'o/a' }) } : { status: 404, body: '' }; } });
    expect(r.retrieval_status).toBe('PARTIAL');
    expect(r.omitted).toBe(1);
  });
});

describe('D018-T04 · caché externa acotada', () => {
  const mk = () => fs.mkdtempSync(path.join(os.tmpdir(), 'ghc-'));
  it('vigencia de 24 h, sirve desde caché sin red y guarda solo el registro', async () => {
    const dir = mk();
    try {
      const cache = createFileCache(path.join(dir, 'c'), ROOT);
      let calls = 0; const t = async () => { calls += 1; return { status: 200, body: body() }; };
      await fetchIdentities({ policy, tools: [tools[0]!], transport: t, cache, now: () => 1000 });
      const again = await fetchIdentities({ policy, tools: [tools[0]!], transport: t, cache, now: () => 2000 });
      expect(calls).toBe(1);
      expect(again.results[0]).toMatchObject({ source: 'CACHE' });
      await fetchIdentities({ policy, tools: [tools[0]!], transport: t, cache, now: () => 1000 + CACHE_TTL_MS + 1 });
      expect(calls).toBe(2);
      const files = fs.readdirSync(path.join(dir, 'c'));
      expect(files).toHaveLength(1);
      expect(fs.readFileSync(path.join(dir, 'c', files[0]!), 'utf8')).not.toMatch(/authorization|secret_extra|token/i);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
  it('se purga a un máximo de entradas y se rechaza una caché dentro del repositorio', () => {
    const dir = mk();
    try {
      const cache = createFileCache(path.join(dir, 'c'), ROOT);
      for (let i = 0; i < CACHE_MAX_ENTRIES + 5; i++) cache.set(`k${i}`, { retrieved_at: 'x', response_sha256: 'y', record: {} }, 1000 + i);
      expect(fs.readdirSync(path.join(dir, 'c')).length).toBe(CACHE_MAX_ENTRIES);
      expect(() => createFileCache(path.join(ROOT, 'tmp-cache'), ROOT)).toThrow();
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
});

describe('D018-T04 · aislamiento del acceso a red', () => {
  const strip = (f: string) => fs.readFileSync(path.join(ROOT, 'scripts', 'lib', 'knowledge', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  it('solo github-transport.mjs importa módulos de red; el adaptador y la caché no', () => {
    for (const f of ['github-adapter.mjs', 'github-cache.mjs', 'network-policy.mjs']) expect(strip(f), f).not.toMatch(/node:(http|https|net|dns|tls|child_process)|\bfetch\s*\(/);
    expect(strip('github-transport.mjs')).toMatch(/node:https/);
  });
  it('sin token: ningún módulo lee credenciales del entorno ni envía Authorization', () => {
    for (const f of ['github-adapter.mjs', 'github-cache.mjs', 'github-transport.mjs']) expect(strip(f), f).not.toMatch(/process\.env\.(GH_|GITHUB_)|Authorization|Bearer/i);
  });
  it('ningún módulo del build importa el adaptador', () => {
    const pkg = fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8');
    expect(pkg).not.toMatch(/knowledge-github-fetch/);
  });
});
