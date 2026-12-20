/**
 * D018-T10 · Proveedor NVIDIA acotado: guardia, petición mínima, clave solo en cabecera y ejecutor sin red por defecto.
 */
import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { AUTHORIZED_REMOTE_ENDPOINT, buildAgentInput, runEvaluation, validateProviderSpec, type EvalCase } from '../../scripts/lib/knowledge/behavior-eval.mjs';
import { EVAL_ENDPOINT, EVAL_ERROR_MESSAGE_MAX, EVAL_MAX_REQUESTS, EVAL_PROMPT_VERSION, buildChatRequest, checkEvalRequest, createNvidiaProvider, extractJsonText, type EvalTransport } from '../../scripts/lib/knowledge/eval-provider.mjs';
import { buildSkillCatalog } from '../../scripts/lib/knowledge/skill-retrieval.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const doc = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/knowledge/eval/D018-T10-cases.json'), 'utf8')) as { cases: EvalCase[] };
const catalog = buildSkillCatalog(ROOT);
const KEY = 'nvapi-CLAVE-DE-PRUEBA-NO-REAL';
const sandbox = { network: 'NONE', filesystem: 'READ_ONLY_EXCEPT_TMP', visible_inputs: ['case_intent', 'skill_catalog_headers'], untrusted_content: true, max_memory_mb: 512, max_seconds_per_case: 60 };
const reply = (content: string) => JSON.stringify({ choices: [{ message: { content } }] });
const input = buildAgentInput(doc.cases[0]!, catalog);

describe('guardia del endpoint autorizado', () => {
  const ok = { url: EVAL_ENDPOINT, method: 'POST', purpose: 'eval-behavior' };
  it('admite exactamente lo autorizado', () => expect(checkEvalRequest(ok).allowed).toBe(true));
  it('rechaza cualquier desviación', () => {
    const bad = [
      { ...ok, method: 'GET' }, { ...ok, purpose: 'otro' }, { ...ok, url: 'http://integrate.api.nvidia.com/v1/chat/completions' },
      { ...ok, url: 'https://api.nvidia.com/v1/chat/completions' }, { ...ok, url: `${EVAL_ENDPOINT}?x=1` }, { ...ok, url: 'https://integrate.api.nvidia.com:8443/v1/chat/completions' },
      { ...ok, url: 'https://integrate.api.nvidia.com/v1/models' }, { ...ok, url: 'https://integrate.api.nvidia.com/v1/chat/completions#a' },
      { ...ok, url: 'https://user:pw@integrate.api.nvidia.com/v1/chat/completions' }, { ...ok, url: 'https://integrate.api.nvidia.com.evil.test/v1/chat/completions' }, null, {},
    ];
    for (const b of bad) expect(checkEvalRequest(b as never).allowed, JSON.stringify(b)).toBe(false);
  });
  it('el contrato solo admite remoto con ese endpoint', () => {
    const spec = { provider_id: 'nvidia', kind: 'remote', model: 'm', endpoint: AUTHORIZED_REMOTE_ENDPOINT, timeout_ms: 60000, max_tokens: 512, max_cases: 36 };
    expect(validateProviderSpec(spec).ok).toBe(true);
    expect(validateProviderSpec({ ...spec, endpoint: 'https://api.openai.com/v1/chat/completions' }).ok).toBe(false);
    expect(validateProviderSpec({ ...spec, api_key: KEY }).ok).toBe(false);
  });
});

describe('petición mínima', () => {
  const req = buildChatRequest({ model: 'm', input, maxTokens: 256 });
  const body = JSON.parse(req.body);
  it('sin streaming, determinista y sin nada fuera de la intención y las cabeceras', () => {
    expect(body).toMatchObject({ model: 'm', max_tokens: 256, temperature: 0, stream: false });
    expect(body.messages).toHaveLength(2);
    expect(req.body).toContain(doc.cases[0]!.intent);
    expect(req.body).not.toMatch(/expected_activate|acceptable_activate|target_skill|case_id|\/mnt\/|process\.env|api_key|Bearer/i);
  });
  it('las cabeceras del catálogo van como dato no confiable', () => expect(body.messages[1].content).toContain('<datos_no_confiables>'));
});

