/**
 * Shared documentary field extractors & section catalog definitions used by both
 * the PWA detail view (`src/views/tool-detail.ts`) and the standalone HTML
 * renderer (`scripts/lib/html-ux-renderer.mjs`).
 *
 * Pure JS (no Node built-ins, no DOM APIs, no hardcoded catalog sizes).
 */

export const SECTION_DEFINITIONS = Object.freeze([
  { id: 'sec-info', key: 'info', index: '01', title: 'Información general', defaultOpen: true },
  { id: 'sec-compat', key: 'compat', index: '02', title: 'Compatibilidad y requisitos', defaultOpen: false },
  { id: 'sec-install', key: 'install', index: '03', title: 'Instalación y configuración', defaultOpen: false },
  { id: 'sec-usage', key: 'usage', index: '04', title: 'Manual de utilización', defaultOpen: false },
  { id: 'sec-cases', key: 'cases', index: '05', title: 'Casos de uso', defaultOpen: false },
  { id: 'sec-skill', key: 'skill', index: '06', title: 'Skill para agentes de IA', defaultOpen: false },
  { id: 'sec-security', key: 'security', index: '07', title: 'Seguridad y limitaciones', defaultOpen: false },
  { id: 'sec-sources', key: 'sources', index: '08', title: 'Fuentes y referencias', defaultOpen: false },
  { id: 'sec-validation', key: 'validation', index: '09', title: 'Validación y evidencias técnicas', defaultOpen: false },
  { id: 'sec-files', key: 'files', index: '10', title: 'Archivos originales', defaultOpen: false },
]);

function nonEmptyString(val) {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  return trimmed ? trimmed : null;
}

function stringList(val) {
  if (typeof val === 'string') {
    const s = val.trim();
    return s ? [s] : [];
  }
  if (!Array.isArray(val)) return [];
  const out = [];
  for (const item of val) {
    if (typeof item === 'string' && item.trim()) out.push(item.trim());
  }
  return out;
}

export function extractCatalogId(meta) {
  return nonEmptyString(meta?.id_catalogo);
}

export function extractGeneralDocInfo(meta) {
  return {
    catalogId: extractCatalogId(meta),
    toolType: nonEmptyString(meta?.tipo),
    subtype: nonEmptyString(meta?.subtipo),
    problemSolved: nonEmptyString(meta?.problema_que_resuelve),
    mainFunctions: nonEmptyString(meta?.funciones_principales),
    intendedUse: nonEmptyString(meta?.uso_previsto),
    declaredVersionMain: nonEmptyString(meta?.version_declarada_main),
    evidenceVersion: nonEmptyString(meta?.version_evidencia),
  };
}

export function extractCompatibilityFacts(meta) {
  return {
    platforms: nonEmptyString(meta?.sistema_operativo) ?? nonEmptyString(meta?.plataformas),
    dependencies: nonEmptyString(meta?.dependencias),
    requirements: nonEmptyString(meta?.requisitos),
    formats: nonEmptyString(meta?.formatos),
    frameworks: stringList(meta?.frameworks_de_modelado),
  };
}

export function extractSecurityAndLimits(meta, existingWarnings = [], existingConditions = []) {
  const warnings = [...existingWarnings];
  const limites = stringList(meta?.limites);
  const condiciones = existingConditions.length > 0 ? [...existingConditions] : stringList(meta?.condiciones_antes_de_uso);
  const pendientes = stringList(meta?.validaciones_pendientes);
  return { warnings, limites, condiciones, pendientes };
}

export function extractSourceRecords(meta) {
  const raw = Array.isArray(meta?.registro_fuentes) ? meta.registro_fuentes : [];
  const out = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    out.push({
      dato: nonEmptyString(item.dato),
      fuente: nonEmptyString(item.fuente),
      url: nonEmptyString(item.url),
      tipo: nonEmptyString(item.tipo),
      version: nonEmptyString(item.version),
      fechaConsulta: nonEmptyString(item.fecha_consulta),
      estado: nonEmptyString(item.estado),
      contradicciones: nonEmptyString(item.contradicciones),
    });
  }
  return out;
}

