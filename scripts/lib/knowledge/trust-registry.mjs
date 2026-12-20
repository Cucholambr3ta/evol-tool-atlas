/**
 * EVOL Tool Atlas — D018-T05 · Registro de confianza K-TRUST (KE-08, KE-04).
 *
 * Contrato y evaluación de registros de escaneo de confianza. NO ejecuta escáneres, no usa red y no
 * integra SkillSpector: define cómo se registra y se lee un resultado cuando exista (DEC-04 sin conceder).
 * Reglas: sin puntuación única compensatoria (la puntuación del escáner es informativa y nunca decide);
 * exit 0 no implica SAFE (el veredicto nunca es «SAFE»); un escaneo parcial no se publica como completo;
 * la severidad máxima individual manda; las supresiones exigen excepción con evidencia, revisión y alcance
 * y no se ocultan; la aceptación de riesgo no se transfiere a otro artefacto.
 */

export const TRUST_FIELDS = [
  'artifact_revision', 'artifact_sha256', 'provider', 'scanner_version', 'scanner_configuration_sha256', 'ruleset_sha256',
  'scan_date', 'coverage', 'execution_successful', 'complete', 'score', 'max_issue_severity', 'active_findings',
  'suppressed_findings', 'exceptions', 'report_sha256', 'egress_verified', 'manual_review_status', 'license_review_status', 'risk_acceptance_ref',
];
export const SEVERITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
export const REVIEW_STATES = ['NO_REVISADO', 'EN_REVISION', 'REVISADO'];
/** Los 8 elementos a acreditar de SkillSpector (D017.1). */
export const ACCREDITATION_ITEMS = ['version_real', 'configuracion', 'cobertura', 'completitud', 'severidad_maxima_individual', 'hallazgos_activos', 'excepciones', 'aislamiento_de_red'];
export const VERDICTS = ['NO_EVALUADO', 'ESCANEO_FALLIDO', 'INCOMPLETO', 'CON_HALLAZGOS_ACTIVOS', 'SIN_HALLAZGOS_EN_LA_COBERTURA_DECLARADA'];

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const HEX = /^[0-9a-f]{64}$/;
const sev = (s) => SEVERITIES.indexOf(s);
const nullableText = (v) => v === null || (typeof v === 'string' && v.trim() !== '' && v === v.trim());
const nullableHex = (v) => v === null || (typeof v === 'string' && HEX.test(v));
const nullableBool = (v) => v === null || typeof v === 'boolean';

/** Registro «vacío»: nada acreditado. Es el estado por defecto de todo artefacto. */
export function emptyTrustRecord(artifactSha256 = null, artifactRevision = null) {
  return {
    artifact_revision: artifactRevision, artifact_sha256: artifactSha256, provider: null, scanner_version: null,
    scanner_configuration_sha256: null, ruleset_sha256: null, scan_date: null, coverage: null, execution_successful: null,
    complete: null, score: null, max_issue_severity: null, active_findings: [], suppressed_findings: [], exceptions: [],
    report_sha256: null, egress_verified: null, manual_review_status: 'NO_REVISADO', license_review_status: 'NO_REVISADO', risk_acceptance_ref: null,
  };
}

