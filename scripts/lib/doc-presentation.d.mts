export interface SectionDefinition {
  id: 'sec-info' | 'sec-compat' | 'sec-install' | 'sec-usage' | 'sec-cases' | 'sec-skill' | 'sec-security' | 'sec-sources' | 'sec-validation' | 'sec-files';
  key: 'info' | 'compat' | 'install' | 'usage' | 'cases' | 'skill' | 'security' | 'sources' | 'validation' | 'files';
  index: string;
  title: string;
  defaultOpen: boolean;
}

export const SECTION_DEFINITIONS: readonly SectionDefinition[];

export interface GeneralDocInfo {
  catalogId: string | null;
  toolType: string | null;
  subtype: string | null;
  problemSolved: string | null;
  mainFunctions: string | null;
  intendedUse: string | null;
  declaredVersionMain: string | null;
  evidenceVersion: string | null;
}

export interface CompatibilityFacts {
  platforms: string | null;
  dependencies: string | null;
  requirements: string | null;
  formats: string | null;
  frameworks: string[];
}

export interface SecurityAndLimitsInfo {
  warnings: string[];
  limites: string[];
  condiciones: string[];
  pendientes: string[];
}

export interface SourceRegistryEntry {
  dato: string | null;
  fuente: string | null;
  url: string | null;
  tipo: string | null;
  version: string | null;
  fechaConsulta: string | null;
  estado: string | null;
  contradicciones: string | null;
}

export interface HistoricalEntry {
  key: string;
  label: string;
  value: string;
}

export interface EnrichedUseCase {
  id: string;
  titulo: string;
  escenario: string | null;
  objetivo: string;
  prerequisitos: string[];
  pasos: string[];
  resultadoEsperado: string | null;
  interpretacion: string | null;
  limitesYAdvertencias: string[];
  referencias: string[];
  evidenciaRequerida: string[];
  riesgo: string;
  estado: string | null;
}

export interface EnrichedUseCasesDocument {
  nota: string | null;
  fechaActualizacion: string | null;
  casos: EnrichedUseCase[];
}

export interface EvidenceRecordExtra {
  comando: string | null;
  procedencia: {
    origen: string | null;
    repositorio: string | null;
    archivoOriginal: string | null;
  } | null;
}

export interface EvidenceDocumentExtras {
  principio: string | null;
  fechaActualizacion: string | null;
  limitacionesGenerales: string[];
  byRecordId: Record<string, EvidenceRecordExtra>;
}

export function extractCatalogId(meta: Record<string, unknown>): string | null;
export function extractGeneralDocInfo(meta: Record<string, unknown>): GeneralDocInfo;
export function extractCompatibilityFacts(meta: Record<string, unknown>): CompatibilityFacts;
export function extractSecurityAndLimits(
  meta: Record<string, unknown>,
  existingWarnings?: string[],
  existingConditions?: string[],
): SecurityAndLimitsInfo;
export function extractSourceRecords(meta: Record<string, unknown>): SourceRegistryEntry[];
export function extractHistoricalEntries(meta: Record<string, unknown>): HistoricalEntry[];
export function normalizeUseCasesDocument(rawJson: unknown): EnrichedUseCasesDocument;
export function normalizeEvidenceDocumentExtras(rawJson: unknown): EvidenceDocumentExtras;