const HISTORICAL_LABEL_OVERRIDES = {
  descripcion_anterior: 'Descripción anterior',
  dependencias_anterior: 'Dependencias anteriores',
  requisitos_anterior: 'Requisitos anteriores',
  licencia_anterior: 'Licencia anterior',
  limites_anterior: 'Límites anteriores',
  sistema_operativo_anterior: 'Sistemas operativos anteriores',
  estado_mantenimiento_anterior: 'Estado de mantenimiento anterior',
  estado_operativo_evol_anterior: 'Estado operativo EVOL anterior',
  fecha_verificacion_anterior: 'Fecha de verificación anterior',
  verificacion_fecha_anterior: 'Fecha anterior',
  uso_evol_propuesto_anterior: 'Uso EVOL propuesto anterior',
  caso_uso_evol_anterior: 'Caso de uso EVOL anterior',
  probado_en_cachyos_anterior: 'Prueba previa en CachyOS',
  tipo_anterior: 'Tipo anterior',
  licencia_historica: 'Licencia histórica',
  procedencia: 'Procedencia original',
  fuente_corpus: 'Corpus de origen',
  fuente_origen: 'Fuente de origen',
  categoria_origen: 'Categoría de origen',
  nivel_atds_e3_01: 'Nota ATDS (lote E3-01)',
  nivel_atds_e3_05a: 'Nota ATDS (lote E3-05a)',
};

export function extractHistoricalEntries(meta) {
  if (!meta || typeof meta !== 'object') return [];
  const entries = [];
  for (const [key, val] of Object.entries(meta)) {
    const isHistKey =
      key.endsWith('_anterior') ||
      key === 'registro_origen' ||
      key === 'fuente_historia' ||
      Object.hasOwn(HISTORICAL_LABEL_OVERRIDES, key);
    if (!isHistKey || val === undefined || val === null) continue;
    const label = HISTORICAL_LABEL_OVERRIDES[key] ?? key.replace(/_/g, ' ');
    let text;
    if (Array.isArray(val)) {
      text = val.map(String).filter(Boolean).join(' · ');
    } else if (typeof val === 'object') {
      text = JSON.stringify(val);
    } else if (typeof val === 'boolean') {
      text = val ? 'Sí' : 'No';
    } else {
      text = String(val);
    }
    if (text.trim()) entries.push({ key, label, value: text.trim() });
  }
  return entries;
}

export function normalizeUseCasesDocument(rawJson) {
  if (!rawJson || typeof rawJson !== 'object' || Array.isArray(rawJson)) {
    return { nota: null, fechaActualizacion: null, casos: [] };
  }
  const rawCases = Array.isArray(rawJson.casos) ? rawJson.casos : [];
  const casos = [];
  for (const item of rawCases) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    casos.push({
      id: nonEmptyString(item.id) ?? '',
      titulo: nonEmptyString(item.titulo) ?? 'Caso sin título',
      escenario: nonEmptyString(item.escenario) ?? nonEmptyString(item.contexto),
      objetivo: nonEmptyString(item.objetivo) ?? '',
      prerequisitos: stringList(item.prerequisitos),
      pasos: stringList(item.pasos),
      resultadoEsperado: nonEmptyString(item.resultado_esperado),
      interpretacion: nonEmptyString(item.interpretacion),
      limitesYAdvertencias: stringList(item.limites_y_advertencias),
      referencias: stringList(item.referencias),
      evidenciaRequerida: stringList(item.evidencia_requerida),
      riesgo: nonEmptyString(item.riesgo) ?? '',
      estado: nonEmptyString(item.estado),
    });
  }
  return {
    nota: nonEmptyString(rawJson.nota),
    fechaActualizacion: nonEmptyString(rawJson.fecha_actualizacion),
    casos,
  };
}

export function normalizeEvidenceDocumentExtras(rawJson) {
  if (!rawJson || typeof rawJson !== 'object' || Array.isArray(rawJson)) {
    return { principio: null, fechaActualizacion: null, limitacionesGenerales: [], byRecordId: {} };
  }
  const byRecordId = {};
  const records = Array.isArray(rawJson.registros) ? rawJson.registros : [];
  records.forEach((rec, index) => {
    if (!rec || typeof rec !== 'object' || Array.isArray(rec)) return;
    const id = nonEmptyString(rec.id) ?? `INDEX_${index}`;
    const proc = rec.procedencia && typeof rec.procedencia === 'object' ? rec.procedencia : null;
    byRecordId[id] = {
      comando: nonEmptyString(rec.comando),
      procedencia: proc
        ? {
            origen: nonEmptyString(proc.origen),
            repositorio: nonEmptyString(proc.repositorio),
            archivoOriginal: nonEmptyString(proc.archivo_original),
          }
        : null,
    };
  });
  return {
    principio: nonEmptyString(rawJson.principio),
    fechaActualizacion: nonEmptyString(rawJson.fecha_actualizacion),
    limitacionesGenerales: stringList(rawJson.limitaciones_generales),
    byRecordId,
  };
}
