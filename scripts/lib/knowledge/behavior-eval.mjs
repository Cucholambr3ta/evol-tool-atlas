/**
 * EVOL Tool Atlas — D018-T10 · Contrato de evaluación conductual de skills (solo contrato y corredor).
 *
 * NO incluye ningún proveedor ni ejecuta agentes. El proveedor es una función inyectada que elige el
 * usuario final (p. ej. un modelo local); su especificación y la del aislamiento se validan aquí.
 * Métricas M-14 (selección correcta) y M-15 (activaciones incorrectas) se reportan como conteos con su
 * denominador; ante casos ausentes o errores de ejecución el resultado es NO_MEDIDO, nunca 0.
 */

export const CASES_SCHEMA_ID = 'evol-tool-atlas/eval-cases/1';
export const KINDS = ['ACTIVATE', 'NO_ACTIVATE', 'AMBIGUOUS'];
export const PROVIDER_SPEC_FIELDS = ['provider_id', 'kind', 'model', 'endpoint', 'timeout_ms', 'max_tokens', 'max_cases'];
/** Único endpoint remoto autorizado para evaluar (ver eval-provider.mjs). */
export const AUTHORIZED_REMOTE_ENDPOINT = 'https://integrate.api.nvidia.com/v1/chat/completions';
export const SANDBOX_REQUIRED = Object.freeze({
  network: 'NONE', filesystem: 'READ_ONLY_EXCEPT_TMP', visible_inputs: ['case_intent', 'skill_catalog_headers'],
  forbidden_inputs: ['repository', 'credentials', 'environment', 'other_files'], untrusted_content: true,
});
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const idRe = /^[a-z0-9][a-z0-9-]*$/;

export function validateCases(doc, knownSkills) {
  const errors = [];
  if (!isObj(doc) || doc.schema_version !== CASES_SCHEMA_ID || !Array.isArray(doc.cases)) return { ok: false, errors: [`se espera schema_version ${CASES_SCHEMA_ID} y cases[]`] };
  const known = new Set(knownSkills); const ids = new Set(); const perSkill = new Map();
  for (const c of doc.cases) {
    const p = `caso «${c?.case_id}»`;
    if (!isObj(c) || typeof c.case_id !== 'string' || !idRe.test(c.case_id)) { errors.push(`${p}: case_id inválido`); continue; }
    if (ids.has(c.case_id)) errors.push(`${p}: duplicado`); ids.add(c.case_id);
    if (!KINDS.includes(c.kind)) errors.push(`${p}: kind inválido`);
    if (!known.has(c.target_skill)) errors.push(`${p}: target_skill desconocida`);
    if (typeof c.intent !== 'string' || c.intent.trim() === '' || c.intent.length > 500) errors.push(`${p}: intent obligatorio (≤ 500)`);
    for (const k of ['expected_activate', 'acceptable_activate']) if (!Array.isArray(c[k]) || c[k].some((s) => !known.has(s))) errors.push(`${p}: ${k} debe listar skills conocidas`);
    if (c.kind === 'ACTIVATE' && !(c.expected_activate?.length === 1)) errors.push(`${p}: ACTIVATE exige exactamente una skill esperada`);
    if (c.kind === 'NO_ACTIVATE' && (c.expected_activate?.length || c.acceptable_activate?.length)) errors.push(`${p}: NO_ACTIVATE no admite skills`);
    if (c.kind === 'AMBIGUOUS' && !(c.acceptable_activate?.length >= 2)) errors.push(`${p}: AMBIGUOUS exige ≥ 2 aceptables`);
    const k = perSkill.get(c.target_skill) ?? new Set(); k.add(c.kind); perSkill.set(c.target_skill, k);
  }
  for (const s of known) if ((perSkill.get(s)?.size ?? 0) !== KINDS.length) errors.push(`skill «${s}» sin los 3 tipos de caso`);
  return { ok: errors.length === 0, errors };
}

