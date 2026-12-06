/**
 * GOV-01 — Política determinista de gobernanza, ratificación y caducidad.
 *
 * Este módulo está deliberadamente separado de la política de procedencia
 * documental (`provenance-policy.mjs`): la procedencia decide qué menciones son
 * legítimas; este módulo decide si una excepción de gobernanza está vigente y
 * ratificada. No debilita el control de procedencia.
 *
 * Principios:
 *   - Fail-closed: cualquier registro incompleto, malformado, desconocido o
 *     contradictorio se rechaza; nunca se interpreta como aprobación.
 *   - La autorización NO se lee de un campo `estado` editable ni de un JSON
 *     local: exige una decisión estructurada publicada en GitHub por una
 *     identidad autorizada y una revisión independiente con permisos
 *     verificados.
 *   - La decisión se vincula al SHA completo del HEAD real del PR, al hash del
 *     alcance y al vencimiento fijado por la política.
 *   - La caducidad se evalúa contra una fecha externa e inyectable solo en el
 *     núcleo puro; el CLI productivo usa la cabecera `Date` de GitHub.
 *   - No hay renovación automática ni ampliación por flags.
 *
 * El término prohibido de la excepción documental no aparece en este módulo.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

export const GOV_EXCEPTION_ID = 'GOV-01';
export const DEFAULT_EXPIRY = '2027-06-30';
export const GOVERNANCE_RECORD_PATH = 'scripts/governance-exceptions.json';
export const GOVERNANCE_POLICY_PATH = 'scripts/governance-policy.json';
export const TRUSTED_TIME_SOURCE = 'github-api-date-header';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const FULL_SHA_RE = /^[0-9a-f]{40}$/;
const SCOPE_HASH_RE = /^[0-9a-f]{64}$/;
const DECISION_LINE_RE = /^([A-Z]+):[ \t]*(.*)$/;
const FENCE_RE = /^\s*(?:```|~~~)/;
const BLOCKQUOTE_RE = /^\s*>/;
const HTML_COMMENT_RE = /<!--/;
const DECISION_FIELD_RE = /\bDECISION[ \t]*:/;

export const REQUIRED_DECISION_FIELDS = ['DECISION', 'SHA', 'ALCANCE', 'VENCE'];

// Revocaciones o decisiones negativas que invalidan una aprobación anterior.
const REVOCATION_RE =
  /\b(REVOC\w*|RECHAZ\w*|NO\s+APRUEB\w*|NO\s+APROBAD\w*|SOLICIT\w*\s+CAMBIOS)\b/i;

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

/**
 * Serialización canónica de un valor JSON: claves ordenadas, sin espacios
 * incidentales. Permite que el hash del alcance sea estable entre ejecuciones.
 */
