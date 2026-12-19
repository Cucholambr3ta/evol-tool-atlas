/**
 * D018-T09 · Vistas de conocimiento: solo se agregan; los datos derivados están al día y no se afirma nada que no exista.
 */
import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { parseHashRoute } from '../../src/lib/router';
import { getKnowledgeRecord, identityLabel, knowledgeData, shortLicense, skillForTool } from '../../src/lib/knowledge-data';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8');

describe('D018-T09 · rutas aditivas', () => {
  it('las tres rutas nuevas resuelven y las existentes no cambian', () => {
    expect(parseHashRoute('#/conocimiento')).toEqual({ name: 'knowledge' });
    expect(parseHashRoute('#/skills')).toEqual({ name: 'skills' });
    expect(parseHashRoute('#/confianza')).toEqual({ name: 'trust' });
    expect(parseHashRoute('')).toEqual({ name: 'dashboard' });
    expect(parseHashRoute('#/categorias')).toEqual({ name: 'categories' });
    expect(parseHashRoute('#/acerca')).toEqual({ name: 'about' });
    expect(parseHashRoute('#/no-existe').name).toBe('not-found');
  });
});

describe('D018-T09 · datos derivados', () => {
  it('knowledge-view.json está al día con L1, skills y registro de confianza', () => {
    const r = spawnSync(process.execPath, ['scripts/build-knowledge-view-data.mjs', '--check'], { cwd: ROOT, encoding: 'utf8' });
    expect(r.status, r.stderr).toBe(0);
  });
  it('refleja solo lo que existe: 6 fichas con L1, 12 skills, 0 evaluadas', () => {
    expect(knowledgeData.totals).toEqual({ records_with_l1: 6, skills: 12, trust_evaluated: 0 });
    expect(knowledgeData.records).toHaveLength(6);
    expect(knowledgeData.trust.every((t) => t.verdict === 'NO_EVALUADO')).toBe(true);
  });
  it('ninguna identidad está confirmada y la versión probada no se inventa', () => {
    for (const r of knowledgeData.records) {
      expect(r.identity_status).not.toBe('CONFIRMADA');
      expect(r.tested_version).toBeNull();
      expect(r.license_verified).toBeNull();
    }
  });
  it('accesores y etiquetas', () => {
    expect(getKnowledgeRecord('gitleaks')?.persistent_id).toBe('github:119190187');
    expect(getKnowledgeRecord('no-existe')).toBeUndefined();
    expect(skillForTool('gitleaks')?.name).toBe('atlas-gitleaks');
    expect(identityLabel('PROPUESTA')).toBe('Propuesta');
    expect(shortLicense(null)).toBe('—');
    expect(shortLicense('MIT (verificada en API)')).toBe('MIT');
  });
});

describe('D018-T09 · invariantes de la PWA', () => {
  const views = read('src/views/knowledge.ts') + read('src/lib/knowledge-data.ts');
  it('las vistas no usan innerHTML, estilos en línea ni colores hex', () => {
    expect(views).not.toMatch(/innerHTML|\.style\.|setAttribute\('style'|cssText/);
    expect(views).not.toMatch(/#[0-9a-fA-F]{6}\b/);
  });
  it('las entradas de menú nuevas van al final y las existentes no se reordenan', () => {
    const app = read('src/app.ts');
    const keys = [...app.matchAll(/\{ key: '([a-z]+)', href: '#\//g)].map((m) => m[1]);
    expect(keys.slice(0, 6)).toEqual(['dashboard', 'categories', 'search', 'favorites', 'offline', 'about']);
    expect(keys.slice(6, 9)).toEqual(['knowledge', 'skills', 'trust']);
  });
  it('las cifras de la portada no se tocan: el bloque nuevo no usa kpi-value', () => {
    const dash = read('src/views/dashboard.ts');
    expect((dash.match(/kpi-value/g) ?? []).length).toBe(4);
  });
  it('las vistas nuevas no usan red ni lectura de catálogos fuera del bundle', () => {
    expect(views).not.toMatch(/fetch\s*\(|XMLHttpRequest|WebSocket/);
  });
});
