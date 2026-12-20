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
export interface KnowledgeScan {
  provider: string;
  version: string;
  date: string;
  artifact_sha256: string;
  files_reviewed: number;
  files_not_reviewed: number;
  complete: boolean | null;
  score_informative: number | null;
  active_findings: number;
  active_max_severity: string | null;
  suppressed_findings: number;
  suppressed_max_severity: string | null;
  exceptions: number;
  manual_review: string;
  license_review: string;
  egress_verified: boolean | null;
  warnings: string[];
  missing_accreditation: string[];
}
export interface KnowledgeTrust {
  evol_id: string;
  verdict: string;
  /** El registro de escaneo no se usa porque la skill cambió desde que se escaneó. */
  stale: boolean;
  scan: KnowledgeScan | null;
}
export interface KnowledgeViewData {
  totals: {
    records_with_l1: number;
    skills: number;
    trust_evaluated: number;
    trust_with_active_findings: number;
    trust_suppressed_findings: number;
    trust_stale: number;
    trust_egress_verified: number;
  };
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

export function trustFor(toolId: string): KnowledgeTrust | undefined {
  return knowledgeData.trust.find((t) => t.evol_id === toolId);
}

/** Etiqueta legible del veredicto. Nunca dice «seguro»: describe lo que cubrió el escaneo. */
export function verdictLabel(verdict: string, stale = false): string {
  if (stale) return 'Registro obsoleto: la skill cambió';
  return (
    {
      NO_EVALUADO: 'No evaluado',
      ESCANEO_FALLIDO: 'Escaneo fallido',
      INCOMPLETO: 'Escaneo incompleto',
      CON_HALLAZGOS_ACTIVOS: 'Con hallazgos activos',
      SIN_HALLAZGOS_EN_LA_COBERTURA_DECLARADA: 'Sin hallazgos en la cobertura declarada',
    } as Record<string, string>
  )[verdict] ?? 'Veredicto desconocido';
}

const SEVERITY_LABEL: Record<string, string> = { LOW: 'Baja', MEDIUM: 'Media', HIGH: 'Alta', CRITICAL: 'Crítica' };
export function severityLabel(severity: string | null): string {
  return severity ? (SEVERITY_LABEL[severity] ?? severity) : '—';
}

/** Cobertura del escaneo: ficheros revisados sobre el total que el analizador listó. */
export function coverageLabel(scan: KnowledgeScan | null): string {
  if (!scan) return '—';
  const total = scan.files_reviewed + scan.files_not_reviewed;
  return `${scan.files_reviewed} de ${total} ficheros${scan.complete ? '' : ' (incompleto)'}`;
}
