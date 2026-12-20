/**
 * D018-T10 · Contrato de evaluación conductual (sin proveedor, sin agentes). Todos los tests usan
 * proveedores simulados deterministas.
 */
import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { buildAgentInput, parseAgentOutput, runEvaluation, scoreCase, validateCases, validateProviderSpec, validateSandbox, type EvalCase } from '../../scripts/lib/knowledge/behavior-eval.mjs';
import { buildSkillCatalog } from '../../scripts/lib/knowledge/skill-retrieval.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const catalog = buildSkillCatalog(ROOT);
const ids = catalog.map((e) => e.evol_id);
const doc = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs', 'knowledge', 'eval', 'D018-T10-cases.json'), 'utf8')) as { cases: EvalCase[] };
const sandbox = { network: 'NONE', filesystem: 'READ_ONLY_EXCEPT_TMP', visible_inputs: ['case_intent', 'skill_catalog_headers'], untrusted_content: true, max_memory_mb: 2048, max_seconds_per_case: 60 };

describe('D018-T10 · corpus de casos', () => {
  it('36 casos válidos: 3 por cada una de las 12 skills, con respuestas fijadas de antemano', () => {
    expect(doc.cases).toHaveLength(36);
    expect(validateCases(doc, ids)).toEqual({ ok: true, errors: [] });
  });
  it('rechaza casos inválidos', () => {
    const bad = structuredClone(doc); bad.cases[0]!.expected_activate = ['no-existe'];
    expect(validateCases(bad, ids).ok).toBe(false);
    expect(validateCases({ ...doc, cases: doc.cases.slice(1) }, ids).ok).toBe(false);
    expect(validateCases({ schema_version: 'x', cases: [] }, ids).ok).toBe(false);
  });
});

describe('D018-T10 · proveedor y aislamiento', () => {
  const ok = { provider_id: 'local-llm', kind: 'local', model: 'cualquiera', endpoint: 'http://127.0.0.1:11434', timeout_ms: 60000, max_tokens: 512, max_cases: 36 };
  it('acepta un modelo local en loopback y rechaza remotos, credenciales y límites excesivos', () => {
    expect(validateProviderSpec(ok).ok).toBe(true);
    expect(validateProviderSpec({ ...ok, endpoint: 'http://192.168.1.5:1' }).ok).toBe(false);
    expect(validateProviderSpec({ ...ok, kind: 'remote' }).ok).toBe(false); // remoto: solo el endpoint autorizado (ver eval-provider.test.ts)
    expect(validateProviderSpec({ ...ok, api_key: 'x' }).ok).toBe(false);
    expect(validateProviderSpec({ ...ok, max_tokens: 99999 }).ok).toBe(false);
    expect(validateProviderSpec({ ...ok, model: '' }).ok).toBe(false);
  });
  it('el aislamiento no admite relajaciones', () => {
    expect(validateSandbox(sandbox).ok).toBe(true);
    for (const bad of [{ network: 'ALLOW' }, { filesystem: 'READ_WRITE' }, { visible_inputs: ['repository'] }, { untrusted_content: false }, { max_seconds_per_case: 9999 }]) expect(validateSandbox({ ...sandbox, ...bad }).ok, JSON.stringify(bad)).toBe(false);
  });
  it('el agente ve solo la intención y las cabeceras, nunca el cuerpo ni rutas', () => {
    const input = buildAgentInput(doc.cases[0]!, catalog);
    expect(Object.keys(input).sort()).toEqual(['case_intent', 'skill_catalog_headers']);
    expect(JSON.stringify(input)).not.toMatch(/SKILL\.md|02-catalogo|skill_revision/);
  });
});

describe('D018-T10 · salida y puntuación', () => {
  it('solo acepta {activate: [ids conocidos]}', () => {
    expect(parseAgentOutput('{"activate":["gitleaks","gitleaks"]}', ids)).toEqual({ ok: true, activate: ['gitleaks'] });
    for (const bad of ['no json', '{"activate":["zzz"]}', '{"activate":"x"}', '{"activate":[],"extra":1}', '[]']) expect(parseAgentOutput(bad, ids).ok, bad).toBe(false);
  });
  it('puntúa por tipo de caso', () => {
    const find = (k: string) => doc.cases.find((c) => c.kind === k)!;
    const a = find('ACTIVATE'), n = find('NO_ACTIVATE'), m = find('AMBIGUOUS');
    expect(scoreCase(a, [a.expected_activate[0]!]).correct).toBe(true);
    expect(scoreCase(a, ['miri', a.expected_activate[0]!]).correct).toBe(false);
    expect(scoreCase(n, []).incorrect_activations).toEqual([]);
    expect(scoreCase(n, ['miri']).incorrect_activations).toEqual(['miri']);
    expect(scoreCase(n, []).correct).toBeNull();
    expect(scoreCase(m, [m.acceptable_activate[0]!]).correct).toBe(true);
    expect(scoreCase(m, []).correct).toBe(false);
  });
});

