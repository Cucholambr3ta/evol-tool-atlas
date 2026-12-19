export type KnowledgeProblem = { file: string; errors: string[] };
export type KnowledgeScan = { fichas: number; withL1: number; withoutL1: number; invalid: number; problems: KnowledgeProblem[] };
export function scanKnowledge(root?: string): KnowledgeScan;
