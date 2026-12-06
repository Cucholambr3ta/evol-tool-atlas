/**
 * GOV-01 — Pruebas de la publicación del commit status requerido (R3-01).
 *
 * No se hace ninguna escritura real: se inyecta un `fetchImpl` y se comprueba
 * el contrato de la API de statuses, la separación de credenciales y el
 * fail-closed ante SHA/estado inválidos.
 */
import { describe, it, expect } from 'vitest';

import {
  GOVERNANCE_STATUS_CONTEXT,
  latestStatusForContext,
  postCommitStatus,
  resolvePublishIdentity,
  resolvePublishToken,
  shouldPublishStatus,
  statusForDecision,
  uniqueTargetShas,
} from '../../scripts/lib/governance-status.mjs';

const SHA = 'a'.repeat(40);
const OTHER_SHA = 'b'.repeat(40);

function response(body: unknown, status = 201) {
  return {
    status,
    ok: status >= 200 && status < 300,
    json: async () => body,
  };
}

describe('GOV-01 · credencial de publicación (R3-01)', () => {
  it('prioriza el token dedicado de estado', () => {
    const resolved = resolvePublishToken({
      GOVERNANCE_STATUS_TOKEN: ' status-token ',
      GITHUB_TOKEN: 'workflow-token',
      GOVERNANCE_READ_TOKEN: 'read-token',
    });
    expect(resolved).toEqual({ token: 'status-token', source: 'GOVERNANCE_STATUS_TOKEN' });
  });

  it('usa GITHUB_TOKEN como respaldo en Actions', () => {
    const resolved = resolvePublishToken({ GITHUB_TOKEN: 'workflow-token' });
    expect(resolved).toEqual({ token: 'workflow-token', source: 'GITHUB_TOKEN' });
  });

  it('nunca reutiliza el token de lectura como credencial de estado', () => {
    expect(() => resolvePublishToken({ GOVERNANCE_READ_TOKEN: 'read-token' })).toThrow(
      /GOVERNANCE_STATUS_TOKEN/,
    );
  });
});

describe('GOV-01 · identidad de publicación explícita (R5-05)', () => {
  it('acepta un token dedicado', () => {
    expect(resolvePublishIdentity({ GOVERNANCE_STATUS_TOKEN: 'dedicated' })).toMatchObject({
      ok: true,
      identity: 'dedicated-token',
      dedicated: true,
    });
  });

  it('exige declarar el uso de la identidad de GitHub Actions', () => {
    expect(resolvePublishIdentity({ GITHUB_TOKEN: 'workflow' })).toMatchObject({
      ok: false,
      code: 'STATUS_IDENTITY_NOT_AUTHORIZED',
    });
    expect(
      resolvePublishIdentity({
        GITHUB_TOKEN: 'workflow',
        GOVERNANCE_ALLOW_ACTIONS_IDENTITY: 'true',
      }),
    ).toMatchObject({ ok: true, identity: 'github-actions', dedicated: false });
  });
});

describe('GOV-01 · orden de estados y carreras (R5-04)', () => {
  function status(id: number, runId: number, createdAt: string, state = 'success') {
    return {
      id,
      context: GOVERNANCE_STATUS_CONTEXT,
      state,
      created_at: createdAt,
      target_url: `https://github.com/o/r/actions/runs/${runId}`,
    };
  }

  it('selecciona el estado más reciente del contexto', () => {
    const latest = latestStatusForContext([
      status(1, 10, '2026-12-01T10:00:00Z'),
      status(2, 11, '2026-12-01T11:00:00Z', 'failure'),
      { ...status(3, 12, '2026-12-01T12:00:00Z'), context: 'otro/contexto' },
    ]);
    expect(latest?.id).toBe(2);
  });

  it('una ejecución antigua no pisa un resultado más nuevo', () => {
    const decision = shouldPublishStatus({
      statuses: [status(2, 22, '2026-12-01T11:00:00Z', 'failure')],
      runId: 21,
      state: 'success',
    });
    expect(decision.publish).toBe(false);
  });

  it('la ejecución más nueva puede publicar', () => {
    expect(
      shouldPublishStatus({
        statuses: [status(2, 21, '2026-12-01T11:00:00Z', 'failure')],
        runId: 22,
        state: 'success',
      }).publish,
    ).toBe(true);
  });

  it('sin estado previo publica', () => {
    expect(shouldPublishStatus({ statuses: [], runId: 22 }).publish).toBe(true);
  });
});

