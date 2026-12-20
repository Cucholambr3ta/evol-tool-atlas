/**
 * D018-T05 · Dossier de revisión: prepara la revisión humana y de licencia, pero no marca nada como revisado.
 */
import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const T = path.join(ROOT, 'docs', 'knowledge', 'trust');
const read = (f: string) => fs.readFileSync(path.join(T, f), 'utf8');
type Review = { status: string; reviewed_by: string | null; reviewed_on: string | null; notes: string | null };
const tpl = JSON.parse(read('review-template-skillspector-2026-12-20.json')) as { schema_version: string; status: string; status_values: string[]; reviews: { evol_id: string; artifact_sha256: string; manual_review: Review; license_review: Review }[] };
const records = JSON.parse(read('skillspector-records.json')) as { records: { evol_id: string; record: { artifact_sha256: string; manual_review_status: string; license_review_status: string; suppressed_findings: unknown[] } }[] };
const dossier = read('REVIEW-DOSSIER-skillspector-2026-12-20.md');

describe('D018-T05 · plantilla de revisión', () => {
  it('cubre las 12 skills con el artefacto exacto, sin firmar y sin nada revisado', () => {
    expect(tpl.schema_version).toBe('evol-tool-atlas/review-template/1');
    expect(tpl.status).toBe('PLANTILLA_SIN_FIRMAR');
    expect(tpl.status_values).toEqual(['NO_REVISADO', 'EN_REVISION', 'REVISADO']);
    expect(tpl.reviews.map((r) => r.evol_id)).toEqual(records.records.map((r) => r.evol_id));
    for (const r of tpl.reviews) {
      const rec = records.records.find((x) => x.evol_id === r.evol_id)!.record;
      expect(r.artifact_sha256, r.evol_id).toBe(rec.artifact_sha256);
      for (const k of ['manual_review', 'license_review'] as const) {
        expect(r[k], `${r.evol_id}.${k}`).toEqual({ status: 'NO_REVISADO', reviewed_by: null, reviewed_on: null, notes: null });
      }
    }
  });
  it('ningún registro está REVISADO: el dossier prepara, la firma del propietario es lo único que cambia el estado', () => {
    for (const { evol_id: id, record: r } of records.records) {
      expect(['NO_REVISADO', 'EN_REVISION'], id).toContain(r.manual_review_status);
      expect(['NO_REVISADO', 'EN_REVISION'], id).toContain(r.license_review_status);
    }
  });
});

describe('D018-T05 · dossier de revisión', () => {
  it('dice claramente que no es una revisión y tiene una sección por skill con sus dos listas', () => {
    expect(dossier).toMatch(/Esto NO es una revisión/);
    expect(dossier).toMatch(/solo cambian por el fichero firmado `reviews-skillspector-2026-12-20.json`/);
    expect(dossier).toMatch(/sin él, siguen `NO_REVISADO`/);
    for (const { evol_id: id } of records.records) {
      expect(dossier, id).toContain(`\n## ${id}\n`);
    }
    expect((dossier.match(/### Lista de comprobación · revisión humana/g) ?? []).length).toBe(12);
    expect((dossier.match(/### Lista de comprobación · licencia/g) ?? []).length).toBe(12);
    expect(dossier).not.toMatch(/- \[x\]/i);
  });
  it('recoge lo que hay que mirar con más cuidado: sudo, supresiones, replay-log y licencias ambiguas', () => {
    expect(dossier).toMatch(/GUIA\.md:130/);
    expect(dossier).toMatch(/Ejecuta como root un binario compilado localmente/);
    expect(dossier).toMatch(/Licencia GPL/);
    expect(dossier).toMatch(/licencia ambigua o en transición/);
    expect(dossier).toMatch(/LGPL/);
    const total = records.records.reduce((n, r) => n + r.record.suppressed_findings.length, 0);
    const active = records.records.reduce((n, r) => n + (r.record as unknown as { active_findings: unknown[] }).active_findings.length, 0);
    expect(total + active).toBe(47); // los 47 hallazgos, suprimidos o pendientes de renovar la excepción
  });
  it('no filtra rutas locales ni afirma que algo sea seguro', () => {
    expect(dossier).not.toMatch(/\/home\/|\/mnt\/evol/);
    expect(dossier).not.toMatch(/\bSAFE\b|es seguro|está revisad[ao]/i);
  });
  it('las tablas de comandos conservan la tubería `|` escapada y reproducen la línea real de GUIA.md', () => {
    let rows = 0;
    let withPipe = 0;
    for (const section of dossier.split(/\n## /).slice(1)) {
      const dir = /\*\*Ficha:\*\* `([^`]+)`/.exec(section)![1]!;
      const guia = fs.readFileSync(path.join(ROOT, dir, 'GUIA.md'), 'utf8').split('\n');
      for (const row of section.split('\n').filter((l) => /^ {2}\| GUIA\.md:\d+ \|/.test(l))) {
        const cells = row.trim().replace(/^\|\s*|\s*\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim());
        expect(cells, row).toHaveLength(3); // una `|` sin escapar partiría la fila en más columnas
        const line = Number(/GUIA\.md:(\d+)/.exec(cells[0]!)![1]);
        const shown = cells[2]!.replace(/^`|`$/g, '').replace(/\\\|/g, '|');
        const real = guia[line - 1]!.replace(/`/g, "'").replace(/\s+/g, ' ').trim();
        expect(shown.endsWith('…') ? real.startsWith(shown.slice(0, -1)) : real === shown, `${dir} GUIA.md:${line}`).toBe(true);
        rows += 1;
        if (shown.includes('|')) withPipe += 1;
      }
    }
    expect(rows).toBeGreaterThan(50);
    expect(withPipe).toBeGreaterThanOrEqual(3); // dm-flakey, dm-log-writes y promptfoo
    expect(dossier).not.toMatch(/targets \/ grep|--help \/ head/); // el `|` ya no se pinta como `/`
  });
  it('está al día con las skills, los registros y las excepciones', () => {
    const r = spawnSync(process.execPath, ['scripts/knowledge-review-dossier.mjs', '--check'], { cwd: ROOT, encoding: 'utf8' });
    expect(r.status, r.stderr).toBe(0);
  }, 60_000);
});