describe('proveedor con transporte falso', () => {
  const mk = (transport: EvalTransport, key: string | null = KEY) => createNvidiaProvider({ model: 'm', maxTokens: 256, timeoutMs: 1000, transport, getKey: () => key ?? undefined });
  it('la clave va solo en la cabecera y la respuesta se devuelve limpia', async () => {
    const seen: Array<Parameters<EvalTransport>[0]> = [];
    const p = mk(async (r) => { seen.push(r); return { status: 200, body: reply('```json\n{"activate":["atlas-gitleaks"]}\n```') }; });
    expect(await p(input)).toBe('{"activate":["atlas-gitleaks"]}');
    expect(seen[0]!.headers.Authorization).toBe(`Bearer ${KEY}`);
    expect(seen[0]!.body).not.toContain(KEY);
    expect(seen[0]!.url).not.toContain(KEY);
  });
  it('HTTP 400/422 muestran un mensaje saneado y acotado; otros estados nunca', async () => {
    const code = async (status: number, body: string): Promise<string> => { try { await mk(async () => ({ status, body }))(input); return 'SIN_ERROR'; } catch (e) { return (e as { code: string }).code; } };
    expect(await code(400, '{"error":{"message":"max_tokens must be <= 2048"}}')).toBe('HTTP_400[max_tokens must be <= 2048]');
    expect(await code(422, '{"detail":[{"msg":"temperature not supported"},{"msg":"x"}]}')).toBe('HTTP_422[temperature not supported; x]');
    expect(await code(400, '{"message":"plano"}')).toBe('HTTP_400[plano]');
    expect(await code(400, 'no json')).toBe('HTTP_400');
    expect(await code(400, '{"error":{}}')).toBe('HTTP_400');
    expect(await code(401, `{"error":{"message":"clave ${KEY} inválida"}}`)).toBe('HTTP_401');
    expect(await code(429, '{"error":{"message":"slow down"}}')).toBe('HTTP_429');
    const secret = await code(400, JSON.stringify({ error: { message: `bad ${KEY} nvapi-ABCDEF123456 Bearer abc.def ${'a'.repeat(40)} [x]\nñ` } }));
    expect(secret).not.toContain(KEY);
    expect(secret).not.toMatch(/nvapi-|abc\.def|a{24}/);
    expect(secret).toBe('HTTP_400[bad [redactado] [redactado] Bearer [redactado] [redactado] x ?]');
    const long = await code(400, JSON.stringify({ error: { message: 'palabra '.repeat(100) } }));
    expect(long.length).toBeLessThanOrEqual('HTTP_400[]'.length + EVAL_ERROR_MESSAGE_MAX + 1);
    expect(long.endsWith('…]')).toBe(true);
  });
  it('sin clave no se envía nada', async () => {
    let called = false;
    await expect(mk(async () => { called = true; return { status: 200, body: '' }; }, null)(input)).rejects.toMatchObject({ code: 'NO_API_KEY' });
    expect(called).toBe(false);
  });
  it('errores HTTP, JSON roto y respuestas sin contenido fallan con un código y sin el cuerpo', async () => {
    await expect(mk(async () => ({ status: 401, body: `{"error":"clave ${KEY} inválida"}` }))(input)).rejects.toMatchObject({ code: 'HTTP_401', message: 'HTTP_401' });
    await expect(mk(async () => ({ status: 200, body: 'no json' }))(input)).rejects.toMatchObject({ code: 'RESPUESTA_NO_JSON' });
    await expect(mk(async () => ({ status: 200, body: JSON.stringify({ choices: [] }) }))(input)).rejects.toMatchObject({ code: 'RESPUESTA_SIN_CONTENIDO[finish=desconocido,razonamiento_aparte=no,tokens=n/d]' });
  });
  it('sin contenido: el diagnóstico trae metadatos y nunca el texto del razonamiento', async () => {
    const body = JSON.stringify({ choices: [{ finish_reason: 'length', message: { content: null, reasoning_content: 'SECRETO-DE-RAZONAMIENTO' } }], usage: { completion_tokens: 2048 } });
    const e = await mk(async () => ({ status: 200, body }))(input).catch((x) => x);
    expect(e.code).toBe('RESPUESTA_SIN_CONTENIDO[finish=length,razonamiento_aparte=si,tokens=2048]');
    expect(`${e.message}${e.code}`).not.toContain('SECRETO-DE-RAZONAMIENTO');
    const hostile = JSON.stringify({ choices: [{ finish_reason: 'x; rm -rf /', message: { content: '  ' } }] });
    expect((await mk(async () => ({ status: 200, body: hostile }))(input).catch((x) => x)).code).toContain('finish=desconocido');
  });
  it('no supera 36 peticiones', async () => {
    const p = mk(async () => ({ status: 200, body: reply('{"activate":[]}') }));
    for (let i = 0; i < EVAL_MAX_REQUESTS; i += 1) await p(input);
    await expect(p(input)).rejects.toMatchObject({ code: 'REQUEST_LIMIT' });
  });
  it('extractJsonText solo quita vallas', () => {
    expect(extractJsonText('{"activate":[]}')).toBe('{"activate":[]}');
    expect(extractJsonText('Claro: {"activate":[]}')).toBe('Claro: {"activate":[]}');
  });
});

