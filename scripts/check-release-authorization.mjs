#!/usr/bin/env node
/**
 * GOV-01 — Autorización de publicación posterior al merge (R3-04/R5-01/R5-02).
 *
 * Uso:
 *   node scripts/check-release-authorization.mjs [--json] [--help]
 *
 * No es el gate previo al merge. Exige que el PR #9 haya sido realmente
 * fusionado, que el SHA de publicación descienda del merge commit, que la
 * ratificación y la revisión independiente sigan vigentes sobre el HEAD
 * aprobado, y que el contenido del alcance en el ref de publicación sea
 * idéntico al aprobado.
 *
 * R5-01: exige `RELEASE_SHA` explícito en GitHub Actions y verifica que el
 * checkout real (`git rev-parse HEAD`) sea exactamente ese SHA.
 * R5-02: separa archivos fuente versionados de artefactos generados. Los
 * generados se comparan con un manifiesto versionado y con los bytes reales de
 * la compilación; una ausencia bloquea.
 *
 * Requiere `GOVERNANCE_READ_TOKEN` (fine-grained, solo lectura) y un SHA de
 * publicación en `RELEASE_SHA` o `GITHUB_SHA` (solo local).
 *
 * Códigos de salida: 0 = publicación autorizada; 1 = bloqueada; 2 = error
 * operacional.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  computeScopeSha256,
  describeScope,
  evaluateReleaseAuthorization,
  GOV_EXCEPTION_ID,
} from './lib/governance-policy.mjs';
import {
  collectReleaseEvidence,
  createGithubClient,
  resolveReadToken,
} from './lib/github-evidence.mjs';
import { loadGovernanceConfig } from './lib/governance-evaluation.mjs';
import { resolveReleaseSha, verifyCheckoutSha } from './lib/checkout-integrity.mjs';
import { hashGeneratedArtifacts } from './lib/generated-artifacts.mjs';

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
ascendencia del merge commit y contenido publicado idéntico al aprobado. El
checkout debe ser exactamente el SHA de publicación. Los artefactos generados se
verifican contra el manifiesto versionado aprobado y los bytes reales de la
compilación. No publica, no despliega y no fusiona. Requiere
GOVERNANCE_READ_TOKEN y RELEASE_SHA (GITHUB_SHA solo fuera de Actions).`);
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

  const resolved = resolveReleaseSha(process.env);
  if (!resolved.ok) fail(resolved.reason);
  const releaseSha = resolved.releaseSha;

  // R5-01: el árbol comprobado debe ser el SHA que se autoriza. Si no coincide,
  // la política leída podría pertenecer a otro commit; se aborta antes de
  // consultar GitHub.
  const checkout = verifyCheckoutSha({ root: ROOT, releaseSha });
  if (!checkout.ok) {
    fail(
      `checkout no verificable (${checkout.code}): HEAD=${checkout.head ?? 'desconocido'} ` +
        `release=${releaseSha}`,
    );
  }

  const scope = describeScope(config.exception);
  if (!scope) fail('la excepción no declara un alcance verificable');
  const scopeSha256 = computeScopeSha256(config.exception.alcance);
  // R5-02: solo la compilación del workflow de publicación se declara
  // `release-build`. Una ejecución local no puede autorizar una publicación.
  const generatedSource = String(process.env.GENERATED_ARTIFACTS_SOURCE ?? 'local-build').trim();
  const generated = hashGeneratedArtifacts({ root: ROOT, paths: scope.generatedPaths });
  if (!generated.ok) fail(`no se pudieron hashear los artefactos generados: ${generated.reason}`);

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
      scopeSourcePaths: scope.sourcePaths,
      scopeGeneratedPaths: scope.generatedPaths,
      manifestPath: scope.manifestPath,
      scopeSha256,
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
    generatedFilesAtApproved: evidence.generatedFilesAtApproved,
    generatedFilesAtRelease: evidence.generatedFilesAtRelease,
    generatedArtifactsAtRelease: generated.files,
    generatedArtifactsSource: generatedSource,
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
