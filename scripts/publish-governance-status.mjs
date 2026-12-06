#!/usr/bin/env node
/**
 * GOV-01 — Publica el commit status requerido por la protección de rama.
 *
 * Flujo:
 *   1. Identifica el PR del evento. Si no es el PR de la política, publica
 *      `success` ("GOV-01 no aplica") sobre el HEAD de ese PR y termina.
 *   2. Para el PR de la política, publica `pending` sobre el HEAD real y el
 *      test merge commit.
 *   3. Evalúa con evidencia real de GitHub (token de solo lectura).
 *   4. Publica `success` solo si el resultado es `RATIFIED_AND_VALID`; en
 *      cualquier otro caso publica `failure`. Un error operacional publica
 *      `error` cuando el SHA es conocido.
 *
 * Nunca hace checkout ni ejecuta código del PR: lo invoca el workflow confiable
 * desde la rama base.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { evaluateFromGitHub, eventPullRequestNumber, readGithubEvent } from './lib/governance-evaluation.mjs';
import {
  collectCommitStatuses,
  createGithubClient,
  resolveReadToken,
} from './lib/github-evidence.mjs';
import {
  GOVERNANCE_STATUS_CONTEXT,
  postCommitStatus,
  resolvePublishIdentity,
  shouldPublishStatus,
  statusForDecision,
  uniqueTargetShas,
} from './lib/governance-status.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function log(message) {
  console.log(`[GOV-STATUS] ${message}`);
}

function eventHeadSha(event) {
  const candidates = [
    event?.pull_request?.head?.sha,
    event?.workflow_run?.pull_requests?.[0]?.head?.sha,
    event?.workflow_run?.head_sha,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && /^[0-9a-f]{40}$/.test(candidate)) return candidate;
  }
  return null;
}

function targetUrl(env) {
  const server = String(env.GITHUB_SERVER_URL ?? 'https://github.com').replace(/\/$/, '');
  const repository = String(env.GITHUB_REPOSITORY ?? '').trim();
  const runId = String(env.GITHUB_RUN_ID ?? '').trim();
  if (!repository || !runId) return null;
  return `${server}/${repository}/actions/runs/${runId}`;
}

async function publish(
  token,
  owner,
  repo,
  shas,
  state,
  description,
  url,
  { readClient = null, runId = null } = {},
) {
  for (const sha of shas) {
    if (readClient && runId !== null) {
      try {
        const statuses = await collectCommitStatuses({ client: readClient, owner, repo, sha });
        const ordering = shouldPublishStatus({ statuses, runId, state });
        if (!ordering.publish) {
          log(`omito ${state} en ${sha}: ${ordering.reason}`);
          continue;
        }
      } catch (error) {
        // Si no se puede leer el orden, un estado de fallo es seguro; un
        // `success` no debe publicarse a ciegas si ya podría existir un
        // resultado más nuevo. Se aborta la publicación de ese SHA.
        if (state === 'success') {
          log(`no se pudo verificar el orden en ${sha}: ${error.message}; no se publica success`);
          continue;
        }
      }
    }
    await postCommitStatus({
      token,
      owner,
      repo,
      sha,
      state,
      context: GOVERNANCE_STATUS_CONTEXT,
      description,
      targetUrl: url,
    });
    log(`${state} ${GOVERNANCE_STATUS_CONTEXT} en ${sha}${description ? ` — ${description}` : ''}`);
  }
}

async function main() {
  const env = process.env;
  let event = null;
  try {
    event = readGithubEvent(env);
  } catch (error) {
    console.error(`[GOV-STATUS] ERROR: ${error.message}`);
    process.exit(2);
  }

  const identity = resolvePublishIdentity(env);
  if (!identity.ok) {
    console.error(`[GOV-STATUS] ERROR: ${identity.reason}`);
    process.exit(2);
  }
  const publishCredential = identity;
  const url = targetUrl(env);
  const runId = String(env.GITHUB_RUN_ID ?? '').trim()
    ? Number(String(env.GITHUB_RUN_ID).trim())
    : null;

  let readClient = null;
  try {
    readClient = createGithubClient({ token: resolveReadToken(env) });
  } catch {
    // El PR de la política exige token de lectura; para PR ajenos se publica
    // «no aplica» sin necesitarlo.
    readClient = null;
  }

  const repository = String(env.GITHUB_REPOSITORY ?? '').trim();
  const [owner, repo] = repository.split('/');
  if (!owner || !repo) {
    console.error('[GOV-STATUS] ERROR: GITHUB_REPOSITORY ausente o inválido');
    process.exit(2);
  }

  const eventPr = eventPullRequestNumber(event);
  const orderingOptions = { readClient, runId };

  // PR distinto del PR de la política: GOV-01 no aplica; no debe quedar
  // bloqueado por un check requerido que nunca se publicaría.
  const policyOutcome = await evaluateFromGitHub({ root: ROOT, env, event });

  if (!policyOutcome.ok) {
    const fallback = eventHeadSha(event);
    if (fallback) {
      try {
        await publish(
          publishCredential.token,
          owner,
          repo,
          [fallback],
          'error',
          'GOV-01 no pudo obtener evidencia de confianza',
          url,
          orderingOptions,
        );
      } catch (error) {
        console.error(`[GOV-STATUS] no se pudo publicar error: ${error.message}`);
      }
    }
    console.error(`[GOV-STATUS] ERROR: ${policyOutcome.reason}`);
    process.exit(2);
  }

  const policyPr = policyOutcome.policy.pullRequest;

  if (eventPr !== null && eventPr !== policyPr) {
    let headSha = eventHeadSha(event);
    if (!headSha) {
      try {
        const token = resolveReadToken(env);
        const client = createGithubClient({ token });
        const other = (
          await client.request(`/repos/${owner}/${repo}/pulls/${eventPr}`)
        ).data;
        headSha = other?.head?.sha ?? null;
      } catch (error) {
        console.error(`[GOV-STATUS] ERROR: no se pudo resolver el PR #${eventPr}: ${error.message}`);
        process.exit(2);
      }
    }
    if (headSha) {
      await publish(
        publishCredential.token,
        owner,
        repo,
        [headSha],
        'success',
        'GOV-01 no aplica a este PR',
        url,
        orderingOptions,
      );
    }
    process.exit(0);
  }

  // PR de la política: publicar pending y luego el resultado real.
  const outcome = policyOutcome;
  if (!outcome.result) {
    // No debería ocurrir para el PR de la política; se trata como no aplicable.
    const fallback = eventHeadSha(event);
    if (fallback) {
      await publish(
        publishCredential.token,
        owner,
        repo,
        [fallback],
        'success',
        'GOV-01 no aplica a este PR',
        url,
        orderingOptions,
      );
    }
    process.exit(0);
  }

  const pendingShas = uniqueTargetShas(
    eventHeadSha(event),
    outcome.pullRequest?.headSha,
    outcome.pullRequest?.mergeCommitSha,
  );
  if (pendingShas.length > 0) {
    await publish(
      publishCredential.token,
      owner,
      repo,
      pendingShas,
      'pending',
      'Evaluando GOV-01 con evidencia de GitHub',
      url,
      orderingOptions,
    );
  }

  const result = outcome.result;
  const finalShas = uniqueTargetShas(
    outcome.pullRequest?.headSha,
    outcome.pullRequest?.mergeCommitSha,
  );
  if (finalShas.length === 0) {
    console.error('[GOV-STATUS] ERROR: no hay SHA válido para publicar el resultado');
    process.exit(2);
  }

  const success = statusForDecision(result);
  await publish(
    publishCredential.token,
    owner,
    repo,
    finalShas,
    success.state,
    success.description,
    url,
    orderingOptions,
  );

  log(`resultado=${result.code} allowed=${result.allowed}`);
  process.exit(success.authorized ? 0 : 1);
}

main().catch((error) => {
  console.error(`[GOV-STATUS] ERROR: ${error.message}`);
  process.exit(2);
});
