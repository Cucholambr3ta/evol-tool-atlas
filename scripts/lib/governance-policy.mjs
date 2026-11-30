/**
 * GOV-01 — Política determinista de gobernanza, ratificación y caducidad.
 *
 * Este módulo está deliberadamente separado de la política de procedencia
 * documental (`provenance-policy.mjs`): la procedencia decide qué menciones son
 * legítimas; este módulo decide si una excepción de gobernanza está vigente y
 * ratificada. No debilita el control de procedencia.
 *
 * Principios:
 *   - Fail-closed: cualquier registro incompleto, malformado o desconocido se
 *     rechaza; nunca se interpreta como aprobación.
 *   - La autorización NO se lee de un campo `estado` editable: exige una
 *     ratificación externa con evidencia GitHub y una revisión independiente.
 *   - La ratificación se vincula a un SHA concreto; si el SHA cambia, deja de
 *     ser válida (no hay aprobación de "cualquier versión futura").
 *   - La caducidad se evalúa contra una fecha controlada e inyectable.
 *   - No hay renovación automática.
 *
 * El término prohibido no aparece en este módulo.
 */
import fs from 'node:fs';
import path from 'node:path';

export const GOV_EXCEPTION_ID = 'GOV-01';
export const DEFAULT_EXPIRY = '2027-06-30';
export const GOVERNANCE_RECORD_PATH = 'scripts/governance-exceptions.json';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SHA_RE = /^[0-9a-f]{7,40}$/i;
// Evidencia de GitHub: PR, revisión o comentario del PR.
const GITHUB_PR_EVIDENCE_RE =
  /^https:\/\/github\.com\/[^/\s]+\/[^/\s]+\/pull\/\d+(?:[#/][\w./-]+)?$/;

/** Convierte `AAAA-MM-DD` en Date UTC, o `null` si es inválida. */
export function parseIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

/** Devuelve <0 si `a < b`, 0 si iguales, >0 si `a > b`; `null` si inválidas. */
export function compareIsoDates(a, b) {
  const left = parseIsoDate(a);
  const right = parseIsoDate(b);
  if (!left || !right) return null;
  return left.getTime() - right.getTime();
}

function decision(overrides) {
  return {
    allowed: false,
    code: 'UNKNOWN',
    reason: 'decisión no determinada',
    exceptionId: null,
    evaluationDate: null,
    expires: null,
    currentSha: null,
    ratified: false,
    expired: false,
    ...overrides,
  };
}

/**
 * Evalúa una excepción de gobernanza.
 *
 * @param {object} args
 * @param {object|null} args.exception Registro de la excepción (id + vence).
 * @param {string} args.evaluationDate Fecha de evaluación `AAAA-MM-DD`.
 * @param {string} args.currentSha SHA que se está evaluando.
 * @param {object|null} args.ratification Evidencia de ratificación externa.
 * @param {string[]} args.authorizedApprovers Logins autorizados a ratificar.
 * @param {boolean} [args.requireIndependentReview=true]
 * @param {string|null} [args.prAuthor=null] Autor del PR (no puede ser revisor).
 * @returns {object} Decisión con `allowed`, `code`, `reason`, etc.
 */
export function evaluateGovernanceException({
  exception = null,
  evaluationDate = null,
  currentSha = null,
  ratification = null,
  authorizedApprovers = [],
  requireIndependentReview = true,
  prAuthor = null,
} = {}) {
  const base = {
    exceptionId: exception && typeof exception === 'object' ? exception.id ?? null : null,
    evaluationDate: typeof evaluationDate === 'string' ? evaluationDate : null,
    expires: exception && typeof exception === 'object' ? exception.vence ?? null : null,
    currentSha: typeof currentSha === 'string' ? currentSha : null,
  };

  if (!exception || typeof exception !== 'object' || Array.isArray(exception)) {
    return decision({ ...base, code: 'MALFORMED_RECORD', reason: 'registro de excepción ausente o inválido' });
  }
  if (exception.id !== GOV_EXCEPTION_ID) {
    return decision({
      ...base,
      code: 'UNKNOWN_EXCEPTION',
      reason: `excepción no reconocida: ${String(exception.id)}`,
    });
  }
  if (exception.renovacion_automatica === true) {
    return decision({
      ...base,
      code: 'AUTOMATIC_RENEWAL_FORBIDDEN',
      reason: 'la excepción no puede renovarse automáticamente',
    });
  }

  const expiry = parseIsoDate(exception.vence);
  if (!expiry) {
    return decision({ ...base, code: 'MALFORMED_RECORD', reason: 'fecha de vencimiento ausente o inválida' });
  }
  const evalDate = parseIsoDate(evaluationDate);
  if (!evalDate) {
    return decision({ ...base, code: 'MALFORMED_EVALUATION_DATE', reason: 'fecha de evaluación ausente o inválida' });
  }
  if (typeof currentSha !== 'string' || !SHA_RE.test(currentSha)) {
    return decision({ ...base, code: 'MALFORMED_SHA', reason: 'SHA actual ausente o inválido' });
  }
  if (!Array.isArray(authorizedApprovers) || authorizedApprovers.length === 0) {
    return decision({ ...base, code: 'MISSING_APPROVERS', reason: 'no hay aprobadores autorizados' });
  }

  // Vigente hasta el final del día de vencimiento (inclusive).
  if (evalDate.getTime() > expiry.getTime()) {
    return decision({
      ...base,
      code: 'EXCEPTION_EXPIRED',
      reason: `excepción vencida el ${exception.vence}`,
      expired: true,
    });
  }

  if (!ratification || typeof ratification !== 'object' || Array.isArray(ratification)) {
    return decision({ ...base, code: 'NOT_RATIFIED', reason: 'no hay ratificación humana registrada' });
  }
  if (ratification.decision !== 'APPROVED') {
    return decision({ ...base, code: 'NOT_RATIFIED', reason: 'la decisión de ratificación no es APPROVED' });
  }
  if (typeof ratification.approver !== 'string' || !authorizedApprovers.includes(ratification.approver)) {
    return decision({
      ...base,
      code: 'UNAUTHORIZED_APPROVER',
      reason: `aprobador no autorizado: ${String(ratification.approver)}`,
    });
  }
  if (typeof ratification.sha !== 'string' || ratification.sha.toLowerCase() !== currentSha.toLowerCase()) {
    return decision({
      ...base,
      code: 'SHA_MISMATCH',
      reason: 'la ratificación no corresponde al SHA evaluado',
    });
  }
  const decidedAt = parseIsoDate(ratification.decidedAt);
  if (!decidedAt) {
    return decision({ ...base, code: 'MALFORMED_RATIFICATION', reason: 'fecha de ratificación ausente o inválida' });
  }
  if (decidedAt.getTime() > evalDate.getTime()) {
    return decision({ ...base, code: 'RATIFICATION_IN_FUTURE', reason: 'la ratificación es posterior a la fecha de evaluación' });
  }
  if (
    typeof ratification.evidenceUrl !== 'string' ||
    !GITHUB_PR_EVIDENCE_RE.test(ratification.evidenceUrl)
  ) {
    return decision({
      ...base,
      code: 'MISSING_EVIDENCE',
      reason: 'falta evidencia GitHub verificable de la ratificación',
    });
  }

  if (requireIndependentReview) {
    const review = ratification.independentReview;
    if (!review || typeof review !== 'object' || Array.isArray(review)) {
      return decision({ ...base, code: 'MISSING_INDEPENDENT_REVIEW', reason: 'falta la revisión independiente' });
    }
    if (review.state !== 'APPROVED') {
      return decision({ ...base, code: 'INDEPENDENT_REVIEW_NOT_APPROVED', reason: 'la revisión independiente no está aprobada' });
    }
    if (typeof review.reviewer !== 'string' || review.reviewer.length === 0) {
      return decision({ ...base, code: 'MALFORMED_INDEPENDENT_REVIEW', reason: 'revisor independiente ausente o inválido' });
    }
    if (prAuthor && review.reviewer === prAuthor) {
      return decision({ ...base, code: 'REVIEWER_NOT_INDEPENDENT', reason: 'el revisor es el autor del PR' });
    }
    if (review.reviewer === ratification.approver) {
      return decision({ ...base, code: 'REVIEWER_NOT_INDEPENDENT', reason: 'el revisor coincide con el aprobador' });
    }
    if (typeof review.sha !== 'string' || review.sha.toLowerCase() !== currentSha.toLowerCase()) {
      return decision({ ...base, code: 'REVIEW_SHA_MISMATCH', reason: 'la revisión no corresponde al SHA evaluado' });
    }
    const reviewedAt = parseIsoDate(review.submittedAt);
    if (!reviewedAt) {
      return decision({ ...base, code: 'MALFORMED_INDEPENDENT_REVIEW', reason: 'fecha de revisión ausente o inválida' });
    }
    if (reviewedAt.getTime() > evalDate.getTime()) {
      return decision({ ...base, code: 'REVIEW_IN_FUTURE', reason: 'la revisión es posterior a la fecha de evaluación' });
    }
  }

  return decision({
    ...base,
    allowed: true,
    code: 'RATIFIED_AND_VALID',
    reason: 'excepción ratificada, vigente y con revisión independiente',
    ratified: true,
    expired: false,
  });
}

/**
 * Carga el registro de excepciones de gobernanza y localiza una por ID.
 * No interpreta `estado` como autorización; solo devuelve el registro.
 */
export function loadExceptionRecord(root, id = GOV_EXCEPTION_ID) {
  const file = path.join(root, GOVERNANCE_RECORD_PATH);
  if (!fs.existsSync(file)) {
    return { ok: false, reason: `no existe ${GOVERNANCE_RECORD_PATH}` };
  }
  let data;
  try {
    data = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return { ok: false, reason: `${GOVERNANCE_RECORD_PATH} no es JSON válido` };
  }
  if (!data || !Array.isArray(data.excepciones)) {
    return { ok: false, reason: `${GOVERNANCE_RECORD_PATH} no contiene "excepciones"` };
  }
  const record = data.excepciones.find((entry) => entry && entry.id === id);
  if (!record) return { ok: false, reason: `excepción ${id} no encontrada` };
  return { ok: true, record };
}
