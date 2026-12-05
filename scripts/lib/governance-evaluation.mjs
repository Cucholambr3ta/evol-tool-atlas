/**
 * GOV-01 — Orquestador de evaluación productiva.
 *
 * Reúne la política local (checkout confiable), el evento de GitHub y la
 * evidencia real de la API. Es la única ruta compartida por:
 *   - `scripts/check-governance.mjs` (gate previo al merge), y
 *   - `scripts/publish-governance-status.mjs` (publicación del commit status
 *     requerido por la protección de rama).
 *
 * No acepta overrides de autorización. El SHA, la fecha, el PR, los aprobadores
 * y la revisión se obtienen de GitHub y de `scripts/governance-policy.json`.
 */
import fs from 'node:fs';

import {
  evaluateApplicability,
  evaluateGovernanceException,
  loadExceptionRecords,
  loadGovernancePolicy,
  GOV_EXCEPTION_ID,
} from './governance-policy.mjs';
import {
  collectGovernanceEvidence,
  createGithubClient,
  resolveReadToken,
} from './github-evidence.mjs';

export function readGithubEvent(env = process.env) {
  if (env.GITHUB_ACTIONS !== 'true') return null;
  const eventPath = env.GITHUB_EVENT_PATH;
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

/**
 * Extrae el número de PR del evento, incluyendo `workflow_run`, que es el
 * disparador de re-evaluación tras una revisión. Devuelve `null` cuando el
 * evento no identifica un PR (por ejemplo, `workflow_dispatch`).
 */
export function eventPullRequestNumber(event) {
  if (!event) return null;
  if (Number.isInteger(event.pull_request?.number)) return event.pull_request.number;
  if (event.issue?.pull_request && Number.isInteger(event.issue.number)) {
    return event.issue.number;
  }
  const workflowPullRequest = event.workflow_run?.pull_requests?.[0];
  if (Number.isInteger(workflowPullRequest?.number)) return workflowPullRequest.number;
  return null;
}

export function expectedHeadSha(env = process.env) {
  if (env.GITHUB_ACTIONS !== 'true') return null;
  const value = String(env.EXPECTED_HEAD_SHA ?? '').trim();
  return value === '' ? null : value;
}

/** Carga y valida la política y la excepción desde el checkout confiable. */
export function loadGovernanceConfig(root) {
  const records = loadExceptionRecords(root);
  if (!records.ok) return { ok: false, reason: records.reason };
  const exception = records.records.find((entry) => entry?.id === GOV_EXCEPTION_ID);
  if (!exception) return { ok: false, reason: `no existe la excepción ${GOV_EXCEPTION_ID}` };
  const policyLoaded = loadGovernancePolicy(root);
  if (!policyLoaded.ok) return { ok: false, reason: policyLoaded.reason };
  return { ok: true, exception, policy: policyLoaded.policy };
}

/** Normaliza el PR crudo de la API al contrato del núcleo puro. */
export function buildPullRequest(evidence) {
  return {
    number: evidence.pullRequest?.number,
    state: evidence.pullRequest?.state,
    merged: evidence.pullRequest?.merged === true,
    mergeCommitSha: evidence.pullRequest?.merge_commit_sha ?? null,
    baseRef: evidence.pullRequest?.base?.ref,
    baseRepo: evidence.pullRequest?.base?.repo?.full_name,
    headRepo: evidence.pullRequest?.head?.repo?.full_name ?? null,
    headSha: evidence.pullRequest?.head?.sha,
    author: evidence.pullRequest?.user?.login ?? null,
    reviewDecision: evidence.pullRequest?.review_decision ?? null,
  };
}

/**
 * Evalúa GOV-01 contra GitHub.
 *
 * @returns {Promise<object>} `{ ok:false, reason }` ante error operacional;
 *   `{ ok:true, applicability, result:null }` cuando la excepción no aplica; o
 *   `{ ok:true, applicability, result, evidence, pullRequest }`.
 */
export async function evaluateFromGitHub({ root, env = process.env, event = null }) {
  const config = loadGovernanceConfig(root);
  if (!config.ok) {
    return { ok: false, reason: config.reason };
  }

  const applicability = evaluateApplicability({
    exception: config.exception,
    eventPullRequest: eventPullRequestNumber(event),
  });
  if (!applicability.applicable) {
    return {
      ok: true,
      applicability,
      exception: config.exception,
      policy: config.policy,
      result: null,
    };
  }

  let token;
  try {
    token = resolveReadToken(env);
  } catch (error) {
    return { ok: false, reason: error.message };
  }

  let evidence;
  try {
    const client = createGithubClient({ token });
    evidence = await collectGovernanceEvidence({
      client,
      owner: config.policy.repository.owner,
      repo: config.policy.repository.name,
      prNumber: config.policy.pullRequest,
    });
  } catch (error) {
    return {
      ok: false,
      reason: `no se pudo obtener evidencia de GitHub: ${error.message}`,
    };
  }

  const pullRequest = buildPullRequest(evidence);
  const result = evaluateGovernanceException({
    exception: config.exception,
    policy: config.policy,
    evaluationDate: evidence.trustedTime.date,
    currentSha: pullRequest.headSha,
    expectedSha: expectedHeadSha(env),
    pullRequest,
    comments: evidence.comments,
    reviews: evidence.reviews,
    collaboratorPermissions: evidence.collaboratorPermissions,
    paginationComplete: evidence.paginationComplete,
    mode: 'PRODUCTION_GITHUB',
    trustedTimeSource: evidence.trustedTime.source,
  });

  return {
    ok: true,
    applicability,
    exception: config.exception,
    policy: config.policy,
    result,
    evidence,
    pullRequest,
  };
}
