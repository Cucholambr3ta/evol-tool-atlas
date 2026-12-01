#!/usr/bin/env node
/**
 * GOV-01 — Control productivo de ratificación y caducidad.
 *
 * Uso:
 *   node scripts/check-governance.mjs [--json]
 *
 * No existen flags de autorización. El SHA, la fecha, el PR, los aprobadores y
 * la exigencia de revisión independiente se obtienen exclusivamente de GitHub y
 * de `scripts/governance-policy.json`. Cualquier intento de sustituirlos por
 * `--ratification`, `--sha`, `--date`, `--approvers`, `--pr` o
 * `--no-independent-review` se rechaza con error operacional.
 *
 * Requiere `GOVERNANCE_READ_TOKEN` (fine-grained, solo lectura). No usa `gh` ni
 * la credencial administrativa del propietario.
 *
 * Códigos de salida: 0 = excepción vigente y ratificada o no aplicable;
 * 1 = bloqueada/vencida/malformada; 2 = error operacional.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  evaluateApplicability,
  evaluateGovernanceException,
  loadExceptionRecords,
  loadGovernancePolicy,
  GOV_EXCEPTION_ID,
} from './lib/governance-policy.mjs';
import {
  collectGovernanceEvidence,
  createGithubClient,
  resolveReadToken,
} from './lib/github-evidence.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ALLOWED_FLAGS = new Set(['--json', '--help']);

function fail(message) {
  console.error(`[GOVERNANCE] ERROR: ${message}`);
  process.exit(2);
}

function parseArgs(argv) {
  const flags = new Set();
  for (const value of argv) {
    if (!value.startsWith('--')) {
      return { ok: false, reason: `argumento posicional no permitido: ${value}` };
    }
    if (!ALLOWED_FLAGS.has(value)) {
      return { ok: false, reason: `opción no permitida: ${value}` };
    }
    if (flags.has(value)) {
      return { ok: false, reason: `opción duplicada: ${value}` };
    }
    flags.add(value);
  }
  return { ok: true, flags };
}

function printHelp() {
  console.log(`GOV-01 — control productivo de gobernanza

Uso:
  node scripts/check-governance.mjs [--json] [--help]

El control consulta la API real de GitHub con GOVERNANCE_READ_TOKEN. No acepta
overrides de SHA, fecha, PR, aprobadores ni revisión independiente. Un archivo
local, una URL o un fixture nunca autorizan una publicación.

Salidas:
  ALLOWED: RATIFIED_AND_VALID   excepción vigente, ratificada y revisada
  BLOCKED: <código>             falta evidencia, hay contradicción o venció
  NOT_APPLICABLE                la excepción no aplica al PR del evento
  ERROR                         no se pudo obtener evidencia de confianza`);
}

function readGithubEvent() {
  if (process.env.GITHUB_ACTIONS !== 'true') return null;
  const eventPath = process.env.GITHUB_EVENT_PATH;
  if (!eventPath) return null;
  if (!fs.existsSync(eventPath)) {
    throw new Error('GITHUB_EVENT_PATH no existe');
  }
  try {
    return JSON.parse(fs.readFileSync(eventPath, 'utf8'));
  } catch {
    throw new Error('GITHUB_EVENT_PATH no contiene JSON válido');
  }
}

function eventPullRequestNumber(event) {
  if (!event) return null;
  if (Number.isInteger(event.pull_request?.number)) return event.pull_request.number;
  if (event.issue?.pull_request && Number.isInteger(event.issue.number)) {
    return event.issue.number;
  }
  return null;
}

function expectedHeadSha() {
  if (process.env.GITHUB_ACTIONS !== 'true') return null;
  const value = String(process.env.EXPECTED_HEAD_SHA ?? '').trim();
  return value === '' ? null : value;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.ok) fail(args.reason);
  if (args.flags.has('--help')) {
    printHelp();
    process.exit(0);
  }
  const json = args.flags.has('--json');

  const records = loadExceptionRecords(ROOT);
  if (!records.ok) fail(records.reason);
  const exception = records.records.find((entry) => entry?.id === GOV_EXCEPTION_ID);
  if (!exception) fail(`no existe la excepción ${GOV_EXCEPTION_ID}`);

  const policyLoaded = loadGovernancePolicy(ROOT);
  if (!policyLoaded.ok) fail(policyLoaded.reason);
  const policy = policyLoaded.policy;

  let event = null;
  try {
    event = readGithubEvent();
  } catch (error) {
    fail(error.message);
  }
  const applicability = evaluateApplicability({
    exception,
    eventPullRequest: eventPullRequestNumber(event),
  });
  if (!applicability.applicable) {
    if (json) {
      console.log(
        JSON.stringify(
          {
            allowed: true,
            code: applicability.code,
            reason: applicability.reason,
            exceptionId: GOV_EXCEPTION_ID,
            mode: 'PRODUCTION_GITHUB',
          },
          null,
          2,
        ),
      );
    } else {
      console.log(`[GOVERNANCE] ${applicability.code}: ${applicability.reason}`);
    }
    process.exit(0);
  }

  let token;
  try {
    token = resolveReadToken(process.env);
  } catch (error) {
    fail(error.message);
  }

  let evidence;
  try {
    const client = createGithubClient({ token });
    evidence = await collectGovernanceEvidence({
      client,
      owner: policy.repository.owner,
      repo: policy.repository.name,
      prNumber: policy.pullRequest,
    });
  } catch (error) {
    fail(`no se pudo obtener evidencia de GitHub: ${error.message}`);
  }

  const pullRequest = {
    number: evidence.pullRequest?.number,
    state: evidence.pullRequest?.state,
    baseRef: evidence.pullRequest?.base?.ref,
    baseRepo: evidence.pullRequest?.base?.repo?.full_name,
    headRepo: evidence.pullRequest?.head?.repo?.full_name ?? null,
    headSha: evidence.pullRequest?.head?.sha,
    author: evidence.pullRequest?.user?.login ?? null,
    reviewDecision: evidence.pullRequest?.review_decision ?? null,
  };

  const result = evaluateGovernanceException({
    exception,
    policy,
    evaluationDate: evidence.trustedTime.date,
    currentSha: pullRequest.headSha,
    expectedSha: expectedHeadSha(),
    pullRequest,
    comments: evidence.comments,
    reviews: evidence.reviews,
    collaboratorPermissions: evidence.collaboratorPermissions,
    paginationComplete: evidence.paginationComplete,
    mode: 'PRODUCTION_GITHUB',
    trustedTimeSource: evidence.trustedTime.source,
  });

  if (json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(
      `[GOVERNANCE] ${GOV_EXCEPTION_ID} — evaluación=${result.evaluationDate} ` +
        `sha=${result.currentSha} vence=${result.expires ?? '?'} ` +
        `hora=${result.trustedTimeSource} modo=${result.mode}`,
    );
    console.log(`[GOVERNANCE] ${result.allowed ? 'ALLOWED' : 'BLOCKED'}: ${result.code} — ${result.reason}`);
    if (result.approver || result.reviewer) {
      console.log(
        `[GOVERNANCE] aprobador=${result.approver ?? '?'} revisor=${result.reviewer ?? '?'}`,
      );
    }
    if (!result.allowed) {
      console.log(
        '[GOVERNANCE] La autorización solo puede provenir de una decisión estructurada ' +
          'del propietario y una revisión independiente verificadas en GitHub; ' +
          'este control no las genera ni las sustituye.',
      );
    }
  }

  process.exit(result.allowed ? 0 : 1);
}

main().catch((error) => {
  fail(`fallo no controlado: ${error.message}`);
});
