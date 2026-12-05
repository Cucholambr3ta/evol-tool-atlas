#!/usr/bin/env node
/**
 * GOV-01 — Control productivo de ratificación y caducidad (gate previo al merge).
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
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { GOV_EXCEPTION_ID } from './lib/governance-policy.mjs';
import {
  evaluateFromGitHub,
  readGithubEvent,
} from './lib/governance-evaluation.mjs';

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
  console.log(`GOV-01 — control productivo de gobernanza (pre-merge)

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

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.ok) fail(args.reason);
  if (args.flags.has('--help')) {
    printHelp();
    process.exit(0);
  }
  const json = args.flags.has('--json');

  let event = null;
  try {
    event = readGithubEvent(process.env);
  } catch (error) {
    fail(error.message);
  }

  const outcome = await evaluateFromGitHub({ root: ROOT, env: process.env, event });
  if (!outcome.ok) fail(outcome.reason);

  if (outcome.result === null) {
    if (json) {
      console.log(
        JSON.stringify(
          {
            allowed: true,
            code: outcome.applicability.code,
            reason: outcome.applicability.reason,
            exceptionId: GOV_EXCEPTION_ID,
            mode: 'PRODUCTION_GITHUB',
          },
          null,
          2,
        ),
      );
    } else {
      console.log(`[GOVERNANCE] ${outcome.applicability.code}: ${outcome.applicability.reason}`);
    }
    process.exit(0);
  }

  const result = outcome.result;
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
