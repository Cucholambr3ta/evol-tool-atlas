export interface GovernancePolicy {
  version?: number;
  repository: { owner: string; name: string };
  pullRequest: number;
  baseRef: string;
  expiry: string;
  authorizedApprovers: string[];
  reviewPermissions: string[];
  scopeSha256: string;
  decisionProtocol: { marker: string; approval: string; fields: string[] };
  trustedTimeSource?: string;
  trustedVerifier?: Record<string, unknown>;
}

export interface GovernanceException {
  id: string;
  pull_request?: number;
  vence: string;
  renovacion_automatica?: boolean;
  ratificacion?: unknown;
  alcance?: unknown;
  [key: string]: unknown;
}

export interface GitHubUser {
  login?: string;
  type?: string;
}

export interface IssueCommentEvidence {
  id?: number | string;
  user?: GitHubUser | null;
  body?: string;
  created_at?: string;
}

export interface PullRequestReviewEvidence {
  id?: number | string;
  user?: GitHubUser | null;
  state?: string;
  commit_id?: string;
  submitted_at?: string;
}

export interface PullRequestEvidence {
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

export interface ScopeFileDigest {
  path: string;
  sha256?: string;
  missing?: boolean;
}

export interface ReviewPermissionMap {
  [login: string]: string;
}

export interface PaginationComplete {
  comments: boolean;
  reviews: boolean;
}

export interface GovernanceDecision {
  allowed: boolean;
  code: string;
  reason: string;
  exceptionId: string | null;
  evaluationDate: string | null;
  expires: string | null;
  currentSha: string | null;
  scopeSha256: string | null;
  approver: string | null;
  reviewer: string | null;
  ratified: boolean;
  expired: boolean;
  mode: string;
  trustedTimeSource: string | null;
  releaseSha?: string | null;
  approvedHeadSha?: string | null;
  mergeCommitSha?: string | null;
  approvedScopeDigest?: string | null;
  releaseScopeDigest?: string | null;
  generatedScopeDigest?: string | null;
}

export interface DecisionParseError {
  ok: false;
  code: string;
  reason: string;
}

export interface DecisionParseSuccess {
  ok: true;
  decision: string;
  sha: string;
  scope: string;
  expires: string;
}

export type DecisionParseResult = DecisionParseError | DecisionParseSuccess;

export interface RatificationSuccess extends DecisionParseSuccess {
  approver: string;
  comment: IssueCommentEvidence;
}

export type RatificationResult = DecisionParseError | RatificationSuccess;

export interface IndependentReviewSuccess {
  ok: true;
  reviewer: string;
  review: PullRequestReviewEvidence;
}

export type IndependentReviewResult = DecisionParseError | IndependentReviewSuccess;

export const GOV_EXCEPTION_ID: string;
export const DEFAULT_EXPIRY: string;
export const GOVERNANCE_RECORD_PATH: string;
export const GOVERNANCE_POLICY_PATH: string;
export const TRUSTED_TIME_SOURCE: string;
export const REQUIRED_DECISION_FIELDS: string[];

export function parseIsoDate(value: unknown): Date | null;
export function compareIsoDates(a: unknown, b: unknown): number | null;
export function canonicalize(value: unknown): string;
export function computeScopeSha256(scope: unknown): string;
export function computeScopeFilesDigest(files?: ScopeFileDigest[]): string | null;
export function isSafeScopePath(value: unknown): boolean;
export function validateScopePaths(
  paths: unknown,
  options?: { allowEmpty?: boolean },
): { ok: boolean; code?: string; reason?: string; paths?: string[] };
export function normalizeScopeFiles(files: unknown): {
  ok: boolean;
  code?: string;
  reason?: string;
  files?: Array<{ path: string; sha256: string }>;
};
export function matchesScopePathSet(files: ScopeFileDigest[], paths: string[]): boolean;
export function describeScope(exception: GovernanceException | null): {
  sourcePaths: string[];
  generatedPaths: string[];
  manifestPath: string | null;
} | null;

export function parseDecisionComment(body: unknown): DecisionParseResult;

export function selectRatification(args?: {
  comments?: IssueCommentEvidence[];
  authorizedApprovers?: string[];
  currentSha?: string | null;
  scopeSha256?: string | null;
  expiry?: string | null;
}): RatificationResult;

export function selectIndependentReview(args?: {
  reviews?: PullRequestReviewEvidence[];
  collaboratorPermissions?: ReviewPermissionMap;
  prAuthor?: string | null;
  approver?: string | null;
  currentSha?: string | null;
  allowedPermissions?: string[];
}): IndependentReviewResult;

export function evaluateGovernanceException(args?: {
  exception?: GovernanceException | null;
  policy?: GovernancePolicy | null;
  evaluationDate?: string | null;
  currentSha?: string | null;
  expectedSha?: string | null;
  pullRequest?: PullRequestEvidence | null;
  comments?: IssueCommentEvidence[];
  reviews?: PullRequestReviewEvidence[];
  collaboratorPermissions?: ReviewPermissionMap;
  paginationComplete?: PaginationComplete;
  mode?: string;
  trustedTimeSource?: string | null;
}): GovernanceDecision;

export function evaluateApplicability(args?: {
  exception?: GovernanceException | null;
  eventPullRequest?: number | null;
}): { applicable: boolean; code: string; reason: string };

export function evaluateReleaseAuthorization(args?: {
  exception?: GovernanceException | null;
  policy?: GovernancePolicy | null;
  evaluationDate?: string | null;
  releaseSha?: string | null;
  pullRequest?: PullRequestEvidence | null;
  scopeFilesAtApproved?: ScopeFileDigest[];
  scopeFilesAtRelease?: ScopeFileDigest[];
  generatedFilesAtApproved?: ScopeFileDigest[];
  generatedFilesAtRelease?: ScopeFileDigest[];
  generatedArtifactsAtRelease?: ScopeFileDigest[];
  generatedArtifactsSource?: string | null;
  releaseIsDescendantOfMerge?: boolean | null;
  comments?: IssueCommentEvidence[];
  reviews?: PullRequestReviewEvidence[];
  collaboratorPermissions?: ReviewPermissionMap;
  paginationComplete?: PaginationComplete;
  mode?: string;
  trustedTimeSource?: string | null;
}): GovernanceDecision;

export function loadGovernancePolicy(
  root: string,
): { ok: boolean; policy?: GovernancePolicy; reason?: string };

export function loadExceptionRecords(
  root: string,
): { ok: boolean; records?: GovernanceException[]; reason?: string };

export function loadExceptionRecord(
  root: string,
  id?: string,
): { ok: boolean; record?: GovernanceException; reason?: string };