describe('evaluación completa con un modelo simulado', () => {
  it('los 36 casos se miden de punta a punta y el informe no contiene la clave', async () => {
    const byIntent = new Map(doc.cases.map((c) => [c.intent, c]));
    const transport: EvalTransport = async (r) => {
      const intent = [...byIntent.keys()].find((i) => r.body.includes(JSON.stringify(i).slice(1, -1)))!;
      const c = byIntent.get(intent)!;
      return { status: 200, body: reply(JSON.stringify({ activate: c.expected_activate.length ? c.expected_activate : c.acceptable_activate.slice(0, 1) })) };
    };
    const p = createNvidiaProvider({ model: 'm', maxTokens: 256, timeoutMs: 1000, transport, getKey: () => KEY });
    const res = await runEvaluation({ cases: doc.cases, catalog, provider: p, sandbox });
    expect(res.status).toBe('MEDIDO');
    expect(res.per_case).toHaveLength(36);
    expect(res.M14!.correct).toBe(res.M14!.of);
    expect(res.M15!.incorrect_activations).toBe(0);
    expect(JSON.stringify(res)).not.toContain(KEY);
  });
  it('un fallo del proveedor da NO_MEDIDO, nunca un 0', async () => {
    const p = createNvidiaProvider({ model: 'm', maxTokens: 256, timeoutMs: 1000, transport: async () => ({ status: 429, body: '' }), getKey: () => KEY });
    const res = await runEvaluation({ cases: doc.cases, catalog, provider: p, sandbox });
    expect(res).toMatchObject({ status: 'NO_MEDIDO', M14: null, M15: null });
    expect(res.reason).toContain('HTTP_429');
  });
});

describe('reintentos de conexión', () => {
  const noConn = () => Object.assign(new Error('ETIMEDOUT'), { code: 'ETIMEDOUT', notConnected: true });
  const mk = (transport: EvalTransport, delays: number[] = []) => createNvidiaProvider({ model: 'm', maxTokens: 256, timeoutMs: 1000, transport, getKey: () => KEY, sleep: async (ms) => { delays.push(ms); } });
  it('reintenta si no llegó a conectar y no cuenta ese intento como enviado', async () => {
    let n = 0; const delays: number[] = [];
    const p = mk(async () => { n += 1; if (n <= 2) throw noConn(); return { status: 200, body: reply('{"activate":[]}') }; }, delays);
    expect(await p(input)).toBe('{"activate":[]}');
    expect(n).toBe(3);
    expect(delays).toEqual([1000, 3000]);
    expect(p.stats()).toEqual({ sent: 1, connection_retries: 2 });
  });
  it('tras 2 reintentos por caso se rinde con el código original', async () => {
    let n = 0;
    const p = mk(async () => { n += 1; throw noConn(); });
    await expect(p(input)).rejects.toMatchObject({ code: 'ETIMEDOUT' });
    expect(n).toBe(3);
    expect(p.stats()).toEqual({ sent: 0, connection_retries: 2 });
  });
  it('nunca reintenta lo que pudo llegar al servidor ni lo que no es un fallo de conexión', async () => {
    for (const e of [Object.assign(new Error('TIMEOUT'), { code: 'TIMEOUT' }), Object.assign(new Error('ECONNRESET'), { code: 'ECONNRESET', notConnected: false }), Object.assign(new Error('ADDRESS_FORBIDDEN'), { code: 'ADDRESS_FORBIDDEN' })]) {
      let n = 0;
      await expect(mk(async () => { n += 1; throw e; })(input)).rejects.toMatchObject({ code: e.code });
      expect(n, e.code).toBe(1);
    }
    let h = 0;
    await expect(mk(async () => { h += 1; return { status: 503, body: '' }; })(input)).rejects.toMatchObject({ code: 'HTTP_503' });
    expect(h).toBe(1);
  });
  it('tope de 10 reintentos por corrida', async () => {
    let n = 0;
    const p = mk(async () => { n += 1; throw noConn(); });
    for (let i = 0; i < 5; i += 1) await p(input).catch(() => undefined); // 5 casos × 2 reintentos = 10
    const before = n;
    await expect(p(input)).rejects.toMatchObject({ code: 'ETIMEDOUT' });
    expect(n - before).toBe(1); // sin reintentos restantes: un solo intento
    expect(p.stats().connection_retries).toBe(10);
  });
});

