/**
 * GOV-01 — Pruebas R5 de integridad de publicación, artefactos y procedencia.
 *
 * Son pruebas de contrato: no publican estados, no activan protección y no
 * crean apps ni tokens. Demuestran el comportamiento fail-closed del código,
 * no la garantía de enforcement externo.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { afterEach, describe, expect, it } from 'vitest';

import {
  readCheckoutHead,
  resolveReleaseSha,
  verifyCheckoutSha,
} from '../../scripts/lib/checkout-integrity.mjs';
import {
  buildArtifactManifest,
  hashGeneratedArtifacts,
} from '../../scripts/lib/generated-artifacts.mjs';
import {
  GITHUB_ACTIONS_INTEGRATION_ID,
  GITHUB_ACTIONS_STATUS_CREATOR,
  evaluateStatusOrigin,
  requiredChecksFromProtection,
  requiredChecksFromRulesets,
} from '../../scripts/lib/status-origin.mjs';

const CURRENT_HEAD = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const OTHER_SHA = 'a'.repeat(40);
const CONTEXT = 'gov-01/governance';

const tempDirs: string[] = [];
function makeTempDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-r5-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('GOV-01 · SHA inmutable del checkout (R5-01)', () => {
  it('en Actions exige RELEASE_SHA explícito', () => {
    expect(
      resolveReleaseSha({ GITHUB_ACTIONS: 'true', GITHUB_SHA: CURRENT_HEAD }),
    ).toMatchObject({ ok: false, code: 'RELEASE_SHA_REQUIRED' });
  });

  it('acepta RELEASE_SHA cuando coincide con GITHUB_SHA', () => {
    expect(
      resolveReleaseSha({
        GITHUB_ACTIONS: 'true',
        RELEASE_SHA: CURRENT_HEAD,
        GITHUB_SHA: CURRENT_HEAD,
      }),
    ).toMatchObject({ ok: true, releaseSha: CURRENT_HEAD, source: 'RELEASE_SHA' });
  });

  it('rechaza un conflicto entre RELEASE_SHA y GITHUB_SHA', () => {
    expect(
      resolveReleaseSha({ RELEASE_SHA: CURRENT_HEAD, GITHUB_SHA: OTHER_SHA }),
    ).toMatchObject({ ok: false, code: 'RELEASE_SHA_CONFLICT' });
  });

  it('verifica que el checkout real sea el SHA de publicación', () => {
    expect(verifyCheckoutSha({ root: process.cwd(), releaseSha: CURRENT_HEAD })).toMatchObject({
      ok: true,
      head: CURRENT_HEAD,
    });
    expect(readCheckoutHead(process.cwd())).toBe(CURRENT_HEAD);
    expect(
      verifyCheckoutSha({ root: process.cwd(), releaseSha: OTHER_SHA }),
    ).toMatchObject({ ok: false, code: 'CHECKOUT_SHA_MISMATCH' });
  });
});

describe('GOV-01 · artefactos generados (R5-02)', () => {
  it('hashea bytes reales y marca ausencias', () => {
    const root = makeTempDir();
    fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
    fs.writeFileSync(path.join(root, 'dist', 'a.json'), 'contenido', 'utf8');
    const result = hashGeneratedArtifacts({
      root,
      paths: ['dist/a.json', 'dist/missing.json'],
    });
    expect(result.ok).toBe(true);
    expect(result.files![0]!.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(result.files![1]).toEqual({ path: 'dist/missing.json', missing: true });
  });

  it('rechaza rutas que escapan de la raíz', () => {
    const root = makeTempDir();
    expect(
      hashGeneratedArtifacts({ root, paths: ['../fuera.json'] }),
    ).toMatchObject({ ok: false, code: 'INVALID_SCOPE_PATH' });
  });

  it('el manifiesto ordena las rutas de forma estable', () => {
    const manifest = buildArtifactManifest({
      files: [
        { path: 'b.json', sha256: 'b'.repeat(64), size: 2 },
        { path: 'a.json', sha256: 'a'.repeat(64), size: 1 },
      ],
      scopeSha256: 'c'.repeat(64),
    });
    expect(manifest.paths.map((entry) => entry.path)).toEqual(['a.json', 'b.json']);
  });
});

describe('GOV-01 · procedencia del required status (R5-05)', () => {
  const required = [{ context: CONTEXT, integration_id: GITHUB_ACTIONS_INTEGRATION_ID }];
  const botStatus = {
    context: CONTEXT,
    state: 'success',
    created_at: '2026-12-01T10:00:00Z',
    creator: { login: GITHUB_ACTIONS_STATUS_CREATOR, type: 'Bot' },
  };

  it('verifica required check restringido a GitHub Actions y creador bot', () => {
    expect(
      evaluateStatusOrigin({ context: CONTEXT, requiredChecks: required, statuses: [botStatus] }),
    ).toMatchObject({ ok: true, code: 'STATUS_ORIGIN_VERIFIED' });
  });

  it('bloquea si el contexto no es required', () => {
    expect(
      evaluateStatusOrigin({ context: CONTEXT, requiredChecks: [], statuses: [botStatus] }),
    ).toMatchObject({ ok: false, code: 'STATUS_NOT_REQUIRED' });
  });

  it('bloquea un required check sin app de origen', () => {
    expect(
      evaluateStatusOrigin({
        context: CONTEXT,
        requiredChecks: [{ context: CONTEXT, integration_id: null }],
        statuses: [botStatus],
      }),
    ).toMatchObject({ ok: false, code: 'REQUIRED_STATUS_UNATTRIBUTED' });
  });

  it('bloquea un required check de otra app', () => {
    expect(
      evaluateStatusOrigin({
        context: CONTEXT,
        requiredChecks: [{ context: CONTEXT, integration_id: 999 }],
        statuses: [botStatus],
      }),
    ).toMatchObject({ ok: false, code: 'REQUIRED_STATUS_WRONG_APP' });
  });

  it('bloquea un estado publicado por una identidad de usuario', () => {
    expect(
      evaluateStatusOrigin({
        context: CONTEXT,
        requiredChecks: required,
        statuses: [{ ...botStatus, creator: { login: 'humano', type: 'User' } }],
      }),
    ).toMatchObject({ ok: false, code: 'STATUS_CREATOR_UNTRUSTED' });
  });

  it('bloquea si no hay estado publicado', () => {
    expect(
      evaluateStatusOrigin({ context: CONTEXT, requiredChecks: required, statuses: [] }),
    ).toMatchObject({ ok: false, code: 'STATUS_NOT_PUBLISHED' });
  });

  it('normaliza branch protection y rulesets', () => {
    expect(
      requiredChecksFromProtection({
        required_status_checks: { checks: [{ context: CONTEXT, app_id: 15368 }] },
      }),
    ).toEqual([{ context: CONTEXT, integration_id: 15368 }]);
    expect(
      requiredChecksFromRulesets([
        {
          rules: [
            {
              type: 'required_status_checks',
              parameters: { required_status_checks: [{ context: CONTEXT, integration_id: 15368 }] },
            },
          ],
        },
      ]),
    ).toEqual([{ context: CONTEXT, integration_id: 15368 }]);
  });
});