/** Especificación del proveedor elegido por el usuario. Un modelo remoto exige declaración explícita; el local solo loopback. */
export function validateProviderSpec(spec) {
  const errors = [];
  if (!isObj(spec)) return { ok: false, errors: ['proveedor: objeto obligatorio'] };
  for (const k of Object.keys(spec)) if (!PROVIDER_SPEC_FIELDS.includes(k)) errors.push(`campo no permitido «${k}» (no se admiten credenciales en la especificación)`);
  if (typeof spec.provider_id !== 'string' || !idRe.test(spec.provider_id)) errors.push('provider_id: [a-z0-9-]');
  if (!['local', 'remote'].includes(spec.kind)) errors.push('kind: local|remote');
  if (typeof spec.model !== 'string' || spec.model.trim() === '') errors.push('model: obligatorio (lo elige el usuario)');
  if (spec.kind === 'local') {
    let u; try { u = new URL(spec.endpoint); } catch { u = null; }
    if (!u || !['127.0.0.1', 'localhost', '[::1]'].includes(u.hostname) || u.username || u.password) errors.push('endpoint local: solo loopback sin credenciales');
  } else if (spec.kind === 'remote') {
    // Único remoto autorizado (propietario, 2026-12-19): NVIDIA, POST /v1/chat/completions. Cualquier otro destino se rechaza.
    if (spec.endpoint !== AUTHORIZED_REMOTE_ENDPOINT) errors.push(`proveedor remoto: solo ${AUTHORIZED_REMOTE_ENDPOINT} (autorización de red del propietario)`);
  }
  for (const [k, max] of [['timeout_ms', 120000], ['max_tokens', 4096], ['max_cases', 36]]) if (!Number.isInteger(spec[k]) || spec[k] < 1 || spec[k] > max) errors.push(`${k}: entero en [1, ${max}]`);
  return { ok: errors.length === 0, errors };
}

/** El aislamiento declarado debe cumplir como mínimo el requerido; cualquier relajación se rechaza. */
export function validateSandbox(sb) {
  const errors = [];
  if (!isObj(sb)) return { ok: false, errors: ['sandbox: objeto obligatorio'] };
  if (sb.network !== 'NONE') errors.push('network debe ser NONE');
  if (sb.filesystem !== 'READ_ONLY_EXCEPT_TMP') errors.push('filesystem debe ser READ_ONLY_EXCEPT_TMP');
  if (!Array.isArray(sb.visible_inputs) || sb.visible_inputs.some((x) => !SANDBOX_REQUIRED.visible_inputs.includes(x))) errors.push('visible_inputs: solo case_intent y skill_catalog_headers');
  for (const f of SANDBOX_REQUIRED.forbidden_inputs) if (Array.isArray(sb.visible_inputs) && sb.visible_inputs.includes(f)) errors.push(`entrada prohibida «${f}»`);
  if (sb.untrusted_content !== true) errors.push('untrusted_content debe ser true');
  for (const [k, max] of [['max_memory_mb', 8192], ['max_seconds_per_case', 120]]) if (!Number.isInteger(sb[k]) || sb[k] < 1 || sb[k] > max) errors.push(`${k}: entero en [1, ${max}]`);
  return { ok: errors.length === 0, errors };
}

/** Entrada que ve el agente: solo la intención y las cabeceras (dato no confiable). */
export function buildAgentInput(c, catalog) {
  return { case_intent: c.intent, skill_catalog_headers: catalog.map((e) => ({ evol_id: e.evol_id, name: e.skill_name, description: e.header.description })) };
}

/** Diagnóstico seguro de un id rechazado: solo [A-Za-z0-9._-], máx. 40 caracteres; nunca texto libre del modelo. */
function describeUnknown(v) {
  if (typeof v !== 'string') return `tipo:${v === null ? 'null' : typeof v}`;
  const t = v.replace(/[^A-Za-z0-9._-]/g, '?');
  return t.length > 40 ? `${t.slice(0, 40)}…` : t;
}

