#!/usr/bin/env node
/**
 * D018-T10 · Evaluación conductual de skills con la API de NVIDIA (autorizada por el propietario, 2026-12-19).
 * Por defecto NO hace red (simulación). `--live` envía hasta 36 peticiones POST a integrate.api.nvidia.com.
 * La clave se lee SOLO de la variable de entorno NVIDIA_API_KEY: no se acepta por argumento, no se escribe en
 * ningún fichero ni informe. Fuera del build y de `npm run check`.
 *   node scripts/knowledge-eval-run.mjs --model <id> [--live] [--timeout-ms 60000] [--max-tokens 512] [--out <informe.json>]
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { AUTHORIZED_REMOTE_ENDPOINT, runEvaluation, validateCases, validateProviderSpec } from './lib/knowledge/behavior-eval.mjs';
import { buildSkillCatalog } from './lib/knowledge/skill-retrieval.mjs';
import { EVAL_KEY_ENV, EVAL_MAX_REQUESTS, buildChatRequest, createNvidiaProvider } from './lib/knowledge/eval-provider.mjs';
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
const casesText = fs.readFileSync(path.join(ROOT, 'docs', 'knowledge', 'eval', 'D018-T10-cases.json'), 'utf8');
const doc = JSON.parse(casesText);
const catalog = buildSkillCatalog(ROOT);
const caseCheck = validateCases(doc, catalog.map((e) => e.evol_id));
if (!caseCheck.ok) { console.error(`Casos inválidos: ${caseCheck.errors.join('; ')}`); process.exit(2); }

if (!live) {
  const sample = buildChatRequest({ model, input: buildAgentInput(doc.cases[0], catalog), maxTokens });
  console.log(`Simulación (sin red). Con --live se enviarían ${doc.cases.length} peticiones POST a ${AUTHORIZED_REMOTE_ENDPOINT} con el modelo «${model}».`);
  console.log(`Cada petición lleva solo la intención del caso y las cabeceras de ${catalog.length} skills (${sample.body.length} bytes la primera). Sin credenciales en el cuerpo.`);
  console.log(`Para ejecutar: exporta ${EVAL_KEY_ENV} en tu terminal y añade --live.`);
  process.exit(0);
}
if (!process.env[EVAL_KEY_ENV]) { console.error(`Falta la variable de entorno ${EVAL_KEY_ENV}. No se envió nada.`); process.exit(2); }

const { createEvalTransport } = await import('./lib/knowledge/eval-transport.mjs');
const provider = createNvidiaProvider({ model, maxTokens, timeoutMs, transport: createEvalTransport(), getKey: () => process.env[EVAL_KEY_ENV] });
const result = await runEvaluation({ cases: doc.cases, catalog, provider, sandbox });
const report = {
  schema_version: 'evol-tool-atlas/eval-report/1',
  generated_at: new Date().toISOString(),
  provider: { provider_id: 'nvidia', kind: 'remote', endpoint: AUTHORIZED_REMOTE_ENDPOINT, model, timeout_ms: timeoutMs, max_tokens: maxTokens },
  cases_sha256: crypto.createHash('sha256').update(casesText).digest('hex'),
  cases: doc.cases.length,
  ...result,
  limits: 'Mide cómo un modelo concreto elige skills a partir de sus cabeceras; no mide la calidad de las skills ni autoriza ejecutar herramientas. Los conteos no son un porcentaje de población.',
};
const out = opt('--out', path.join(os.homedir(), '.cache', 'evol-tool-atlas', 'knowledge-eval', `eval-${Date.now()}.json`));
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, `${JSON.stringify(report, null, 2)}\n`, { mode: 0o600 });
console.log(`Estado: ${result.status}${result.reason ? ` (${result.reason})` : ''}`);
if (result.M14) console.log(`M-14 selección correcta: ${result.M14.correct} de ${result.M14.of}`);
if (result.M15) console.log(`M-15 activaciones incorrectas: ${result.M15.incorrect_activations} en ${result.M15.cases_with_incorrect} de ${result.M15.of} casos`);
console.log(`Informe: ${out}`);
process.exit(result.status === 'MEDIDO' ? 0 : 1);
