#!/usr/bin/env node
/**
 * D018-T10 · Evaluación conductual de skills con la API de NVIDIA (autorizada por el propietario, 2026-12-19).
 * Por defecto NO hace red (simulación). `--live` envía hasta 36 peticiones POST a integrate.api.nvidia.com.
 * La clave se lee SOLO de la variable de entorno NVIDIA_API_KEY: no se acepta por argumento, no se escribe en
 * ningún fichero ni informe. Fuera del build y de `npm run check`.
 *   node scripts/knowledge-eval-run.mjs --model <id> [--live] [--timeout-ms 60000] [--max-tokens 512] [--cases v1|hard] [--out <informe.json>] [--resume <informe.json>]
 * Un fallo detiene la corrida pero el informe conserva los casos ya respondidos (`partial_cases`): `--resume` los reutiliza y
 * solo envía los pendientes (mismo modelo y mismos casos). Ese informe parcial NO es una medición.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { AUTHORIZED_REMOTE_ENDPOINT, runEvaluation, validateCases, validateProviderSpec } from './lib/knowledge/behavior-eval.mjs';
import { buildSkillCatalog } from './lib/knowledge/skill-retrieval.mjs';
import { EVAL_PROMPT_VERSION, EVAL_KEY_ENV, EVAL_MAX_REQUESTS, buildChatRequest, createNvidiaProvider } from './lib/knowledge/eval-provider.mjs';
import { buildAgentInput } from './lib/knowledge/behavior-eval.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
// Solo se rechazan opciones de credenciales (no `--max-tokens`): el valor de una opción nunca se interpreta como clave.
if (args.some((a) => /^--?(api[-_]?key|nvidia[-_]?api[-_]?key|key|token|access[-_]?token|secret|password|authorization)(=|$)/i.test(a))) { console.error('La clave no se acepta por argumento: usa la variable de entorno NVIDIA_API_KEY.'); process.exit(2); }

const model = opt('--model', '');
const timeoutMs = Number(opt('--timeout-ms', '60000'));
const maxTokens = Number(opt('--max-tokens', '512'));
const live = flag('--live');
const spec = { provider_id: 'nvidia', kind: 'remote', model, endpoint: AUTHORIZED_REMOTE_ENDPOINT, timeout_ms: timeoutMs, max_tokens: maxTokens, max_cases: EVAL_MAX_REQUESTS };
const sandbox = { network: 'NONE', filesystem: 'READ_ONLY_EXCEPT_TMP', visible_inputs: ['case_intent', 'skill_catalog_headers'], untrusted_content: true, max_memory_mb: 512, max_seconds_per_case: Math.max(1, Math.ceil(timeoutMs / 1000)) };

const specCheck = validateProviderSpec(spec);
if (!specCheck.ok) { console.error(`Especificación inválida: ${specCheck.errors.join('; ')}`); process.exit(2); }
// Conjuntos de casos (lista cerrada, nunca una ruta): `v1` (por defecto) y `hard` (más exigente; no comparable con v1).
const CASE_SETS = { v1: 'D018-T10-cases.json', hard: 'D018-T10-cases-hard.json' };
const casesSet = opt('--cases', 'v1');
if (!Object.hasOwn(CASE_SETS, casesSet)) { console.error(`--cases: valores admitidos ${Object.keys(CASE_SETS).join(', ')}.`); process.exit(2); }
const casesText = fs.readFileSync(path.join(ROOT, 'docs', 'knowledge', 'eval', CASE_SETS[casesSet]), 'utf8');
const doc = JSON.parse(casesText);
const catalog = buildSkillCatalog(ROOT);
const caseCheck = validateCases(doc, catalog.map((e) => e.evol_id));
if (!caseCheck.ok) { console.error(`Casos inválidos: ${caseCheck.errors.join('; ')}`); process.exit(2); }

// Reanudación: solo desde un informe NO_MEDIDO del mismo modelo y de los mismos casos; los resultados se revalidan.
let completed = [];
let resumedFrom = null;
const resumePath = opt('--resume', null);
if (resumePath) {
  let prev;
  try { prev = JSON.parse(fs.readFileSync(resumePath, 'utf8')); } catch { console.error('--resume: no se pudo leer el informe.'); process.exit(2); }
  const casesSha = crypto.createHash('sha256').update(casesText).digest('hex');
  if (prev?.schema_version !== 'evol-tool-atlas/eval-report/1' || prev.status !== 'NO_MEDIDO' || !Array.isArray(prev.partial_cases)) { console.error('--resume: se necesita un informe NO_MEDIDO con partial_cases.'); process.exit(2); }
  if (prev.provider?.model !== model || prev.cases_sha256 !== casesSha) { console.error('--resume: el informe es de otro modelo u otros casos; no se mezclan.'); process.exit(2); }
  if ((prev.prompt_version ?? 1) !== EVAL_PROMPT_VERSION) { console.error(`--resume: el informe usó la consigna v${prev.prompt_version ?? 1} y la actual es v${EVAL_PROMPT_VERSION}; no se mezclan.`); process.exit(2); }
  completed = prev.partial_cases; resumedFrom = path.basename(resumePath);
}

if (!live) {
  const sample = buildChatRequest({ model, input: buildAgentInput(doc.cases[0], catalog), maxTokens });
  console.log(`Simulación (sin red). Con --live se enviarían ${doc.cases.length} peticiones POST a ${AUTHORIZED_REMOTE_ENDPOINT} con el modelo «${model}».`);
  console.log(`Cada petición lleva solo la intención del caso y las cabeceras de ${catalog.length} skills (${sample.body.length} bytes la primera). Sin credenciales en el cuerpo.`);
  if (completed.length) console.log(`Reanudando: ${completed.length} casos ya respondidos; se enviarían solo ${doc.cases.length - completed.length}.`);
  console.log(`Para ejecutar: exporta ${EVAL_KEY_ENV} en tu terminal y añade --live.`);
  process.exit(0);
}
if (!process.env[EVAL_KEY_ENV]) { console.error(`Falta la variable de entorno ${EVAL_KEY_ENV}. No se envió nada.`); process.exit(2); }

const { createEvalTransport } = await import('./lib/knowledge/eval-transport.mjs');
const provider = createNvidiaProvider({ model, maxTokens, timeoutMs, transport: createEvalTransport(), getKey: () => process.env[EVAL_KEY_ENV] });
const result = await runEvaluation({ cases: doc.cases, catalog, provider, sandbox, completed });
const report = {
  schema_version: 'evol-tool-atlas/eval-report/1',
  generated_at: new Date().toISOString(),
  provider: { provider_id: 'nvidia', kind: 'remote', endpoint: AUTHORIZED_REMOTE_ENDPOINT, model, timeout_ms: timeoutMs, max_tokens: maxTokens },
  cases_sha256: crypto.createHash('sha256').update(casesText).digest('hex'),
  prompt_version: EVAL_PROMPT_VERSION,
  cases_set: casesSet,
  cases: doc.cases.length,
  resumed_from: resumedFrom,
  requests: provider.stats(),
  ...result,
  limits: 'Mide cómo un modelo concreto elige skills a partir de sus cabeceras; no mide la calidad de las skills ni autoriza ejecutar herramientas. Los conteos no son un porcentaje de población.',
};
const out = opt('--out', path.join(os.homedir(), '.cache', 'evol-tool-atlas', 'knowledge-eval', `eval-${Date.now()}.json`));
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, `${JSON.stringify(report, null, 2)}\n`, { mode: 0o600 });
console.log(`Peticiones: ${provider.stats().sent} enviadas, ${provider.stats().connection_retries} reintentos de conexión.`);
console.log(`Conjunto de casos: ${casesSet}.`);
console.log(`Estado: ${result.status}${result.reason ? ` (${result.reason})` : ''}`);
if (result.M14) console.log(`M-14 selección correcta: ${result.M14.correct} de ${result.M14.of}`);
if (result.M15) console.log(`M-15 activaciones incorrectas: ${result.M15.incorrect_activations} en ${result.M15.cases_with_incorrect} de ${result.M15.of} casos`);
if (result.partial_cases?.length) console.log(`Progreso guardado: ${result.partial_cases.length} de ${doc.cases.length} casos (no es una medición). Reanuda con --resume ${out}`);
console.log(`Informe: ${out}`);
process.exit(result.status === 'MEDIDO' ? 0 : 1);