/** @returns {{ ok: boolean, errors: string[] }} */
export function validateTrustRecord(r) {
  const errors = [];
  if (!isObj(r)) return { ok: false, errors: ['registro: debe ser un objeto'] };
  for (const k of Object.keys(r)) if (!TRUST_FIELDS.includes(k)) errors.push(`campo no permitido «${k}»`);
  for (const k of TRUST_FIELDS) if (!(k in r)) errors.push(`falta «${k}»`);
  if (errors.length) return { ok: false, errors };
  for (const k of ['artifact_revision', 'provider', 'scanner_version', 'risk_acceptance_ref']) if (!nullableText(r[k])) errors.push(`${k}: texto o null`);
  for (const k of ['artifact_sha256', 'scanner_configuration_sha256', 'ruleset_sha256', 'report_sha256']) if (!nullableHex(r[k])) errors.push(`${k}: SHA-256 hexadecimal o null`);
  if (!(r.scan_date === null || (typeof r.scan_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(r.scan_date)))) errors.push('scan_date: AAAA-MM-DD o null');
  for (const k of ['execution_successful', 'complete', 'egress_verified']) if (!nullableBool(r[k])) errors.push(`${k}: booleano o null`);
  for (const k of ['manual_review_status', 'license_review_status']) if (!REVIEW_STATES.includes(r[k])) errors.push(`${k}: ${REVIEW_STATES.join('|')}`);
  if (r.coverage !== null) {
    if (!isObj(r.coverage) || !Array.isArray(r.coverage.reviewed) || !Array.isArray(r.coverage.not_reviewed)
      || [...r.coverage.reviewed, ...r.coverage.not_reviewed].some((x) => typeof x !== 'string' || x.trim() === '')) errors.push('coverage: {reviewed[], not_reviewed[]} o null');
  }
  if (!(r.score === null || (isObj(r.score) && typeof r.score.value === 'number' && Number.isFinite(r.score.value) && r.score.source === 'SCANNER_REPORTED' && Object.keys(r.score).length === 2))) errors.push('score: null o {value, source: SCANNER_REPORTED} (informativo; no decide)');
  const findingOk = (f) => isObj(f) && typeof f.id === 'string' && f.id.trim() !== '' && SEVERITIES.includes(f.severity);
  if (!Array.isArray(r.active_findings) || !r.active_findings.every(findingOk)) errors.push('active_findings: lista de {id, severity}');
  if (!Array.isArray(r.suppressed_findings) || !r.suppressed_findings.every(findingOk)) errors.push('suppressed_findings: lista de {id, severity}');
  const exOk = (e) => isObj(e) && typeof e.finding_id === 'string' && e.finding_id.trim() !== '' && Array.isArray(e.evidence_ids) && e.evidence_ids.length > 0 && typeof e.reviewed_by === 'string' && e.reviewed_by.trim() !== '' && typeof e.scope === 'string' && e.scope.trim() !== '';
  if (!Array.isArray(r.exceptions) || !r.exceptions.every(exOk)) errors.push('exceptions: cada una exige finding_id, evidence_ids, reviewed_by y scope');
  if (errors.length) return { ok: false, errors };

  // Severidad máxima individual coherente con los hallazgos activos (no un score agregado).
  const max = r.active_findings.reduce((m, f) => (sev(f.severity) > sev(m) ? f.severity : m), null);
  const maxIdx = r.active_findings.length ? Math.max(...r.active_findings.map((f) => sev(f.severity))) : -1;
  if ((maxIdx === -1 && r.max_issue_severity !== null) || (maxIdx >= 0 && r.max_issue_severity !== SEVERITIES[maxIdx])) errors.push(`max_issue_severity: debe ser la mayor severidad individual de los hallazgos activos (${max ?? 'null'})`);
  // Supresiones: no se ocultan; cada una exige su excepción.
  for (const f of r.suppressed_findings) if (!r.exceptions.some((e) => e.finding_id === f.id)) errors.push(`supresión sin excepción «${f.id}»`);
  const dup = new Set(); for (const f of [...r.active_findings, ...r.suppressed_findings]) { if (dup.has(f.id)) errors.push(`hallazgo duplicado «${f.id}»`); dup.add(f.id); }
  // Completitud: un escaneo completo exige ejecución correcta y cobertura sin lo no revisado.
  if (r.complete === true) {
    if (r.execution_successful !== true) errors.push('complete exige execution_successful=true');
    if (r.coverage === null || r.coverage.not_reviewed.length > 0 || r.coverage.reviewed.length === 0) errors.push('complete exige cobertura declarada sin elementos no revisados');
    for (const k of ['provider', 'scanner_version', 'scanner_configuration_sha256', 'ruleset_sha256', 'report_sha256', 'scan_date', 'artifact_sha256']) if (r[k] === null) errors.push(`complete exige ${k}`);
  }
  if (r.execution_successful === false && r.complete === true) errors.push('un escaneo fallido no puede ser completo');
  return { ok: errors.length === 0, errors };
}

