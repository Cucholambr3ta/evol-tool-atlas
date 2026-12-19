/**
 * D018-T03 · Contrato de adaptador y política de red. Gate G3: el test de red cerrada pasa
 * y toda ruta SSRF se rechaza antes del socket.
 */
import { describe, expect, it, vi } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { checkRedirect, checkRequest, guardedRequest, isForbiddenAddress, isUnsafeHost, validatePolicy, validateProviderContract } from '../../scripts/lib/knowledge/network-policy.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const proposed = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts', 'knowledge-network-policy.json'), 'utf8'));
const authorized = { ...proposed, authorized: true };
const ok = { provider_id: 'github', url: 'https://api.github.com/repos/rustsec/rustsec', method: 'GET', purpose: 'identity' };

describe('D018-T03 · política de red', () => {
  it('la tabla propuesta es válida y NO está autorizada (red cerrada por defecto)', () => {
    expect(validatePolicy(proposed)).toEqual({ ok: true, errors: [] });
    expect(proposed.authorized).toBe(false);
    expect(checkRequest(proposed, ok)).toMatchObject({ allowed: false, reason: 'NETWORK_NOT_AUTHORIZED' });
  });
  it('con autorización explícita admite solo host, ruta, método y finalidad declarados', () => {
    expect(checkRequest(authorized, ok).allowed).toBe(true);
    expect(checkRequest(authorized, { ...ok, method: 'POST' }).reason).toBe('METHOD_NOT_ALLOWED');
    expect(checkRequest(authorized, { ...ok, purpose: 'download-code' }).reason).toBe('PURPOSE_NOT_DECLARED');
    expect(checkRequest(authorized, { ...ok, url: 'https://api.github.com/user' }).reason).toBe('ROUTE_OR_METHOD_NOT_ALLOWED');
    expect(checkRequest(authorized, { ...ok, url: 'https://evil.example.org/repos/a/b' }).reason).toBe('HOST_NOT_ALLOWED');
  });
  it('rechaza rutas SSRF y de evasión antes de cualquier socket', () => {
    const bad = [
      'http://api.github.com/repos/a/b', 'https://user:pw@api.github.com/repos/a/b', 'https://api.github.com:8443/repos/a/b',
      'https://127.0.0.1/repos/a/b', 'https://[::1]/repos/a/b', 'https://localhost/repos/a/b', 'https://2130706433/repos/a/b',
      'https://0x7f.0.0.1/repos/a/b', 'https://0177.0.0.1/repos/a/b', 'https://169.254.169.254/repos/a/b', 'https://intranet/repos/a/b',
      'https://host.internal/repos/a/b', 'https://api.github.com/repos/a/b/../../user', 'https://api.github.com/repos/%2e%2e/x',
      'https://api.github.com/repos/a%2fb/c', 'https://api.github.com/repos/a/b#frag', 'https://api.github.com/repos/a/b\n', 'not a url',
      'https://api.github.com.evil.org/repos/a/b', 'https://sub.api.github.com/repos/a/b', 'file:///etc/passwd',
    ];
    for (const url of bad) expect(checkRequest(authorized, { ...ok, url }).allowed, url).toBe(false);
  });
  it('sin comodines de subdominio: solo nombres exactos y política inválida se rechaza', () => {
    const wild = { ...authorized, entries: [{ ...authorized.entries[0], host: '*.github.com' }] };
    expect(validatePolicy(wild).ok).toBe(false);
    const post = { ...authorized, entries: [{ ...authorized.entries[0], methods: ['POST'] }] };
    expect(validatePolicy(post).ok).toBe(false);
    expect(checkRequest(wild, ok).reason).toBe('POLICY_INVALID');
  });
  it('las redirecciones se revalidan y las que apuntan a destinos no permitidos se rechazan', () => {
    expect(checkRedirect(authorized, ok.url, 'https://api.github.com/repos/x/y', 'identity').allowed).toBe(true);
    expect(checkRedirect(authorized, ok.url, 'http://169.254.169.254/latest', 'identity').allowed).toBe(false);
    expect(checkRedirect(authorized, ok.url, 'https://evil.example.org/', 'identity').allowed).toBe(false);
  });
  it('rechaza direcciones resueltas privadas, loopback, link-local y reservadas', () => {
    for (const ip of ['127.0.0.1', '10.1.2.3', '172.16.0.1', '192.168.1.1', '169.254.1.1', '100.64.0.1', '0.0.0.0', '224.0.0.1', '::1', 'fe80::1', 'fd00::1', '::ffff:10.0.0.1', 'no-es-ip']) expect(isForbiddenAddress(ip), ip).toBe(true);
    expect(isForbiddenAddress('140.82.112.5')).toBe(false);
    expect(isUnsafeHost('api.github.com')).toBe(false);
  });
});

