export const GOVERNANCE_STATUS_CONTEXT: string;
export const VALID_STATUS_STATES: readonly string[];

export class GitHubStatusError extends Error {
  code: string;
  status: number | null;
  path: string | null;
  constructor(
    message: string,
    options?: { code?: string; status?: number | null; path?: string | null },
  );
}

export function resolvePublishToken(env?: Record<string, string | undefined>): {
  token: string;
  source: string;
};

export function postCommitStatus(args: {
  token: string;
  apiBase?: string;
  owner: string;
  repo: string;
  sha: string;
  state: string;
  context?: string;
  description?: string | null;
  targetUrl?: string | null;
  fetchImpl?: typeof fetch;
}): Promise<{ state: string; context: string; sha: string; data: unknown }>;

export function uniqueTargetShas(...values: Array<string | null | undefined | Array<string | null | undefined>>): string[];

export function statusForDecision(result: unknown): {
  state: 'success' | 'failure';
  description: string;
  authorized: boolean;
};
