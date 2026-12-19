import raw from '../data/knowledge-view.json';

export interface KnowledgeRecord {
  id: string;
  name: string;
  provider: string | null;
  persistent_id: string | null;
  upstream_url: string | null;
  identity_status: 'CONFIRMADA' | 'PROPUESTA' | 'RECHAZADA' | 'DESCONOCIDA';
  documented_version: string | null;
  tested_version: string | null;
  license_declared: string | null;
  license_verified: string | null;
}
export interface KnowledgeSkill {
  evol_id: string;
  name: string | null;
  description: string;
  capabilities: string[];
}
export interface KnowledgeTrust {
  evol_id: string;
  verdict: string;
}
export interface KnowledgeViewData {
  totals: { records_with_l1: number; skills: number; trust_evaluated: number };
  records: KnowledgeRecord[];
  skills: KnowledgeSkill[];
  trust: KnowledgeTrust[];
}

/** Datos derivados en build desde L1, skills y registro de confianza. Solo lectura. */
export const knowledgeData = raw as unknown as KnowledgeViewData;

export function getKnowledgeRecord(toolId: string): KnowledgeRecord | undefined {
  return knowledgeData.records.find((r) => r.id === toolId);
}

export function identityLabel(status: KnowledgeRecord['identity_status']): string {
  return { CONFIRMADA: 'Confirmada', PROPUESTA: 'Propuesta', RECHAZADA: 'Rechazada', DESCONOCIDA: 'Desconocida' }[status];
}

/** Licencia sin el texto de procedencia entre paréntesis, para tablas compactas. */
export function shortLicense(text: string | null): string {
  if (!text) return '—';
  const head = text.split(' (')[0] ?? text;
  return head.length > 60 ? `${head.slice(0, 57)}…` : head;
}

export function skillForTool(toolId: string): KnowledgeSkill | undefined {
  return knowledgeData.skills.find((s) => s.evol_id === toolId);
}