describe('reanudación tras un fallo', () => {
  const answer = (c: EvalCase) => ({ activate: c.expected_activate.length ? c.expected_activate : c.acceptable_activate.slice(0, 1) });
  it('el fallo conserva lo ya respondido y la reanudación solo pide los pendientes, con el mismo resultado', async () => {
    let n = 0;
    const flaky = async (inp: { case_intent: string }) => { n += 1; if (n === 6) throw Object.assign(new Error('x'), { code: 'ETIMEDOUT' }); return answer(doc.cases.find((c) => c.intent === inp.case_intent)!); };
    const first = await runEvaluation({ cases: doc.cases, catalog, provider: flaky as never, sandbox });
    expect(first).toMatchObject({ status: 'NO_MEDIDO', M14: null });
    expect(first.reason).toContain('ETIMEDOUT');
    expect(first.partial_cases).toHaveLength(5);
    let calls = 0;
    const ok = async (inp: { case_intent: string }) => { calls += 1; return answer(doc.cases.find((c) => c.intent === inp.case_intent)!); };
    const second = await runEvaluation({ cases: doc.cases, catalog, provider: ok as never, sandbox, completed: first.partial_cases });
    expect(calls).toBe(31);
    expect(second.status).toBe('MEDIDO');
    expect(second.resumed_cases).toBe(5);
    const full = await runEvaluation({ cases: doc.cases, catalog, provider: ok as never, sandbox });
    expect({ ...second, resumed_cases: undefined }).toEqual({ ...full, resumed_cases: undefined });
  });
  it('rechaza resultados previos manipulados o ajenos', async () => {
    const p = (async () => ({ activate: [] })) as never;
    for (const bad of [[{ case_id: 'no-existe', activated: [] }], [{ case_id: doc.cases[0]!.case_id, activated: ['skill-inventada'] }], [{ case_id: doc.cases[0]!.case_id }], 'x', [null]]) {
      const r = await runEvaluation({ cases: doc.cases, catalog, provider: p, sandbox, completed: bad as never });
      expect(r, JSON.stringify(bad)).toMatchObject({ status: 'NO_MEDIDO', reason: 'COMPLETADOS_INVALIDOS' });
    }
  });
});

