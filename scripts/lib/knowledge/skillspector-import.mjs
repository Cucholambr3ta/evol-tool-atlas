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
 * Identificador estable de un hallazgo. El `finding_id` del escáner es aleatorio en cada ejecución (uuid4), así que no sirve para
 * atar excepciones: cambia con cada reescaneo del mismo contenido. Se deriva de la regla, el fichero, la línea y la huella
 * `match_fingerprint` que da el propio escáner, que sí coinciden entre ejecuciones. Sin huella se conserva el id del escáner.
 */
export function stableFindingId(issue) {
  const fp = isObj(issue) && typeof issue.match_fingerprint === 'string' && /^[0-9a-f]{64}$/.test(issue.match_fingerprint) ? issue.match_fingerprint : null;
  if (!fp) return null;
  const loc = isObj(issue.location) ? issue.location : {};
  return `fp-${sha256Hex(`${issue.id}\0${loc.file ?? ''}\0${loc.start_line ?? ''}\0${fp}`).slice(0, 32)}`;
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
    return { id: stableFindingId(i) ?? i.finding_id, severity: i.severity };
  });
  if (new Set(active.map((f) => f.id)).size !== active.length) fail('identificadores de hallazgo repetidos (misma regla, fichero, línea y huella)');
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

/**
 * Aplica excepciones FIRMADAS a un registro: cada hallazgo aceptado pasa de «activo» a «suprimido» con su excepción
 * (finding_id, evidence_ids, reviewed_by, scope). No oculta nada: el hallazgo sigue constando como suprimido y el veredicto lo avisa.
 * Solo se aplica una entrada con `decision === 'ACEPTAR'` y `reviewed_by` rellenado; `RECHAZAR` deja el hallazgo activo; una entrada
 * incoherente (sin firma, artefacto distinto, hallazgo inexistente o ya suprimido) se rechaza con un error.
 * @param {import('./trust-registry.mjs').TrustRecord} record
 * @param {{ evol_id: string, artifact_sha256: string, finding_id: string, evidence_ids: string[], reviewed_by: string|null, decision: string|null, scope: string, classification_proposed?: string, reviewed_on?: string }[]} entries entradas de ESTA skill
 */
export function applySignedExceptions(record, entries) {
  const fail = (m) => { throw new Error(`Excepciones rechazadas: ${m}`); };
  const out = { ...record, active_findings: [...record.active_findings], suppressed_findings: [...record.suppressed_findings], exceptions: [...record.exceptions] };
  for (const e of entries) {
    if (!isObj(e) || typeof e.finding_id !== 'string') fail('entrada sin finding_id');
    if (e.decision === 'RECHAZAR') continue;
    if (e.decision !== 'ACEPTAR') fail(`«${e.finding_id}»: decisión ${JSON.stringify(e.decision)} (debe ser ACEPTAR o RECHAZAR)`);
    if (typeof e.reviewed_by !== 'string' || e.reviewed_by.trim() === '') fail(`«${e.finding_id}»: sin reviewed_by`);
    if (e.artifact_sha256 !== record.artifact_sha256) fail(`«${e.finding_id}»: el artefacto firmado no es el del registro`);
    if (!Array.isArray(e.evidence_ids) || e.evidence_ids.length === 0 || typeof e.scope !== 'string' || e.scope.trim() === '') fail(`«${e.finding_id}»: faltan evidencia o alcance`);
    const idx = out.active_findings.findIndex((f) => f.id === e.finding_id);
    if (idx < 0) fail(`«${e.finding_id}»: no es un hallazgo activo del registro`);
    const [f] = out.active_findings.splice(idx, 1);
    out.suppressed_findings.push(f);
    out.exceptions.push({ finding_id: e.finding_id, evidence_ids: e.evidence_ids, reviewed_by: e.reviewed_by, scope: e.scope, reviewed_on: e.reviewed_on ?? null, classification: e.classification_proposed ?? null });
  }
  out.max_issue_severity = out.active_findings.length ? SEVERITIES[Math.max(...out.active_findings.map((f) => SEVERITIES.indexOf(f.severity)))] : null;
  const v = validateTrustRecord(out);
  if (!v.ok) fail(`el registro resultante no cumple el contrato: ${v.errors.join('; ')}`);
  return out;
}

const REVIEW_KINDS = [['manual_review', 'manual_review_status'], ['license_review', 'license_review_status']];
const REVIEW_STATES_APPLICABLE = ['EN_REVISION', 'REVISADO'];

/**
 * Aplica revisiones FIRMADAS (humana y de licencia) a un registro. Solo cambia `manual_review_status` y `license_review_status`.
 *  - `NO_REVISADO` no cambia nada (la plantilla sin firmar es inofensiva).
 *  - `EN_REVISION` y `REVISADO` exigen `reviewed_by` y `reviewed_on` (AAAA-MM-DD); `REVISADO` exige además `notes` (qué se comprobó).
 *  - Una revisión vale solo para el contenido exacto: si el `artifact_sha256` no es el del registro (la skill cambió y se volvió a
 *    escanear) NO se aplica y el estado queda como estaba; se devuelve en `stale` para que el importador lo avise.
 *  - Una entrada mal formada (estado desconocido, sin firma, sin fecha) se rechaza con un error.
 * @param {import('./trust-registry.mjs').TrustRecord} record
 * @param {{ evol_id: string, artifact_sha256: string, manual_review?: unknown, license_review?: unknown }} review entrada de ESTA skill
 * @returns {{ record: import('./trust-registry.mjs').TrustRecord, stale: string[] }}
 */
export function applySignedReviews(record, review) {
  const fail = (m) => { throw new Error(`Revisión rechazada: ${m}`); };
  if (!isObj(review) || typeof review.evol_id !== 'string') fail('entrada sin evol_id');
  const out = { ...record };
  const stale = [];
  for (const [kind, field] of REVIEW_KINDS) {
    const r = review[kind];
    if (r === undefined || r === null) continue;
    if (!isObj(r) || typeof r.status !== 'string') fail(`«${review.evol_id}.${kind}»: falta status`);
    if (r.status === 'NO_REVISADO') continue;
    if (!REVIEW_STATES_APPLICABLE.includes(r.status)) fail(`«${review.evol_id}.${kind}»: estado ${JSON.stringify(r.status)} (NO_REVISADO, EN_REVISION o REVISADO)`);
    if (typeof r.reviewed_by !== 'string' || r.reviewed_by.trim() === '') fail(`«${review.evol_id}.${kind}»: sin reviewed_by`);
    if (typeof r.reviewed_on !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.reviewed_on)) fail(`«${review.evol_id}.${kind}»: reviewed_on debe ser AAAA-MM-DD`);
    if (r.status === 'REVISADO' && (typeof r.notes !== 'string' || r.notes.trim() === '')) fail(`«${review.evol_id}.${kind}»: una revisión REVISADO exige notes (qué se comprobó)`);
    if (review.artifact_sha256 !== record.artifact_sha256) { stale.push(kind); continue; }
    out[field] = r.status;
  }
  const v = validateTrustRecord(out);
  if (!v.ok) fail(`el registro resultante no cumple el contrato: ${v.errors.join('; ')}`);
  return { record: out, stale };
}
