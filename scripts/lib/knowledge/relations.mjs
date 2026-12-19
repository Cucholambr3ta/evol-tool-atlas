/**
 * EVOL Tool Atlas — D018-T08 · Modelo de relaciones sobre el índice derivado (K-RELATION, KE-05).
 *
 * Aristas tipadas con estado de revisión. Función pura sobre una lista de relaciones y el conjunto de
 * IDs conocidos: no crea ficheros de expediente, no usa red y no altera el índice por defecto (Gate G1
 * sigue intacto). Valida ambos extremos, tipo y sentido, detecta ciclos en los tipos acíclicos, acota
 * los recorridos y conserva en el historial lo retirado. Sin base de datos de grafos (T11 rechazada).
 */
import fs from 'node:fs';

export const RELATIONS_SCHEMA_ID = 'evol-tool-atlas/relations/1';
export const RELATION_FIELDS = [
  'relation_id', 'source_id', 'source_revision', 'relation_type', 'target_namespace', 'target_id', 'target_domain',
  'target_revision', 'target_snapshot_sha256', 'evidence_ids', 'rationale', 'review_status', 'supersedes', 'operational_coverage_verified',
];
/** Tipos distintos: alias, dependencia, capacidad, referencia y mitigación no se confunden. */
export const RELATION_TYPES = Object.freeze({
  ALIAS_OF: { acyclic: true },
  DEPENDS_ON: { acyclic: true },
  SUPERSEDES: { acyclic: true },
  PROVIDES_CAPABILITY: { acyclic: false },
  REFERENCES: { acyclic: false },
  MITIGATES: { acyclic: false },
});
export const REVIEW_STATUS = ['PROPOSED', 'REVIEWED', 'VERIFIED', 'REJECTED', 'RETIRED'];
const ACTIVE = new Set(['PROPOSED', 'REVIEWED', 'VERIFIED']);
export const MAX_DEPTH = 5;
export const MAX_NODES = 200;

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const idRe = /^[a-z0-9][a-z0-9._-]*$/;
const nsRe = /^(evol|external:[a-z0-9-]+)$/;
const nullableText = (v) => v === null || (typeof v === 'string' && v.trim() !== '' && v === v.trim());

/**
 * Valida una relación aislada (forma). Los extremos se validan en `buildRelationGraph`.
 * @returns {string[]} errores
 */
