/**
 * GOV-01 — Pruebas del orquestador compartido por el gate y el publicador de
 * estado. Se inyecta `globalThis.fetch`; no se hace ninguna llamada real.
 */
import { afterEach, describe, it, expect } from 'vitest';

import {
  eventPullRequestNumber,
  evaluateFromGitHub,
  expectedHeadSha,
} from '../../scripts/lib/governance-evaluation.mjs';

const HEAD = 'a'.repeat(40);
const SCOPE_HASH = '7d51fa920d93c375727f058fbfc7be8378d572578e122d07e88dda2048d1207b';
const OWNER = 'Cucholambr3ta';
const REPO = `${OWNER}/evol-tool-atlas`;

const originalFetch = globalThis.fetch;

function response(
  body: unknown,
  { status = 200, date = 'Wed, 02 Dec 2026 10:00:00 GMT' }: { status?: number; date?: string | null } = {},
) {
  const headers = new Map<string, string>();
  if (date) headers.set('date', date);
  return {
    status,
    ok: status >= 200 && status < 300,
    headers: {
      get(name: string) {
        return headers.get(name.toLowerCase()) ?? null;
      },
    },
    json: async () => body,
  };
}

function decisionBody() {
  return [
    'GOV-01',
    'DECISION: APROBAR',
    `SHA: ${HEAD}`,
    `ALCANCE: ${SCOPE_HASH}`,
    'VENCE: 2027-06-30',
  ].join('\n');
}

function installFetch({ reviews = 1 }: { reviews?: number } = {}) {
  globalThis.fetch = (async (url: string) => {
    if (url.endsWith('/pulls/9')) {
      return response({
        number: 9,
        state: 'open',
        base: { ref: 'main', repo: { full_name: REPO } },
        head: { sha: HEAD, repo: { full_name: REPO } },
        user: { login: OWNER },
        review_decision: null,
      });
    }
    if (url.includes('/issues/9/comments')) {
      return response([
        {
          id: 1,
          user: { login: OWNER, type: 'User' },
          body: decisionBody(),
          created_at: '2026-12-01T10:00:00Z',
        },
      ]);
    }
    if (url.includes('/pulls/9/reviews')) {
      return response(
        Array.from({ length: reviews }, (_, index) => ({
          id: index + 1,
          user: { login: 'independent-reviewer', type: 'User' },
          state: 'APPROVED',
          commit_id: HEAD,
          submitted_at: '2026-12-02T10:00:00Z',
        })),
      );
    }
    if (url.includes('/collaborators/')) {
      return response({ permission: 'write' });
    }
    return response(null, { status: 404 });
  }) as unknown as typeof fetch;
}

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe('GOV-01 · orquestador de evaluación (R3-01/R3-03)', () => {
  it('no aplica a un PR distinto y no consulta GitHub', async () => {
    let called = false;
    globalThis.fetch = (async () => {
      called = true;
      return response(null, { status: 500 });
    }) as unknown as typeof fetch;

    const outcome = await evaluateFromGitHub({
      root: process.cwd(),
      env: { GOVERNANCE_READ_TOKEN: 'read-token' },
      event: { pull_request: { number: 10 } },
    });
    expect(outcome.ok).toBe(true);
    expect(outcome.result).toBeNull();
    expect(outcome.applicability?.code).toBe('NOT_APPLICABLE');
    expect(called).toBe(false);
  });

  it('falla cerrado sin token de lectura', async () => {
    const outcome = await evaluateFromGitHub({
      root: process.cwd(),
      env: {},
      event: null,
    });
    expect(outcome.ok).toBe(false);
    expect(outcome.reason).toContain('GOVERNANCE_READ_TOKEN');
  });

  it('evalúa con evidencia real simulada y devuelve RATIFIED_AND_VALID', async () => {
    installFetch();
    const outcome = await evaluateFromGitHub({
      root: process.cwd(),
      env: { GOVERNANCE_READ_TOKEN: 'read-token' },
      event: null,
    });
    expect(outcome.ok).toBe(true);
    expect(outcome.result?.allowed).toBe(true);
    expect(outcome.result?.code).toBe('RATIFIED_AND_VALID');
    expect(outcome.result?.approver).toBe(OWNER);
    expect(outcome.result?.reviewer).toBe('independent-reviewer');
  });

  it('bloquea si falta la ratificación', async () => {
    globalThis.fetch = (async (url: string) => {
      if (url.endsWith('/pulls/9')) {
        return response({
          number: 9,
          state: 'open',
          base: { ref: 'main', repo: { full_name: REPO } },
          head: { sha: HEAD, repo: { full_name: REPO } },
          user: { login: OWNER },
        });
      }
      if (url.includes('/issues/9/comments')) return response([]);
      if (url.includes('/pulls/9/reviews')) return response([]);
      return response(null, { status: 404 });
    }) as unknown as typeof fetch;

    const outcome = await evaluateFromGitHub({
      root: process.cwd(),
      env: { GOVERNANCE_READ_TOKEN: 'read-token' },
      event: null,
    });
    expect(outcome.ok).toBe(true);
    expect(outcome.result?.allowed).toBe(false);
    expect(outcome.result?.code).toBe('NOT_RATIFIED');
  });
});

describe('GOV-01 · utilidades de evento', () => {
  it('extrae el PR de pull_request, issue_comment y workflow_run', () => {
    expect(eventPullRequestNumber({ pull_request: { number: 9 } })).toBe(9);
    expect(eventPullRequestNumber({ issue: { number: 9, pull_request: {} } })).toBe(9);
    expect(eventPullRequestNumber({ workflow_run: { pull_requests: [{ number: 9 }] } })).toBe(9);
    expect(eventPullRequestNumber({ workflow_dispatch: {} })).toBeNull();
  });

  it('expectedHeadSha solo aplica dentro de Actions', () => {
    expect(expectedHeadSha({ EXPECTED_HEAD_SHA: HEAD })).toBeNull();
    expect(
      expectedHeadSha({ GITHUB_ACTIONS: 'true', EXPECTED_HEAD_SHA: HEAD }),
    ).toBe(HEAD);
    expect(expectedHeadSha({ GITHUB_ACTIONS: 'true', EXPECTED_HEAD_SHA: '' })).toBeNull();
  });
});
