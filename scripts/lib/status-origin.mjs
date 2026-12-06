/**
 * GOV-01 — Procedencia del status requerido (R5-05).
 *
 * Un commit status con el contexto correcto no demuestra por sí mismo qué app lo
 * publicó. La protección de rama o un ruleset deben exigir el contexto
 * `gov-01/governance` y, cuando la API lo permita, restringirlo a la app de
 * GitHub Actions (id 15368) o a una GitHub App dedicada. Además, el estado
 * publicado debe tener un creador bot esperado; un token de usuario con
 * `statuses: write` no es una fuente aceptable.
 */
export const GITHUB_ACTIONS_STATUS_CREATOR = 'github-actions[bot]';
export const GITHUB_ACTIONS_INTEGRATION_ID = 15368;

function newestStatus(statuses, context) {
  const matching = statuses.filter((status) => status?.context === context);
  matching.sort((a, b) => {
    const left = Date.parse(String(a?.created_at ?? a?.updated_at ?? '')) || 0;
    const right = Date.parse(String(b?.created_at ?? b?.updated_at ?? '')) || 0;
    if (left !== right) return right - left;
    return Number(b?.id ?? 0) - Number(a?.id ?? 0);
  });
  return matching[0] ?? null;
}

function error(code, reason) {
  return { code, reason };
}

/**
 * Evalúa la procedencia del required status. `requiredChecks` es la lista de
 * checks exigidos por branch protection/rulesets (`{context, integration_id?}`).
 */
export function evaluateStatusOrigin({
  context,
  requiredChecks = [],
  statuses = [],
  expectedIntegrationId = GITHUB_ACTIONS_INTEGRATION_ID,
  allowedCreators = [GITHUB_ACTIONS_STATUS_CREATOR],
  requireRequiredCheck = true,
} = {}) {
  const errors = [];
  const required = (Array.isArray(requiredChecks) ? requiredChecks : []).filter(
    (check) => check?.context === context,
  );

  if (requireRequiredCheck && required.length === 0) {
    errors.push(
      error(
        'STATUS_NOT_REQUIRED',
        `el contexto ${context} no aparece como required check en branch protection/rulesets`,
      ),
    );
  }
  if (required.length > 1) {
    errors.push(
      error(
        'DUPLICATE_REQUIRED_CONTEXT',
        `el contexto ${context} aparece ${required.length} veces como required check`,
      ),
    );
  }
  for (const check of required) {
    if (check.integration_id === undefined || check.integration_id === null) {
      errors.push(
        error(
          'REQUIRED_STATUS_UNATTRIBUTED',
          `el required check ${context} no restringe la app de origen (integration_id ausente)`,
        ),
      );
      continue;
    }
    if (
      expectedIntegrationId !== null &&
      Number(check.integration_id) !== Number(expectedIntegrationId)
    ) {
      errors.push(
        error(
          'REQUIRED_STATUS_WRONG_APP',
          `el required check ${context} exige integration_id=${check.integration_id}, se esperaba ${expectedIntegrationId}`,
        ),
      );
    }
  }

  const latest = newestStatus(Array.isArray(statuses) ? statuses : [], context);
  if (!latest) {
    errors.push(
      error('STATUS_NOT_PUBLISHED', `no hay ningún estado ${context} publicado sobre el SHA evaluado`),
    );
  } else {
    const creator = latest.creator;
    if (!creator || creator.type !== 'Bot' || !allowedCreators.includes(creator.login)) {
      errors.push(
        error(
          'STATUS_CREATOR_UNTRUSTED',
          `el estado ${context} fue publicado por ${creator?.login ?? 'identidad desconocida'} (${creator?.type ?? 'tipo desconocido'})`,
        ),
      );
    }
  }

  return {
    ok: errors.length === 0,
    code: errors[0]?.code ?? 'STATUS_ORIGIN_VERIFIED',
    reason: errors[0]?.reason ?? 'contexto requerido y creador bot verificado',
    errors,
    required,
    latest,
  };
}

/** Normaliza los checks exigidos por branch protection. */
export function requiredChecksFromProtection(protection) {
  if (!protection || typeof protection !== 'object') return [];
  const classic = protection.required_status_checks;
  if (!classic) return [];
  const checks = Array.isArray(classic.checks) ? classic.checks : [];
  if (checks.length > 0) {
    return checks.map((check) => ({
      context: check.context,
      integration_id: check.app_id ?? check.integration_id ?? null,
    }));
  }
  return (Array.isArray(classic.contexts) ? classic.contexts : []).map((context) => ({
    context,
    integration_id: null,
  }));
}

/** Normaliza los checks exigidos por rulesets de rama. */
export function requiredChecksFromRulesets(rulesets = []) {
  const checks = [];
  for (const ruleset of rulesets) {
    const rules = Array.isArray(ruleset?.rules) ? ruleset.rules : [];
    for (const rule of rules) {
      if (rule?.type !== 'required_status_checks') continue;
      const entries = rule?.parameters?.required_status_checks;
      if (!Array.isArray(entries)) continue;
      for (const entry of entries) {
        checks.push({
          context: entry.context,
          integration_id: entry.integration_id ?? null,
        });
      }
    }
  }
  return checks;
}
