/**
 * GOV-01 — Pruebas adversariales del control de gobernanza.
 *
 * El núcleo puro se prueba con evidencia cruda de GitHub. El CLI productivo se
 * prueba solo para demostrar que rechaza cualquier override y que nunca devuelve
 * ALLOWED sin token ni evidencia real. No se realizan llamadas de escritura a
 * GitHub ni se emiten ratificaciones.
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';

import {
  computeScopeSha256,
  computeScopeFilesDigest,
  evaluateApplicability,
  evaluateGovernanceException,
  evaluateReleaseAuthorization,
  loadExceptionRecord,
  loadGovernancePolicy,
  parseDecisionComment,
  parseIsoDate,
  compareIsoDates,
  selectIndependentReview,
  GOV_EXCEPTION_ID,
} from '../../scripts/lib/governance-policy.mjs';
import {
  createGithubClient,
  collectGovernanceEvidence,
  collectReleaseEvidence,
  collectScopeFiles,
  isDescendantOfMerge,
  parseGeneratedManifest,
  resolveReadToken,
} from '../../scripts/lib/github-evidence.mjs';

const HEAD = 'cc71934a5aeb200e8c1b503c351760b3e6930e93';
const OTHER_SHA = 'aaaaaaaabbbbbbbbccccccccddddddddeeeeeeee';
const OWNER = 'Cucholambr3ta';
const REVIEWER = 'independent-reviewer';
const REPO = `${OWNER}/evol-tool-atlas`;
const EXPIRY = '2027-06-30';
const SCOPE = { herramienta: 'metacoretex', categoria: 'bases-de-datos' };
const SCOPE_HASH = computeScopeSha256(SCOPE);
const ROOT = process.cwd();

type Dict = Record<string, unknown>;

function makePolicy(overrides: Dict = {}): Dict {
  return {
    repository: { owner: OWNER, name: 'evol-tool-atlas' },
    pullRequest: 9,
    baseRef: 'main',
    expiry: EXPIRY,
    authorizedApprovers: [OWNER],
    reviewPermissions: ['admin', 'write'],
    scopeSha256: SCOPE_HASH,
    decisionProtocol: {
      marker: GOV_EXCEPTION_ID,
      approval: 'APROBAR',
      fields: ['DECISION', 'SHA', 'ALCANCE', 'VENCE'],
    },
    ...overrides,
  };
}

function makeException(overrides: Dict = {}): Dict {
  return {
    id: GOV_EXCEPTION_ID,
    pull_request: 9,
    vence: EXPIRY,
    renovacion_automatica: false,
    alcance: SCOPE,
    ratificacion: null,
    ...overrides,
  };
}

function decisionBody(overrides: Dict = {}): string {
  const values = {
    decision: 'APROBAR',
    sha: HEAD,
    scope: SCOPE_HASH,
    expires: EXPIRY,
    ...overrides,
  };
  return [
    GOV_EXCEPTION_ID,
    `DECISION: ${values.decision}`,
    `SHA: ${values.sha}`,
    `ALCANCE: ${values.scope}`,
    `VENCE: ${values.expires}`,
  ].join('\n');
}

function makeComment(overrides: Dict = {}): Dict {
  return {
    id: 1,
    user: { login: OWNER, type: 'User' },
    body: decisionBody(),
    created_at: '2026-12-01T10:00:00Z',
    ...overrides,
  };
}

function makeReview(overrides: Dict = {}): Dict {
  return {
    id: 1,
    user: { login: REVIEWER, type: 'User' },
    state: 'APPROVED',
    commit_id: HEAD,
    submitted_at: '2026-12-02T10:00:00Z',
    ...overrides,
  };
}

function makePr(overrides: Dict = {}): Dict {
  return {
    number: 9,
    state: 'open',
    baseRef: 'main',
    baseRepo: REPO,
    headRepo: REPO,
    headSha: HEAD,
    author: OWNER,
    reviewDecision: null,
    ...overrides,
  };
}

function evaluate(overrides: Dict = {}) {
  return evaluateGovernanceException({
    exception: makeException(),
    policy: makePolicy(),
    evaluationDate: '2026-12-03',
    currentSha: HEAD,
    pullRequest: makePr(),
    comments: [makeComment()],
    reviews: [makeReview()],
    collaboratorPermissions: { [REVIEWER]: 'write' },
    paginationComplete: { comments: true, reviews: true },
    ...overrides,
  } as unknown as Parameters<typeof evaluateGovernanceException>[0]);
}

function runCli(
  args: string[],
  env: Record<string, string> = {},
): { status: number; stdout: string; stderr: string } {
  const cleanEnv: Record<string, string> = {
    PATH: process.env.PATH ?? '',
    HOME: process.env.HOME ?? '',
    ...env,
  };
  try {
    const stdout = execFileSync(process.execPath, ['scripts/check-governance.mjs', ...args], {
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      env: cleanEnv,
    });
    return { status: 0, stdout, stderr: '' };
  } catch (error) {
    const failure = error as { status?: number; stdout?: string; stderr?: string };
    return {
      status: failure.status ?? 1,
      stdout: failure.stdout ?? '',
      stderr: failure.stderr ?? '',
    };
  }
}

describe('GOV-01 · camino válido y caducidad', () => {
  it('permite una excepción vigente con decisión y revisión válidas', () => {
    const result = evaluate();
    expect(result.allowed).toBe(true);
    expect(result.code).toBe('RATIFIED_AND_VALID');
    expect(result.approver).toBe(OWNER);
    expect(result.reviewer).toBe(REVIEWER);
  });

  it('permite el mismo día de vencimiento (inclusive)', () => {
    expect(evaluate({ evaluationDate: EXPIRY }).allowed).toBe(true);
  });

  it('rechaza el día posterior al vencimiento', () => {
    const result = evaluate({ evaluationDate: '2027-07-01' });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('EXCEPTION_EXPIRED');
    expect(result.expired).toBe(true);
  });

  it('rechaza una fecha de evaluación malformada', () => {
    const result = evaluate({ evaluationDate: '2026-02-30' });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('MALFORMED_EVALUATION_DATE');
  });

  it('rechaza una fecha de evaluación ausente', () => {
    const result = evaluate({ evaluationDate: null });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('MALFORMED_EVALUATION_DATE');
  });
});

describe('GOV-01 · protocolo estructurado de decisión (H-02)', () => {
  it('rechaza la ausencia de decisión', () => {
    const result = evaluate({ comments: [] });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('NOT_RATIFIED');
  });

  it('no interpreta «NO APRUEBO GOV-01» como aprobación', () => {
    const result = evaluate({
      comments: [makeComment({ body: 'NO APRUEBO GOV-01' })],
    });
    expect(result.allowed).toBe(false);
    expect(['NOT_RATIFIED', 'REVOKED']).toContain(result.code);
  });

  it('no interpreta «NO APROBADO» como aprobación', () => {
    const result = evaluate({
      comments: [makeComment({ body: 'NO APROBADO GOV-01' })],
    });
    expect(result.allowed).toBe(false);
    expect(['NOT_RATIFIED', 'REVOKED']).toContain(result.code);
  });

  it('rechaza DECISION: RECHAZAR', () => {
    const result = evaluate({
      comments: [makeComment({ body: decisionBody({ decision: 'RECHAZAR' }) })],
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('DECISION_NOT_APPROVAL');
  });

  it('rechaza DECISION: NO APROBAR', () => {
    const result = evaluate({
      comments: [makeComment({ body: decisionBody({ decision: 'NO APROBAR' }) })],
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('DECISION_NOT_APPROVAL');
  });

  it('rechaza DECISION: SOLICITAR CAMBIOS', () => {
    const result = evaluate({
      comments: [makeComment({ body: decisionBody({ decision: 'SOLICITAR CAMBIOS' }) })],
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('DECISION_NOT_APPROVAL');
  });

  it('rechaza una decisión dentro de un bloque de código', () => {
    const body = ['```text', decisionBody(), '```'].join('\n');
    const result = evaluate({ comments: [makeComment({ body })] });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('DECISION_IN_UNTRUSTED_CONTEXT');
  });

  it('rechaza una decisión dentro de una cita', () => {
    const body = decisionBody()
      .split('\n')
      .map((line) => `> ${line}`)
      .join('\n');
    const result = evaluate({ comments: [makeComment({ body })] });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('DECISION_IN_UNTRUSTED_CONTEXT');
  });

  it('rechaza una decisión sin SHA', () => {
    const body = [GOV_EXCEPTION_ID, 'DECISION: APROBAR', `ALCANCE: ${SCOPE_HASH}`, `VENCE: ${EXPIRY}`].join('\n');
    const result = evaluate({ comments: [makeComment({ body })] });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('MALFORMED_DECISION');
  });

  it('rechaza un SHA parcial', () => {
    const result = evaluate({
      comments: [makeComment({ body: decisionBody({ sha: HEAD.slice(0, 12) }) })],
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('MALFORMED_SHA');
  });

  it('ignora una decisión de un tercero no autorizado', () => {
    const result = evaluate({
      comments: [
        makeComment({
          user: { login: 'intruso', type: 'User' },
          body: decisionBody(),
        }),
      ],
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('NOT_RATIFIED');
  });

  it('ignora una decisión de un bot', () => {
    const result = evaluate({
      comments: [
        makeComment({
          user: { login: OWNER, type: 'Bot' },
          body: decisionBody(),
        }),
      ],
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('NOT_RATIFIED');
  });

  it('rechaza una ratificación de un SHA anterior', () => {
    const result = evaluate({
      comments: [makeComment({ body: decisionBody({ sha: OTHER_SHA }) })],
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('SHA_MISMATCH');
  });

  it('rechaza un alcance distinto del vigente', () => {
    const result = evaluate({
      comments: [makeComment({ body: decisionBody({ scope: 'b'.repeat(64) }) })],
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('SCOPE_MISMATCH');
  });

  it('rechaza un vencimiento distinto del fijado por la política', () => {
    const result = evaluate({
      comments: [makeComment({ body: decisionBody({ expires: '2027-12-31' }) })],
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('EXPIRY_MISMATCH');
  });

  it('rechaza una aprobación revocada después', () => {
    const result = evaluate({
      comments: [
        makeComment(),
        makeComment({
          id: 2,
          body: 'REVOCAR GOV-01',
          created_at: '2026-12-02T12:00:00Z',
        }),
      ],
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('REVOKED');
  });

  it('rechaza una aprobación seguida de un rechazo estructurado', () => {
    const result = evaluate({
      comments: [
        makeComment(),
        makeComment({
          id: 2,
          body: decisionBody({ decision: 'RECHAZAR' }),
          created_at: '2026-12-02T12:00:00Z',
        }),
      ],
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('DECISION_NOT_APPROVAL');
  });

  it('rechaza campos duplicados', () => {
    const body = `${decisionBody()}\nSHA: ${HEAD}`;
    const result = evaluate({ comments: [makeComment({ body })] });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('DUPLICATE_DECISION_FIELD');
  });

  it('rechaza texto incidental después de los campos', () => {
    const body = `${decisionBody()}\nGracias.`;
    const result = evaluate({ comments: [makeComment({ body })] });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('MALFORMED_DECISION');
  });

  it('parseDecisionComment es determinista', () => {
    const parsed = parseDecisionComment(decisionBody());
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.decision).toBe('APROBAR');
      expect(parsed.sha).toBe(HEAD);
    }
  });
});

describe('GOV-01 · vinculación al PR, repositorio y SHA (M-02/M-06)', () => {
  it('rechaza otro repositorio base', () => {
    const result = evaluate({
      pullRequest: makePr({ baseRepo: 'atacante/otro-repo' }),
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('WRONG_REPOSITORY');
  });

  it('rechaza un HEAD de otro repositorio (fork)', () => {
    const result = evaluate({
      pullRequest: makePr({ headRepo: 'atacante/evol-tool-atlas' }),
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('FOREIGN_HEAD_REPOSITORY');
  });

  it('rechaza otro número de PR', () => {
    const result = evaluate({ pullRequest: makePr({ number: 10 }) });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('WRONG_PULL_REQUEST');
  });

  it('rechaza una base distinta de main', () => {
    const result = evaluate({ pullRequest: makePr({ baseRef: 'develop' }) });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('WRONG_BASE');
  });

  it('rechaza un SHA que no es el HEAD real del PR', () => {
    const result = evaluate({ pullRequest: makePr({ headSha: OTHER_SHA }) });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('HEAD_SHA_MISMATCH');
  });

  it('rechaza un SHA esperado por el evento distinto del HEAD', () => {
    const result = evaluate({ expectedSha: OTHER_SHA });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('SHA_MISMATCH');
  });

  it('rechaza un SHA parcial', () => {
    const result = evaluate({ currentSha: HEAD.slice(0, 12) });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('MALFORMED_SHA');
  });

  it('rechaza un PR cerrado', () => {
    const result = evaluate({ pullRequest: makePr({ state: 'closed' }) });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('PULL_REQUEST_NOT_OPEN');
  });

  it('rechaza un PR de la excepción distinto del de la política', () => {
    const result = evaluate({ exception: makeException({ pull_request: 8 }) });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('CONFIG_MISMATCH');
  });
});

describe('GOV-01 · revisión independiente y permisos (H-03/M-01)', () => {
  it('rechaza un revisor externo sin permisos', () => {
    const result = evaluate({
      collaboratorPermissions: { [REVIEWER]: 'none' },
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('REVIEWER_PERMISSION_INSUFFICIENT');
  });

  it.each(['read', 'triage', 'none'])('rechaza el permiso %s', (permission) => {
    const result = evaluate({
      collaboratorPermissions: { [REVIEWER]: permission },
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('REVIEWER_PERMISSION_INSUFFICIENT');
  });

  it('rechaza al autor del PR como revisor', () => {
    const result = evaluate({
      reviews: [makeReview({ user: { login: OWNER, type: 'User' } })],
      collaboratorPermissions: { [OWNER]: 'admin' },
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('REVIEWER_NOT_INDEPENDENT');
  });

  it('rechaza al aprobador como revisor independiente', () => {
    const result = evaluate({
      exception: makeException(),
      comments: [makeComment({ user: { login: 'otro-aprobador', type: 'User' } })],
      policy: makePolicy({ authorizedApprovers: ['otro-aprobador'] }),
      reviews: [makeReview({ user: { login: 'otro-aprobador', type: 'User' } })],
      collaboratorPermissions: { 'otro-aprobador': 'admin' },
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('REVIEWER_NOT_INDEPENDENT');
  });

  it('rechaza APPROVED seguido de CHANGES_REQUESTED', () => {
    const result = evaluate({
      reviews: [
        makeReview(),
        makeReview({
          id: 2,
          state: 'CHANGES_REQUESTED',
          submitted_at: '2026-12-02T12:00:00Z',
        }),
      ],
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('PENDING_CHANGES_REQUESTED');
  });

  it('rechaza una revisión DISMISSED', () => {
    const result = evaluate({
      reviews: [makeReview({ state: 'DISMISSED' })],
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('REVIEW_DISMISSED');
  });

  it('rechaza una aprobación anterior al último commit', () => {
    const result = evaluate({
      reviews: [makeReview({ commit_id: OTHER_SHA })],
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('REVIEW_SHA_MISMATCH');
  });

  it('rechaza aprobaciones contradictorias aunque una sea válida', () => {
    const result = evaluate({
      reviews: [
        makeReview(),
        makeReview({
          id: 2,
          user: { login: 'otro-revisor', type: 'User' },
          state: 'CHANGES_REQUESTED',
          submitted_at: '2026-12-02T12:00:00Z',
        }),
      ],
      collaboratorPermissions: { [REVIEWER]: 'write', 'otro-revisor': 'write' },
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('PENDING_CHANGES_REQUESTED');
  });

  it('no bloquea solo por reviewDecision sin una revisión verificada', () => {
    const result = evaluate({
      pullRequest: makePr({ reviewDecision: 'CHANGES_REQUESTED' }),
    });
    expect(result.allowed).toBe(true);
    expect(result.code).toBe('RATIFIED_AND_VALID');
  });

  it('acepta una aprobación válida entre más de 100 revisiones', () => {
    const reviews = Array.from({ length: 150 }, (_, index) =>
      makeReview({
        id: index + 1,
        user: { login: `comentarista-${index}`, type: 'User' },
        state: 'COMMENTED',
        submitted_at: '2026-12-01T10:00:00Z',
      }),
    );
    reviews.push(makeReview({ id: 151 }));
    const result = evaluate({
      reviews,
      collaboratorPermissions: { [REVIEWER]: 'write' },
    });
    expect(result.allowed).toBe(true);
  });

  it('detecta una solicitud de cambios posterior en un historial largo', () => {
    const reviews = [
      makeReview({ id: 1 }),
      ...Array.from({ length: 120 }, (_, index) =>
        makeReview({
          id: index + 2,
          user: { login: `comentarista-${index}`, type: 'User' },
          state: 'COMMENTED',
          submitted_at: '2026-12-01T10:00:00Z',
        }),
      ),
      makeReview({
        id: 200,
        state: 'CHANGES_REQUESTED',
        submitted_at: '2026-12-03T10:00:00Z',
      }),
    ];
    const result = evaluate({
      reviews,
      collaboratorPermissions: { [REVIEWER]: 'write' },
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('PENDING_CHANGES_REQUESTED');
  });

  it('acepta una aprobación válida aunque otra tenga permiso insuficiente', () => {
    const result = evaluate({
      reviews: [
        makeReview({ id: 1, user: { login: 'sin-permiso', type: 'User' } }),
        makeReview({ id: 2 }),
      ],
      collaboratorPermissions: { 'sin-permiso': 'read', [REVIEWER]: 'admin' },
    });
    expect(result.allowed).toBe(true);
  });

  it('selectIndependentReview exige paginación completa fuera del núcleo', () => {
    const result = selectIndependentReview({
      reviews: [makeReview()],
      collaboratorPermissions: { [REVIEWER]: 'write' },
      prAuthor: OWNER,
      approver: OWNER,
      currentSha: HEAD,
      allowedPermissions: ['admin', 'write'],
    });
    expect(result.ok).toBe(true);
  });
});

describe('GOV-01 · denegación de ratificación (R3-03)', () => {
  it('1. un tercero comenta antes de la aprobación y no la bloquea', () => {
    const result = evaluate({
      comments: [
        makeComment({
          id: 1,
          user: { login: 'intruso', type: 'User' },
          body: decisionBody(),
          created_at: '2026-12-01T09:00:00Z',
        }),
        makeComment({ id: 2, created_at: '2026-12-01T10:00:00Z' }),
      ],
    });
    expect(result.allowed).toBe(true);
  });

  it('2. un tercero comenta después de la aprobación y no la revoca', () => {
    const result = evaluate({
      comments: [
        makeComment({ id: 1, created_at: '2026-12-01T10:00:00Z' }),
        makeComment({
          id: 2,
          user: { login: 'intruso', type: 'User' },
          body: 'REVOCAR GOV-01',
          created_at: '2026-12-02T12:00:00Z',
        }),
      ],
    });
    expect(result.allowed).toBe(true);
  });

  it('3. un tercero usa la sintaxis idéntica del propietario y se ignora', () => {
    const result = evaluate({
      comments: [
        makeComment({
          id: 1,
          user: { login: 'intruso', type: 'User' },
          body: decisionBody(),
        }),
        makeComment({ id: 2, created_at: '2026-12-01T11:00:00Z' }),
      ],
    });
    expect(result.allowed).toBe(true);
    expect(result.approver).toBe(OWNER);
  });

  it('4. un bot emite una supuesta aprobación y no autoriza', () => {
    const result = evaluate({
      comments: [
        makeComment({
          id: 1,
          user: { login: 'bot-aprobador', type: 'Bot' },
          body: decisionBody(),
        }),
        makeComment({ id: 2, created_at: '2026-12-01T11:00:00Z' }),
      ],
    });
    expect(result.allowed).toBe(true);
    expect(result.approver).toBe(OWNER);
  });

  it('5. un tercero solicita cambios y no bloquea', () => {
    const result = evaluate({
      reviews: [
        makeReview(),
        makeReview({
          id: 2,
          user: { login: 'intruso', type: 'User' },
          state: 'CHANGES_REQUESTED',
          submitted_at: '2026-12-02T12:00:00Z',
        }),
      ],
      collaboratorPermissions: { [REVIEWER]: 'write', intruso: 'none' },
    });
    expect(result.allowed).toBe(true);
  });

  it('6. un revisor autorizado solicita cambios y bloquea', () => {
    const result = evaluate({
      reviews: [
        makeReview({
          state: 'CHANGES_REQUESTED',
        }),
      ],
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('PENDING_CHANGES_REQUESTED');
  });

  it('7. un revisor autorizado aprueba después de solicitar cambios', () => {
    const result = evaluate({
      reviews: [
        makeReview({
          id: 1,
          state: 'CHANGES_REQUESTED',
          submitted_at: '2026-12-02T10:00:00Z',
        }),
        makeReview({
          id: 2,
          state: 'APPROVED',
          submitted_at: '2026-12-02T12:00:00Z',
        }),
      ],
    });
    expect(result.allowed).toBe(true);
  });

  it('8. el propietario revoca la decisión', () => {
    const result = evaluate({
      comments: [
        makeComment({ id: 1 }),
        makeComment({
          id: 2,
          body: 'REVOCAR GOV-01',
          created_at: '2026-12-02T12:00:00Z',
        }),
      ],
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('REVOKED');
  });

  it('9. una decisión histórica de otro SHA no bloquea una aprobación nueva', () => {
    const result = evaluate({
      comments: [
        makeComment({ id: 1 }),
        makeComment({
          id: 2,
          body: decisionBody({ sha: OTHER_SHA }),
          created_at: '2026-12-02T12:00:00Z',
        }),
      ],
    });
    expect(result.allowed).toBe(true);
    expect(result.approver).toBe(OWNER);
  });

  it('9b. una aprobación histórica sola no autoriza el SHA vigente', () => {
    const result = evaluate({
      comments: [makeComment({ body: decisionBody({ sha: OTHER_SHA }) })],
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('SHA_MISMATCH');
  });

  it('9c. una revocación anterior no invalida una aprobación posterior', () => {
    const result = evaluate({
      comments: [
        makeComment({
          id: 1,
          body: 'REVOCAR GOV-01',
          created_at: '2026-12-01T09:00:00Z',
        }),
        makeComment({ id: 2 }),
      ],
    });
    expect(result.allowed).toBe(true);
  });

  it('9d. una decisión malformada histórica no bloquea una aprobación posterior', () => {
    const result = evaluate({
      comments: [
        makeComment({
          id: 1,
          body: [GOV_EXCEPTION_ID, 'DECISION: APROBAR', `VENCE: ${EXPIRY}`].join('\n'),
          created_at: '2026-12-01T09:00:00Z',
        }),
        makeComment({ id: 2 }),
      ],
    });
    expect(result.allowed).toBe(true);
  });

  it('10. comentarios y revisiones paginados no pierden la decisión válida', () => {
    const comments = Array.from({ length: 120 }, (_, index) =>
      makeComment({
        id: index + 1,
        user: { login: `comentarista-${index}`, type: 'User' },
        body: 'comentario sin decisión',
        created_at: '2026-12-01T08:00:00Z',
      }),
    );
    comments.push(makeComment({ id: 500, created_at: '2026-12-01T10:00:00Z' }));
    const reviews = Array.from({ length: 120 }, (_, index) =>
      makeReview({
        id: index + 1,
        user: { login: `comentarista-${index}`, type: 'User' },
        state: 'COMMENTED',
        submitted_at: '2026-12-01T08:00:00Z',
      }),
    );
    reviews.push(makeReview({ id: 500 }));
    const result = evaluate({ comments, reviews });
    expect(result.allowed).toBe(true);
  });
});

describe('GOV-01 · autorización de publicación posterior al merge (R3-04)', () => {
  const RELEASE_SHA = 'b'.repeat(40);
  const SCOPE_FILES = [{ path: '02-catalogo/seguridad/catalogo/metacoretex/metadata.json', sha256: 'a'.repeat(64) }];

  function releasePullRequest(overrides: Dict = {}): Dict {
    return {
      ...makePr({ state: 'closed' }),
      merged: true,
      mergeCommitSha: OTHER_SHA,
      ...overrides,
    };
  }

  function evaluateRelease(overrides: Dict = {}) {
    return evaluateReleaseAuthorization({
      exception: makeException(),
      policy: makePolicy(),
      evaluationDate: '2026-12-03',
      releaseSha: RELEASE_SHA,
      pullRequest: releasePullRequest(),
      scopeFilesAtApproved: SCOPE_FILES,
      scopeFilesAtRelease: SCOPE_FILES,
      releaseIsDescendantOfMerge: true,
      comments: [makeComment()],
      reviews: [makeReview()],
      collaboratorPermissions: { [REVIEWER]: 'write' },
      paginationComplete: { comments: true, reviews: true },
      ...overrides,
    } as unknown as Parameters<typeof evaluateReleaseAuthorization>[0]);
  }

  it('autoriza un PR fusionado con contenido idéntico al aprobado', () => {
    const result = evaluateRelease();
    expect(result.allowed).toBe(true);
    expect(result.code).toBe('RELEASE_AUTHORIZED');
    expect(result.approvedHeadSha).toBe(HEAD);
    expect(result.releaseSha).toBe(RELEASE_SHA);
  });

  it('rechaza un PR que sigue abierto', () => {
    const result = evaluateRelease({
      pullRequest: releasePullRequest({ state: 'open', merged: false }),
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('PULL_REQUEST_NOT_MERGED');
  });

  it('rechaza un PR cerrado sin fusión', () => {
    const result = evaluateRelease({
      pullRequest: releasePullRequest({ merged: false }),
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('PULL_REQUEST_NOT_MERGED');
  });

  it('rechaza contenido distinto del aprobado', () => {
    const result = evaluateRelease({
      scopeFilesAtRelease: [{ ...SCOPE_FILES[0], sha256: 'c'.repeat(64) }],
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('RELEASE_CONTENT_MISMATCH');
  });

  it('rechaza un archivo ausente en el release', () => {
    const result = evaluateRelease({
      scopeFilesAtRelease: [{ path: SCOPE_FILES[0]!.path, missing: true }],
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('SCOPE_FILE_MISSING');
  });

  it('no trata dos ausencias como contenido idéntico (R5-02)', () => {
    const missing = [{ path: SCOPE_FILES[0]!.path, missing: true }];
    const result = evaluateRelease({
      scopeFilesAtApproved: missing,
      scopeFilesAtRelease: missing,
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('SCOPE_FILE_MISSING');
    expect(computeScopeFilesDigest(missing)).toBeNull();
  });

  it('rechaza rutas duplicadas o que escapan del repositorio', () => {
    const duplicate = evaluateRelease({
      scopeFilesAtApproved: [SCOPE_FILES[0], SCOPE_FILES[0]],
      scopeFilesAtRelease: [SCOPE_FILES[0]],
    });
    expect(duplicate.allowed).toBe(false);
    expect(duplicate.code).toBe('DUPLICATE_SCOPE_PATH');

    const escape = evaluateRelease({
      scopeFilesAtApproved: [{ path: '../secreto.json', sha256: 'a'.repeat(64) }],
      scopeFilesAtRelease: [{ path: '../secreto.json', sha256: 'a'.repeat(64) }],
    });
    expect(escape.allowed).toBe(false);
    expect(escape.code).toBe('INVALID_SCOPE_PATH');
  });

  it('rechaza un release que no desciende del merge commit', () => {
    const result = evaluateRelease({ releaseIsDescendantOfMerge: false });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('RELEASE_NOT_DESCENDANT');
  });

  it('rechaza una ratificación de otro SHA', () => {
    const result = evaluateRelease({
      comments: [makeComment({ body: decisionBody({ sha: OTHER_SHA }) })],
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('SHA_MISMATCH');
  });

  it('rechaza después del vencimiento', () => {
    const result = evaluateRelease({ evaluationDate: '2027-07-01' });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('EXCEPTION_EXPIRED');
  });

  it('rechaza una revocación posterior', () => {
    const result = evaluateRelease({
      comments: [
        makeComment({ id: 1 }),
        makeComment({
          id: 2,
          body: 'REVOCAR GOV-01',
          created_at: '2026-12-02T12:00:00Z',
        }),
      ],
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('REVOKED');
  });

  it('rechaza una revisión independiente de otro SHA', () => {
    const result = evaluateRelease({
      reviews: [makeReview({ commit_id: OTHER_SHA })],
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('REVIEW_SHA_MISMATCH');
  });

  it('el digest es estable ante el orden de archivos', () => {
    const a = computeScopeFilesDigest([
      { path: 'b.json', sha256: 'b'.repeat(64) },
      { path: 'a.json', sha256: 'a'.repeat(64) },
    ]);
    const b = computeScopeFilesDigest([
      { path: 'a.json', sha256: 'a'.repeat(64) },
      { path: 'b.json', sha256: 'b'.repeat(64) },
    ]);
    expect(a).toBe(b);
  });

  describe('R5-02 · artefactos generados', () => {
    const GENERATED_SCOPE = {
      herramienta: 'metacoretex',
      categoria: 'bases-de-datos',
      rutas_fuente: ['a.json'],
      rutas_generadas: ['dist/a.json'],
      manifiesto_artefactos: 'manifest.json',
    };
    const SOURCE_FILES = [{ path: 'a.json', sha256: 'a'.repeat(64) }];
    const GENERATED_FILES = [{ path: 'dist/a.json', sha256: 'b'.repeat(64) }];

    function evaluateGenerated(overrides: Dict = {}) {
      const scopeHash = computeScopeSha256(GENERATED_SCOPE);
      return evaluateReleaseAuthorization({
        exception: makeException({ alcance: GENERATED_SCOPE }),
        policy: makePolicy({ scopeSha256: scopeHash }),
        evaluationDate: '2026-12-03',
        releaseSha: RELEASE_SHA,
        pullRequest: releasePullRequest(),
        scopeFilesAtApproved: SOURCE_FILES,
        scopeFilesAtRelease: SOURCE_FILES,
        generatedFilesAtApproved: GENERATED_FILES,
        generatedFilesAtRelease: GENERATED_FILES,
        generatedArtifactsAtRelease: GENERATED_FILES,
        generatedArtifactsSource: 'release-build',
        releaseIsDescendantOfMerge: true,
        comments: [makeComment({ body: decisionBody({ scope: scopeHash }) })],
        reviews: [makeReview()],
        collaboratorPermissions: { [REVIEWER]: 'write' },
        paginationComplete: { comments: true, reviews: true },
        ...overrides,
      } as unknown as Parameters<typeof evaluateReleaseAuthorization>[0]);
    }

    it('autoriza solo si el manifiesto aprobado y los bytes compilados coinciden', () => {
      const result = evaluateGenerated();
      expect(result.allowed).toBe(true);
      expect(result.generatedScopeDigest).toMatch(/^[0-9a-f]{64}$/);
    });

    it('bloquea si el manifiesto aprobado no cubre el artefacto', () => {
      const result = evaluateGenerated({
        generatedFilesAtApproved: [{ path: 'dist/a.json', missing: true }],
      });
      expect(result.allowed).toBe(false);
      expect(result.code).toBe('GENERATED_ARTIFACT_UNVERIFIABLE');
    });

    it('bloquea si la compilación real difiere del manifiesto', () => {
      const result = evaluateGenerated({
        generatedArtifactsAtRelease: [{ path: 'dist/a.json', sha256: 'c'.repeat(64) }],
      });
      expect(result.allowed).toBe(false);
      expect(result.code).toBe('GENERATED_ARTIFACT_MISMATCH');
    });

    it('exige una fuente de compilación declarada', () => {
      const result = evaluateGenerated({ generatedArtifactsSource: 'local-json' });
      expect(result.allowed).toBe(false);
      expect(result.code).toBe('GENERATED_ARTIFACT_UNTRUSTED_SOURCE');
    });
  });
});

describe('GOV-01 · registros, política y evidencia incompleta', () => {
  it('rechaza una excepción desconocida', () => {
    const result = evaluate({ exception: makeException({ id: 'GOV-99' }) });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('UNKNOWN_EXCEPTION');
  });

  it('rechaza un registro sin vencimiento', () => {
    const result = evaluate({ exception: makeException({ vence: undefined }) });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('MALFORMED_RECORD');
  });

  it('rechaza un vencimiento imposible', () => {
    const result = evaluate({ exception: makeException({ vence: '2027-13-40' }) });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('MALFORMED_RECORD');
  });

  it('rechaza la renovación automática', () => {
    const result = evaluate({
      exception: makeException({ renovacion_automatica: true }),
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('AUTOMATIC_RENEWAL_FORBIDDEN');
  });

  it('rechaza un registro que almacena autorización', () => {
    const result = evaluate({
      exception: makeException({ ratificacion: { decision: 'APPROVED' } }),
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('RECORD_CONTAINS_AUTHORIZATION');
  });

  it('no confía en estado=RATIFIED sin evidencia', () => {
    const result = evaluate({
      exception: makeException({ estado: 'RATIFIED' }),
      comments: [],
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('NOT_RATIFIED');
  });

  it('rechaza un vencimiento del registro distinto del anclado', () => {
    const result = evaluate({
      exception: makeException({ vence: '2027-12-31' }),
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('EXPIRY_POLICY_MISMATCH');
  });

  it('rechaza una política con otro hash de alcance', () => {
    const result = evaluate({ policy: makePolicy({ scopeSha256: 'c'.repeat(64) }) });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('SCOPE_MISMATCH');
  });

  it('rechaza una política con vencimiento distinto', () => {
    const result = evaluate({ policy: makePolicy({ expiry: '2028-01-01' }) });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('MALFORMED_POLICY');
  });

  it('rechaza una política sin aprobadores', () => {
    const result = evaluate({ policy: makePolicy({ authorizedApprovers: [] }) });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('MALFORMED_POLICY');
  });

  it('rechaza evidencia sin paginación completa', () => {
    const result = evaluate({
      paginationComplete: { comments: true, reviews: false },
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('INCOMPLETE_PAGINATION');
  });

  it('rechaza un PR ausente', () => {
    const result = evaluate({ pullRequest: null });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('MALFORMED_PULL_REQUEST');
  });

  it('rechaza una fuente de tiempo no confiable en modo productivo', () => {
    const result = evaluate({
      mode: 'PRODUCTION_GITHUB',
      trustedTimeSource: 'local-clock',
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('UNTRUSTED_TIME_SOURCE');
  });
});

describe('GOV-01 · aplicabilidad y utilidades', () => {
  it('no aplica a otro PR sin excepción propia', () => {
    const result = evaluateApplicability({
      exception: makeException() as never,
      eventPullRequest: 10,
    });
    expect(result.applicable).toBe(false);
    expect(result.code).toBe('NOT_APPLICABLE');
  });

  it('aplica al PR de la excepción', () => {
    const result = evaluateApplicability({
      exception: makeException() as never,
      eventPullRequest: 9,
    });
    expect(result.applicable).toBe(true);
  });

  it('parseIsoDate valida fechas reales', () => {
    expect(parseIsoDate('2027-06-30')).toBeInstanceOf(Date);
    expect(parseIsoDate('2026-02-30')).toBeNull();
    expect(parseIsoDate('2027-13-01')).toBeNull();
    expect(parseIsoDate('30-06-2027')).toBeNull();
  });

  it('compareIsoDates ordena correctamente', () => {
    expect(compareIsoDates('2026-12-01', '2026-12-02')).toBeLessThan(0);
    expect(compareIsoDates('2027-06-30', '2027-06-30')).toBe(0);
    expect(compareIsoDates('2027-07-01', '2027-06-30')).toBeGreaterThan(0);
    expect(compareIsoDates('invalida', '2027-06-30')).toBeNull();
  });

  it('el hash del alcance es estable ante el orden de claves', () => {
    const a = { b: 2, a: 1 };
    const b = { a: 1, b: 2 };
    expect(computeScopeSha256(a)).toBe(computeScopeSha256(b));
  });

  it('carga la política real y el registro real sin autorización almacenada', () => {
    const policy = loadGovernancePolicy(ROOT);
    expect(policy.ok).toBe(true);
    const loaded = loadExceptionRecord(ROOT);
    expect(loaded.ok).toBe(true);
    expect(loaded.record?.id).toBe(GOV_EXCEPTION_ID);
    expect(loaded.record?.ratificacion).toBeNull();
    expect(loaded.record?.alcance_sha256).toBe(computeScopeSha256(loaded.record?.alcance));
    expect(policy.policy?.scopeSha256).toBe(loaded.record?.alcance_sha256);
  });
});

describe('GOV-01 · CLI productivo sin overrides (H-01)', () => {
  const forbidden = [
    '--ratification=/tmp/fake.json',
    `--sha=${HEAD}`,
    '--date=2026-12-03',
    `--approvers=${OWNER}`,
    '--pr=9',
    '--no-independent-review',
    '--github',
  ];

  it.each(forbidden)('rechaza el flag prohibido %s', (flag) => {
    const result = runCli([flag]);
    expect(result.status).toBe(2);
    expect(`${result.stdout}${result.stderr}`).toContain('no permitida');
  });

  it('rechaza argumentos posicionales', () => {
    const result = runCli(['ratificacion.json']);
    expect(result.status).toBe(2);
    expect(result.stderr).toContain('argumento posicional no permitido');
  });

  it('--help no autoriza nada y devuelve 0', () => {
    const result = runCli(['--help']);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('No acepta');
    expect(result.stdout).not.toContain('[GOVERNANCE] ALLOWED');
    expect(result.stdout).not.toContain('"allowed": true');
  });

  it('sin token de solo lectura bloquea con error operacional', () => {
    const result = runCli(['--json']);
    expect(result.status).toBe(2);
    expect(result.stderr).toContain('GOVERNANCE_READ_TOKEN');
    expect(result.stdout).not.toContain('"allowed": true');
  });

  it('no acepta un JSON local como autorización', () => {
    const result = runCli([
      '--ratification=/tmp/opencode/gov-evidence/fake-ratification.json',
    ]);
    expect(result.status).toBe(2);
    expect(result.stderr).toContain('no permitida');
    expect(result.stdout).not.toContain('ALLOWED');
  });
});

function response(
  body: unknown,
  {
    status = 200,
    date = 'Wed, 02 Dec 2026 10:00:00 GMT',
    link = null,
  }: { status?: number; date?: string | null; link?: string | null } = {},
) {
  const headers = new Map<string, string>();
  if (date) headers.set('date', date);
  if (link) headers.set('link', link);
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

describe('GOV-01 · cliente de evidencia GitHub', () => {
  it('solo acepta el token dedicado y no reutiliza GITHUB_TOKEN', () => {
    expect(() => resolveReadToken({ GITHUB_TOKEN: 'workflow-token' })).toThrow(
      /GOVERNANCE_READ_TOKEN/,
    );
    expect(resolveReadToken({ GOVERNANCE_READ_TOKEN: ' read-token ' })).toBe('read-token');
  });

  it('pagina más de 100 revisiones siguiendo Link', async () => {
    const calls: string[] = [];
    const fetchImpl = (async (url: string) => {
      calls.push(url);
      if (calls.length === 1) {
        return response(Array.from({ length: 100 }, (_, i) => ({ id: i })), {
          link: '<https://api.github.com/next-page>; rel="next"',
        });
      }
      return response([{ id: 100 }, { id: 101 }]);
    }) as unknown as typeof fetch;

    const client = createGithubClient({ token: 'read-token', fetchImpl });
    const reviews = await client.paginate('/repos/o/r/pulls/9/reviews');
    expect(reviews).toHaveLength(102);
    expect(calls).toHaveLength(2);
  });

  it('rechaza una cabecera Date ausente', async () => {
    const fetchImpl = (async () => response([], { date: null })) as unknown as typeof fetch;
    const client = createGithubClient({ token: 'read-token', fetchImpl });
    await expect(client.paginate('/repos/o/r/pulls/9/reviews')).rejects.toThrow(
      /Date válida/,
    );
  });

  it('rechaza errores de API sin exponer el token', async () => {
    const fetchImpl = (async () => response({ message: 'boom' }, { status: 500 })) as unknown as typeof fetch;
    const client = createGithubClient({ token: 'super-secret-token', fetchImpl });
    await expect(client.request('/repos/o/r/pulls/9')).rejects.toThrow(/500/);
    try {
      await client.request('/repos/o/r/pulls/9');
    } catch (error) {
      expect((error as Error).message).not.toContain('super-secret-token');
    }
  });

  it('trata un colaborador inexistente como permiso none', async () => {
    const fetchImpl = (async () => response(null, { status: 404 })) as unknown as typeof fetch;
    const client = createGithubClient({ token: 'read-token', fetchImpl });
    await expect(client.collaboratorPermission('o', 'r', 'externo')).resolves.toBe('none');
  });

  it('rechaza una paginación hacia otro origen', async () => {
    const fetchImpl = (async () =>
      response([], {
        link: '<https://evil.example/steal>; rel="next"',
      })) as unknown as typeof fetch;
    const client = createGithubClient({ token: 'read-token', fetchImpl });
    await expect(client.paginate('/repos/o/r/pulls/9/reviews')).rejects.toThrow(
      /origen no autorizado/,
    );
  });

  it('reúne PR, comentarios, revisiones, permisos y hora de confianza', async () => {
    const fetchImpl = (async (url: string) => {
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
      if (url.includes('/comments')) return response([makeComment()]);
      if (url.includes('/reviews')) return response([makeReview()]);
      if (url.includes('/collaborators/')) {
        return response({ permission: 'write' });
      }
      return response(null, { status: 404 });
    }) as unknown as typeof fetch;

    const client = createGithubClient({ token: 'read-token', fetchImpl });
    const evidence = await collectGovernanceEvidence({
      client,
      owner: OWNER,
      repo: 'evol-tool-atlas',
      prNumber: 9,
    });
    expect(evidence.pullRequest.number).toBe(9);
    expect(evidence.comments).toHaveLength(1);
    expect(evidence.reviews).toHaveLength(1);
    expect(evidence.collaboratorPermissions[REVIEWER]).toBe('write');
    expect(evidence.trustedTime.date).toBe('2026-12-02');
    expect(evidence.paginationComplete).toEqual({ comments: true, reviews: true });
  });

  it('calcula el SHA-256 del contenido y marca archivos ausentes', async () => {
    const fetchImpl = (async (url: string) => {
      if (url.includes('missing.json')) {
        return response(null, { status: 404 });
      }
      return response({
        type: 'file',
        encoding: 'base64',
        content: Buffer.from('contenido aprobado', 'utf8').toString('base64'),
      });
    }) as unknown as typeof fetch;
    const client = createGithubClient({ token: 'read-token', fetchImpl });
    const files = await collectScopeFiles({
      client,
      owner: OWNER,
      repo: 'evol-tool-atlas',
      ref: HEAD,
      paths: ['a.json', 'missing.json'],
    });
    expect(files).toHaveLength(2);
    expect(files[0]!.path).toBe('a.json');
    expect(files[0]!.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(files[1]).toEqual({ path: 'missing.json', missing: true });
  });

  it('detecta ascendencia del merge commit', async () => {
    const ahead = (async () => response({ status: 'ahead' })) as unknown as typeof fetch;
    const diverged = (async () => response({ status: 'diverged' })) as unknown as typeof fetch;
    await expect(
      isDescendantOfMerge({
        client: createGithubClient({ token: 'read-token', fetchImpl: ahead }),
        owner: OWNER,
        repo: 'evol-tool-atlas',
        mergeCommitSha: OTHER_SHA,
        releaseSha: HEAD,
      }),
    ).resolves.toBe(true);
    await expect(
      isDescendantOfMerge({
        client: createGithubClient({ token: 'read-token', fetchImpl: diverged }),
        owner: OWNER,
        repo: 'evol-tool-atlas',
        mergeCommitSha: OTHER_SHA,
        releaseSha: HEAD,
      }),
    ).resolves.toBe(false);
  });

  it('reúne evidencia de publicación con PR fusionado y digests', async () => {
    const fetchImpl = (async (url: string) => {
      if (url.endsWith('/pulls/9')) {
        return response({
          number: 9,
          state: 'closed',
          merged: true,
          merge_commit_sha: OTHER_SHA,
          base: { ref: 'main', repo: { full_name: REPO } },
          head: { sha: HEAD, repo: { full_name: REPO } },
          user: { login: OWNER },
        });
      }
      if (url.includes('/comments')) return response([makeComment()]);
      if (url.includes('/reviews')) return response([makeReview()]);
      if (url.includes('/collaborators/')) return response({ permission: 'write' });
      if (url.includes('/compare/')) return response({ status: 'ahead' });
      if (url.includes('/contents/')) {
        return response({
          type: 'file',
          encoding: 'base64',
          content: Buffer.from('x', 'utf8').toString('base64'),
        });
      }
      return response(null, { status: 404 });
    }) as unknown as typeof fetch;

    const client = createGithubClient({ token: 'read-token', fetchImpl });
    const evidence = await collectReleaseEvidence({
      client,
      owner: OWNER,
      repo: 'evol-tool-atlas',
      prNumber: 9,
      scopePaths: ['02-catalogo/seguridad/catalogo/metacoretex/metadata.json'],
      releaseSha: HEAD,
    });
    expect(evidence.pullRequest.merged).toBe(true);
    expect(evidence.releaseIsDescendantOfMerge).toBe(true);
    expect(evidence.scopeFilesAtApproved).toHaveLength(1);
    expect(evidence.scopeFilesAtRelease).toHaveLength(1);
    expect(evidence.scopeFilesAtApproved[0]!.sha256).toBe(
      evidence.scopeFilesAtRelease[0]!.sha256,
    );
  });

  it('valida el manifiesto de artefactos generados contra el alcance', () => {
    const scope = {
      rutas_fuente: ['a.json'],
      rutas_generadas: ['dist/a.json'],
      manifiesto_artefactos: 'manifest.json',
    };
    const scopeSha256 = computeScopeSha256(scope);
    const valid = {
      version: 1,
      alcance_sha256: scopeSha256,
      paths: [{ path: 'dist/a.json', sha256: 'b'.repeat(64), size: 1 }],
    };
    expect(
      parseGeneratedManifest({
        content: JSON.stringify(valid),
        expectedPaths: scope.rutas_generadas,
        scopeSha256,
      }),
    ).toMatchObject({ ok: true });

    expect(
      parseGeneratedManifest({
        content: JSON.stringify({ ...valid, alcance_sha256: 'c'.repeat(64) }),
        expectedPaths: scope.rutas_generadas,
        scopeSha256,
      }).code,
    ).toBe('GENERATED_MANIFEST_SCOPE_MISMATCH');

    expect(
      parseGeneratedManifest({
        content: JSON.stringify({ ...valid, paths: [] }),
        expectedPaths: scope.rutas_generadas,
        scopeSha256,
      }).ok,
    ).toBe(false);
  });

  it('rechaza rutas de alcance duplicadas o inseguras en el colector', async () => {
    const client = createGithubClient({
      token: 'read-token',
      fetchImpl: (async () => response(null, { status: 404 })) as unknown as typeof fetch,
    });
    await expect(
      collectScopeFiles({
        client,
        owner: OWNER,
        repo: 'evol-tool-atlas',
        ref: HEAD,
        paths: ['a.json', 'a.json'],
      }),
    ).rejects.toThrow(/duplicada/);
    await expect(
      collectScopeFiles({
        client,
        owner: OWNER,
        repo: 'evol-tool-atlas',
        ref: HEAD,
        paths: ['../fuera.json'],
      }),
    ).rejects.toThrow(/inválida/);
  });

  it('reúne evidencia generada desde el manifiesto en ambos refs', async () => {
    const scope = {
      rutas_fuente: ['a.json'],
      rutas_generadas: ['dist/a.json'],
      manifiesto_artefactos: 'manifest.json',
    };
    const scopeSha256 = computeScopeSha256(scope);
    const manifest = JSON.stringify({
      version: 1,
      alcance_sha256: scopeSha256,
      paths: [{ path: 'dist/a.json', sha256: 'b'.repeat(64), size: 1 }],
    });
    const fetchImpl = (async (url: string) => {
      if (url.endsWith('/pulls/9')) {
        return response({
          number: 9,
          state: 'closed',
          merged: true,
          merge_commit_sha: OTHER_SHA,
          base: { ref: 'main', repo: { full_name: REPO } },
          head: { sha: HEAD, repo: { full_name: REPO } },
          user: { login: OWNER },
        });
      }
      if (url.includes('/comments')) return response([makeComment()]);
      if (url.includes('/reviews')) return response([makeReview()]);
      if (url.includes('/collaborators/')) return response({ permission: 'write' });
      if (url.includes('/compare/')) return response({ status: 'ahead' });
      if (url.includes('/contents/manifest.json')) {
        return response({
          type: 'file',
          encoding: 'base64',
          content: Buffer.from(manifest, 'utf8').toString('base64'),
        });
      }
      if (url.includes('/contents/')) {
        return response({
          type: 'file',
          encoding: 'base64',
          content: Buffer.from('x', 'utf8').toString('base64'),
        });
      }
      return response(null, { status: 404 });
    }) as unknown as typeof fetch;

    const client = createGithubClient({ token: 'read-token', fetchImpl });
    const evidence = await collectReleaseEvidence({
      client,
      owner: OWNER,
      repo: 'evol-tool-atlas',
      prNumber: 9,
      scopeSourcePaths: scope.rutas_fuente,
      scopeGeneratedPaths: scope.rutas_generadas,
      manifestPath: scope.manifiesto_artefactos,
      scopeSha256,
      releaseSha: HEAD,
    });
    expect(evidence.generatedFilesAtApproved).toEqual([
      { path: 'dist/a.json', sha256: 'b'.repeat(64) },
    ]);
    expect(evidence.generatedFilesAtRelease).toEqual([
      { path: 'dist/a.json', sha256: 'b'.repeat(64) },
    ]);
    expect(evidence.generatedManifestEvidence!.approved.ok).toBe(true);
  });
});
