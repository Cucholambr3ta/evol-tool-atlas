/**
 * GOV-01 — Pruebas adversariales del control de gobernanza, ratificación y
 * caducidad.
 *
 * Cubren los escenarios exigidos: excepción no ratificada, aprobador
 * incorrecto, ratificación falsificada en archivos, SHA distinto, cambios
 * materiales posteriores, fechas antes/igual/después del vencimiento, registro
 * malformado, renovación automática, autoaprobación y falta de revisión
 * independiente. No se realizan llamadas de escritura a GitHub.
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

import {
  evaluateGovernanceException,
  parseIsoDate,
  compareIsoDates,
  loadExceptionRecord,
  GOV_EXCEPTION_ID,
} from '../../scripts/lib/governance-policy.mjs';

const SHA = '53194f3c245bf488c2014941ccdec3c700e0d4cb';
const OTHER_SHA = 'aaaaaaaabbbbbbbbccccccccddddddddeeeeeeee';
const OWNER = 'Cucholambr3ta';
const REVIEWER = 'independent-reviewer';
const PR_AUTHOR = 'Cucholambr3ta';
const ROOT = process.cwd();

type Dict = Record<string, unknown>;

function makeException(overrides: Dict = {}): Dict {
  return {
    id: GOV_EXCEPTION_ID,
    vence: '2027-06-30',
    renovacion_automatica: false,
    ...overrides,
  };
}

function makeRatification(overrides: Dict = {}): Dict {
  return {
    decision: 'APPROVED',
    approver: OWNER,
    sha: SHA,
    decidedAt: '2026-12-01',
    evidenceUrl: 'https://github.com/Cucholambr3ta/evol-tool-atlas/pull/9#issuecomment-123',
    independentReview: {
      reviewer: REVIEWER,
      state: 'APPROVED',
      sha: SHA,
      submittedAt: '2026-12-02',
    },
    ...overrides,
  };
}

function evaluate(overrides: Dict = {}) {
  return evaluateGovernanceException({
    exception: makeException(),
    evaluationDate: '2026-12-03',
    currentSha: SHA,
    ratification: makeRatification(),
    authorizedApprovers: [OWNER],
    prAuthor: PR_AUTHOR,
    ...overrides,
  } as unknown as Parameters<typeof evaluateGovernanceException>[0]);
}

function runCli(args: string[]): { status: number; stdout: string } {
  try {
    const stdout = execFileSync(process.execPath, ['scripts/check-governance.mjs', ...args], {
      cwd: ROOT,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return { status: 0, stdout };
  } catch (error) {
    const failure = error as { status?: number; stdout?: string };
    return { status: failure.status ?? 1, stdout: failure.stdout ?? '' };
  }
}

describe('GOV-01 · caducidad', () => {
  it('permite una excepción vigente antes del vencimiento', () => {
    const result = evaluate({ evaluationDate: '2026-12-03' });
    expect(result.allowed).toBe(true);
    expect(result.code).toBe('RATIFIED_AND_VALID');
  });

  it('permite el mismo día de vencimiento (inclusive)', () => {
    const result = evaluate({ evaluationDate: '2027-06-30' });
    expect(result.allowed).toBe(true);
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
});

describe('GOV-01 · ratificación humana', () => {
  it('rechaza una excepción sin ratificación', () => {
    const result = evaluate({ ratification: null });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('NOT_RATIFIED');
  });

  it('no confía en un campo estado=RATIFIED sin evidencia externa', () => {
    const result = evaluate({
      exception: makeException({ estado: 'RATIFIED' }),
      ratification: null,
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('NOT_RATIFIED');
  });

  it('rechaza una decisión distinta de APPROVED', () => {
    const result = evaluate({ ratification: makeRatification({ decision: 'PENDING' }) });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('NOT_RATIFIED');
  });

  it('rechaza un aprobador no autorizado', () => {
    const result = evaluate({ ratification: makeRatification({ approver: 'intruso' }) });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('UNAUTHORIZED_APPROVER');
  });

  it('rechaza una ratificación sin evidencia GitHub verificable', () => {
    const result = evaluate({
      ratification: makeRatification({ evidenceUrl: 'https://example.invalid/aprobacion' }),
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('MISSING_EVIDENCE');
  });

  it('rechaza una ratificación con fecha futura', () => {
    const result = evaluate({
      ratification: makeRatification({ decidedAt: '2026-12-31' }),
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('RATIFICATION_IN_FUTURE');
  });
});

describe('GOV-01 · vinculación al SHA', () => {
  it('rechaza una ratificación de otro SHA', () => {
    const result = evaluate({
      ratification: makeRatification({ sha: OTHER_SHA }),
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('SHA_MISMATCH');
  });

  it('rechaza cambios materiales posteriores a la aprobación', () => {
    const result = evaluate({ currentSha: OTHER_SHA });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('SHA_MISMATCH');
  });

  it('rechaza un SHA actual malformado', () => {
    const result = evaluate({ currentSha: 'no-es-un-sha' });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('MALFORMED_SHA');
  });
});

describe('GOV-01 · revisión independiente', () => {
  it('rechaza la ausencia de revisión independiente', () => {
    const result = evaluate({
      ratification: makeRatification({ independentReview: null }),
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('MISSING_INDEPENDENT_REVIEW');
  });

  it('rechaza una revisión independiente no aprobada', () => {
    const result = evaluate({
      ratification: makeRatification({
        independentReview: { reviewer: REVIEWER, state: 'CHANGES_REQUESTED', sha: SHA, submittedAt: '2026-12-02' },
      }),
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('INDEPENDENT_REVIEW_NOT_APPROVED');
  });

  it('rechaza que el revisor sea el autor del PR', () => {
    const result = evaluate({
      ratification: makeRatification({
        independentReview: { reviewer: PR_AUTHOR, state: 'APPROVED', sha: SHA, submittedAt: '2026-12-02' },
      }),
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('REVIEWER_NOT_INDEPENDENT');
  });

  it('rechaza que el revisor coincida con el aprobador', () => {
    const result = evaluate({
      ratification: makeRatification({
        independentReview: { reviewer: OWNER, state: 'APPROVED', sha: SHA, submittedAt: '2026-12-02' },
      }),
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('REVIEWER_NOT_INDEPENDENT');
  });

  it('rechaza una revisión de otro SHA', () => {
    const result = evaluate({
      ratification: makeRatification({
        independentReview: { reviewer: REVIEWER, state: 'APPROVED', sha: OTHER_SHA, submittedAt: '2026-12-02' },
      }),
    });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('REVIEW_SHA_MISMATCH');
  });
});

describe('GOV-01 · registros malformados y renovación', () => {
  it('rechaza una excepción desconocida', () => {
    const result = evaluate({ exception: makeException({ id: 'GOV-99' }) });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('UNKNOWN_EXCEPTION');
  });

  it('rechaza un registro sin fecha de vencimiento', () => {
    const result = evaluate({ exception: makeException({ vence: undefined }) });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('MALFORMED_RECORD');
  });

  it('rechaza una fecha de vencimiento imposible', () => {
    const result = evaluate({ exception: makeException({ vence: '2027-13-40' }) });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('MALFORMED_RECORD');
  });

  it('rechaza la renovación automática', () => {
    const result = evaluate({ exception: makeException({ renovacion_automatica: true }) });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('AUTOMATIC_RENEWAL_FORBIDDEN');
  });

  it('rechaza la ausencia de aprobadores autorizados', () => {
    const result = evaluate({ authorizedApprovers: [] });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('MISSING_APPROVERS');
  });

  it('rechaza un registro de excepción nulo', () => {
    const result = evaluate({ exception: null });
    expect(result.allowed).toBe(false);
    expect(result.code).toBe('MALFORMED_RECORD');
  });
});

describe('GOV-01 · utilidades de fecha y registro', () => {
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

  it('carga el registro real y no lo trata como aprobado', () => {
    const loaded = loadExceptionRecord(ROOT);
    expect(loaded.ok).toBe(true);
    expect(loaded.record?.id).toBe(GOV_EXCEPTION_ID);
    expect(loaded.record?.ratificacion).toBeNull();
  });
});

describe('GOV-01 · CLI de publicación', () => {
  it('bloquea sin ratificación', () => {
    const result = runCli([`--sha=${SHA}`, '--date=2026-12-03', `--approvers=${OWNER}`]);
    expect(result.status).toBe(1);
    expect(result.stdout).toContain('NOT_RATIFIED');
  });

  it('permite con ratificación válida y revisión independiente', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gov01-'));
    try {
      const file = path.join(tmp, 'ratification.json');
      fs.writeFileSync(file, JSON.stringify(makeRatification()), 'utf8');
      const result = runCli([
        `--sha=${SHA}`,
        '--date=2026-12-03',
        `--approvers=${OWNER}`,
        `--ratification=${file}`,
      ]);
      expect(result.status).toBe(0);
      expect(result.stdout).toContain('ALLOWED');
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('bloquea una ratificación vencida', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gov01-'));
    try {
      const file = path.join(tmp, 'ratification.json');
      fs.writeFileSync(file, JSON.stringify(makeRatification()), 'utf8');
      const result = runCli([
        `--sha=${SHA}`,
        '--date=2027-07-01',
        `--approvers=${OWNER}`,
        `--ratification=${file}`,
      ]);
      expect(result.status).toBe(1);
      expect(result.stdout).toContain('EXCEPTION_EXPIRED');
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('bloquea una ratificación de otro SHA', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gov01-'));
    try {
      const file = path.join(tmp, 'ratification.json');
      fs.writeFileSync(file, JSON.stringify(makeRatification({ sha: OTHER_SHA })), 'utf8');
      const result = runCli([
        `--sha=${SHA}`,
        '--date=2026-12-03',
        `--approvers=${OWNER}`,
        `--ratification=${file}`,
      ]);
      expect(result.status).toBe(1);
      expect(result.stdout).toContain('SHA_MISMATCH');
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
