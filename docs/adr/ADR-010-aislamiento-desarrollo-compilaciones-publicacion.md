# ADR-010 — Aislamiento de desarrollo, compilaciones y publicación

> **ADR aceptado — regularización retrospectiva (D018-G0-B, formalizado el 2026-12-11 por autorización RAT-16).** Integrado en `main` el 2026-12-19 (PR #16, merge `8a5ef45a`). No acredita retroactivamente fechas ni actos de aprobación no recuperados.

## Identificación
- **ID canónico:** ADR-010
- **Alias histórico:** D006-ADR-010
- **Título acreditado:** Separación desarrollo/publicación (D006-ADR-010; en D007: «Aislamiento de compilaciones»)
- **Título provisional identificado:** Aislamiento de desarrollo, compilaciones y publicación
- **Colisión de numeración:** en D001, ADR-009 y ADR-010 designaban otras decisiones (espacio legacy-D001, sin vigencia normativa) (RAT-01).

## Estado
- **Estado:** Aceptado — regularización retrospectiva (RAT-02); formalizado el 2026-12-11. Integrado en `main` el 2026-12-19 (PR #16).
- **Naturaleza:** DECISION_ARQUITECTONICA
- **Vigencia:** VIGENTE
- **Carácter:** Decisión vigente en los términos de este candidato, una vez integrada y publicada la versión normativa.

| Dimensión | Estado |
| --- | --- |
| Decisión recuperada (G0-A) | PARCIALMENTE_RECUPERADA |
| Ratificación humana | RAT-01..RAT-14 ratificadas con precisiones el 2026-12-11 (RAT-15 resuelta por enmienda de ADR-017 el 2026-12-19; RAT-16 autorizada) |
| Documento normativo | Este documento (D018-G0-B v1.0.0, materializado 2026-12-11) |
| Formalización | 2026-12-11 (RAT-16 autorizada por el propietario) |
| Integración efectiva | 2026-12-19 (PR #16, merge `8a5ef45a`) |
| Publicación | NO_APLICA |

## Procedencia
- **Primera referencia conservada:** D006.1 «Decisiones permanentes» [E010-01]
- **Método:** lectura estática (grep/rg/sed equivalentes) de los documentos de entrega; no se ejecutó ni importó ningún generador histórico.
- **Precisión ratificada:** la regularización documental no constituye acreditación retroactiva de fechas o actos de aprobación no recuperados.

## Fecha histórica acreditada
NO_ACREDITADO como fecha de decisión. Primer documento conservado que la registra: D006.1 (fecha de archivo 2026-12-06, no necesariamente fecha de aprobación).

## Fechas y actos (separados)
| Acto | Fecha |
| --- | --- |
| Aprobación histórica | NO_ACREDITADA (detalle en «Fecha histórica acreditada») |
| Materialización documental | 2026-12-11 (borrador G0-A y candidato G0-B) |
| Ratificación actual (acto humano) | 2026-12-11 |
| Formalización | 2026-12-11 |
| Integración | 2026-12-19 |

Las fechas anteriores no se atribuyen retroactivamente: la fecha de formalización e integración será la de los actos reales, aún inexistentes.

## Contexto
- La compilación, la copia de catálogo, la verificación y los E2E estaban acoplados a dist/, la carpeta servida por la PWA estable [E010-02][E010-03].
- D006.1 enumera como decisión permanente 'separar desarrollo y publicación' [E010-01] y propone INFRA-01 (ATLAS_OUT_DIR) como remedio técnico [E010-04][E010-05].

## Decisión
- Separar desarrollo, integración y publicación: ningún candidato modifica el dist/ servido por la PWA estable durante el desarrollo ni la validación.
- Los candidatos se compilan y verifican en destinos aislados mediante ATLAS_OUT_DIR, mecanismo vigente implementado por INFRA-01 (PR #13) para este principio (RAT-04).
- La publicación estable parte de main integrada y verificada, bajo autorización específica de publicación.
- No se alteran servicios ni gobernanza existentes (systemd, timers, hooks, CI, Ruleset) sin autorización específica.
- La separación de las autorizaciones de edición, integración y publicación NO se define aquí: reside en la fuente única de gobernanza (EVOL_ADR_GOVERNANCE, C04/RAT-05).

## Justificación
- Proteger la PWA estable de efectos colaterales del desarrollo y permitir verificar candidatos sin afectar al servicio [E010-02][E010-16].

## Alternativas acreditadas
NO_ACREDITADO. No se localizó un análisis de alternativas (el D006 original no se conserva).

## Consecuencias
- Positivas: compilaciones aisladas, publicación reversible, estable intacta (verificada por comparación de dist/).
- Coste: toda tarea debe indicar un destino aislado; la Metodología con dist/ sin ATLAS_OUT_DIR queda bloqueada por el Curator [E010-23].

## Invariantes
- Invariante arquitectónico: el candidato no modifica el dist/ estable servido; la compilación de candidatos usa un destino aislado distinto de dist/.
- Invariante arquitectónico: la publicación estable parte de main integrada y verificada.
- Invariante de protección: no se tocan servicios ni gobernanza existentes sin autorización específica.

## Excepciones
- Ninguna acreditada. El comportamiento por defecto sin ATLAS_OUT_DIR (dist) existe solo por compatibilidad con CI, main y el servicio [E010-11]; no autoriza compilar sobre dist/ durante desarrollo.

## Criterios de cumplimiento
- Evidencia de que dist/ estable es idéntico antes y después de las pruebas aisladas.
- Uso de ATLAS_OUT_DIR distinto de dist/ en toda compilación de candidato.
- Pruebas unitarias de INFRA-01 y rechazo de destinos inválidos [E010-12][E010-24][E010-25].

## Clasificación del contenido
**Invariantes arquitectónicos:** los tres anteriores.

**Configuración operativa (no invariante):** valor por defecto `dist` cuando ATLAS_OUT_DIR no se define; destinos `dist-*` de primer nivel; puertos 4173 (estable), 4174 (E2E) y 4175 (preview); preview en loopback con strictPort. Pueden cambiar sin enmendar este ADR.

**Procedimientos:** respaldo externo verificable previo, promoción controlada, capacidad de reversión y revisión diferencial. Se aplican por la autorización específica de cada publicación; no son permisos permanentes.

## Evidencia histórica
Cada fila apunta a un archivo y línea verificados en la generación; el SHA-256 completo está en `EVOL_ADR_HISTORICAL_EVIDENCE.json`.

| ID | Entrega | Archivo:línea | SHA-256 (archivo) | Extracto | Interpretación | Estado |
| --- | --- | --- | --- | --- | --- | --- |
| E009-14 | D001 | `EVOL_D001_GENERATOR.mjs:L183` | `7c8b9017fd9133f9…` | ["ADR-010","Respaldo MJS, MD y HTML","Continuidad documental"] | En D001 'ADR-010' designaba OTRA decisión (respaldo documental): colisión de numeración. | CONTEXTO (REGISTRO) |
| E010-01 | D006.1 | `EVOL_D006_1_GENERATOR.mjs:L73` | `038a761e7bad39a5…` | "D006-ADR-010: separar desarrollo y publicación.", | Primera referencia CONSERVADA a ADR-010 (D006.1, 'Decisiones permanentes'). El D006 original no se conserva. | INDICIO (REGISTRO) |
| E010-02 | D006.1 | `EVOL_D006_1_GENERATOR.mjs:L56` | `038a761e7bad39a5…` | "Build, copia, verificación y E2E acoplados a dist/.", | Problema que motiva la decisión: build y verificación acoplados a dist/, carpeta servida por la PWA estable. | INDICIO (REGISTRO) |
| E010-03 | D006.1 | `EVOL_D006_1_GENERATOR.mjs:L57` | `038a761e7bad39a5…` | "dist/ es la carpeta servida por la PWA estable.", | Define el recurso a proteger: dist/ servido. | INDICIO (REGISTRO) |
| E010-04 | D006.1 | `EVOL_D006_1_GENERATOR.mjs:L62` | `038a761e7bad39a5…` | "Introducir ATLAS_OUT_DIR opcional.", | ATLAS_OUT_DIR aparece como remedio técnico PROPUESTO (INFRA-01) en D006.1, no dentro de la lista de decisiones permanentes. | INDICIO (REGISTRO) |
| E010-05 | D006.1 | `EVOL_D006_1_GENERATOR.mjs:L40` | `038a761e7bad39a5…` | infra01: "PROPUESTA", | En D006.1 INFRA-01 es PROPUESTA: ATLAS_OUT_DIR es implementación posterior del principio. | INDICIO (REGISTRO) |
| E010-06 | D006.1 | `EVOL_D006_1_GENERATOR.mjs:L67` | `038a761e7bad39a5…` | "No modificar CI, systemd, Ruleset ni catálogo.", | Protección de servicios y gobernanza existentes dentro de INFRA-01. | INDICIO (REGISTRO) |
| E010-07 | D006.1 | `EVOL_D006_1_GENERATOR.mjs:L174` | `038a761e7bad39a5…` | <div class="node">ESTABLE<br>dist/<br>Puerto 4173</div> | Arquitectura propuesta: estable en dist/, puerto 4173. | INDICIO (REGISTRO) |
| E010-08 | D006.1 | `EVOL_D006_1_GENERATOR.mjs:L175` | `038a761e7bad39a5…` | <div class="node">CANDIDATA<br>dist-preview/<br>Puerto 4175</div> | Arquitectura propuesta: candidata aislada en dist-preview/, puerto 4175 (propuesta, no invariante). | INDICIO (REGISTRO) |
| E010-09 | D007/UX-01 | `EVOL_UX_01_PROMPT.md:L35` | `8728c1e949a4adfa…` | - ADR-010: separación de desarrollo y publicación. | El propietario lista ADR-010 entre las decisiones vigentes en el encargo UX-01. | ACREDITADA (PROPIETARIO) |
| E010-10 | INFRA-01 | `EVOL_INFRA_01_HANDOFF.md:L41` | `5573d6659f7764db…` | ## 2. Contrato definitivo de `ATLAS_OUT_DIR` | INFRA-01 (PR #13) define el contrato de ATLAS_OUT_DIR: implementación del principio. | IMPLEMENTADA (REGISTRO) |
| E010-11 | INFRA-01 | `EVOL_INFRA_01_HANDOFF.md:L44` | `5573d6659f7764db…` | - **Comportamiento predeterminado:** cuando `ATLAS_OUT_DIR` es `undefined`, `null`, `""` o espacios en blanco, resuelve a **`dist`** (`isDefault: true`), preservando el comportamiento histórico en CI, `main` y `evol-tool-atlas.service`. | Sin ATLAS_OUT_DIR resuelve a dist (compatibilidad con CI, main y servicio). | IMPLEMENTADA (REGISTRO) |
| E010-12 | INFRA-01 | `EVOL_INFRA_01_HANDOFF.md:L103` | `5573d6659f7764db…` | - **Pruebas negativas CLI:** `ATLAS_OUT_DIR=02-catalogo npm run verify:release` (`exit 1`) y `ATLAS_OUT_DIR=/tmp/x npx vite build` (`exit 1`) rechazados antes de operar sobre archivos. | Pruebas negativas: destinos solapados con dist/ o fuera del proyecto se rechazan antes de operar. | IMPLEMENTADA (REGISTRO) |
| E010-13 | D007 | `EVOL_D007_GENERATOR.mjs:L189` | `444bdc28e08bd80b…` | "Puerto estable 4173; E2E 4174; preview 4175.", | D007 fija puertos estable/E2E/preview (configuración operativa). | INDICIO (REGISTRO) |
| E010-14 | D007 | `EVOL_D007_GENERATOR.mjs:L194` | `444bdc28e08bd80b…` | "No modificar dist servido durante el desarrollo." | Invariante operativo: no tocar el dist servido durante el desarrollo. | INDICIO (REGISTRO) |
| E010-15 | D007 | `EVOL_D007_GENERATOR.mjs:L273` | `444bdc28e08bd80b…` | ["ADR-010", "Aislamiento de compilaciones", "VALIDADO"], | D007 reetiqueta ADR-010 como 'Aislamiento de compilaciones' tras INFRA-01: ahí se une el principio con ATLAS_OUT_DIR. | INDICIO (REGISTRO) |
| E010-16 | D008.1 | `EVOL_D008_1_GENERATOR.mjs:L111` | `5f87c1758df65eb4…` | rule: "Aislar builds candidatos de la PWA estable." | Regla vigente según D008.1. | INDICIO (REGISTRO) |
| E010-17 | D009.1 | `evol-documentacion/D009-1-cierre-ux-01/EVOL_D009_1_CONTEXT.md:L194` | `7cc1d7b78438fb53…` | - Compilar y verificar primero en un destino aislado autorizado mediante ATLAS_OUT_DIR. | El propietario exige ATLAS_OUT_DIR para compilar/verificar antes de publicar (D009.1). | ACREDITADA (PROPIETARIO) |
| E010-18 | D009.1 | `evol-documentacion/D009-1-cierre-ux-01/EVOL_D009_1_CONTEXT.md:L193` | `7cc1d7b78438fb53…` | - Crear respaldo externo verificable de la versión estable anterior. | Publicación con respaldo previo verificable (D009.1). | ACREDITADA (PROPIETARIO) |
| E010-19 | D009.1 | `evol-documentacion/D009-1-cierre-ux-01/EVOL_D009_1_CONTEXT.md:L197` | `7cc1d7b78438fb53…` | - Garantizar una transición controlada y capacidad de reversión. | Publicación reversible (D009.1). | ACREDITADA (PROPIETARIO) |
| E010-20 | D009.1 | `evol-documentacion/D009-1-cierre-ux-01/EVOL_D009_1_CONTEXT.md:L199` | `7cc1d7b78438fb53…` | - No modificar unidades systemd, timers, hooks ni gobernanza. | Protección de servicios existentes en la publicación (D009.1). | ACREDITADA (PROPIETARIO) |
| E010-21 | D009.1 | `evol-documentacion/D009-1-cierre-ux-01/EVOL_D009_1_CONTEXT.md:L189` | `7cc1d7b78438fb53…` | Publicar exclusivamente desde main integrada y verificada. | Publicación solo desde main integrada y verificada (D009.1). | ACREDITADA (PROPIETARIO) |
| E010-22 | D010 | `D010-estandar-validacion/EVOL_D010_CONTEXT.md:L171` | `5d66f47fdac7901e…` | \| D006-ADR-010 \| VIGENTE \| Aislamiento estricto de compilaciones (ATLAS_OUT_DIR) respecto a la PWA estable (dist/). \| | D010 incorpora ATLAS_OUT_DIR a la redacción de la regla ADR-010 (reformulación del agente). | INDICIO (REGISTRO) |
| E010-23 | repo | `skills/atlas-catalog-curator/SKILL.md:L23` | `0b9a21ab0e5e9cb8…` | \| `docs/atds/METODOLOGIA-ENRIQUECIMIENTO-INCREMENTAL.md` §11 y Anexo C (`npm run check` / `npm run check:release` sobre `dist/` sin `ATLAS_OUT_DIR`) \| Sobrescribe `dist/` estable y rompe el aislamiento de vista previa (`ADR-010`) \| **BLOQUEADO:** exigir siempre `ATLAS_OUT_DIR=<dist-aislado>` distinto de `dist/` \| | El Curator bloquea la cláusula de la Metodología que usa dist/ sin ATLAS_OUT_DIR, invocando ADR-010. | IMPLEMENTADA (NORMATIVO_REPO) |
| E010-24 | D017.1 | `D017-1-pre-d018/EVOL_D017_1_VALIDATION_REPORT.md:L161` | `62aa2556f5666592…` | \| `CAP-21` \| Aislamiento de build/publicacion \| IMPLEMENTADO \| `scripts/lib/out-dir.mjs (bloquea solape con dist/)` \| | D017.1 constata implementación real en scripts/lib/out-dir.mjs (bloquea solape con dist/). | IMPLEMENTADA (IMPLEMENTACION) |
| E010-25 | INFRA-01/repo | `scripts/lib/out-dir.mjs:L35` | `0270d4e93c8b90c8…` | export function normalizeOutDir(raw) { | Código del contrato ATLAS_OUT_DIR presente en el repositorio. | IMPLEMENTADA (IMPLEMENTACION) |
| E010-26 | D016 | `D016-merge-publish/EVOL_D016_CONTEXT.md:L202` | `cec55f22efe83e30…` | ## 7. Fase F — Publicación controlada y reversible — **EJECUTADO** | D016 ejecutó una publicación controlada y reversible (ejecución histórica). | IMPLEMENTADA (REGISTRO) |
| E010-27 | D016 | `D016-merge-publish/EVOL_D016_CONTEXT.md:L121` | `cec55f22efe83e30…` | - Procedimiento de rollback completo y ejecutable: **`EVOL_D016_ROLLBACK.md`**. | Existe procedimiento de rollback documentado (EVOL_D016_ROLLBACK.md). | IMPLEMENTADA (REGISTRO) |
| E010-28 | D014/repo | `docs/adr/ADR-017-quality-v2-refinement.md:L40` | `8c5daf87555bf28f…` | - **No efecto:** el patrón no autoriza ejecución, publicación estable ni fusión de PR; esas acciones siguen requiriendo autorización independiente (`ADR-010`, `ADR-013`). | ADR-017 atribuye a ADR-010/ADR-013 la exigencia de autorización independiente; ninguna fuente recuperada la formula allí. | CONTEXTO (NORMATIVO_REPO) |
| E010-29 | D011 | `D011-tanda-2/EVOL_D011_CONTEXT.md:L203` | `5ae6e801b0092301…` | \| D006-ADR-010 \| CONSERVADA \| Aislamiento estricto de compilaciones mediante ATLAS_OUT_DIR=dist-tanda-2 sin tocar dist/ estable ni puerto 4173. \| | D011 aplica ATLAS_OUT_DIR=dist-tanda-2 sin tocar dist/ estable. | INDICIO (REGISTRO) |
| E011-19 | D007/UX-01 | `EVOL_UX_01_PROMPT.md:L45` | `8728c1e949a4adfa…` | Realiza una revisión diferencial del contrato ATLAS_OUT_DIR, especialmente: | Revisión diferencial como método de cierre de INFRA-01 (procedimiento). | ACREDITADA (PROPIETARIO) |
| EGOV-01 | D017.1 | `D017-1-pre-d018/EVOL_D017_1_VALIDATION_REPORT.md:L125` | `62aa2556f5666592…` | ### Discrepancia material (DM-01) | DM-01: ADR-009..ADR-016 citados como normativa sin documento. | CONTEXTO (REGISTRO) |

## Evolución posterior
- INFRA-01 (PR #13): ATLAS_OUT_DIR implementado y probado [E010-10][E010-11][E010-12][E010-25].
- D007 renombra la regla 'Aislamiento de compilaciones' [E010-15]; D010 la redacta con ATLAS_OUT_DIR [E010-22].
- D016 ejecutó publicación controlada y reversible con rollback [E010-26][E010-27].

## Relaciones con otros ADR
- ADR-009: workspace físico (este ADR NO duplica esa regla).
- ADR-011: la publicación requiere aprobación humana.
- ADR-012: INFRA-01 fue el primer eslabón de la secuencia.
- ADR-017: cita ADR-010 para autorización independiente (atribución imprecisa, CF-06).

## Estado de implementación
IMPLEMENTADA en el repositorio (scripts/lib/out-dir.mjs; CAP-21 de D017.1) [E010-24][E010-25]. La separación de autorizaciones NO está implementada por este ADR.

## Decisiones recuperadas y clasificación
| ID | Decisión | Recuperación (G0-A) | Naturaleza | Tratamiento en el candidato |
| --- | --- | --- | --- | --- |
| D010-01 | Separar desarrollo/integración de la publicación estable; proteger dist/ servido. | RECUPERADA_Y_ACREDITADA | INVARIANTE_PERMANENTE | INCORPORADA |
| D010-02 | ATLAS_OUT_DIR como mecanismo de aislamiento de compilaciones. | PARCIALMENTE_RECUPERADA | DECISION_ARQUITECTONICA | INCORPORADA_POR_RATIFICACION |
| D010-03 | Puertos 4173 (estable), 4174 (E2E) y 4175 (preview) con strictPort y loopback. | PARCIALMENTE_RECUPERADA | POLITICA_OPERATIVA | CONFIGURACION_OPERATIVA — no es invariante (RAT-04) |
| D010-04 | Publicación reversible: respaldo externo previo, promoción atómica, rollback. | PARCIALMENTE_RECUPERADA | PROCEDIMIENTO | PROCEDIMIENTO — se aplica por autorización específica de publicación (RAT-05) |
| D010-05 | Protección de servicios y gobernanza existentes (systemd, timers, hooks, CI, Ruleset). | RECUPERADA_Y_ACREDITADA | POLITICA_OPERATIVA | INCORPORADA_POR_RATIFICACION |
| D010-06 | Separación de autorizaciones (no atribuible al texto original de ADR-010). | NO_RECUPERADA | POLITICA_OPERATIVA | TRASLADADA a la fuente de gobernanza (RAT-05, C04) |
| D010-07 | Cláusulas de la Metodología con dist/ sin ATLAS_OUT_DIR (bloqueadas por el Curator). | SUPERADA | PROCEDIMIENTO | ANTECEDENTE_HISTORICO (bloqueada por el Curator; sin modificar) |

## Conflictos identificados y su resolución
- CF-06 — Atribuciones imprecisas en ADR-017: RESUELTO por enmienda de ADR-017 (RAT-15, 2026-12-19)
- CF-07 — ATLAS_OUT_DIR: implementación posterior del principio: RESUELTO (RAT-04)
- CF-08 — Restricciones repetidas en varias capas: RESUELTO (RAT-14, C04): fuente única de gobernanza
- CF-09 — Puertos como configuración: RESUELTO (RAT-04): configuración operativa

## Ratificación aplicada y reservas
Ratificación conjunta del propietario (2026-12-11) con estas precisiones aplicables:

- La regularización documental no constituye acreditación retroactiva de fechas o actos de aprobación no recuperados.
- Se mantiene un único workspace físico de código para EVOL Tool Atlas.
- No se autorizan nuevos clones ni worktrees.
- Se distingue entre invariantes arquitectónicos, configuración operativa y procedimientos.
- Se mantienen independientes las autorizaciones de edición, integración y publicación.
- La aprobación humana y el CI son compuertas acumulativas.
- Los 16 criterios históricos no recuperados de revisión visual permanecen sin acreditar.
- ADR-012 se conserva como decisión transitoria cumplida y agotada.
- Product Quality First no implica certificación automática ni perfeccionamiento indefinido.
- ADR-015 permanece como roadmap seleccionado, sin autorización de implementación.
- ADR-016 se formalizará como procedimiento, sin acreditar capacidades no implementadas.
- P0 es una compuerta de autorización, no un mecanismo de derogación normativa.

Estado de las ratificaciones asociadas a este ADR:

- RAT-01 — RATIFICADA_CON_PRECISIONES
- RAT-02 — RATIFICADA_CON_PRECISIONES
- RAT-04 — RATIFICADA_CON_PRECISIONES
- RAT-05 — RATIFICADA_CON_PRECISIONES

Reservas vigentes: DM-01 CERRADA el 2026-12-19 por decisión del propietario (ADR-009..ADR-016 ya existen como documentos integrados en `main`); RAT-15 resuelta por enmienda de ADR-017 (2026-12-19); RAT-16 autorizada el 2026-12-11 y ejecutada (integrado el 2026-12-19, PR #16 y #17). ADR-018 formalizado el 2026-12-19.

