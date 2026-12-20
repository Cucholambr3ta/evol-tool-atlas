import type { TrustRecord } from './trust-registry.mjs';
export const PROVIDER_ID: string;
export function sha256Hex(data: string | Uint8Array): string;
export function invocationSha256(version: string, args: string[]): string;
export function recordFromSkillspectorReport(report: unknown, ctx: { artifactSha256: string; artifactRevision: string; reportSha256: string; scannerConfigurationSha256: string; rulesetSha256: string; scanDate: string }): TrustRecord;
export function directoryDigest(files: { path: string; sha256: string }[]): string;
export type SignedException = { evol_id: string; artifact_sha256: string; finding_id: string; evidence_ids: string[]; reviewed_by: string | null; decision: string | null; scope: string; classification_proposed?: string; reviewed_on?: string };
export function applySignedExceptions(record: TrustRecord, entries: SignedException[]): TrustRecord;
export function stableFindingId(issue: unknown): string | null;
