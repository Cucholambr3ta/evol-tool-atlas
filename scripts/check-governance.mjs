#!/usr/bin/env node
/**
 * GOV-01 — Control determinista de ratificación y caducidad.
 *
 * Uso:
 *   node scripts/check-governance.mjs [opciones]
 *
 * Opciones:
 *   --date=AAAA-MM-DD       Fecha de evaluación (por defecto, hoy UTC).
 *   --sha=<sha>             SHA evaluado (por defecto, git rev-parse HEAD).
 *   --ratification=<file>   Evidencia de ratificación en JSON (para pruebas o
 *                           para evidencia previamente capturada de GitHub).
 *   --approvers=a,b         Logins autorizados (por defecto, propietario del remoto).
 *   --pr=<n>                Número de PR para --github (por defecto 9).
 *   --github                Obtiene la evidencia desde la API de GitHub con `gh`.
 *   --no-independent-review No exige revisión independiente (solo si la política lo permite).
 *   --json                  Salida JSON.
 *
 * Códigos de salida: 0 = excepción vigente y ratificada; 1 = bloqueada/vencida/
 * malformada; 2 = error operacional (no se pudo evaluar).
 *
 * IMPORTANTE: este control no aprueba nada por sí mismo. Sin una decisión humana
 * autenticada en GitHub y una revisión independiente, el resultado es BLOCKED.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  evaluateGovernanceException,
  loadExceptionRecord,
  GOV_EXCEPTION_ID,
} from './lib/governance-policy.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function arg(name, fallback = null) {
  const prefix = `--${name}=`;
  const found = process.argv.find((value) => value.startsWith(prefix));
  return found ? found.slice(prefix.length) : fallback;
}

function flag(name) {
  return process.argv.includes(`--${name}`);
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function git(args) {
  return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();
}

function remoteRepo() {
  try {
    const remote = git(['remote', 'get-url', 'origin']);
    const match = remote.match(/github\.com[:/]([^/]+)\/([^/]+?)(?:\.git)?$/);
    if (!match) return null;
    return { owner: match[1], repo: match[2] };
  } catch {
    return null;
  }
}

function ghJson(args) {
  const out = execFileSync('gh', args, {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  return JSON.parse(out);
}

function isUser(actor) {
  return Boolean(actor && actor.type !== 'Bot' && typeof actor.login === 'string');
}

function includesSha(body, sha) {
  if (typeof body !== 'string') return false;
  const short = sha.slice(0, 12);
  return body.includes(sha) || body.includes(short);
}

function mentionsApproval(body) {
  return /\b(APRUEBO|APROBAR|APROBADO|APPROVED|RATIFICO|RATIFICADO)\b/i.test(body ?? '');
}

function fetchGithubEvidence({ owner, repo, pr, sha }) {
  const base = `repos/${owner}/${repo}`;
  const prData = ghJson(['api', `${base}/pulls/${pr}`]);
  const reviews = ghJson(['api', `${base}/pulls/${pr}/reviews`]);
  const comments = ghJson(['api', `${base}/issues/${pr}/comments`]);
  const prAuthor = prData?.user?.login ?? null;

  const ratificationComment = [...comments]
    .reverse()
    .find(
      (comment) =>
        isUser(comment.user) &&
        comment.user.login === owner &&
        typeof comment.body === 'string' &&
        comment.body.includes(GOV_EXCEPTION_ID) &&
        includesSha(comment.body, sha) &&
        mentionsApproval(comment.body),
    );

  const independentReview = [...reviews]
    .reverse()
    .find(
      (review) =>
        review.state === 'APPROVED' &&
        isUser(review.user) &&
        review.user.login !== prAuthor &&
        review.user.login !== owner &&
        review.commit_id === sha,
    );

  if (!ratificationComment) return { ratification: null, prAuthor };

  return {
    prAuthor,
    ratification: {
      decision: 'APPROVED',
      approver: ratificationComment.user.login,
      sha,
      decidedAt: String(ratificationComment.created_at).slice(0, 10),
      evidenceUrl: ratificationComment.html_url,
      independentReview: independentReview
        ? {
            reviewer: independentReview.user.login,
            state: 'APPROVED',
            sha: independentReview.commit_id,
            submittedAt: String(independentReview.submitted_at).slice(0, 10),
          }
        : null,
    },
  };
}

function main() {
  const id = GOV_EXCEPTION_ID;
  const loaded = loadExceptionRecord(ROOT, id);
  if (!loaded.ok) {
    console.error(`[GOVERNANCE] ERROR: ${loaded.reason}`);
    process.exit(2);
  }

  const evaluationDate = arg('date', todayIso());
  let currentSha = arg('sha', null);
  if (!currentSha) {
    try {
      currentSha = git(['rev-parse', 'HEAD']);
    } catch {
      console.error('[GOVERNANCE] ERROR: no se pudo determinar el SHA actual');
      process.exit(2);
    }
  }

  const remote = remoteRepo();
  const approversArg = arg('approvers', null);
  const authorizedApprovers = approversArg
    ? approversArg.split(',').map((value) => value.trim()).filter(Boolean)
    : remote
      ? [remote.owner]
      : [];

  let ratification = null;
  let prAuthor = null;

  try {
    if (flag('github')) {
      if (!remote) {
        console.error('[GOVERNANCE] ERROR: no se pudo derivar owner/repo del remoto');
        process.exit(2);
      }
      const evidence = fetchGithubEvidence({
        owner: remote.owner,
        repo: remote.repo,
        pr: arg('pr', '9'),
        sha: currentSha,
      });
      ratification = evidence.ratification;
      prAuthor = evidence.prAuthor;
    } else if (arg('ratification', null)) {
      const file = path.resolve(ROOT, arg('ratification'));
      if (!fs.existsSync(file)) {
        console.error(`[GOVERNANCE] ERROR: no existe ${file}`);
        process.exit(2);
      }
      ratification = JSON.parse(fs.readFileSync(file, 'utf8'));
      prAuthor = arg('pr-author', null);
    }
  } catch (error) {
    console.error(`[GOVERNANCE] ERROR operacional: ${error.message}`);
    process.exit(2);
  }

  const result = evaluateGovernanceException({
    exception: loaded.record,
    evaluationDate,
    currentSha,
    ratification,
    authorizedApprovers,
    requireIndependentReview: !flag('no-independent-review'),
    prAuthor,
  });

  if (flag('json')) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    console.log(
      `[GOVERNANCE] ${id} — evaluación=${evaluationDate} sha=${currentSha} vence=${result.expires ?? '?'}`,
    );
    console.log(`[GOVERNANCE] ${result.allowed ? 'ALLOWED' : 'BLOCKED'}: ${result.code} — ${result.reason}`);
    if (!result.allowed && result.code === 'NOT_RATIFIED') {
      console.log(
        '[GOVERNANCE] La ratificación debe ser un comentario autenticado del propietario en el PR; ' +
          'este control no la genera ni la sustituye.',
      );
    }
  }

  process.exit(result.allowed ? 0 : 1);
}

main();
