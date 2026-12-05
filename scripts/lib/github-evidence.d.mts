import type {
  IssueCommentEvidence,
  PullRequestReviewEvidence,
  ReviewPermissionMap,
} from './governance-policy.d.mts';

export class GitHubEvidenceError extends Error {
  code: string;
  status: number | null;
  path: string | null;
  constructor(
    message: string,
    options?: { code?: string; status?: number | null; path?: string | null },
  );
}

export interface TrustedTime {
  iso: string;
  date: string;
  source: string;
}

export interface GitHubResponse<T> {
  status: number;
  data: T;
  headers: { get(name: string): string | null };
}

export interface GithubClient {
  request<T = unknown>(
    pathname: string,
    options?: { allow404?: boolean },
  ): Promise<GitHubResponse<T>>;
  paginate<T = unknown>(pathname: string): Promise<T[]>;
  collaboratorPermission(owner: string, repo: string, login: string): Promise<string>;
  getTrustedTime(): TrustedTime | null;
}

export interface GithubPullRequestResponse {
  number?: number;
  state?: string;
  merged?: boolean;
  merge_commit_sha?: string | null;
  base?: { ref?: string; repo?: { full_name?: string } };
  head?: { sha?: string; repo?: { full_name?: string } | null };
  user?: { login?: string };
  review_decision?: string | null;
}

export interface ScopeFileEvidence {
  path: string;
  sha256?: string;
  missing?: boolean;
}

export interface ReleaseEvidence {
  pullRequest: GithubPullRequestResponse;
  comments: IssueCommentEvidence[];
  reviews: PullRequestReviewEvidence[];
  collaboratorPermissions: ReviewPermissionMap;
  scopeFilesAtApproved: ScopeFileEvidence[];
  scopeFilesAtRelease: ScopeFileEvidence[];
  releaseIsDescendantOfMerge: boolean;
  paginationComplete: { comments: boolean; reviews: boolean };
  trustedTime: TrustedTime;
}

export interface GovernanceEvidence {
  pullRequest: GithubPullRequestResponse;
  comments: IssueCommentEvidence[];
  reviews: PullRequestReviewEvidence[];
  collaboratorPermissions: ReviewPermissionMap;
  paginationComplete: { comments: boolean; reviews: boolean };
  trustedTime: TrustedTime;
}

export function resolveReadToken(env?: Record<string, string | undefined>): string;

export function createGithubClient(options: {
  token: string;
  fetchImpl?: typeof fetch;
  apiBase?: string;
  maxPages?: number;
}): GithubClient;

export function collectGovernanceEvidence(args: {
  client: GithubClient;
  owner: string;
  repo: string;
  prNumber: number;
}): Promise<GovernanceEvidence>;

export function collectScopeFiles(args: {
  client: GithubClient;
  owner: string;
  repo: string;
  ref: string;
  paths: string[];
}): Promise<ScopeFileEvidence[]>;

export function isDescendantOfMerge(args: {
  client: GithubClient;
  owner: string;
  repo: string;
  mergeCommitSha: string;
  releaseSha: string;
}): Promise<boolean>;

export function collectReleaseEvidence(args: {
  client: GithubClient;
  owner: string;
  repo: string;
  prNumber: number;
  scopePaths: string[];
  releaseSha: string;
}): Promise<ReleaseEvidence>;
