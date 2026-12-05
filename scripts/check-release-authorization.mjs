#!/usr/bin/env node
/**
 * GOV-01 — Autorización de publicación posterior al merge (R3-04).
 *
 * Uso:
 *   node scripts/check-release-authorization.mjs [--json] [--help]
 *
 * No es el gate previo al merge. Exige que el PR #9 haya sido realmente
 * fusionado, que el SHA de publicación descienda del merge commit, que la
 * ratificación y la revisión independiente sigan vigentes sobre el HEAD
 * aprobado, y que el contenido del alcance en el ref de publicación sea
 * idéntico al aprobado (digest SHA-256 por archivo).
 *
 * Requiere `GOVERNANCE_READ_TOKEN` (fine-grained, solo lectura) y un SHA de
 * publicación en `RELEASE_SHA` o `GITHUB_SHA`.
 *
 * Códigos de salida: 0 = publicación autorizada; 1 = bloqueada; 2 = error
 * operacional.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  evaluateReleaseAuthorization,
  GOV_EXCEPTION_ID,
} from './lib/governance-policy.mjs';
import {
  collectReleaseEvidence,
  createGithubClient,
  resolveReadToken,
} from './lib/github-evidence.mjs';
import { loadGovernanceConfig } from './lib/governance-evaluation.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ALLOWED_FLAGS = new Set(['--json', '--help']);

function fail(message) {
  console.error(`[RELEASE-GOV] ERROR: ${message}`);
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
  console.log(`GOV-01 — autorización de publicación posterior al merge

Uso:
  node scripts/check-release-authorization.mjs [--json] [--help]

Exige un PR fusionado, ratificación y revisión vigentes sobre el HEAD aprobado,
ascendencia del merge commit y contenido publicado idéntico al aprobado. No
publica, no despliega y no fusiona. Requiere GOVERNANCE_READ_TOKEN y un SHA de
publicación en RELEASE_SHA o GITHUB_SHA.`);
}

function resolveReleaseSha(env) {
  const value = String(env.RELEASE_SHA ?? env.GITHUB_SHA ?? '').trim();
  if (!/^[0-9a-f]{40}$/.test(value)) {
    throw new Error('falta RELEASE_SHA o GITHUB_SHA (40 hex)');
  }
  return value;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.ok) fail(args.reason);
  if (args.flags.has('--help')) {
    printHelp();
    process.exit(0);
  }
  const json = args.flags.has('--json');

  const config = loadGovernanceConfig(ROOT);
  if (!config.ok) fail(config.reason);

  let releaseSha;
  try {
    releaseSha = resolveReleaseSha(process.env);
  } catch (error) {
    fail(error.message);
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
    evidence = await collectReleaseEvidence({
      client,
      owner: config.policy.repository.owner,
      repo: config.policy.repository.name,
      prNumber: config.policy.pullRequest,
      scopePaths: config.exception.alcance?.rutas ?? [],
      releaseSha,
    });
  } catch (error) {
    fail(`no se pudo obtener evidencia de publicación: ${error.message}`);
  }

  const pullRequest = {
    number: evidence.pullRequest?.number,
    state: evidence.pullRequest?.state,
    merged: evidence.pullRequest?.merged === true,
    mergeCommitSha: evidence.pullRequest?.merge_commit_sha ?? null,
    baseRef: evidence.pullRequest?.base?.ref,
    baseRepo: evidence.pullRequest?.base?.repo?.full_name,
    headRepo: evidence.pullRequest?.head?.repo?.full_name ?? null,
    headSha: evidence.pullRequest?.head?.sha,
    author: evidence.pullRequest?.user?.login ?? null,
  };

  const result = evaluateReleaseAuthorization({
    exception: config.exception,
    policy: config.policy,
    evaluationDate: evidence.trustedTime.date,
    releaseSha,
    pullRequest,
    scopeFilesAtApproved: evidence.scopeFilesAtApproved,
    scopeFilesAtRelease: evidence.scopeFilesAtRelease,
    releaseIsDescendantOfMerge: evidence.releaseIsDescendantOfMerge,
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
      `[RELEASE-GOV] ${GOV_EXCEPTION_ID} — evaluación=${result.evaluationDate} ` +
        `release=${result.releaseSha} aprobado=${result.approvedHeadSha} ` +
        `merge=${result.mergeCommitSha} vence=${result.expires ?? '?'} ` +
        `hora=${result.trustedTimeSource}`,
    );
    console.log(
      `[RELEASE-GOV] ${result.allowed ? 'AUTHORIZED' : 'BLOCKED'}: ${result.code} — ${result.reason}`,
    );
    if (result.approver || result.reviewer) {
      console.log(
        `[RELEASE-GOV] aprobador=${result.approver ?? '?'} revisor=${result.reviewer ?? '?'}`,
      );
    }
  }

  process.exit(result.allowed ? 0 : 1);
}

main().catch((error) => {
  fail(`fallo no controlado: ${error.message}`);
});
