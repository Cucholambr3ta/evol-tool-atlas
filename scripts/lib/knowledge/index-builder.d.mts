export const INDEX_SCHEMA_ID: string;
export const GENERATOR_REVISION: string;
export type BuildResult = { ok: boolean; text: string | null; index: Record<string, unknown> | null; problems: { file: string; errors: string[] }[] };
export function buildKnowledgeIndex(root: string): BuildResult;