export function validateRelationShape(r) {
  const errors = [];
  if (!isObj(r)) return ['relación: debe ser un objeto'];
  for (const k of Object.keys(r)) if (!RELATION_FIELDS.includes(k)) errors.push(`campo no permitido «${k}»`);
  for (const k of RELATION_FIELDS) if (!(k in r)) errors.push(`falta «${k}»`);
  if (errors.length) return errors;
  if (typeof r.relation_id !== 'string' || !idRe.test(r.relation_id)) errors.push('relation_id: [a-z0-9._-]');
  if (typeof r.source_id !== 'string' || !idRe.test(r.source_id)) errors.push('source_id: [a-z0-9._-]');
  if (typeof r.relation_type !== 'string' || !Object.hasOwn(RELATION_TYPES, r.relation_type)) errors.push(`relation_type: uno de ${Object.keys(RELATION_TYPES).join(', ')}`);
  if (typeof r.target_namespace !== 'string' || !nsRe.test(r.target_namespace)) errors.push('target_namespace: «evol» o «external:<nombre>»');
  if (typeof r.target_id !== 'string' || r.target_id.trim() === '' || /\s/.test(r.target_id)) errors.push('target_id: texto sin espacios');
  for (const k of ['source_revision', 'target_domain', 'target_revision']) if (!nullableText(r[k])) errors.push(`${k}: texto o null`);
  if (!(r.target_snapshot_sha256 === null || (typeof r.target_snapshot_sha256 === 'string' && /^[0-9a-f]{64}$/.test(r.target_snapshot_sha256)))) errors.push('target_snapshot_sha256: SHA-256 hexadecimal o null');
  if (!Array.isArray(r.evidence_ids) || r.evidence_ids.some((e) => typeof e !== 'string' || e.trim() === '')) errors.push('evidence_ids: lista de textos');
  if (!nullableText(r.rationale)) errors.push('rationale: texto o null');
  if (!REVIEW_STATUS.includes(r.review_status)) errors.push(`review_status: uno de ${REVIEW_STATUS.join(', ')}`);
  if (!(r.supersedes === null || (typeof r.supersedes === 'string' && idRe.test(r.supersedes)))) errors.push('supersedes: relation_id o null');
  if (typeof r.operational_coverage_verified !== 'boolean') errors.push('operational_coverage_verified: booleano');
  if (errors.length) return errors;
  // Una relación propuesta no equivale a verificada.
  if (r.review_status === 'VERIFIED' && (r.evidence_ids.length === 0 || r.rationale === null)) errors.push('VERIFIED exige evidence_ids y rationale');
  // Mitigación ≠ cobertura desplegada.
  if (r.operational_coverage_verified && (r.review_status !== 'VERIFIED' || r.evidence_ids.length === 0)) errors.push('operational_coverage_verified exige VERIFIED y evidencia');
  if (r.operational_coverage_verified && r.relation_type !== 'MITIGATES') errors.push('operational_coverage_verified solo aplica a MITIGATES');
  if (r.relation_type === 'SUPERSEDES' && r.supersedes !== null) errors.push('SUPERSEDES no usa el campo supersedes');
  if (r.target_namespace === 'evol' && r.source_id === r.target_id) errors.push('autorreferencia no permitida');
  return errors;
}

/**
 * Construye el grafo validando ambos extremos, duplicados, sustituciones y ciclos.
 * @param {object[]} relations
 * @param {Iterable<string>} knownIds IDs EVOL existentes (p. ej. record_id del índice L2)
 * @returns {{ ok:boolean, errors:{relation_id:string|null, errors:string[]}[], edges:object[], history:object[], cycles:string[][], info:string[] }}
 */