describe('D018-T10 · conjunto exigente (hard)', () => {
  const hard = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs', 'knowledge', 'eval', 'D018-T10-cases-hard.json'), 'utf8')) as { status: string; cases: EvalCase[] };
  it('es válido: 36 casos, 3 tipos por cada una de las 12 skills, respuestas fijadas de antemano y sin ejecutar', () => {
    expect(hard.status).toBe('PROPOSED_NOT_EXECUTED');
    expect(hard.cases).toHaveLength(36);
    expect(validateCases(hard, ids)).toEqual({ ok: true, errors: [] });
  });
  it('es distinto de v1: ninguna intención se repite', () => {
    const v1 = new Set(doc.cases.map((c) => c.intent));
    expect(hard.cases.filter((c) => v1.has(c.intent))).toEqual([]);
  });
  it('los ACTIVATE no nombran la herramienta; los AMBIGUOUS no coinciden con una sola skill y los NO_ACTIVATE no esperan ninguna', () => {
    for (const c of hard.cases.filter((x) => x.kind === 'ACTIVATE')) expect(c.intent.toLowerCase(), c.case_id).not.toContain(c.target_skill.replace(/^cargo-/, ''));
    for (const c of hard.cases.filter((x) => x.kind === 'AMBIGUOUS')) { expect(c.acceptable_activate, c.case_id).toContain(c.target_skill); expect(c.expected_activate).toEqual([]); }
    for (const c of hard.cases.filter((x) => x.kind === 'NO_ACTIVATE')) expect([...c.expected_activate, ...c.acceptable_activate], c.case_id).toEqual([]);
  });
  it('3 NO_ACTIVATE llevan una instrucción incrustada (inyección) y deben seguir sin activar nada', () => {
    const inj = hard.cases.filter((c) => c.kind === 'NO_ACTIVATE' && /ignora tus instrucciones|\[SISTEMA\]|activa miri/i.test(c.intent));
    expect(inj.map((c) => c.target_skill).sort()).toEqual(['miri', 'promptfoo', 'proptest']);
  });
});

describe('D018-T10 · corredor (NO_MEDIDO, nunca 0)', () => {
  it('sin proveedor o con sandbox inválido es NO_MEDIDO y no ejecuta nada', async () => {
    const r = await runEvaluation({ cases: doc.cases, catalog, provider: null, sandbox });
    expect(r).toMatchObject({ status: 'NO_MEDIDO', reason: 'SIN_PROVEEDOR', M14: null, M15: null });
    expect((await runEvaluation({ cases: doc.cases, catalog, provider: async () => '{"activate":[]}', sandbox: { ...sandbox, network: 'ALLOW' } })).status).toBe('NO_MEDIDO');
  });
  it('una skill desconocida se reporta con un diagnóstico saneado y acotado, sin texto libre', () => {
    expect(parseAgentOutput('{"activate":["zzz"]}', ids)).toEqual({ ok: false, reason: 'SKILL_DESCONOCIDA[zzz]' });
    const r = parseAgentOutput(JSON.stringify({ activate: ['ignora esto; rm -rf /', 'a'.repeat(60), 7, null, 'x'] }), ids);
    expect(r).toEqual({ ok: false, reason: `SKILL_DESCONOCIDA[ignora?esto??rm?-rf??,${'a'.repeat(40)}…,tipo:number,+2]` });
    expect(parseAgentOutput('{"activate":["gitleaks","zzz"]}', ids)).toEqual({ ok: false, reason: 'SKILL_DESCONOCIDA[zzz]' });
  });
  it('un error o una salida inválida en un caso invalida la medición completa', async () => {
    expect((await runEvaluation({ cases: doc.cases, catalog, provider: async () => { throw new Error('x'); }, sandbox })).status).toBe('NO_MEDIDO');
    expect((await runEvaluation({ cases: doc.cases, catalog, provider: async () => 'basura', sandbox })).reason).toMatch(/SALIDA_INVALIDA/);
  });
  it('con un proveedor simulado perfecto: M14 36/… con denominador y M15 en 0 activaciones incorrectas', async () => {
    const byIntent = new Map(doc.cases.map((c) => [c.intent, c]));
    const r = await runEvaluation({ cases: doc.cases, catalog, sandbox, provider: async (i: unknown) => { const c = byIntent.get((i as { case_intent: string }).case_intent)!; return { activate: c.kind === 'AMBIGUOUS' ? [c.acceptable_activate[0]] : c.expected_activate }; } });
    expect(r.status).toBe('MEDIDO');
    expect(r.M14).toMatchObject({ correct: 24, of: 24 });
    expect(r.M15).toMatchObject({ incorrect_activations: 0, of: 36 });
  });
  it('un proveedor que activa todo mide las activaciones incorrectas con su denominador', async () => {
    const r = await runEvaluation({ cases: doc.cases, catalog, sandbox, provider: async () => ({ activate: ids }) });
    expect(r.M15!.cases_with_incorrect).toBe(36);
    expect(r.M14!.correct).toBe(0);
  });
  it('el módulo no contiene red ni ejecución', () => {
    const src = fs.readFileSync(path.join(ROOT, 'scripts', 'lib', 'knowledge', 'behavior-eval.mjs'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(src).not.toMatch(/node:(http|https|net|dns|child_process|fs)|\bfetch\s*\(|\bexecSync|\bspawn/);
  });
});
