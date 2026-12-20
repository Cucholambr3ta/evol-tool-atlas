/**
 * EVOL Tool Atlas — D018-T05 · Importador de informes de SkillSpector al registro de confianza.
 *
 * Función pura: convierte el JSON de `skillspector scan --no-llm --format json` en un registro K-TRUST.
 * No ejecuta SkillSpector, no usa red y no lee ficheros. Reglas (K-TRUST):
 *  - el veredicto nunca es «SAFE»: la `recommendation` del escáner NO se copia;
 *  - la `score` del escáner es informativa (`SCANNER_REPORTED`) y nunca decide;
 *  - la severidad máxima sale de los hallazgos activos y debe coincidir con la que informa el escáner;
 *  - cobertura: cada fichero con un límite real de análisis (no una simple referencia externa ausente) va a `not_reviewed`;
 *  - un informe incoherente o con una severidad desconocida se rechaza: nunca se oculta ni se degrada en silencio.
 */
import * as crypto from 'node:crypto';
import { SEVERITIES, validateTrustRecord } from './trust-registry.mjs';

export const PROVIDER_ID = 'NVIDIA SkillSpector';
/** Código de razón que NO indica un límite de análisis: la referencia apunta a algo ajeno al artefacto (URL o fichero no incluido). */
const REFERENCE_ONLY_REASONS = new Set(['reference_missing']);
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const HEX = /^[0-9a-f]{64}$/;

export const sha256Hex = (data) => crypto.createHash('sha256').update(data).digest('hex');

/** SHA-256 canónico de la invocación (versión + argumentos); no es el hash de un fichero de configuración. */
export function invocationSha256(version, args) {
  return sha256Hex(JSON.stringify({ tool: 'skillspector', version, args, env: 'sin-variables-de-entorno' }));
}

/**
 * @param {unknown} report JSON de SkillSpector
 * @param {{ artifactSha256: string, artifactRevision: string, reportSha256: string, scannerConfigurationSha256: string, rulesetSha256: string, scanDate: string }} ctx
 */
export function recordFromSkillspectorReport(report, ctx) {
  const fail = (m) => { throw new Error(`Informe de SkillSpector rechazado: ${m}`); };
  if (!isObj(report)) fail('no es un objeto');
  for (const k of ['artifactSha256', 'reportSha256', 'scannerConfigurationSha256', 'rulesetSha256']) if (!HEX.test(ctx?.[k] ?? '')) fail(`contexto: ${k} debe ser SHA-256`);
  if (typeof ctx.artifactRevision !== 'string' || ctx.artifactRevision === '') fail('contexto: artifactRevision');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ctx.scanDate ?? '')) fail('contexto: scanDate AAAA-MM-DD');
  const meta = report.metadata; const ac = report.analysis_completeness; const ra = report.risk_assessment;
  if (!isObj(meta) || typeof meta.skillspector_version !== 'string' || meta.skillspector_version === '') fail('falta metadata.skillspector_version');
  if (meta.llm_requested !== false) fail('el análisis debe haberse hecho sin LLM (llm_requested=false)');
  if (!isObj(ac) || typeof ac.is_complete !== 'boolean' || !Array.isArray(ac.ledger_exceptions)) fail('falta analysis_completeness');
  if (typeof report.execution_successful !== 'boolean') fail('falta execution_successful');
  if (!isObj(ra) || typeof ra.score !== 'number' || !Number.isFinite(ra.score)) fail('falta risk_assessment.score');
  if (!Array.isArray(report.components) || !Array.isArray(report.issues)) fail('faltan components o issues');

  const active = report.issues.map((i) => {
    if (!isObj(i) || typeof i.finding_id !== 'string' || i.finding_id === '' || !SEVERITIES.includes(i.severity)) fail(`hallazgo inválido o con severidad desconocida (${isObj(i) ? i.severity : typeof i})`);
    return { id: i.finding_id, severity: i.severity };
  });
  const max = active.length ? SEVERITIES[Math.max(...active.map((f) => SEVERITIES.indexOf(f.severity)))] : null;
  const reported = ra.max_issue_severity;
  if ((max === null && reported !== 'NONE') || (max !== null && reported !== max)) fail(`severidad máxima del escáner (${reported}) distinta de la de sus hallazgos (${max ?? 'ninguno'})`);
  if ((report.suppressed_count ?? 0) !== 0) fail('el informe trae supresiones: no se importan sin su excepción revisada');

  const compPaths = report.components.map((c) => c?.path).filter((p) => typeof p === 'string' && p !== '');
  const limited = new Map();
  for (const e of ac.ledger_exceptions) {
    if (!isObj(e) || REFERENCE_ONLY_REASONS.has(e.reason_code) || e.outcome === 'analyzed') continue;
    if (typeof e.path !== 'string' || e.path === '') fail('excepción del registro de análisis sin ruta');
    limited.set(e.path, [...(limited.get(e.path) ?? []), e.reason_code]);
  }
  const notReviewed = [...limited.entries()].map(([p, r]) => `${p} (${[...new Set(r)].sort().join(', ')})`).sort();
  const reviewed = compPaths.filter((p) => !limited.has(p)).sort();
  if (!ac.is_complete && notReviewed.length === 0 && ac.partially_inspected_files + ac.entirely_uninspected_files > 0) notReviewed.push('(el escáner informa ficheros sin inspeccionar por completo)');
  const complete = report.execution_successful === true && ac.is_complete === true && notReviewed.length === 0;

  const record = {
    artifact_revision: ctx.artifactRevision, artifact_sha256: ctx.artifactSha256, provider: PROVIDER_ID,
    scanner_version: meta.skillspector_version, scanner_configuration_sha256: ctx.scannerConfigurationSha256,
    ruleset_sha256: ctx.rulesetSha256, scan_date: ctx.scanDate,
    coverage: { reviewed, not_reviewed: notReviewed },
    execution_successful: report.execution_successful, complete,
    score: { value: ra.score, source: 'SCANNER_REPORTED' },
    max_issue_severity: max, active_findings: active, suppressed_findings: [], exceptions: [],
    report_sha256: ctx.reportSha256, egress_verified: null,
    manual_review_status: 'NO_REVISADO', license_review_status: 'NO_REVISADO', risk_acceptance_ref: null,
  };
  const v = validateTrustRecord(record);
  if (!v.ok) fail(`el registro resultante no cumple el contrato: ${v.errors.join('; ')}`);
  return record;
}

/** SHA-256 de un directorio: líneas «ruta-relativa\0sha256» ordenadas. `files` = [{ path, sha256 }] con rutas POSIX. */
export function directoryDigest(files) {
  const lines = files.map((f) => `${f.path}\0${f.sha256}`).sort();
  return sha256Hex(`${lines.join('\n')}\n`);
}
