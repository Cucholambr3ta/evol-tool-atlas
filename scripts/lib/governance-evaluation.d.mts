import type {
  GovernanceDecision,
  GovernanceException,
  GovernancePolicy,
} from './governance-policy.d.mts';
import type { GovernanceEvidence } from './github-evidence.d.mts';

export interface PullRequestSummary {
  number?: number;
  state?: string;
  merged?: boolean;
  mergeCommitSha?: string | null;
  baseRef?: string;
  baseRepo?: string;
  headRepo?: string | null;
  headSha?: string;
  author?: string | null;
  reviewDecision?: string | null;
}

export function readGithubEvent(
  env?: Record<string, string | undefined>,
): Record<string, unknown> | null;

export function eventPullRequestNumber(event: unknown): number | null;

export function expectedHeadSha(env?: Record<string, string | undefined>): string | null;

export function loadGovernanceConfig(root: string): {
  ok: boolean;
  exception?: GovernanceException;
  policy?: GovernancePolicy;
  reason?: string;
};

export function buildPullRequest(evidence: GovernanceEvidence): PullRequestSummary;

export function evaluateFromGitHub(args: {
  root: string;
  env?: Record<string, string | undefined>;
  event?: unknown;
}): Promise<{
  ok: boolean;
  reason?: string;
  applicability?: { applicable: boolean; code: string; reason: string };
  exception?: GovernanceException;
  policy?: GovernancePolicy;
  result?: GovernanceDecision | null;
  evidence?: GovernanceEvidence;
  pullRequest?: PullRequestSummary;
}>;
