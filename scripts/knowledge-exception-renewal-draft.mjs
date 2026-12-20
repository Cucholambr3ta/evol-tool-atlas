#!/usr/bin/env node
/**
 * D018-T05 · Borrador SIN FIRMAR para renovar excepciones que dejaron de valer porque la skill cambió.
 * Una excepción firmada vale solo para el `artifact_sha256` exacto. Si la skill cambia, el importador no la aplica y el hallazgo
 * vuelve a estar activo. Este script lista, por skill con hallazgos activos cuyo identificador ya tuvo una excepción firmada sobre
 * otro contenido, una entrada nueva sin firmar (reviewed_by y decision null) ligada al contenido actual, con la decisión anterior
 * como referencia. NO firma nada ni aplica nada. Derivado y determinista, sin red ni procesos:
 *   node scripts/knowledge-exception-renewal-draft.mjs [--check]
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TRUST = path.join(ROOT, 'docs', 'knowledge', 'trust');
const OUT = path.join(TRUST, 'exceptions-renewal-draft-skillspector-2026-12-20.json');
const json = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));

const records = json(path.join(TRUST, 'skillspector-records.json')).records;
const signed = json(path.join(TRUST, 'exceptions-skillspector-2026-12-20.json')).exceptions;

const drafts = [];
for (const { evol_id: id, record } of [...records].sort((a, b) => a.evol_id.localeCompare(b.evol_id))) {
  const current = signed.filter((e) => e.evol_id === id && e.artifact_sha256 === record.artifact_sha256);
  const previous = signed.filter((e) => e.evol_id === id && e.artifact_sha256 !== record.artifact_sha256);
  if (previous.length === 0) continue;
  const covered = new Set(current.map((e) => e.finding_id));
  for (const f of record.active_findings) {
    if (covered.has(f.id)) continue;
    const prev = previous.find((e) => e.finding_id === f.id);
    if (!prev) continue; // hallazgo nuevo: necesita su propio borrador y su propia revisión, no una renovación
    const { artifact_sha256: prevSha, decision, reviewed_by: by, reviewed_on: on, ...rest } = prev;
    drafts.push({
      ...rest,
      artifact_sha256: record.artifact_sha256,
      reviewed_by: null, reviewed_on: null, decision: null,
      previous: { artifact_sha256: prevSha, decision, reviewed_by: by, reviewed_on: on },
    });
  }
}
const out = `${JSON.stringify({
  schema_version: 'evol-tool-atlas/trust-exception-renewal-drafts/1',
  status: 'BORRADOR_SIN_FIRMAR',
  note: 'Renovación de excepciones que dejaron de valer porque la skill cambió. Ninguna entrada está firmada ni aplicada. Para firmar: rellena reviewed_by, reviewed_on y decision (ACEPTAR o RECHAZAR) de cada entrada, quita el bloque previous y añádelas a exceptions-skillspector-2026-12-20.json (las antiguas se conservan como historial). Cada una vale solo para el artifact_sha256 actual. Un hallazgo nuevo, que no tuvo excepción antes, no aparece aquí: necesita su propia revisión.',
  drafts,
}, null, 2)}\n`;

if (process.argv.includes('--check')) {
  if (!fs.existsSync(OUT) || fs.readFileSync(OUT, 'utf8') !== out) { console.error('Borrador de renovación desactualizado: ejecuta node scripts/knowledge-exception-renewal-draft.mjs'); process.exit(1); }
  console.log('OK · borrador de renovación al día'); process.exit(0);
}
fs.writeFileSync(OUT, out);
console.log(`Borrador de renovación: ${path.relative(ROOT, OUT)} · ${drafts.length} entradas sin firmar (${[...new Set(drafts.map((d) => d.evol_id))].join(', ') || 'ninguna'})`);
