export const RELATIONS_SCHEMA_ID: string;
export const RELATION_FIELDS: readonly string[];
export const RELATION_TYPES: Readonly<Record<string, { acyclic: boolean }>>;
export const REVIEW_STATUS: readonly string[];
export const MAX_DEPTH: number;
export const MAX_NODES: number;
export type Relation = {
  relation_id: string; source_id: string; source_revision: string | null; relation_type: string; target_namespace: string; target_id: string;
  target_domain: string | null; target_revision: string | null; target_snapshot_sha256: string | null; evidence_ids: string[];
  rationale: string | null; review_status: string; supersedes: string | null; operational_coverage_verified: boolean;
};
export type RelationGraph = { ok: boolean; errors: { relation_id: string | null; errors: string[] }[]; edges: Relation[]; history: Relation[]; cycles: string[][]; info: string[] };
export function validateRelationShape(r: unknown): string[];
export function buildRelationGraph(relations: unknown, knownIds: Iterable<string>): RelationGraph;
export function neighbors(graph: RelationGraph, startId: string, opts?: { maxDepth?: number; maxNodes?: number; types?: string[] | null }): { start: string; nodes: { id: string; depth: number; via: string; type: string; review_status: string }[]; truncated: boolean };
export function attachRelations<T extends object>(index: T, graph: RelationGraph): T & { relations: unknown };
export function loadRelationsFile(file: string): unknown[];