describe('D018-T03 · red cerrada (Gate G3)', () => {
  it('toda petición rechazada falla ANTES de invocar el transporte', async () => {
    const transport = vi.fn(async () => 'x');
    for (const req of [{ ...ok, url: 'https://127.0.0.1/' }, { ...ok, method: 'POST' }]) {
      await expect(guardedRequest(authorized, req, transport)).rejects.toMatchObject({ code: expect.any(String) });
    }
    await expect(guardedRequest(proposed, ok, transport)).rejects.toMatchObject({ code: 'NETWORK_NOT_AUTHORIZED' });
    expect(transport).not.toHaveBeenCalled();
  });
  it('una petición admitida usa redirect manual y sin transporte no hay red', async () => {
    const transport = vi.fn(async () => 'x');
    await guardedRequest(authorized, ok, transport);
    expect(transport).toHaveBeenCalledWith({ url: ok.url, method: 'GET', redirect: 'manual' });
    await expect(guardedRequest(authorized, ok)).rejects.toMatchObject({ code: 'NO_TRANSPORT' });
  });
  it('el módulo no contiene ninguna capacidad de red', () => {
    const src = fs.readFileSync(path.join(ROOT, 'scripts', 'lib', 'knowledge', 'network-policy.mjs'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(src).not.toMatch(/node:(http|https|net|dns|tls|dgram|child_process)|\bfetch\s*\(|XMLHttpRequest|WebSocket/);
  });
});

describe('D018-T03 · contrato de adaptador (K-PROVIDER)', () => {
  const contract = () => ({
    provider_id: 'github', provider_version: '0.1.0', supported_claim_types: ['identity'], allowed_hosts: ['api.github.com'],
    allowed_routes: ['/repos/{owner}/{repo}'], allowed_methods: ['GET'], input_schema_version: '1', response_schema_version: '1',
    timeout_ms: 10000, max_bytes: 1048576, max_requests: 60, max_concurrency: 2, cache_policy: 'BOUNDED_EXTERNAL',
    privacy_policy: 'NO_CREDENTIALS_PERSISTED', normalized_records: ['repository-identity'], retrieval_status: 'NOT_EXECUTED',
  });
  it('acepta un contrato completo y rechaza campos ausentes, extra y límites inseguros', () => {
    expect(validateProviderContract(contract()).ok).toBe(true);
    const missing: Record<string, unknown> = contract(); delete missing.max_bytes;
    expect(validateProviderContract(missing).ok).toBe(false);
    expect(validateProviderContract({ ...contract(), extra: 1 }).ok).toBe(false);
    expect(validateProviderContract({ ...contract(), allowed_methods: ['POST'] }).ok).toBe(false);
    expect(validateProviderContract({ ...contract(), allowed_hosts: ['*.github.com'] }).ok).toBe(false);
    expect(validateProviderContract({ ...contract(), allowed_hosts: ['127.0.0.1'] }).ok).toBe(false);
    expect(validateProviderContract({ ...contract(), timeout_ms: 0 }).ok).toBe(false);
    expect(validateProviderContract({ ...contract(), retrieval_status: 'COMPLETE?' }).ok).toBe(false);
  });
});
