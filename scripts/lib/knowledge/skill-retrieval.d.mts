export const SKILL_ENTRY_FIELDS: readonly string[];
export type SkillEntry = {
  evol_id: string; skill_name: string | null; skill_revision: string; resource_type: string | null; capability_ids: string[];
  upstream_provider: string | null; format_status: string; security_status: string; l3_skill_status: string;
  distribution_authorization: string; activation_authorization: string; header: { name: string | null; description: string }; ref: string;
};
export type Intent = { terms: string[]; resource_type?: string };
export type Ranked = { evol_id: string; skill_name: string | null; score: number; why: string[]; state: string };
export type Match = { evol_id: string; skill_name: string | null; state: string };
export function normalize(v: unknown): string;
export function tokenize(text: string): string[];
export function buildSkillCatalog(root: string): SkillEntry[];
export function preselect(catalog: SkillEntry[], intent: Intent, opts?: { limit?: number }): Ranked[];
export function traditionalSkillSearch(catalog: SkillEntry[], query: string): Match[];
export function retrieveSkills(catalog: SkillEntry[], intent: Intent, opts?: { limit?: number }): { source: string; results: Array<Ranked | Match> };
export function loadSkillBody(root: string, entry: SkillEntry): string;
export function markActivated(entry: SkillEntry): { evol_id: string; activated: boolean; execution_permission: string; distribution_permission: string };
