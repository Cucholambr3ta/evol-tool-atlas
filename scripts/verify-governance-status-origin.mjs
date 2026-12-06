#!/usr/bin/env node
/**
 * GOV-01 — Auditoría de solo lectura de la procedencia del required status.
 *
 * Uso:
 *   node scripts/verify-governance-status-origin.mjs [--json] [--help]
 *
 * No activa protección, no crea apps ni tokens. Comprueba si `gov-01/governance`
 * es un required check y si su origen está restringido a una app esperada.
 * Una ausencia de protección se reporta como bloqueo, no como éxito.
 *
 * Códigos de salida: 0 = procedencia verificada; 1 = bloqueada/pendiente;
 * 2 = error operacional.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  createGithubClient,
  resolveReadToken,
} from './lib/github-evidence.mjs';
import { loadGovernanceConfig } from './lib/governance-evaluation.mjs';
import {
  GITHUB_ACTIONS_INTEGRATION_ID,
  GITHUB_ACTIONS_STATUS_CREATOR,
  evaluateStatusOrigin,
  requiredChecksFromProtection,
  requiredChecksFromRulesets,
} from './lib/status-origin.mjs';
import { GOVERNANCE_STATUS_CONTEXT } from './lib/governance-status.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ALLOWED_FLAGS = new Set(['--json', '--help']);

function fail(message) {
  console.error(`[STATUS-ORIGIN] ERROR: ${message}`);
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
    if (flags.has(value)) return { ok: false, reason: `opción duplicada: ${value}` };
    flags.add(value);
  }
  return { ok: true, flags };
}

function printHelp() {
  console.log(`GOV-01 — procedencia del required status ${GOVERNANCE_STATUS_CONTEXT}

Uso:
  node scripts/verify-governance-status-origin.mjs [--json] [--help]

Comprueba, en solo lectura, si el contexto es un required check de main y si su
origen está restringido a la app de GitHub Actions (${GITHUB_ACTIONS_INTEGRATION_ID})
o a una GitHub App dedicada. Requiere GOVERNANCE_READ_TOKEN. No activa
protección, no crea apps y no publica estados.`);
}

function rulesetAppliesToMain(ruleset) {
  if (!ruleset || ruleset.target !== 'branch') return false;
  if (ruleset.enforcement && ruleset.enforcement !== 'active') return false;
  const include = ruleset.conditions?.ref_name?.include;
  if (!Array.isArray(include) || include.length === 0) return true;
  return include.some((ref) =>
    ['~ALL', '~DEFAULT_BRANCH', 'refs/heads/main', 'main'].includes(ref),
  );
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

  let token;
  try {
    token = resolveReadToken(process.env);
  } catch (error) {
    fail(error.message);
  }
  const client = createGithubClient({ token });
  const { owner, name: repo } = config.policy.repository;

  const [protectionResponse, rulesetListResponse, pullRequestResponse] = await Promise.all([
    client.request(`/repos/${owner}/${repo}/branches/${encodeURIComponent(config.policy.baseRef)}/protection`, {
      allow404: true,
    }),
    client.request(`/repos/${owner}/${repo}/rulesets`),
    client.request(`/repos/${owner}/${repo}/pulls/${config.policy.pullRequest}`),
  ]);

  const protection =
    protectionResponse.status === 404 ? null : protectionResponse.data ?? null;
  const rulesetList = Array.isArray(rulesetListResponse.data) ? rulesetListResponse.data : [];
  const applicable = rulesetList.filter(rulesetAppliesToMain);
  const detailedRulesets = [];
  for (const ruleset of applicable) {
    if (!Number.isInteger(ruleset.id)) continue;
    const detail = await client.request(`/repos/${owner}/${repo}/rulesets/${ruleset.id}`);
    if (detail?.data) detailedRulesets.push(detail.data);
  }

  const requiredChecks = [
    ...requiredChecksFromProtection(protection),
    ...requiredChecksFromRulesets(detailedRulesets),
  ];
  const headSha = pullRequestResponse.data?.head?.sha ?? null;
  const statuses = headSha
    ? await client.paginate(`/repos/${owner}/${repo}/commits/${headSha}/statuses`)
    : [];

  const expectedIntegrationId = String(process.env.GOVERNANCE_EXPECTED_INTEGRATION_ID ?? '').trim()
    ? Number(process.env.GOVERNANCE_EXPECTED_INTEGRATION_ID)
    : GITHUB_ACTIONS_INTEGRATION_ID;
  const allowedCreators = [GITHUB_ACTIONS_STATUS_CREATOR];
  const dedicatedBot = String(process.env.GOVERNANCE_STATUS_APP_BOT ?? '').trim();
  if (dedicatedBot) allowedCreators.push(dedicatedBot);

  const result = evaluateStatusOrigin({
    context: GOVERNANCE_STATUS_CONTEXT,
    requiredChecks,
    statuses,
    expectedIntegrationId,
    allowedCreators,
  });

  const output = {
    ok: result.ok,
    code: result.code,
    reason: result.reason,
    headSha,
    context: GOVERNANCE_STATUS_CONTEXT,
    protected: protection !== null,
    rulesets: detailedRulesets.length,
    requiredChecks,
    expectedIntegrationId,
    allowedCreators,
    latestStatus: result.latest
      ? {
          state: result.latest.state,
          creator: result.latest.creator?.login ?? null,
          creatorType: result.latest.creator?.type ?? null,
          created_at: result.latest.created_at ?? null,
        }
      : null,
    errors: result.errors,
    externalActionRequired: !result.ok,
  };

  if (json) {
    console.log(JSON.stringify(output, null, 2));
  } else {
    console.log(
      `[STATUS-ORIGIN] ${result.ok ? 'VERIFIED' : 'PENDING/BLOCKED'}: ${result.code} — ${result.reason}`,
    );
    console.log(
      `[STATUS-ORIGIN] protegida=${protection !== null} rulesets=${detailedRulesets.length} ` +
        `required=${requiredChecks.filter((check) => check.context === GOVERNANCE_STATUS_CONTEXT).length} ` +
        `sha=${headSha ?? '?'}`,
    );
  }
  process.exit(result.ok ? 0 : 1);
}

main().catch((error) => fail(`fallo no controlado: ${error.message}`));