describe('ejecutor y aislamiento de la red', () => {
  const run = (a: string[], env: Record<string, string> = {}) => spawnSync(process.execPath, ['scripts/knowledge-eval-run.mjs', ...a], { cwd: ROOT, encoding: 'utf8', env: { PATH: process.env.PATH ?? '', ...env } });
  it('por defecto es una simulación sin red', () => {
    const r = run(['--model', 'm']);
    expect(r.status).toBe(0);
    expect(r.stdout).toMatch(/Simulación \(sin red\).*36 peticiones/s);
  });
  it('acepta --max-tokens y --timeout-ms (no son credenciales)', () => {
    const r = run(['--model', 'nvidia/nemotron-3-super-120b-a12b', '--max-tokens', '2048', '--timeout-ms', '120000']);
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toContain('Simulación (sin red)');
  });
  it('--cases elige un conjunto de una lista cerrada (v1 o hard) y rechaza cualquier otra cosa', () => {
    const hard = run(['--model', 'm', '--cases', 'hard']);
    expect(hard.status, hard.stderr).toBe(0);
    expect(hard.stdout).toMatch(/Simulación \(sin red\).*36 peticiones/s);
    expect(run(['--model', 'm', '--cases', 'v1']).status).toBe(0);
    for (const bad of ['../../etc/passwd', 'D018-T10-cases-hard.json', 'toString', '']) expect(run(['--model', 'm', '--cases', bad]).status, bad).toBe(2);
  }, 60_000);
  it('--resume no mezcla informes de v1 con el conjunto hard (cases_sha256 distinto)', () => {
    const shaV1 = crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, 'docs/knowledge/eval/D018-T10-cases.json'), 'utf8')).digest('hex');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'evol-rs-'));
    const f = path.join(dir, 'r.json');
    fs.writeFileSync(f, JSON.stringify({ schema_version: 'evol-tool-atlas/eval-report/1', status: 'NO_MEDIDO', provider: { model: 'm' }, cases_sha256: shaV1, partial_cases: [{ case_id: doc.cases[0]!.case_id, activated: [] }] }));
    const r = run(['--model', 'm', '--cases', 'hard', '--resume', f]);
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/otro modelo u otros casos/);
  });
  it('--resume valida el informe y solo cuenta los casos pendientes', () => {
    const sha = crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, 'docs/knowledge/eval/D018-T10-cases.json'), 'utf8')).digest('hex');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'evol-rs-'));
    const mk = (o: object) => { const f = path.join(dir, `r${Math.random()}.json`); fs.writeFileSync(f, JSON.stringify({ schema_version: 'evol-tool-atlas/eval-report/1', status: 'NO_MEDIDO', provider: { model: 'm' }, cases_sha256: sha, prompt_version: EVAL_PROMPT_VERSION, partial_cases: [{ case_id: doc.cases[0]!.case_id, activated: [] }], ...o })); return f; };
    const good = run(['--model', 'm', '--resume', mk({})]);
    expect(good.status, good.stderr).toBe(0);
    expect(good.stdout).toContain('Reanudando: 1 casos ya respondidos; se enviarían solo 35');
    for (const bad of [{ provider: { model: 'otro' } }, { cases_sha256: 'x' }, { status: 'MEDIDO' }, { partial_cases: undefined }, { prompt_version: 1 }, { prompt_version: undefined }]) expect(run(['--model', 'm', '--resume', mk(bad)]).status).toBe(2);
    expect(run(['--model', 'm', '--resume', mk({ prompt_version: 1 })]).stderr).toMatch(/consigna v1 y la actual es v2/);
    expect(run(['--model', 'm', '--resume', path.join(dir, 'no-existe.json')]).status).toBe(2);
  }, 60_000);
  it('la consigna exige el evol_id exacto y su versión consta en el informe', () => {
    const body = JSON.parse(buildChatRequest({ model: 'm', input, maxTokens: 256 }).body) as { messages: { role: string; content: string }[] };
    expect(body.messages[0]!.content).toMatch(/EXACTAMENTE el valor del campo evol_id/);
    expect(body.messages[0]!.content).toMatch(/nunca uses el campo name/);
    expect(EVAL_PROMPT_VERSION).toBe(2);
    expect(fs.readFileSync(path.join(ROOT, 'scripts/knowledge-eval-run.mjs'), 'utf8')).toContain('prompt_version: EVAL_PROMPT_VERSION');
  });
  it('--live sin clave no envía nada y no revela nada', () => {
    const r = run(['--model', 'm', '--live']);
    expect(r.status).toBe(2);
    expect(r.stderr).toContain('NVIDIA_API_KEY');
  });
  it('rechaza una clave por argumento y un modelo vacío', () => {
    for (const a of [['--api-key', KEY], [`--api-key=${KEY}`], ['--key', KEY], ['--token', KEY], ['--secret=x'], ['--nvidia-api-key', KEY]]) {
      const r = run(['--model', 'm', ...a]);
      expect(r.status, a.join(' ')).toBe(2);
      expect(r.stderr).not.toContain(KEY);
    }
    expect(run([]).status).toBe(2);
  });
  it('el transporte marca notConnected solo para fallos previos al TLS', () => {
    const src = fs.readFileSync(path.join(ROOT, 'scripts/lib/knowledge/eval-transport.mjs'), 'utf8');
    expect(src).toMatch(/notConnected = !connected && \['ETIMEDOUT', 'ECONNREFUSED', 'EHOSTUNREACH', 'ENETUNREACH', 'EAI_AGAIN'\]/);
    expect(src).not.toMatch(/ECONNRESET|EPIPE/);
  });
  it('solo eval-transport importa red y la clave solo se lee en el ejecutor', () => {
    const dir = path.join(ROOT, 'scripts/lib/knowledge');
    const withNet = fs.readdirSync(dir).filter((f) => f.endsWith('.mjs') && /node:https|node:dns|node:net|fetch\s*\(/.test(fs.readFileSync(path.join(dir, f), 'utf8')));
    expect(withNet.sort()).toEqual(['eval-transport.mjs', 'github-transport.mjs']);
    const evalFiles = ['eval-provider.mjs', 'eval-transport.mjs', 'behavior-eval.mjs'];
    for (const f of evalFiles) expect(fs.readFileSync(path.join(dir, f), 'utf8'), f).not.toMatch(/process\.env/);
    const holders = ['scripts', 'src'].flatMap((d) => (fs.readdirSync(path.join(ROOT, d), { recursive: true }) as string[]).map((f) => path.join(d, f)))
      .filter((f) => /\.(mjs|ts)$/.test(f) && fs.readFileSync(path.join(ROOT, f), 'utf8').includes('process.env[EVAL_KEY_ENV]'));
    expect(holders).toEqual(['scripts/knowledge-eval-run.mjs']);
  });
});
