export const GITHUB_ACTIONS_STATUS_CREATOR: string;
export const GITHUB_ACTIONS_INTEGRATION_ID: number;

export interface RequiredStatusCheck {
  context: string;
  integration_id?: number | null;
}

export function evaluateStatusOrigin(args?: {
  context: string;
  requiredChecks?: RequiredStatusCheck[];
  statuses?: unknown[];
  expectedIntegrationId?: number | null;
  allowedCreators?: string[];
  requireRequiredCheck?: boolean;
}): {
  ok: boolean;
  code: string;
  reason: string;
  errors: Array<{ code: string; reason: string }>;
  required: RequiredStatusCheck[];
  latest: Record<string, unknown> | null;
};

export function requiredChecksFromProtection(protection: unknown): RequiredStatusCheck[];

export function requiredChecksFromRulesets(rulesets?: unknown[]): RequiredStatusCheck[];
