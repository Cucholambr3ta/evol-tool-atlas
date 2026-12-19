/**
 * D018-T06 · Recuperación contextual básica. Gate G4: la búsqueda tradicional sigue siendo el
 * respaldo y produce el mismo resultado; activar no concede permiso de ejecución.
 */
import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { SKILL_ENTRY_FIELDS, buildSkillCatalog, loadSkillBody, markActivated, preselect, retrieveSkills, traditionalSkillSearch } from '../../scripts/lib/knowledge/skill-retrieval.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const catalog = buildSkillCatalog(ROOT);

describe('D018-T06 · catálogo de metadatos mínimos', () => {
  it('cubre las 12 skills con los 11 metadatos mínimos y sin cuerpo cargado', () => {
    expect(catalog).toHaveLength(12);
    for (const e of catalog) {
      for (const k of SKILL_ENTRY_FIELDS) expect(e, `${e.evol_id}.${k}`).toHaveProperty(k);
      expect(e.skill_revision).toMatch(/^[0-9a-f]{64}$/);
      expect(e).not.toHaveProperty('body');
      expect(e.security_status).toBe('NO_EVALUADO');
      expect(e.distribution_authorization).toBe('NO_AUTORIZADO');
      expect(e.activation_authorization).toBe('NO_AUTORIZADO');
    }
    expect(new Set(catalog.map((e) => e.evol_id)).size).toBe(12);
  });
  it('es determinista', () => {
    expect(JSON.stringify(buildSkillCatalog(ROOT))).toBe(JSON.stringify(catalog));
  });
});

describe('D018-T06 · preselección explicable', () => {
  it('encuentra la skill por capacidad y explica por qué', () => {
    const r = retrieveSkills(catalog, { terms: ['secretos', 'git'] });
    expect(r.source).toBe('PRESELECCION');
    expect(r.results[0]).toMatchObject({ evol_id: 'gitleaks', state: 'PRESELECCIONADA' });
    expect((r.results[0] as { why: string[] }).why.length).toBeGreaterThan(0);
  });
  it('con términos declarados, el tipo por sí solo no basta', () => {
    expect(preselect(catalog, { terms: ['zzzz'], resource_type: 'cli' })).toEqual([]);
    expect(preselect(catalog, { terms: [], resource_type: 'cli' }).length).toBeGreaterThan(0);
  });
  it('orden determinista y límite respetado', () => {
    const a = preselect(catalog, { terms: ['rust'] }, { limit: 3 });
    expect(a.length).toBeLessThanOrEqual(3);
    expect(JSON.stringify(a)).toBe(JSON.stringify(preselect(catalog, { terms: ['rust'] }, { limit: 3 })));
    for (let i = 1; i < a.length; i++) expect(a[i - 1]!.score).toBeGreaterThanOrEqual(a[i]!.score);
  });
});

describe('D018-T06 · Gate G4 (respaldo tradicional)', () => {
  it('sin preselección cae al respaldo y devuelve exactamente la búsqueda tradicional', () => {
    const intent = { terms: ['atlas-gitleaks'] };
    const direct = traditionalSkillSearch(catalog, 'atlas-gitleaks');
    expect(direct.map((x) => x.evol_id)).toEqual(['gitleaks']);
    const viaRetrieve = retrieveSkills(catalog, { terms: ['qqqq-sin-resultados'] });
    expect(viaRetrieve.source).toBe('RESPALDO_TRADICIONAL');
    expect(viaRetrieve.results).toEqual(traditionalSkillSearch(catalog, 'qqqq-sin-resultados'));
    expect(intent.terms).toHaveLength(1);
  });
  it('la recuperación no modifica la búsqueda tradicional (misma salida antes y después)', () => {
    const before = JSON.stringify(traditionalSkillSearch(catalog, 'cargo'));
    retrieveSkills(catalog, { terms: ['cargo'] }); preselect(catalog, { terms: ['cargo'] });
    expect(JSON.stringify(traditionalSkillSearch(catalog, 'cargo'))).toBe(before);
  });
});

describe('D018-T06 · carga bajo demanda y permisos', () => {
  it('carga el cuerpo solo bajo demanda y rechaza rutas fuera de la raíz', () => {
    const entry = catalog.find((e) => e.evol_id === 'gitleaks')!;
    expect(loadSkillBody(ROOT, entry)).toContain('Gitleaks');
    expect(() => loadSkillBody(ROOT, { ...entry, ref: '../../etc/passwd' })).toThrow();
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sk-'));
    try { expect(() => loadSkillBody(tmp, { ...entry, ref: 'no-existe.md' })).toThrow(); } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  });
  it('activar NO concede permiso de ejecución ni de distribución', () => {
    const a = markActivated(catalog[0]!);
    expect(a).toMatchObject({ activated: true, execution_permission: 'NO_CONCEDIDO', distribution_permission: 'NO_CONCEDIDO' });
  });
  it('el módulo no contiene capacidad de red ni de ejecución', () => {
    const src = fs.readFileSync(path.join(ROOT, 'scripts', 'lib', 'knowledge', 'skill-retrieval.mjs'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(src).not.toMatch(/node:(http|https|net|dns|child_process)|\bfetch\s*\(|\bexec(Sync|File)\s*\(|(?<![.\w])exec\s*\(|\bspawn/);
  });
});