/** Veredicto honesto: nunca «SAFE». exit 0 no se modela como señal de seguridad. */
export function evaluateTrust(r) {
  const v = validateTrustRecord(r);
  if (!v.ok) throw new Error(`Registro inválido: ${v.errors.join('; ')}`);
  if (r.provider === null && r.execution_successful === null) return { verdict: 'NO_EVALUADO', publishable_as_complete: false, warnings: [] };
  if (r.execution_successful === false) return { verdict: 'ESCANEO_FALLIDO', publishable_as_complete: false, warnings: [] };
  // Avisos que el veredicto no debe ocultar: supresiones (con su severidad máxima) y aislamiento de red sin verificar.
  const warnings = [];
  if (r.suppressed_findings.length > 0) {
    const order = SEVERITIES;
    const max = r.suppressed_findings.map((f) => f.severity).sort((a, b) => order.indexOf(b) - order.indexOf(a))[0];
    warnings.push(`SUPRESIONES_PRESENTES:${r.suppressed_findings.length}:max=${max}`);
  }
  if (r.egress_verified !== true) warnings.push('AISLAMIENTO_DE_RED_NO_VERIFICADO');
  // Un escaneo incompleto no oculta lo que sí encontró: los hallazgos activos y su severidad máxima constan siempre.
  if (r.complete !== true && r.active_findings.length > 0) warnings.push(`HALLAZGOS_ACTIVOS_EN_ESCANEO_INCOMPLETO:${r.active_findings.length}:max=${r.max_issue_severity}`);
  if (r.complete !== true) return { verdict: 'INCOMPLETO', publishable_as_complete: false, warnings };
  if (r.active_findings.length > 0) return { verdict: 'CON_HALLAZGOS_ACTIVOS', publishable_as_complete: true, max_issue_severity: r.max_issue_severity, warnings };
  const caveat = 'No equivale a SAFE: solo describe lo cubierto por este escaneo.' + (r.suppressed_findings.length > 0 ? ' Hay hallazgos suprimidos con excepción: no se consideran ausentes.' : '');
  return { verdict: 'SIN_HALLAZGOS_EN_LA_COBERTURA_DECLARADA', publishable_as_complete: true, caveat, warnings };
}

/** Elementos de acreditación aún no cumplidos (los 8 de SkillSpector). */
export function missingAccreditation(r) {
  const m = [];
  if (!r.scanner_version) m.push('version_real');
  if (!r.scanner_configuration_sha256 || !r.ruleset_sha256) m.push('configuracion');
  if (r.coverage === null) m.push('cobertura');
  if (r.complete === null) m.push('completitud');
  if (r.complete !== true || (r.active_findings.length > 0 && r.max_issue_severity === null)) m.push('severidad_maxima_individual');
  if (r.execution_successful !== true) m.push('hallazgos_activos');
  if (r.execution_successful !== true || r.suppressed_findings.length > r.exceptions.length) m.push('excepciones');
  if (r.egress_verified === null) m.push('aislamiento_de_red');
  return [...new Set(m)].sort((a, b) => ACCREDITATION_ITEMS.indexOf(a) - ACCREDITATION_ITEMS.indexOf(b));
}

/** La aceptación de riesgo solo aplica al artefacto exacto aceptado; no se transfiere a contenido nuevo. */
export function acceptanceApplies(record, acceptance) {
  return !!(acceptance && HEX.test(acceptance.artifact_sha256 ?? '') && record?.artifact_sha256 === acceptance.artifact_sha256 && typeof acceptance.ref === 'string' && acceptance.ref === record.risk_acceptance_ref);
}

/** Registro por defecto para un catálogo de skills (T06): nada evaluado ni aceptado. */
export function buildDefaultTrustRegistry(catalog) {
  return catalog.map((e) => ({ evol_id: e.evol_id, record: emptyTrustRecord(e.skill_revision, e.skill_revision) }))
    .sort((a, b) => (a.evol_id < b.evol_id ? -1 : a.evol_id > b.evol_id ? 1 : 0));
}