export function buildRelationGraph(relations, knownIds) {
  const known = new Set(knownIds);
  const errors = []; const seen = new Map(); const edges = []; const history = [];
  if (!Array.isArray(relations)) return { ok: false, errors: [{ relation_id: null, errors: ['relations: debe ser una lista'] }], edges, history, cycles: [], info: [] };
  for (const r of relations) {
    const e = validateRelationShape(r);
    const rid = isObj(r) && typeof r.relation_id === 'string' ? r.relation_id : null;
    if (e.length === 0) {
      if (seen.has(r.relation_id)) e.push('relation_id duplicado');
      if (!known.has(r.source_id)) e.push(`extremo origen desconocido «${r.source_id}»`);
      if (r.target_namespace === 'evol' && !known.has(r.target_id)) e.push(`extremo destino desconocido «${r.target_id}»`);
    }
    if (e.length) { errors.push({ relation_id: rid, errors: e }); continue; }
    seen.set(r.relation_id, r);
  }
  for (const r of seen.values()) {
    if (r.supersedes !== null) {
      const old = seen.get(r.supersedes);
      if (!old) errors.push({ relation_id: r.relation_id, errors: [`supersedes apunta a una relación inexistente «${r.supersedes}»`] });
      else if (old.review_status !== 'RETIRED') errors.push({ relation_id: r.relation_id, errors: [`la relación sustituida «${old.relation_id}» debe estar RETIRED`] });
    }
  }
  for (const r of seen.values()) (ACTIVE.has(r.review_status) ? edges : history).push(r);
  const byId = (a, b) => (a.relation_id < b.relation_id ? -1 : a.relation_id > b.relation_id ? 1 : 0);
  edges.sort(byId); history.sort(byId);

  // Ciclos: solo en tipos acíclicos y entre extremos EVOL, sobre aristas activas.
  const cycles = [];
  for (const type of Object.keys(RELATION_TYPES).filter((t) => RELATION_TYPES[t].acyclic)) {
    const adj = new Map();
    for (const r of edges) if (r.relation_type === type && r.target_namespace === 'evol') (adj.get(r.source_id) ?? adj.set(r.source_id, []).get(r.source_id)).push(r.target_id);
    const state = new Map(); const stack = [];
    const dfs = (n) => {
      state.set(n, 1); stack.push(n);
      for (const m of [...(adj.get(n) ?? [])].sort()) {
        if (state.get(m) === 1) cycles.push([type, ...stack.slice(stack.indexOf(m)), m]);
        else if (!state.has(m)) dfs(m);
      }
      stack.pop(); state.set(n, 2);
    };
    for (const n of [...adj.keys()].sort()) if (!state.has(n)) dfs(n);
  }
  for (const c of cycles) errors.push({ relation_id: null, errors: [`ciclo en ${c[0]}: ${c.slice(1).join(' → ')}`] });
  const info = [];
  const refCycle = (() => { // ciclos en tipos no acíclicos: informativos
    const adj = new Map();
    for (const r of edges) if (!RELATION_TYPES[r.relation_type].acyclic && r.target_namespace === 'evol') (adj.get(r.source_id) ?? adj.set(r.source_id, []).get(r.source_id)).push(r.target_id);
    return [...adj.entries()].filter(([a, ts]) => ts.some((t) => (adj.get(t) ?? []).includes(a))).length;
  })();
  if (refCycle > 0) info.push(`${refCycle} nodos con relaciones recíprocas en tipos no acíclicos (permitido)`);
  return { ok: errors.length === 0, errors, edges, history, cycles, info };
}

/** Recorrido acotado (anchura) sobre aristas activas del grafo. */
export function neighbors(graph, startId, { maxDepth = 2, maxNodes = 50, types = null } = {}) {
  const depth = Math.min(Math.max(1, maxDepth), MAX_DEPTH); const cap = Math.min(Math.max(1, maxNodes), MAX_NODES);
  const out = []; const seen = new Set([startId]); let frontier = [startId]; let truncated = false;
  for (let d = 1; d <= depth && frontier.length; d++) {
    const next = [];
    for (const n of frontier) {
      for (const e of graph.edges) {
        if (e.source_id !== n || e.target_namespace !== 'evol' || (types && !types.includes(e.relation_type)) || seen.has(e.target_id)) continue;
        if (out.length >= cap) { truncated = true; continue; }
        seen.add(e.target_id); next.push(e.target_id); out.push({ id: e.target_id, depth: d, via: e.relation_id, type: e.relation_type, review_status: e.review_status });
      }
    }
    frontier = next;
  }
  return { start: startId, nodes: out, truncated };
}

/** Añade las relaciones a un objeto de índice L2 SIN modificar el índice de entrada (el de T02 queda byte-idéntico). */
export function attachRelations(index, graph) {
  if (!graph.ok) throw new Error('El grafo de relaciones tiene errores; no se adjunta');
  return { ...index, relations: { schema_version: RELATIONS_SCHEMA_ID, totals: { active: graph.edges.length, history: graph.history.length }, edges: graph.edges, history: graph.history } };
}

/** Carga explícita de un fichero de relaciones desde una ruta indicada (sin descubrimiento en expedientes). */
export function loadRelationsFile(file) {
  const st = fs.lstatSync(file);
  if (st.isSymbolicLink() || !st.isFile() || st.size > 1048576) throw new Error('Fichero de relaciones no admitido');
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!isObj(data) || data.schema_version !== RELATIONS_SCHEMA_ID || !Array.isArray(data.relations)) throw new Error(`Se espera {schema_version: "${RELATIONS_SCHEMA_ID}", relations: []}`);
  return data.relations;
}