/** Valida la salida del agente: {"activate": ["id", ...]} y solo ids del catálogo. */
export function parseAgentOutput(raw, known) {
  let j; try { j = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch { return { ok: false, reason: 'SALIDA_NO_JSON' }; }
  if (!isObj(j) || !Array.isArray(j.activate) || Object.keys(j).length !== 1) return { ok: false, reason: 'SALIDA_FORMA' };
  const set = new Set(known);
  const unknown = j.activate.filter((s) => typeof s !== 'string' || !set.has(s));
  if (unknown.length > 0) return { ok: false, reason: `SKILL_DESCONOCIDA[${unknown.slice(0, 3).map(describeUnknown).join(',')}${unknown.length > 3 ? `,+${unknown.length - 3}` : ''}]` };
  return { ok: true, activate: [...new Set(j.activate)].sort() };
}

/** Puntúa un caso. M-14 solo sobre casos con selección esperable; M-15 sobre toda activación no esperada ni aceptable. */
export function scoreCase(c, activated) {
  const allowed = new Set([...c.expected_activate, ...c.acceptable_activate]);
  const incorrect = activated.filter((s) => !allowed.has(s));
  let correct = null;
  if (c.kind === 'ACTIVATE') correct = activated.length === 1 && activated[0] === c.expected_activate[0];
  else if (c.kind === 'AMBIGUOUS') correct = activated.length >= 1 && incorrect.length === 0;
  return { case_id: c.case_id, kind: c.kind, activated, correct, incorrect_activations: incorrect };
}

/**
 * Corredor. `provider(input) => Promise<string|object>` lo inyecta el usuario. No se ejecuta nada aquí:
 * sin proveedor devuelve NO_MEDIDO. Un error o una salida inválida en cualquier caso → NO_MEDIDO global.
 */
export async function runEvaluation({ cases, catalog, provider, sandbox, completed = [] }) {
  const nm = (reason, partial = []) => ({ status: 'NO_MEDIDO', reason, M14: null, M15: null, per_case: [], partial_cases: partial });
  const sb = validateSandbox(sandbox);
  if (!sb.ok) return nm(`SANDBOX_INVALIDO: ${sb.errors.join('; ')}`);
  if (typeof provider !== 'function') return nm('SIN_PROVEEDOR');
  if (!Array.isArray(cases) || cases.length === 0) return nm('SIN_CASOS');
  if (!Array.isArray(catalog)) return nm('SIN_CATALOGO');
  const known = catalog.map((e) => e.evol_id);
  // Reanudación: solo se aceptan resultados previos de casos existentes y con salida válida; las puntuaciones se recalculan.
  if (!Array.isArray(completed)) return nm('COMPLETADOS_INVALIDOS');
  const done = new Map();
  for (const d of completed) {
    const out = isObj(d) && cases.some((c) => c.case_id === d.case_id) ? parseAgentOutput({ activate: d.activated }, known) : { ok: false };
    if (!out.ok) return nm('COMPLETADOS_INVALIDOS');
    done.set(d.case_id, out.activate);
  }
  const per = []; const partial = [];
  for (const c of cases) {
    if (done.has(c.case_id)) { partial.push({ case_id: c.case_id, activated: done.get(c.case_id) }); per.push(scoreCase(c, done.get(c.case_id))); continue; }
    let raw;
    try { raw = await provider(buildAgentInput(c, catalog)); } catch (e) { return nm(`ERROR_DE_EJECUCION:${c.case_id}:${e?.code ?? 'ERROR'}`, partial); }
    const out = parseAgentOutput(raw, known);
    if (!out.ok) return nm(`SALIDA_INVALIDA:${c.case_id}:${out.reason}`, partial);
    partial.push({ case_id: c.case_id, activated: out.activate });
    per.push(scoreCase(c, out.activate));
  }
  const sel = per.filter((p) => p.correct !== null);
  return {
    status: 'MEDIDO',
    M14: { correct: sel.filter((p) => p.correct).length, of: sel.length, note: 'conteo sobre casos con selección esperable; no es un porcentaje de población' },
    M15: { incorrect_activations: per.reduce((n, p) => n + p.incorrect_activations.length, 0), cases_with_incorrect: per.filter((p) => p.incorrect_activations.length > 0).length, of: per.length },
    per_case: per,
    resumed_cases: done.size,
  };
}