describe('GOV-01 · contrato del commit status (R3-01)', () => {
  it('publica success sobre un SHA completo con contexto estable', async () => {
    const calls: Array<{ url: string; init: RequestInit }> = [];
    const fetchImpl = (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return response({ state: 'success', context: GOVERNANCE_STATUS_CONTEXT });
    }) as unknown as typeof fetch;

    await postCommitStatus({
      token: 'status-token',
      owner: 'Cucholambr3ta',
      repo: 'evol-tool-atlas',
      sha: SHA,
      state: 'success',
      description: 'GOV-01 ratificado y vigente',
      fetchImpl,
    });

    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toBe(
      `https://api.github.com/repos/Cucholambr3ta/evol-tool-atlas/statuses/${SHA}`,
    );
    const body = JSON.parse(String(calls[0]!.init.body));
    expect(body.state).toBe('success');
    expect(body.context).toBe('gov-01/governance');
    expect(body.description).toBe('GOV-01 ratificado y vigente');
    const headers = calls[0]!.init.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer status-token');
  });

  it.each(['success', 'failure', 'error', 'pending'])('acepta el estado %s', async (state) => {
    const fetchImpl = (async () => response({ state })) as unknown as typeof fetch;
    const result = await postCommitStatus({
      token: 'status-token',
      owner: 'o',
      repo: 'r',
      sha: SHA,
      state,
      fetchImpl,
    });
    expect(result.state).toBe(state);
  });

  it('rechaza un estado desconocido', async () => {
    await expect(
      postCommitStatus({
        token: 'status-token',
        owner: 'o',
        repo: 'r',
        sha: SHA,
        state: 'authorized',
      }),
    ).rejects.toThrow(/estado de commit inválido/);
  });

  it('rechaza un SHA parcial o vacío', async () => {
    await expect(
      postCommitStatus({
        token: 'status-token',
        owner: 'o',
        repo: 'r',
        sha: SHA.slice(0, 12),
        state: 'success',
      }),
    ).rejects.toThrow(/SHA del estado debe ser completo/);
  });

  it('rechaza un contexto vacío', async () => {
    await expect(
      postCommitStatus({
        token: 'status-token',
        owner: 'o',
        repo: 'r',
        sha: SHA,
        state: 'success',
        context: '',
      }),
    ).rejects.toThrow(/contexto/);
  });

  it('no expone el token en errores de red', async () => {
    const fetchImpl = (async () => {
      throw new Error('boom');
    }) as unknown as typeof fetch;
    try {
      await postCommitStatus({
        token: 'super-secret-token',
        owner: 'o',
        repo: 'r',
        sha: SHA,
        state: 'success',
        fetchImpl,
      });
      throw new Error('debió fallar');
    } catch (error) {
      expect((error as Error).message).not.toContain('super-secret-token');
    }
  });

  it('falla si GitHub rechaza el estado', async () => {
    await expect(
      postCommitStatus({
        token: 'status-token',
        owner: 'o',
        repo: 'r',
        sha: SHA,
        state: 'success',
        fetchImpl: (async () => response({ message: 'forbidden' }, 403)) as unknown as typeof fetch,
      }),
    ).rejects.toThrow(/rechazó el estado/);
  });

  it('deduplica SHAs y descarta valores inválidos', () => {
    expect(
      uniqueTargetShas(SHA, SHA, OTHER_SHA, null, '', 'abc', [SHA, OTHER_SHA]),
    ).toEqual([SHA, OTHER_SHA]);
  });
});

describe('GOV-01 · traducción de decisión a estado (R3-01)', () => {
  it('solo RATIFIED_AND_VALID produce success', () => {
    expect(
      statusForDecision({ allowed: true, code: 'RATIFIED_AND_VALID' }),
    ).toMatchObject({ state: 'success', authorized: true });
  });

  it.each([
    { allowed: true, code: 'NOT_RATIFIED' },
    { allowed: false, code: 'RATIFIED_AND_VALID' },
    { allowed: false, code: 'EXCEPTION_EXPIRED' },
    { allowed: true, code: 'SOMETHING_ELSE' },
  ])('un resultado no autorizado (%o) produce failure', (result) => {
    expect(statusForDecision(result)).toMatchObject({
      state: 'failure',
      authorized: false,
    });
  });

  it('un resultado ausente produce failure, nunca success', () => {
    expect(statusForDecision(null)).toMatchObject({
      state: 'failure',
      authorized: false,
    });
    expect(statusForDecision(undefined)).toMatchObject({
      state: 'failure',
      authorized: false,
    });
  });
});