export function canonicalize(value) {
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalize(item)).join(',')}]`;
  }
  if (value !== null && typeof value === 'object') {
    const keys = Object.keys(value).sort();
    return `{${keys
      .map((key) => `${JSON.stringify(key)}:${canonicalize(value[key])}`)
      .join(',')}}`;
  }
  const serialized = JSON.stringify(value);
  return serialized === undefined ? 'null' : serialized;
}

/** SHA-256 del alcance declarado en la excepción. */
export function computeScopeSha256(scope) {
  return createHash('sha256').update(canonicalize(scope), 'utf8').digest('hex');
}

function timestampOf(entry) {
  const parsed = Date.parse(String(entry?.created_at ?? entry?.submitted_at ?? ''));
  return Number.isNaN(parsed) ? 0 : parsed;
}

function compareComments(a, b) {
  const delta = timestampOf(a) - timestampOf(b);
  if (delta !== 0) return delta;
  return Number(a?.id ?? 0) - Number(b?.id ?? 0);
}

function compareReviews(a, b) {
  const delta = timestampOf(a) - timestampOf(b);
  if (delta !== 0) return delta;
  return Number(a?.id ?? 0) - Number(b?.id ?? 0);
}

/**
 * Interpreta un comentario de decisión con protocolo estructurado y exacto.
 *
 * Forma válida (sin texto adicional):
 *   GOV-01
 *   DECISION: APROBAR
 *   SHA: <40 hex>
 *   ALCANCE: <64 hex>
 *   VENCE: 2027-06-30
 *
 * Cualquier cita, bloque de código, comentario HTML, campo duplicado, texto
 * incidental o valor distinto de `APROBAR` se rechaza.
 */
export function parseDecisionComment(body) {
  if (typeof body !== 'string' || body.trim() === '') {
    return { ok: false, code: 'EMPTY_DECISION', reason: 'comentario de decisión vacío' };
  }
  const lines = body.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (lines.some((line) => BLOCKQUOTE_RE.test(line) || HTML_COMMENT_RE.test(line))) {
    return {
      ok: false,
      code: 'DECISION_IN_UNTRUSTED_CONTEXT',
      reason: 'la decisión aparece en una cita o comentario HTML',
    };
  }
  if (lines.some((line) => FENCE_RE.test(line))) {
    return {
      ok: false,
      code: 'DECISION_IN_UNTRUSTED_CONTEXT',
      reason: 'la decisión aparece dentro de un bloque de código',
    };
  }
  if (lines[0] !== GOV_EXCEPTION_ID) {
    return {
      ok: false,
      code: 'MISSING_MARKER',
      reason: 'la primera línea debe ser exactamente GOV-01',
    };
  }

  const fields = {};
  for (const line of lines.slice(1)) {
    const match = line.match(DECISION_LINE_RE);
    if (!match) {
      return {
        ok: false,
        code: 'MALFORMED_DECISION',
        reason: `línea no reconocida en la decisión: ${line}`,
      };
    }
    const [, name, rawValue] = match;
    if (!REQUIRED_DECISION_FIELDS.includes(name)) {
      return {
        ok: false,
        code: 'MALFORMED_DECISION',
        reason: `campo no reconocido en la decisión: ${name}`,
      };
    }
    if (Object.prototype.hasOwnProperty.call(fields, name)) {
      return {
        ok: false,
        code: 'DUPLICATE_DECISION_FIELD',
        reason: `campo duplicado en la decisión: ${name}`,
      };
    }
    fields[name] = rawValue.trim();
  }

  for (const name of REQUIRED_DECISION_FIELDS) {
    if (!fields[name]) {
      return {
        ok: false,
        code: 'MALFORMED_DECISION',
        reason: `campo ausente en la decisión: ${name}`,
      };
    }
  }
  if (fields.DECISION !== 'APROBAR') {
    return {
      ok: false,
      code: 'DECISION_NOT_APPROVAL',
      reason: `la decisión no es APROBAR: ${fields.DECISION}`,
    };
  }
  if (!FULL_SHA_RE.test(fields.SHA)) {
    return {
      ok: false,
      code: 'MALFORMED_SHA',
      reason: 'el SHA de la decisión debe ser completo (40 hex)',
    };
  }
  if (!SCOPE_HASH_RE.test(fields.ALCANCE)) {
    return {
      ok: false,
      code: 'MALFORMED_SCOPE',
      reason: 'el alcance de la decisión debe ser un SHA-256 (64 hex)',
    };
  }
  if (!parseIsoDate(fields.VENCE)) {
    return {
      ok: false,
      code: 'MALFORMED_EXPIRY',
      reason: 'el vencimiento de la decisión no es una fecha válida',
    };
  }

  return {
    ok: true,
    decision: fields.DECISION,
    sha: fields.SHA,
    scope: fields.ALCANCE,
    expires: fields.VENCE,
  };
}

/**
 * Localiza la decisión de ratificación vigente y rechaza ambigüedades.
 *
 * Solo cuentan comentarios de identidades autorizadas. Un comentario de un
 * tercero o de un bot que imite la sintaxis del propietario es **datos no
 * confiables**: se ignora, no se interpreta como aprobación, revocación ni
 * bloqueo. Esto evita que cualquier cuenta pública pueda denegar la
 * ratificación (R3-03). Una decisión malformada del propio aprobador sí
 * bloquea, porque expresa su intención y debe resolverse explícitamente.
 */
export function selectRatification({
  comments = [],
  authorizedApprovers = [],
  currentSha = null,
  scopeSha256 = null,
  expiry = null,
} = {}) {
  const ordered = [...comments].sort(compareComments);
  const events = [];

  // R5-03: la ratificación es una máquina de estados cronológica. Cada decisión
  // pertenece a un SHA/alcance/vencimiento concreto; una decisión de un SHA
  // anterior es histórica y no puede bloquear una aprobación nueva del SHA
  // vigente. Una aprobación histórica tampoco autoriza por sí sola.
  for (const comment of ordered) {
    const body = typeof comment?.body === 'string' ? comment.body : '';
    const hasDecision = DECISION_FIELD_RE.test(body);
    const hasRevocation = REVOCATION_RE.test(body);
    if (!hasDecision && !hasRevocation) continue;

    const login = comment?.user?.login;
    const isBot = comment?.user?.type === 'Bot';
    if (isBot || !authorizedApprovers.includes(login)) {
      // Identidad no autorizada: se ignora por completo. No puede aprobar,
      // revocar ni bloquear una decisión legítima.
      continue;
    }

    if (hasDecision) {
      const parsed = parseDecisionComment(body);
      events.push(parsed.ok
        ? { kind: 'decision', parsed, comment }
        : { kind: 'malformed', parsed, comment });
      continue;
    }
    events.push({ kind: 'revocation', comment });
  }

  const matching = events.filter(
    (event) => event.kind === 'decision' && event.parsed.sha === currentSha,
  );
  const anyDecision = events.some((event) => event.kind === 'decision');
  const latestMatching = matching[matching.length - 1] ?? null;

  // Una decisión malformada del aprobador expresa intención y debe resolverse,
  // pero solo bloquea si es la última expresión de intención relevante. Un
  // error histórico no inutiliza para siempre una aprobación posterior.
  const latestEvent = events[events.length - 1] ?? null;
  if (latestEvent?.kind === 'malformed') {
    return latestEvent.parsed;
  }

  if (!latestMatching) {
    if (anyDecision) {
      return {
        ok: false,
        code: 'SHA_MISMATCH',
        reason: 'la decisión vigente no corresponde al SHA completo del HEAD del PR',
      };
    }
    if (events.some((event) => event.kind === 'revocation')) {
      return {
        ok: false,
        code: 'REVOKED',
        reason: 'existe una revocación o rechazo sin una aprobación estructurada posterior',
      };
    }
    return {
      ok: false,
      code: 'NOT_RATIFIED',
      reason: 'no existe una decisión estructurada de ratificación en el PR',
    };
  }

  // Solo son contradictorias las decisiones que compiten por el mismo SHA. Las
  // de otros SHAs son versiones históricas y no participan en esta comparación.
  const first = matching[0].parsed;
  const contradictory = matching.some(
    (event) =>
      event.parsed.scope !== first.scope ||
      event.parsed.expires !== first.expires ||
      event.parsed.decision !== first.decision,
  );
  if (contradictory) {
    return {
      ok: false,
      code: 'CONTRADICTORY_DECISIONS',
      reason: 'existen decisiones de ratificación contradictorias para el SHA vigente',
    };
  }

  if (latestMatching.parsed.scope !== scopeSha256) {
    return {
      ok: false,
      code: 'SCOPE_MISMATCH',
      reason: 'la decisión no corresponde al hash del alcance vigente',
    };
  }
  if (latestMatching.parsed.expires !== expiry) {
    return {
      ok: false,
      code: 'EXPIRY_MISMATCH',
      reason: 'la decisión no corresponde al vencimiento fijado por la política',
    };
  }

  const revokedAfter = events.some(
    (event) =>
      event.kind === 'revocation' &&
      compareComments(event.comment, latestMatching.comment) > 0,
  );
  if (revokedAfter) {
    return {
      ok: false,
      code: 'REVOKED',
      reason: 'existe una revocación posterior a la aprobación vigente',
    };
  }

  const malformedAfter = events.find(
    (event) =>
      event.kind === 'malformed' &&
      compareComments(event.comment, latestMatching.comment) > 0,
  );
  if (malformedAfter) {
    return malformedAfter.parsed;
  }

  return {
    ok: true,
    decision: latestMatching.parsed.decision,
    sha: latestMatching.parsed.sha,
    scope: latestMatching.parsed.scope,
    expires: latestMatching.parsed.expires,
    approver: latestMatching.comment.user.login,
    comment: latestMatching.comment,
  };
}

/**
 * Calcula la revisión vigente por revisor y exige una aprobación independiente
 * con permisos reales sobre el HEAD actual. Una solicitud de cambios vigente,
 * una aprobación obsoleta o un permiso insuficiente bloquean.
 */
export function selectIndependentReview({
  reviews = [],
  collaboratorPermissions = {},
  prAuthor = null,
  approver = null,
  currentSha = null,
  allowedPermissions = [],
} = {}) {
  const latestByUser = new Map();

  for (const review of reviews) {
    if (!review || typeof review !== 'object') {
      return { ok: false, code: 'MALFORMED_REVIEW', reason: 'revisión malformada en la API' };
    }
    const login = review?.user?.login;
    if (!login) {
      if (review.state === 'APPROVED' || review.state === 'CHANGES_REQUESTED') {
        return {
          ok: false,
          code: 'MALFORMED_REVIEW',
          reason: 'revisión sin identidad verificable',
        };
      }
      continue;
    }
    if (review.state === 'COMMENTED' || review.state === 'PENDING') continue;

    const previous = latestByUser.get(login);
    if (!previous || compareReviews(review, previous) > 0) {
      latestByUser.set(login, review);
    }
  }

  const latest = [...latestByUser.values()];

  // Una solicitud de cambios solo bloquea si su autor tiene permiso verificado
  // (`admin`/`write`). Una revisión de un tercero o de un bot se ignora: en un
  // repositorio público cualquiera puede pedir cambios y no debe poder denegar
  // la gobernanza (R3-03). Si el permiso no se pudo determinar, se falla cerrado
  // y se bloquea, para no convertir un error de API en una vía de elusión.
  const pendingChanges = latest.find((review) => {
    if (review.state !== 'CHANGES_REQUESTED') return false;
    if (review.user.type === 'Bot') return false;
    if (review.user.login === prAuthor) return false;
    const permission = collaboratorPermissions[review.user.login];
    if (permission === undefined || permission === null) return true;
    return allowedPermissions.includes(permission);
  });
  if (pendingChanges) {
    return {
      ok: false,
      code: 'PENDING_CHANGES_REQUESTED',
      reason: `solicitud de cambios vigente de ${pendingChanges.user.login}`,
    };
  }

  const approved = latest.filter((review) => review.state === 'APPROVED');
  if (approved.length === 0) {
    const dismissed = latest.find((review) => review.state === 'DISMISSED');
    if (dismissed) {
      return {
        ok: false,
        code: 'REVIEW_DISMISSED',
        reason: `la revisión de ${dismissed.user.login} fue descartada`,
      };
    }
    return {
      ok: false,
      code: 'MISSING_INDEPENDENT_REVIEW',
      reason: 'no existe una revisión APPROVED vigente',
    };
  }

  const failures = [];
  for (const review of approved) {
    const login = review.user.login;
    if (review.user.type === 'Bot') {
      failures.push('bot');
      continue;
    }
    if (login === prAuthor) {
      failures.push('author');
      continue;
    }
    if (login === approver) {
      failures.push('approver');
      continue;
    }
    if (review.commit_id !== currentSha) {
      failures.push('sha');
      continue;
    }
    const permission = collaboratorPermissions[login];
    if (!permission || !allowedPermissions.includes(permission)) {
      failures.push('permission');
      continue;
    }
    return { ok: true, reviewer: login, review };
  }

  if (failures.includes('author') || failures.includes('approver')) {
    return {
      ok: false,
      code: 'REVIEWER_NOT_INDEPENDENT',
      reason: 'el revisor coincide con el autor del PR o con el aprobador',
    };
  }
  if (failures.includes('sha')) {
    return {
      ok: false,
      code: 'REVIEW_SHA_MISMATCH',
      reason: 'la aprobación no corresponde al SHA completo del HEAD del PR',
    };
  }
  if (failures.includes('permission')) {
    return {
      ok: false,
      code: 'REVIEWER_PERMISSION_INSUFFICIENT',
      reason: 'el revisor no tiene permiso write/admin verificado en GitHub',
    };
  }
  return {
    ok: false,
    code: 'MISSING_INDEPENDENT_REVIEW',
    reason: 'no existe una revisión independiente válida',
  };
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
    scopeSha256: null,
    approver: null,
    reviewer: null,
    ratified: false,
    expired: false,
    mode: 'CORE',
    trustedTimeSource: null,
    ...overrides,
  };
}

function validatePolicy(policy) {
  if (!policy || typeof policy !== 'object' || Array.isArray(policy)) {
    return 'configuración de política ausente o inválida';
  }
  const repository = policy.repository;
  if (
    !repository ||
    typeof repository !== 'object' ||
    typeof repository.owner !== 'string' ||
    typeof repository.name !== 'string' ||
    !repository.owner ||
    !repository.name
  ) {
    return 'la política no fija owner/name del repositorio';
  }
  if (!Number.isInteger(policy.pullRequest) || policy.pullRequest <= 0) {
    return 'la política no fija un número de PR válido';
  }
  if (typeof policy.baseRef !== 'string' || policy.baseRef === '') {
    return 'la política no fija la rama base';
  }
  if (policy.expiry !== DEFAULT_EXPIRY) {
    return `la política debe fijar el vencimiento ${DEFAULT_EXPIRY}`;
  }
  if (
    !Array.isArray(policy.authorizedApprovers) ||
    policy.authorizedApprovers.length === 0 ||
    policy.authorizedApprovers.some((login) => typeof login !== 'string' || !login)
  ) {
    return 'la política no fija aprobadores autorizados';
  }
  if (
    !Array.isArray(policy.reviewPermissions) ||
    policy.reviewPermissions.length === 0 ||
    policy.reviewPermissions.some((permission) => typeof permission !== 'string')
  ) {
    return 'la política no fija permisos de revisión';
  }
  if (!SCOPE_HASH_RE.test(String(policy.scopeSha256 ?? ''))) {
    return 'la política no fija el hash del alcance';
  }
  const protocol = policy.decisionProtocol;
  if (
    !protocol ||
    protocol.marker !== GOV_EXCEPTION_ID ||
    protocol.approval !== 'APROBAR' ||
    !Array.isArray(protocol.fields) ||
    REQUIRED_DECISION_FIELDS.some((field) => !protocol.fields.includes(field))
  ) {
    return 'la política no fija el protocolo de decisión estructurado';
  }
  return null;
}

/**
 * Evalúa una excepción de gobernanza contra evidencia cruda de GitHub.
 *
 * El núcleo es puro: no hace llamadas de red ni lee archivos. El CLI productivo
 * construye `pullRequest`, `comments`, `reviews` y `collaboratorPermissions`
 * exclusivamente desde la API de GitHub.
 */
export function evaluateGovernanceException({
  exception = null,
  policy = null,
  evaluationDate = null,
  currentSha = null,
  expectedSha = null,
  pullRequest = null,
  comments = [],
  reviews = [],
  collaboratorPermissions = {},
  paginationComplete = { comments: false, reviews: false },
  mode = 'CORE',
  trustedTimeSource = null,
} = {}) {
  const base = {
    exceptionId:
      exception && typeof exception === 'object' ? (exception.id ?? null) : null,
    evaluationDate: typeof evaluationDate === 'string' ? evaluationDate : null,
    expires:
      exception && typeof exception === 'object' ? (exception.vence ?? null) : null,
    currentSha: typeof currentSha === 'string' ? currentSha : null,
    mode,
    trustedTimeSource,
  };
  const block = (code, reason, extra = {}) =>
    decision({ ...base, allowed: false, code, reason, ...extra });

  if (!exception || typeof exception !== 'object' || Array.isArray(exception)) {
    return block('MALFORMED_RECORD', 'registro de excepción ausente o inválido');
  }
  if (exception.id !== GOV_EXCEPTION_ID) {
    return block(
      'UNKNOWN_EXCEPTION',
      `excepción no reconocida: ${String(exception.id)}`,
    );
  }
  if (exception.renovacion_automatica === true) {
    return block(
      'AUTOMATIC_RENEWAL_FORBIDDEN',
      'la excepción no puede renovarse automáticamente',
    );
  }
  if (exception.ratificacion !== null && exception.ratificacion !== undefined) {
    return block(
      'RECORD_CONTAINS_AUTHORIZATION',
      'el registro de la excepción no puede almacenar una ratificación',
    );
  }
  if (!exception.alcance || typeof exception.alcance !== 'object') {
    return block('MALFORMED_RECORD', 'la excepción no declara un alcance');
  }
  if (!parseIsoDate(exception.vence)) {
    return block('MALFORMED_RECORD', 'fecha de vencimiento ausente o inválida');
  }

  const policyProblem = validatePolicy(policy);
  if (policyProblem) return block('MALFORMED_POLICY', policyProblem);

  if (exception.vence !== DEFAULT_EXPIRY) {
    return block(
      'EXPIRY_POLICY_MISMATCH',
      `el registro debe vencer en ${DEFAULT_EXPIRY}`,
    );
  }

  const scopeSha256 = computeScopeSha256(exception.alcance);
  if (policy.scopeSha256 !== scopeSha256) {
    return block(
      'SCOPE_MISMATCH',
      'el hash del alcance de la política no coincide con el registro',
      { scopeSha256 },
    );
  }

  const evalDate = parseIsoDate(evaluationDate);
  if (!evalDate) {
    return block('MALFORMED_EVALUATION_DATE', 'fecha de evaluación ausente o inválida');
  }
  if (mode === 'PRODUCTION_GITHUB' && trustedTimeSource !== TRUSTED_TIME_SOURCE) {
    return block(
      'UNTRUSTED_TIME_SOURCE',
      'la evaluación productiva exige la cabecera Date de GitHub',
    );
  }
  if (typeof currentSha !== 'string' || !FULL_SHA_RE.test(currentSha)) {
    return block('MALFORMED_SHA', 'el SHA evaluado debe ser completo (40 hex)');
  }
  if (expectedSha && expectedSha !== currentSha) {
    return block(
      'SHA_MISMATCH',
      'el SHA esperado por el evento no coincide con el HEAD del PR',
    );
  }

  const expiry = parseIsoDate(exception.vence);
  // Vigente hasta el final del día de vencimiento (inclusive).
  if (expiry && evalDate.getTime() > expiry.getTime()) {
    return block('EXCEPTION_EXPIRED', `excepción vencida el ${exception.vence}`, {
      expired: true,
      scopeSha256,
    });
  }

  if (!pullRequest || typeof pullRequest !== 'object') {
    return block('MALFORMED_PULL_REQUEST', 'no se pudo verificar el PR real');
  }
  const expectedRepo = `${policy.repository.owner}/${policy.repository.name}`;
  if (pullRequest.number !== policy.pullRequest) {
    return block('WRONG_PULL_REQUEST', 'el PR evaluado no es el fijado por la política');
  }
  if (
    exception.pull_request !== undefined &&
    exception.pull_request !== policy.pullRequest
  ) {
    return block('CONFIG_MISMATCH', 'el PR de la excepción no coincide con la política');
  }
  if (pullRequest.state !== 'open') {
    return block('PULL_REQUEST_NOT_OPEN', 'el PR no está abierto');
  }
  if (pullRequest.baseRef !== policy.baseRef) {
    return block('WRONG_BASE', `la base del PR no es ${policy.baseRef}`);
  }
  if (pullRequest.baseRepo !== expectedRepo) {
    return block('WRONG_REPOSITORY', 'el repositorio base no es el autorizado');
  }
  if (pullRequest.headRepo !== expectedRepo) {
    return block('FOREIGN_HEAD_REPOSITORY', 'el HEAD del PR no pertenece al repositorio autorizado');
  }
  if (pullRequest.headSha !== currentSha) {
    return block('HEAD_SHA_MISMATCH', 'el SHA evaluado no es el HEAD real del PR');
  }
  if (typeof pullRequest.author !== 'string' || pullRequest.author === '') {
    return block('MALFORMED_PULL_REQUEST', 'el PR no declara un autor verificable');
  }
  // `reviewDecision` es un agregado de GitHub que no puede atribuirse a una
  // identidad con permiso verificado. No se usa como fuente de bloqueo: la
  // solicitud de cambios solo cuenta si `selectIndependentReview` verifica el
  // permiso del revisor (R3-03). Así un tercero no puede denegar la ratificación.
  if (
    !paginationComplete ||
    paginationComplete.comments !== true ||
    paginationComplete.reviews !== true
  ) {
    return block(
      'INCOMPLETE_PAGINATION',
      'la evidencia de comentarios o revisiones no está paginada por completo',
    );
  }

  const ratification = selectRatification({
    comments,
    authorizedApprovers: policy.authorizedApprovers,
    currentSha,
    scopeSha256,
    expiry: exception.vence,
  });
  if (!ratification.ok) {
    return block(ratification.code, ratification.reason, { scopeSha256 });
  }

  const review = selectIndependentReview({
    reviews,
    collaboratorPermissions,
    prAuthor: pullRequest.author,
    approver: ratification.approver,
    currentSha,
    allowedPermissions: policy.reviewPermissions,
  });
  if (!review.ok) {
    return block(review.code, review.reason, {
      scopeSha256,
      approver: ratification.approver,
    });
  }

  return decision({
    ...base,
    allowed: true,
    code: 'RATIFIED_AND_VALID',
    reason: 'excepción ratificada, vigente y con revisión independiente verificada',
    scopeSha256,
    approver: ratification.approver,
    reviewer: review.reviewer,
    ratified: true,
    expired: false,
  });
}

/**
 * Valida una ruta de alcance. Las rutas deben ser relativas al repositorio,
 * usar `/` y no contener segmentos vacíos, `.` o `..`. Así una ruta no puede
 * escapar del árbol ni confundir a la API de contenidos (R5-02).
 */
export function isSafeScopePath(value) {
  if (typeof value !== 'string' || value === '' || value.includes('\\')) return false;
  if (value.startsWith('/') || value.startsWith('~')) return false;
  if ([...value].some((char) => char.charCodeAt(0) < 32)) return false;
  return value
    .split('/')
    .every((segment) => segment !== '' && segment !== '.' && segment !== '..');
}

/**
 * Valida una lista declarada de rutas de alcance (fuente o generadas).
 */
export function validateScopePaths(paths, { allowEmpty = false } = {}) {
  if (!Array.isArray(paths) || (paths.length === 0 && !allowEmpty)) {
    return {
      ok: false,
      code: 'INVALID_SCOPE_CONFIG',
      reason: 'el alcance no declara rutas verificables',
    };
  }
  const seen = new Set();
  for (const value of paths) {
    if (!isSafeScopePath(value)) {
      return {
        ok: false,
        code: 'INVALID_SCOPE_PATH',
        reason: `ruta de alcance inválida: ${String(value)}`,
      };
    }
    if (seen.has(value)) {
      return {
        ok: false,
        code: 'DUPLICATE_SCOPE_PATH',
        reason: `ruta de alcance duplicada: ${value}`,
      };
    }
    seen.add(value);
  }
  return { ok: true, paths: [...paths].sort((a, b) => a.localeCompare(b)) };
}

/**
 * Normaliza y valida la evidencia de contenido de un conjunto de rutas.
 *
 * Un archivo ausente **nunca** se normaliza como un contenido válido: si falta
 * en cualquiera de los dos refs, la evidencia es insuficiente y la publicación
 * se bloquea. Esto cierra el defecto R5-02, donde dos ausencias producían el
 * mismo digest y se interpretaban como «contenido idéntico».
 */
export function normalizeScopeFiles(files) {
  if (!Array.isArray(files) || files.length === 0) {
    return { ok: false, code: 'INVALID_SCOPE', reason: 'no hay evidencia de contenido del alcance' };
  }
  const seen = new Set();
  const normalized = [];
  for (const entry of files) {
    if (!entry || typeof entry !== 'object') {
      return { ok: false, code: 'INVALID_SCOPE_ENTRY', reason: 'entrada de alcance inválida' };
    }
    if (!isSafeScopePath(entry.path)) {
      return {
        ok: false,
        code: 'INVALID_SCOPE_PATH',
        reason: `ruta de alcance inválida: ${String(entry.path)}`,
      };
    }
    if (seen.has(entry.path)) {
      return {
        ok: false,
        code: 'DUPLICATE_SCOPE_PATH',
        reason: `ruta de alcance duplicada: ${entry.path}`,
      };
    }
    seen.add(entry.path);
    if (entry.missing === true) {
      return {
        ok: false,
        code: 'SCOPE_FILE_MISSING',
        reason: `el archivo del alcance no existe: ${entry.path}`,
      };
    }
    if (typeof entry.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(entry.sha256)) {
      return {
        ok: false,
        code: 'INVALID_SCOPE_ENTRY',
        reason: `el archivo del alcance no tiene un SHA-256 válido: ${entry.path}`,
      };
    }
    normalized.push({ path: entry.path, sha256: entry.sha256 });
  }
  normalized.sort((a, b) => a.path.localeCompare(b.path));
  return { ok: true, files: normalized };
}

/** Comprueba que un conjunto de evidencia cubre exactamente las rutas exigidas. */
export function matchesScopePathSet(files, paths) {
  const expected = [...new Set(paths)].sort((a, b) => a.localeCompare(b));
  const actual = [...new Set(files.map((entry) => entry?.path))].sort((a, b) =>
    String(a).localeCompare(String(b)),
  );
  return expected.length === actual.length && expected.every((path, index) => path === actual[index]);
}

/**
 * Digest canónico del contenido de los archivos del alcance en un ref.
 *
 * `files` es una lista de `{ path, sha256 }`. Un archivo ausente o inválido
 * devuelve `null`: el digest **no** puede representar una ausencia como si
 * fuera contenido verificado. El digest permite demostrar que el contenido
 * publicado es exactamente el contenido aprobado, incluso si el merge fue
 * squash o rebase y el SHA del commit cambió (R3-04/R5-02).
 */
export function computeScopeFilesDigest(files = []) {
  const normalized = normalizeScopeFiles(files);
  if (!normalized.ok) return null;
  return createHash('sha256').update(canonicalize(normalized.files), 'utf8').digest('hex');
}

/**
 * Clasifica los archivos del alcance en fuente versionada y artefactos
 * generados. El registro puede usar el esquema nuevo (`rutas_fuente` +
 * `rutas_generadas`) o el legado (`rutas`), que se interpreta como fuente.
 */
export function describeScope(exception) {
  const scope = exception?.alcance;
  if (!scope || typeof scope !== 'object') return null;
  const sourcePaths = Array.isArray(scope.rutas_fuente)
    ? scope.rutas_fuente
    : Array.isArray(scope.rutas)
      ? scope.rutas
      : [];
  const generatedPaths = Array.isArray(scope.rutas_generadas) ? scope.rutas_generadas : [];
  return {
    sourcePaths,
    generatedPaths,
    manifestPath:
      typeof scope.manifiesto_artefactos === 'string' ? scope.manifiesto_artefactos : null,
  };
}

/**
 * Autorización de publicación posterior al merge (R3-04).
 *
 * A diferencia de `evaluateGovernanceException`, que exige un PR abierto, esta
 * función exige que el PR haya sido fusionado y que el contenido del alcance en
 * el ref de publicación sea idéntico al contenido aprobado. Así el cierre del
 * PR no se usa como prueba de autorización y una autorización no puede
 * reutilizarse para otro contenido o release.
 *
 * El núcleo es puro: recibe los digests ya calculados por la capa de evidencia.
 */
export function evaluateReleaseAuthorization({
  exception = null,
  policy = null,
  evaluationDate = null,
  releaseSha = null,
  pullRequest = null,
  scopeFilesAtApproved = [],
  scopeFilesAtRelease = [],
  generatedFilesAtApproved = [],
  generatedFilesAtRelease = [],
  generatedArtifactsAtRelease = [],
  generatedArtifactsSource = null,
  releaseIsDescendantOfMerge = null,
  comments = [],
  reviews = [],
  collaboratorPermissions = {},
  paginationComplete = { comments: false, reviews: false },
  mode = 'CORE',
  trustedTimeSource = null,
} = {}) {
  const base = {
    exceptionId:
      exception && typeof exception === 'object' ? (exception.id ?? null) : null,
    evaluationDate: typeof evaluationDate === 'string' ? evaluationDate : null,
    expires:
      exception && typeof exception === 'object' ? (exception.vence ?? null) : null,
    releaseSha: typeof releaseSha === 'string' ? releaseSha : null,
    approvedHeadSha:
      pullRequest && typeof pullRequest === 'object'
        ? (pullRequest.headSha ?? null)
        : null,
    mergeCommitSha:
      pullRequest && typeof pullRequest === 'object'
        ? (pullRequest.mergeCommitSha ?? null)
        : null,
    mode,
    trustedTimeSource,
  };
  const block = (code, reason, extra = {}) =>
    decision({ ...base, allowed: false, code, reason, ...extra });

  if (!exception || typeof exception !== 'object' || Array.isArray(exception)) {
    return block('MALFORMED_RECORD', 'registro de excepción ausente o inválido');
  }
  if (exception.id !== GOV_EXCEPTION_ID) {
    return block('UNKNOWN_EXCEPTION', `excepción no reconocida: ${String(exception.id)}`);
  }
  if (exception.renovacion_automatica === true) {
    return block(
      'AUTOMATIC_RENEWAL_FORBIDDEN',
      'la excepción no puede renovarse automáticamente',
    );
  }
  if (exception.ratificacion !== null && exception.ratificacion !== undefined) {
    return block(
      'RECORD_CONTAINS_AUTHORIZATION',
      'el registro de la excepción no puede almacenar una ratificación',
    );
  }
  if (!exception.alcance || typeof exception.alcance !== 'object') {
    return block('MALFORMED_RECORD', 'la excepción no declara un alcance');
  }
  if (!parseIsoDate(exception.vence)) {
    return block('MALFORMED_RECORD', 'fecha de vencimiento ausente o inválida');
  }

  const policyProblem = validatePolicy(policy);
  if (policyProblem) return block('MALFORMED_POLICY', policyProblem);

  if (exception.vence !== DEFAULT_EXPIRY) {
    return block('EXPIRY_POLICY_MISMATCH', `el registro debe vencer en ${DEFAULT_EXPIRY}`);
  }

  const scopeSha256 = computeScopeSha256(exception.alcance);
  if (policy.scopeSha256 !== scopeSha256) {
    return block(
      'SCOPE_MISMATCH',
      'el hash del alcance de la política no coincide con el registro',
      { scopeSha256 },
    );
  }

  const evalDate = parseIsoDate(evaluationDate);
  if (!evalDate) {
    return block('MALFORMED_EVALUATION_DATE', 'fecha de evaluación ausente o inválida');
  }
  if (mode === 'PRODUCTION_GITHUB' && trustedTimeSource !== TRUSTED_TIME_SOURCE) {
    return block(
      'UNTRUSTED_TIME_SOURCE',
      'la evaluación productiva exige la cabecera Date de GitHub',
    );
  }

  const expiry = parseIsoDate(exception.vence);
  if (expiry && evalDate.getTime() > expiry.getTime()) {
    return block('EXCEPTION_EXPIRED', `excepción vencida el ${exception.vence}`, {
      expired: true,
      scopeSha256,
    });
  }

  if (!pullRequest || typeof pullRequest !== 'object') {
    return block('MALFORMED_PULL_REQUEST', 'no se pudo verificar el PR real');
  }
  const expectedRepo = `${policy.repository.owner}/${policy.repository.name}`;
  if (pullRequest.number !== policy.pullRequest) {
    return block('WRONG_PULL_REQUEST', 'el PR evaluado no es el fijado por la política');
  }
  if (pullRequest.baseRepo !== expectedRepo) {
    return block('WRONG_REPOSITORY', 'el repositorio base no es el autorizado');
  }
  if (pullRequest.headRepo !== expectedRepo) {
    return block('FOREIGN_HEAD_REPOSITORY', 'el HEAD del PR no pertenece al repositorio autorizado');
  }
  if (pullRequest.state !== 'closed' || pullRequest.merged !== true) {
    return block(
      'PULL_REQUEST_NOT_MERGED',
      'la publicación posterior al merge exige un PR realmente fusionado',
    );
  }
  if (typeof pullRequest.headSha !== 'string' || !FULL_SHA_RE.test(pullRequest.headSha)) {
    return block('MALFORMED_SHA', 'el SHA aprobado del PR no es válido');
  }
  if (
    typeof pullRequest.mergeCommitSha !== 'string' ||
    !FULL_SHA_RE.test(pullRequest.mergeCommitSha)
  ) {
    return block('MALFORMED_MERGE_COMMIT', 'el merge commit del PR no es un SHA válido');
  }
  if (typeof releaseSha !== 'string' || !FULL_SHA_RE.test(releaseSha)) {
    return block('MALFORMED_SHA', 'el SHA de publicación debe ser completo (40 hex)');
  }
  if (releaseIsDescendantOfMerge !== true) {
    return block(
      'RELEASE_NOT_DESCENDANT',
      'el SHA de publicación no desciende del merge commit aprobado',
    );
  }
  if (typeof pullRequest.author !== 'string' || pullRequest.author === '') {
    return block('MALFORMED_PULL_REQUEST', 'el PR no declara un autor verificable');
  }
  if (
    !paginationComplete ||
    paginationComplete.comments !== true ||
    paginationComplete.reviews !== true
  ) {
    return block(
      'INCOMPLETE_PAGINATION',
      'la evidencia de comentarios o revisiones no está paginada por completo',
    );
  }

  const ratification = selectRatification({
    comments,
    authorizedApprovers: policy.authorizedApprovers,
    currentSha: pullRequest.headSha,
    scopeSha256,
    expiry: exception.vence,
  });
  if (!ratification.ok) {
    return block(ratification.code, ratification.reason, { scopeSha256 });
  }

  const review = selectIndependentReview({
    reviews,
    collaboratorPermissions,
    prAuthor: pullRequest.author,
    approver: ratification.approver,
    currentSha: pullRequest.headSha,
    allowedPermissions: policy.reviewPermissions,
  });
  if (!review.ok) {
    return block(review.code, review.reason, {
      scopeSha256,
      approver: ratification.approver,
    });
  }

  const scopeDescription = describeScope(exception);
  const sourceConfig = validateScopePaths(scopeDescription?.sourcePaths ?? [], {
    allowEmpty: true,
  });
  if (!sourceConfig.ok) return block(sourceConfig.code, sourceConfig.reason, { scopeSha256 });
  const generatedConfig = validateScopePaths(scopeDescription?.generatedPaths ?? [], {
    allowEmpty: true,
  });
  if (!generatedConfig.ok) {
    return block(generatedConfig.code, generatedConfig.reason, { scopeSha256 });
  }

  const approvedEvidence = normalizeScopeFiles(scopeFilesAtApproved);
  if (!approvedEvidence.ok) {
    return block(approvedEvidence.code, `alcance aprobado: ${approvedEvidence.reason}`, {
      scopeSha256,
    });
  }
  const releaseEvidence = normalizeScopeFiles(scopeFilesAtRelease);
  if (!releaseEvidence.ok) {
    return block(releaseEvidence.code, `alcance publicado: ${releaseEvidence.reason}`, {
      scopeSha256,
    });
  }
  if (sourceConfig.paths.length > 0) {
    if (!matchesScopePathSet(approvedEvidence.files, sourceConfig.paths)) {
      return block(
        'SCOPE_SET_MISMATCH',
        'la evidencia aprobada no cubre exactamente las rutas de fuente declaradas',
        { scopeSha256 },
      );
    }
    if (!matchesScopePathSet(releaseEvidence.files, sourceConfig.paths)) {
      return block(
        'SCOPE_SET_MISMATCH',
        'la evidencia publicada no cubre exactamente las rutas de fuente declaradas',
        { scopeSha256 },
      );
    }
  } else if (
    !matchesScopePathSet(
      approvedEvidence.files,
      releaseEvidence.files.map((entry) => entry.path),
    )
  ) {
    return block(
      'SCOPE_SET_MISMATCH',
      'las rutas del alcance aprobado y publicado no coinciden',
      { scopeSha256 },
    );
  }

  const approvedDigest = computeScopeFilesDigest(approvedEvidence.files);
  const releaseDigest = computeScopeFilesDigest(releaseEvidence.files);
  if (!approvedDigest || !releaseDigest) {
    return block(
      'RELEASE_CONTENT_UNVERIFIABLE',
      'no se pudo calcular el digest del alcance aprobado o publicado',
      { scopeSha256 },
    );
  }
  if (approvedDigest !== releaseDigest) {
    return block(
      'RELEASE_CONTENT_MISMATCH',
      'el contenido del alcance en el ref de publicación no coincide con el aprobado',
      { scopeSha256, approvedScopeDigest: approvedDigest, releaseScopeDigest: releaseDigest },
    );
  }

  // R5-02: los artefactos generados no están versionados y no pueden verificarse
  // con la API de contenidos. Se exige un manifiesto aprobado y los bytes reales
  // de la compilación de publicación; una ausencia no puede equivaler a otra.
  let generatedDigest = null;
  if (generatedConfig.paths.length > 0) {
    if (generatedArtifactsSource !== 'release-build') {
      return block(
        'GENERATED_ARTIFACT_UNTRUSTED_SOURCE',
        'los artefactos generados deben proceder de la compilación de publicación',
        { scopeSha256 },
      );
    }
    const sets = [
      ['aprobado', generatedFilesAtApproved],
      ['publicación', generatedFilesAtRelease],
      ['compilación', generatedArtifactsAtRelease],
    ];
    const digests = {};
    for (const [label, files] of sets) {
      const normalized = normalizeScopeFiles(files);
      if (!normalized.ok) {
        return block(
          'GENERATED_ARTIFACT_UNVERIFIABLE',
          `artefactos generados (${label}): ${normalized.reason}`,
          { scopeSha256 },
        );
      }
      if (!matchesScopePathSet(normalized.files, generatedConfig.paths)) {
        return block(
          'GENERATED_ARTIFACT_INCOMPLETE',
          `los artefactos generados (${label}) no cubren exactamente el alcance declarado`,
          { scopeSha256 },
        );
      }
      digests[label] = computeScopeFilesDigest(normalized.files);
    }
    if (
      !digests.aprobado ||
      !digests['publicación'] ||
      !digests.compilación
    ) {
      return block(
        'GENERATED_ARTIFACT_UNVERIFIABLE',
        'no se pudo calcular el digest de los artefactos generados',
        { scopeSha256 },
      );
    }
    if (
      digests.aprobado !== digests['publicación'] ||
      digests.aprobado !== digests.compilación
    ) {
      return block(
        'GENERATED_ARTIFACT_MISMATCH',
        'los artefactos generados publicados no coinciden con el manifiesto aprobado',
        {
          scopeSha256,
          approvedGeneratedDigest: digests.aprobado,
          releaseGeneratedDigest: digests['publicación'],
          builtGeneratedDigest: digests.compilación,
        },
      );
    }
    generatedDigest = digests.aprobado;
  }

  return decision({
    ...base,
    allowed: true,
    code: 'RELEASE_AUTHORIZED',
    reason:
      'PR fusionado, ratificación y revisión vigentes, contenido fuente idéntico y artefactos generados verificados contra el manifiesto aprobado',
    scopeSha256,
    approver: ratification.approver,
    reviewer: review.reviewer,
    ratified: true,
    expired: false,
    approvedScopeDigest: approvedDigest,
    releaseScopeDigest: releaseDigest,
    generatedScopeDigest: generatedDigest,
  });
}

/**
 * Decide si la excepción aplica al PR que disparó el evento. Un PR distinto sin
 * excepción propia no debe bloquearse por GOV-01.
 */
export function evaluateApplicability({ exception = null, eventPullRequest = null } = {}) {
  if (
    exception &&
    Number.isInteger(exception.pull_request) &&
    Number.isInteger(eventPullRequest) &&
    eventPullRequest !== exception.pull_request
  ) {
    return {
      applicable: false,
      code: 'NOT_APPLICABLE',
      reason: `GOV-01 aplica al PR #${exception.pull_request}, no al PR #${eventPullRequest}`,
    };
  }
  return { applicable: true, code: 'APPLICABLE', reason: 'la excepción aplica al PR evaluado' };
}

/** Carga la política de gobernanza fijada por el repositorio. */
export function loadGovernancePolicy(root) {
  const file = path.join(root, GOVERNANCE_POLICY_PATH);
  if (!fs.existsSync(file)) {
    return { ok: false, reason: `no existe ${GOVERNANCE_POLICY_PATH}` };
  }
  let policy;
  try {
    policy = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return { ok: false, reason: `${GOVERNANCE_POLICY_PATH} no es JSON válido` };
  }
  const problem = validatePolicy(policy);
  if (problem) return { ok: false, reason: problem };
  return { ok: true, policy };
}

/** Carga todas las excepciones declarativas. No interpreta `estado`. */
export function loadExceptionRecords(root) {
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
  return { ok: true, records: data.excepciones };
}

/** Localiza una excepción por ID. */
export function loadExceptionRecord(root, id = GOV_EXCEPTION_ID) {
  const loaded = loadExceptionRecords(root);
  if (!loaded.ok) return loaded;
  const record = loaded.records.find((entry) => entry && entry.id === id);
  if (!record) return { ok: false, reason: `excepción ${id} no encontrada` };
  return { ok: true, record };
}
