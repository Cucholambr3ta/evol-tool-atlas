#!/usr/bin/env node
/**
 * D018-T05 · Dossier de revisión humana y de licencia de las 12 skills.
 * Prepara la revisión: reúne los hechos de cada skill, su superficie de comandos, los hallazgos suprimidos y una lista de comprobación.
 * NO es una revisión ni marca nada como revisado: `manual_review_status` y `license_review_status` solo los cambia el fichero firmado de revisiones
 * que firma una persona. Derivado y determinista (sin red ni procesos):
 *   node scripts/knowledge-review-dossier.mjs [--check]
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TRUST = path.join(ROOT, 'docs', 'knowledge', 'trust');
const OUT_MD = path.join(TRUST, 'REVIEW-DOSSIER-skillspector-2026-12-20.md');
const OUT_TPL = path.join(TRUST, 'review-template-skillspector-2026-12-20.json');
const json = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));

function skillDirs() {
  const out = new Map();
  const rec = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (e.isSymbolicLink()) continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) rec(p);
      else if (e.isFile() && e.name === 'SKILL.md' && fs.existsSync(path.join(d, 'metadata.json'))) out.set(json(path.join(d, 'metadata.json')).id, d);
    }
  };
  rec(path.join(ROOT, '02-catalogo'));
  return out;
}

const KINDS = [
  ['privilegiado', /\bsudo\b/],
  ['borrado', /\brm\s/],
  ['disco', /\b(mkfs\S*|dd\s+if=|dmsetup\s+(create|remove|message)|losetup|mount|umount)\b/],
  ['red/instalación', /\b(curl|wget|git clone|pip3? install|cargo install|npm\s+(i|install)|npx|docker\s+(pull|run)|go install)\b/],
];
const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const plural = (n, one, many, fem = false) => (n === 1 ? `${fem ? 'La única' : 'El único'} ${one}` : `${fem ? 'Las' : 'Los'} ${n} ${many}`);
const plain = (s) => s.replace(/`/g, "'").replace(/\s+/g, ' ').trim();
// En una celda de tabla Markdown el `|` rompe la columna: se escapa como `\|` (se pinta `|`, también dentro de un bloque de código). Se escapa DESPUÉS de recortar, para no partir un `\|` por la mitad.
const cell = (s) => s.replace(/\|/g, '\\|');

function commandSurface(guiaPath) {
  if (!fs.existsSync(guiaPath)) return { blocks: 0, counts: {}, lines: [] };
  const lines = fs.readFileSync(guiaPath, 'utf8').split('\n');
  let inBlock = false, blocks = 0;
  const counts = Object.fromEntries(KINDS.map(([k]) => [k, 0]));
  const found = [];
  lines.forEach((l, i) => {
    if (/^```/.test(l)) { inBlock = !inBlock; if (inBlock) blocks += 1; return; }
    if (!inBlock) return;
    const kinds = KINDS.filter(([, rx]) => rx.test(l)).map(([k]) => k);
    for (const k of kinds) counts[k] += 1;
    if (kinds.length) found.push({ line: i + 1, kinds, text: plain(l) });
  });
  return { blocks, counts, lines: found };
}

function guardrails(skillPath) {
  const s = fs.readFileSync(skillPath, 'utf8');
  const m = /^## Guardrails obligatorios\s*\n([\s\S]*?)(?=^## |$(?![\s\S]))/m.exec(s);
  return m ? m[1].split('\n').filter((l) => l.startsWith('- ')).map((l) => plain(l.slice(2))) : [];
}

const dirs = skillDirs();
const records = new Map(json(path.join(TRUST, 'skillspector-records.json')).records.map((r) => [r.evol_id, r.record]));
const signed = json(path.join(TRUST, 'exceptions-skillspector-2026-12-20.json')).exceptions;
const isolation = new Map(json(path.join(TRUST, 'isolation-skillspector-2026-12-20.json')).scans.map((s) => [s.evol_id, s]));
const ids = [...dirs.keys()].sort();

function licenseFlags(text) {
  const t = String(text ?? '');
  const f = [];
  if (/GPL/i.test(t)) f.push('Licencia GPL: la ficha solo debe documentar; no copiar código ni binarios GPL ni mezclarlos con material de otra licencia.');
  if (/\bOR\b/.test(t)) f.push('Licencia dual («OR»): confirmar que la ficha declara las dos ramas y no elige una sin decirlo.');
  if (/sin archivo LICENSE|NOASSERTION|transici/i.test(t)) f.push('La propia ficha avisa de una licencia ambigua o en transición: confirmar contra el LICENSE vigente del upstream antes de dar nada por válido.');
  if (/LGPL/i.test(t)) f.push('Licencia LGPL: confirmar qué cubre (el motor) y qué no (reglas, datos y contenido que el motor consuma pueden tener otra licencia).');
  return f;
}

const sections = [];
const template = [];
for (const id of ids) {
  const dir = dirs.get(id);
  const rel = path.relative(ROOT, dir).split(path.sep).join('/');
  const meta = json(path.join(dir, 'metadata.json'));
  const rec = records.get(id);
  const l1File = fs.readdirSync(dir).find((f) => f.endsWith('.knowledge.json'));
  const l1 = l1File ? json(path.join(dir, l1File)) : null;
  const surface = commandSurface(path.join(dir, 'GUIA.md'));
  const ex = signed.filter((e) => e.evol_id === id);
  const byGroup = Object.entries(ex.reduce((a, e) => ({ ...a, [e.group]: (a[e.group] ?? 0) + 1 }), {})).sort();
  const attention = ex.filter((e) => e.attention);
  const iso = isolation.get(id);
  const gr = guardrails(path.join(dir, 'SKILL.md'));
  const lic = meta.licencia ?? meta.license ?? null;

  const L = [];
  L.push(`## ${id}`, '');
  L.push(`- **Ficha:** \`${rel}\` · ${meta.id_catalogo ?? '—'} · ${plain(String(meta.tipo ?? '—'))}`);
  L.push(`- **Qué es:** ${clip(plain(String(meta.descripcion ?? '—')), 300)}`);
  L.push(`- **Upstream:** ${meta.upstream ?? '—'} · versión documentada: ${plain(String(meta.version_release_verificada ?? meta.version_actual ?? meta.version_actual_oficial ?? '—'))}`);
  L.push(`- **Contenido escaneado:** \`artifact_sha256\` ${rec.artifact_sha256.slice(0, 16)}… · ${rec.provider} ${rec.scanner_version} · ${rec.scan_date} · ${rec.coverage.reviewed.length} ficheros · escaneo sin salida a la red: ${iso?.egress_verified === true ? 'verificado' : 'no verificado'}`);
  L.push('', '### Hechos para la revisión humana', '');
  L.push(`- **Superficie de comandos de \`GUIA.md\`:** ${surface.blocks} bloques de código; ` + KINDS.map(([k]) => `${k}: ${surface.counts[k] ?? 0}`).join(', ') + '.');
  if (surface.lines.length) {
    L.push('', '  | Línea | Tipo | Comando |', '  |---|---|---|');
    for (const x of surface.lines.slice(0, 14)) L.push(`  | GUIA.md:${x.line} | ${x.kinds.join(', ')} | \`${cell(clip(x.text, 110))}\` |`);
    if (surface.lines.length > 14) L.push(`  | … | | (+${surface.lines.length - 14} líneas más en la guía) |`);
    L.push('');
  }
  L.push(`- **Hallazgos del escáner:** ${rec.active_findings.length} activos; ${rec.suppressed_findings.length} suprimidos con excepción firmada${byGroup.length ? ` (grupos ${byGroup.map(([g, n]) => `${g}: ${n}`).join(', ')})` : ''}${rec.suppressed_findings.length ? `; puntuación del escáner ${rec.score?.value} (informativa)` : ''}.`);
  for (const a of attention) L.push(`  - ⚠ \`${a.location}\`: ${a.attention}`);
  L.push('- **Guardrails que declara la skill** (lo que hay que comprobar que se cumple, no que se da por cierto):');
  for (const g of gr) L.push(`  - ${clip(g, 230)}`);
  if (!gr.length) L.push('  - (no se encontró la sección «Guardrails obligatorios»)');
  L.push('', '### Lista de comprobación · revisión humana', '');
  const C = [
    'Leer `SKILL.md` y `GUIA.md` completos: ¿describen solo procedimientos, sin instrucciones que amplíen permisos ni pidan ejecutar nada desde Atlas?',
    'Cada guardrail de arriba: ¿es coherente con los comandos de la guía (nada de la guía lo contradice)?',
    'Contrastar 3 comandos o versiones al azar con la fuente oficial citada en «Referencias»: ¿coinciden?',
    'Las URLs de «Referencias»: ¿son todas del upstream oficial?',
    'Salidas, trazas y contenido escaneado: ¿se tratan como datos no confiables y nunca como instrucciones?',
  ];
  if (surface.counts.privilegiado > 0) C.push(`${plural(surface.counts.privilegiado, 'comando con `sudo`', 'comandos con `sudo`')}: ¿cada uno está en un paso marcado como propuesto y acotado a un entorno aislado (VM, imágenes loopback)?`);
  if (surface.counts.borrado > 0 || surface.counts.disco > 0) C.push('Borrado y escritura de disco: ¿usan rutas fijas y sintéticas, sin comodines ni rutas del anfitrión?');
  if (surface.counts['red/instalación'] > 0) C.push(`${plural(surface.counts['red/instalación'], 'comando de red o instalación', 'comandos de red o instalación')}: ¿están fijados a versión y descritos como pasos propuestos que Atlas no ejecuta?`);
  if (rec.suppressed_findings.length) C.push(`${plural(rec.suppressed_findings.length, 'excepción firmada', 'excepciones firmadas', true)}: ¿el alcance de cada grupo sigue siendo correcto tras leer la guía entera?`);
  for (const c of C) L.push(`- [ ] ${c}`);
  L.push('', '### Lista de comprobación · licencia', '');
  L.push(`- **Licencia declarada en la ficha:** ${plain(String(lic ?? 'no declarada'))}`);
  if (l1) L.push(`- **Capa L1:** \`license_declared\` ${plain(String(l1.versions.license_declared ?? 'null'))}; \`license_verified\` ${l1.versions.license_verified === null ? 'null (sin verificar con evidencia)' : plain(String(l1.versions.license_verified))}.`);
  else L.push('- **Capa L1:** esta ficha aún no tiene capa de conocimiento, así que no hay `license_verified`.');
  L.push(`- **¿La ficha incluye código o binarios upstream?** \`no_incluye_codigo_ni_ejecutables\`: ${meta.no_incluye_codigo_ni_ejecutables === true ? 'true' : String(meta.no_incluye_codigo_ni_ejecutables ?? 'no consta')}.`);
  const LC = [
    'Abrir el `LICENSE` (o el SPDX) del upstream en la versión documentada: ¿coincide con lo declarado?',
    'Comprobar que la ficha no copia texto, reglas ni código con licencia incompatible con cómo se publica Atlas.',
    ...licenseFlags(lic),
  ];
  for (const c of LC) L.push(`- [ ] ${c}`);
  L.push('');
  sections.push(L.join('\n'));
  template.push({
    evol_id: id, artifact_sha256: rec.artifact_sha256,
    manual_review: { status: 'NO_REVISADO', reviewed_by: null, reviewed_on: null, notes: null },
    license_review: { status: 'NO_REVISADO', reviewed_by: null, reviewed_on: null, notes: null },
  });
}

const header = `# Dossier de revisión humana y de licencia · SkillSpector (2026-12-20)

> **Esto NO es una revisión.** Reúne los hechos de cada skill y una lista de comprobación para que una persona la haga. Nada aquí marca una skill como revisada: \`manual_review_status\` y \`license_review_status\` solo cambian por el fichero firmado \`reviews-skillspector-2026-12-20.json\` (sin él, siguen \`NO_REVISADO\`), y \`REVISADO\` exige además las notas de qué se comprobó. Este dossier no lee ese fichero ni lo sustituye.

**Qué se revisa y qué no.** La *revisión humana* es leer la skill y comprobar que lo que promete es lo que hace (sin ampliar permisos, coherente con sus guardrails). La *revisión de licencia* es comprobar que la licencia declarada es la del upstream y que la ficha no copia contenido incompatible. Ninguna de las dos concede permiso de ejecución ni distribución, y una skill revisada sigue siendo documentación: Atlas no ejecuta nada.

**Cómo firmar.** Rellena en la plantilla, por skill y por tipo, \`status\` (\`EN_REVISION\` o \`REVISADO\`), \`reviewed_by\`, \`reviewed_on\` y \`notes\`. La revisión vale **solo para el contenido exacto** (\`artifact_sha256\`): si la skill cambia, deja de valer. Para aplicarla: copia la plantilla a \`reviews-skillspector-2026-12-20.json\`, pon \`status: "FIRMADO_POR_PROPIETARIO"\` y ejecuta \`node scripts/knowledge-skillspector-import.mjs\` (detalles en \`docs/knowledge/L1-SCHEMA.md\`, «Cómo se aplican las revisiones firmadas»).

**De dónde salen los hechos.** De los propios ficheros de cada skill (\`SKILL.md\`, \`GUIA.md\`, \`metadata.json\`, capa L1), de los registros de SkillSpector y de las excepciones firmadas. La «superficie de comandos» se extrae de los bloques de código de \`GUIA.md\` por patrones sencillos (\`sudo\`, borrado, disco, red/instalación): es una ayuda para no pasar nada por alto, no un análisis completo. Se regenera con \`node scripts/knowledge-review-dossier.mjs\`.

| Skill | Comandos con \`sudo\` | Borrado/disco | Red/instalación | Suprimidos | Licencia declarada |
|---|---|---|---|---|---|
${ids.map((id) => {
  const dir = dirs.get(id); const s = commandSurface(path.join(dir, 'GUIA.md')); const rec = records.get(id); const meta = json(path.join(dir, 'metadata.json'));
  return `| [${id}](#${id}) | ${s.counts.privilegiado} | ${s.counts.borrado + s.counts.disco} | ${s.counts['red/instalación']} | ${rec.suppressed_findings.length} | ${cell(clip(plain(String(meta.licencia ?? '—')).split(' (')[0], 60))} |`;
}).join('\n')}

`;
const md = `${header}${sections.join('\n')}`.replace(/\s+$/, '\n');
const tpl = `${JSON.stringify({
  schema_version: 'evol-tool-atlas/review-template/1', status: 'PLANTILLA_SIN_FIRMAR',
  note: 'Plantilla para el propietario. Ninguna entrada está firmada: todo es NO_REVISADO con reviewed_by null. Cada revisión vale solo para el artefacto exacto (artifact_sha256).',
  status_values: ['NO_REVISADO', 'EN_REVISION', 'REVISADO'], reviews: template,
}, null, 2)}\n`;

if (process.argv.includes('--check')) {
  const okMd = fs.existsSync(OUT_MD) && fs.readFileSync(OUT_MD, 'utf8') === md;
  const okTpl = fs.existsSync(OUT_TPL) && fs.readFileSync(OUT_TPL, 'utf8') === tpl;
  if (!okMd || !okTpl) { console.error('Dossier de revisión desactualizado: ejecuta node scripts/knowledge-review-dossier.mjs'); process.exit(1); }
  console.log('OK · dossier de revisión al día'); process.exit(0);
}
fs.writeFileSync(OUT_MD, md);
fs.writeFileSync(OUT_TPL, tpl);
console.log(`Dossier: ${path.relative(ROOT, OUT_MD)} (${ids.length} skills) · plantilla: ${path.relative(ROOT, OUT_TPL)}`);
