export interface GovernanceException {
  id: string;
  vence: string;
  renovacion_automatica?: boolean;
  [key: string]: unknown;
}

export interface IndependentReviewEvidence {
  reviewer: string;
  state: string;
  sha: string;
  submittedAt: string;
}

export interface RatificationEvidence {
  decision: string;
  approver: string;
  sha: string;
  decidedAt: string;
  evidenceUrl: string;
  independentReview?: IndependentReviewEvidence | null;
}

export interface GovernanceDecision {
  allowed: boolean;
  code: string;
  reason: string;
  exceptionId: string | null;
  evaluationDate: string | null;
  expires: string | null;
  currentSha: string | null;
  ratified: boolean;
  expired: boolean;
}

export const GOV_EXCEPTION_ID: string;
export const DEFAULT_EXPIRY: string;
export const GOVERNANCE_RECORD_PATH: string;

export function parseIsoDate(value: unknown): Date | null;
export function compareIsoDates(a: unknown, b: unknown): number | null;

export function evaluateGovernanceException(args?: {
  exception?: GovernanceException | null;
  evaluationDate?: string | null;
  currentSha?: string | null;
  ratification?: RatificationEvidence | null;
  authorizedApprovers?: string[];
  requireIndependentReview?: boolean;
  prAuthor?: string | null;
}): GovernanceDecision;

export function loadExceptionRecord(
  root: string,
  id?: string,
): { ok: boolean; record?: GovernanceException; reason?: string };
