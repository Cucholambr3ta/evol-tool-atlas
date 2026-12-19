# ADR-013 — Product Quality First

> **ADR aceptado — regularización retrospectiva (D018-G0-B, formalizado el 2026-12-11 por autorización RAT-16).** Integrado en `main` el 2026-12-19 (PR #16, merge `8a5ef45a`). No acredita retroactivamente fechas ni actos de aprobación no recuperados.

## Identificación
- **ID canónico:** ADR-013
- **Alias histórico:** D006-ADR-013 (atribución a D006 no acreditada)
- **Título acreditado:** Product Quality First
- **Título provisional identificado:** Product Quality First
- **Colisión de numeración:** en D001, ADR-009 y ADR-010 designaban otras decisiones (espacio legacy-D001, sin vigencia normativa) (RAT-01).

## Estado
- **Estado:** Aceptado — regularización retrospectiva (RAT-02); formalizado el 2026-12-11. Integrado en `main` el 2026-12-19 (PR #16).
- **Naturaleza:** INVARIANTE_PERMANENTE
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
- **Primera referencia conservada:** D007 (encargo UX-01 del propietario) [E013-01]
- **Método:** lectura estática (grep/rg/sed equivalentes) de los documentos de entrega; no se ejecutó ni importó ningún generador histórico.
- **Precisión ratificada:** la regularización documental no constituye acreditación retroactiva de fechas o actos de aprobación no recuperados.

## Fecha histórica acreditada
NO_ACREDITADO. Primera referencia conservada: D007 (archivo 2026-12-06), no D006.1.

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
- La prioridad del producto es la calidad, completitud, coherencia, veracidad y utilidad documental, no la cantidad de herramientas procesadas [E013-08].

## Decisión
- No presentar documentación parcial como completa ni ocultar hallazgos.
- No utilizar placeholders para satisfacer validadores ni inventar versiones, plataformas, comandos o evidencia.
- Distinguir recurso presente, válido y acreditado; la acreditación ATDS no equivale a completitud del producto ni a certificación.
- Product Quality First NO implica certificación automática ni perfeccionamiento indefinido: la evaluación es acotada y las puntuaciones son propuestas, no certificación.

## Justificación
- Calidad, veracidad, utilidad y completitud antes que cantidad [E013-10].

## Alternativas acreditadas
NO_ACREDITADO.

## Consecuencias
- Los procedimientos Quality V2.1 (ADR-017) y la DoD Quality 100 operacionalizan este principio por lote [E013-15][E013-20].
- Quality First NO obliga a perseguir puntuaciones perfectas indefinidamente: la DoD acota la evaluación a una iteración [E013-16] y ADR-017 rechaza la certificación automática 100/100 [E013-17][E013-18].

## Invariantes
- Sin presentar lo parcial como completo ni ocultar hallazgos.
- Sin placeholders para satisfacer validadores; sin datos ni evidencia inventados.
- Presente, válido y acreditado son estados distintos.
- Ninguna certificación automática ni búsqueda indefinida de puntuaciones perfectas.

## Excepciones
- Ninguna acreditada.

## Criterios de cumplimiento
- Matriz de afirmaciones y fuentes por ficha; ausencia de placeholders; estados presente/válido/acreditado distinguidos; ningún L4 sin ejecución externa verificable.

## Evidencia histórica
Cada fila apunta a un archivo y línea verificados en la generación; el SHA-256 completo está en `EVOL_ADR_HISTORICAL_EVIDENCE.json`.

| ID | Entrega | Archivo:línea | SHA-256 (archivo) | Extracto | Interpretación | Estado |
| --- | --- | --- | --- | --- | --- | --- |
| E010-28 | D014/repo | `docs/adr/ADR-017-quality-v2-refinement.md:L40` | `8c5daf87555bf28f…` | - **No efecto:** el patrón no autoriza ejecución, publicación estable ni fusión de PR; esas acciones siguen requiriendo autorización independiente (`ADR-010`, `ADR-013`). | ADR-017 atribuye a ADR-010/ADR-013 la exigencia de autorización independiente; ninguna fuente recuperada la formula allí. | CONTEXTO (NORMATIVO_REPO) |
| E011-05 | D007 | `EVOL_D007_GENERATOR.mjs:L205` | `444bdc28e08bd80b…` | "No afirmar aprobación visual sin evidencia humana.", | No se puede declarar aprobación visual sin evidencia humana. | INDICIO (REGISTRO) |
| E013-01 | D007/UX-01 | `EVOL_UX_01_PROMPT.md:L38` | `8728c1e949a4adfa…` | - ADR-013: Product Quality First. | Primera referencia CONSERVADA a ADR-013, en el encargo UX-01 del propietario (D007), no en D006.1. | ACREDITADA (PROPIETARIO) |
| E013-02 | D007 | `EVOL_D007_GENERATOR.mjs:L276` | `444bdc28e08bd80b…` | ["ADR-013", "Product Quality First", "ACORDADO"], | D007 registra ADR-013 como ACORDADO. | INDICIO (REGISTRO) |
| E013-03 | D007 | `EVOL_D007_GENERATOR.mjs:L197` | `444bdc28e08bd80b…` | "ADR-013 Product Quality First.", | Inicio del bloque 'Política de calidad' de D007. | INDICIO (REGISTRO) |
| E013-04 | D007 | `EVOL_D007_GENERATOR.mjs:L199` | `444bdc28e08bd80b…` | "No utilizar placeholders para satisfacer validadores.", | Regla de calidad: sin placeholders para satisfacer validadores. | INDICIO (REGISTRO) |
| E013-05 | D007 | `EVOL_D007_GENERATOR.mjs:L200` | `444bdc28e08bd80b…` | "No inventar versiones, plataformas, comandos o evidencia.", | Regla de calidad: no inventar datos ni evidencia. | INDICIO (REGISTRO) |
| E013-06 | D007 | `EVOL_D007_GENERATOR.mjs:L201` | `444bdc28e08bd80b…` | "Una ficha L3 no acredita por sí sola una skill.", | Diferencia entre acreditación ATDS (L3) y completitud de la skill. | INDICIO (REGISTRO) |
| E013-07 | D007 | `EVOL_D007_GENERATOR.mjs:L202` | `444bdc28e08bd80b…` | "Distinguir recurso presente, válido y acreditado.", | Tres estados distintos: presente, válido, acreditado. | INDICIO (REGISTRO) |
| E013-08 | D007 | `evol-documentacion/D007-estandar-visual/EVOL_D007_CONTEXT.md:L317` | `119495c597fb52cb…` | La prioridad es la calidad, completitud, coherencia, veracidad y utilidad documental, no la cantidad de herramientas procesadas. | Declaración del propietario: calidad por encima de cantidad. | ACREDITADA (PROPIETARIO) |
| E013-09 | D008.1 | `EVOL_D008_1_GENERATOR.mjs:L129` | `5f87c1758df65eb4…` | rule: "No presentar documentación parcial como completa." | Formulación sintética de D008.1. | INDICIO (REGISTRO) |
| E013-10 | D008.1 | `EVOL_D008_1_GENERATOR.mjs:L90` | `5f87c1758df65eb4…` | "Calidad, veracidad, utilidad y completitud antes que cantidad.", | Principio de la visión de D008.1. | INDICIO (REGISTRO) |
| E013-11 | D010 | `D010-estandar-validacion/EVOL_D010_CONTEXT.md:L174` | `5d66f47fdac7901e…` | \| D006-ADR-013 \| VIGENTE \| Product Quality First: nunca presentar documentación parcial como completa ni ocultar hallazgos. \| | D010 añade 'ni ocultar hallazgos' y atribuye la regla a D006-ADR-013. | INDICIO (REGISTRO) |
| E013-12 | D011 | `D011-tanda-2/EVOL_D011_CONTEXT.md:L206` | `5ae6e801b0092301…` | \| D006-ADR-013 \| CONSERVADA \| Product Quality First: veracidad factual desde fuentes primarias, conservación de evidencias y bloqueo de invención L4. \| | D011 añade veracidad desde fuentes primarias, conservación de evidencias y bloqueo de invención L4. | INDICIO (REGISTRO) |
| E013-13 | D013.1 | `D013-1-quality-refinement/EVOL_D013_1_CONTEXT.md:L35` | `1aef2db719085b6e…` | \| `D006-ADR-013` \| Product Quality First: veracidad factual verificada, conservación de `evidencias.json` históricos y cero invención L4 \| VIGENTE Y REFORZADA EN D013.1 \| | D013.1: 'VIGENTE Y REFORZADA'. | INDICIO (REGISTRO) |
| E013-14 | D014 | `D014-quality-02/EVOL_D014_CONTEXT.md:L35` | `fcb98417faa60715…` | \| `ADR-013` \| Product Quality First: veracidad factual, cero invención L4 \| VIGENTE Y REFORZADA (ningún caso ejecutado) \| | D014: 'VIGENTE Y REFORZADA (ningún caso ejecutado)'. | INDICIO (REGISTRO) |
| E013-15 | D014 | `D014-quality-02/patron-reutilizable/DOD_QUALITY_100.md:L1` | `a0187771b8f3d18c…` | # Definition of Done — Quality 100 (Ficha + Skill + Evidencia) | La Definition of Done Quality 100 es un procedimiento por lote surgido en D013.1/D014, no el texto original de ADR-013. | INDICIO (REGISTRO) |
| E013-16 | D014 | `D014-quality-02/patron-reutilizable/DOD_QUALITY_100.md:L20` | `a0187771b8f3d18c…` | - [ ] Matrices atómicas `GQS / SQS / CQS` verificadas en disco por archivo+línea y evaluación conductual ciega ejecutada dentro de **una sola iteración acotada**, sin suprimir defectos residuales (`A/B/C`) ni inflar puntuaciones a `100/100` si subsisten brechas. | La propia DoD acota la evaluación a UNA iteración: Quality First no exige perseguir puntuaciones perfectas indefinidamente. | INDICIO (REGISTRO) |
| E013-17 | D014/repo | `docs/adr/ADR-017-quality-v2-refinement.md:L46` | `8c5daf87555bf28f…` | - **Certificar 100/100 de forma automática:** rechazada por contradecir `ADR-013` (no autoverificación) y la separación entre recurso presente, válido y acreditado. | ADR-017 rechaza certificar 100/100 automáticamente, invocando ADR-013. | IMPLEMENTADA (NORMATIVO_REPO) |
| E013-18 | D014/repo | `docs/adr/ADR-017-quality-v2-refinement.md:L33` | `8c5daf87555bf28f…` | Las puntuaciones GQS/SQS/CQS registradas durante la auditoría son **propuestas pre-refinamiento**; no constituyen certificación. La aprobación final corresponde a revisión humana sobre el candidato consolidado, y cualquier L4 exige ejecución externa verificable con artefactos y hashes dentro de la ficha. | Las puntuaciones GQS/SQS/CQS son propuestas, no certificación. | IMPLEMENTADA (NORMATIVO_REPO) |
| E013-19 | D017.1 | `D017-1-pre-d018/EVOL_D017_1_VALIDATION_REPORT.md:L120` | `62aa2556f5666592…` | \| Certificadas \| 0 \| ninguna \| | D017.1: ninguna ficha certificada; acreditación ATDS ≠ certificación de producto. | CONTEXTO (REGISTRO) |
| E013-20 | D014/repo | `docs/adr/ADR-017-quality-v2-refinement.md:L17` | `8c5daf87555bf28f…` | Se adopta **Quality V2.1** como patrón normativo de refinamiento documental para fichas catalogadas. El patrón es obligatorio para todo lote que aspire a L3 consolidado y consta de las siguientes reglas: | ADR-017 es el patrón normativo concreto de refinamiento de fichas. | IMPLEMENTADA (NORMATIVO_REPO) |
| EGOV-01 | D017.1 | `D017-1-pre-d018/EVOL_D017_1_VALIDATION_REPORT.md:L125` | `62aa2556f5666592…` | ### Discrepancia material (DM-01) | DM-01: ADR-009..ADR-016 citados como normativa sin documento. | CONTEXTO (REGISTRO) |
| N013-01 | D006.1 | `EVOL_D006_1_GENERATOR.mjs:(negativa)` | `038a761e7bad39a5…` | /ADR-01[3-4]/ → 0 coincidencias (esperado 0) | D006.1 NO contiene ADR-013 ni ADR-014: su atribución a 'D006' por documentos posteriores no está acreditada. | NEGATIVA_VERIFICADA (NEGATIVA) |
| N013-02 | D006.1 | `evol-documentacion/D006-1-desbloqueo-tecnico/EVOL_D006_1_CONTEXT.md:(negativa)` | `4b8d19220cc37e5d…` | /ADR-01[3-4]/ → 0 coincidencias (esperado 0) | El contexto D006.1 tampoco los contiene. | NEGATIVA_VERIFICADA (NEGATIVA) |

## Evolución posterior
- D010/D011 añaden veracidad desde fuentes primarias, conservación de evidencias y bloqueo de invención L4 [E013-11][E013-12].
- D013.1 y D014 la declaran 'VIGENTE Y REFORZADA' [E013-13][E013-14].
- ADR-017 la invoca para rechazar la certificación 100/100 automática [E013-17][E013-18].

## Relaciones con otros ADR
- ADR-017: patrón concreto de refinamiento (subordinado a este principio).
- ADR-014: las vistas derivadas deben conservar las advertencias.
- ATDS v1: acreditación mecánica; no sustituye el juicio de completitud.

## Estado de implementación
PARCIAL: controles de ATDS y pruebas de lote implementan parte; el principio no es verificable de forma exhaustiva por software.

## Decisiones recuperadas y clasificación
| ID | Decisión | Recuperación (G0-A) | Naturaleza | Tratamiento en el candidato |
| --- | --- | --- | --- | --- |
| D013-01 | No presentar lo parcial como completo; no ocultar hallazgos. | RECUPERADA_Y_ACREDITADA | INVARIANTE_PERMANENTE | INCORPORADA |
| D013-02 | Sin placeholders para satisfacer validadores; sin invención de datos o evidencia. | RECUPERADA_Y_ACREDITADA | INVARIANTE_PERMANENTE | INCORPORADA |
| D013-03 | Distinguir recurso presente, válido y acreditado (ATDS ≠ completitud del producto). | RECUPERADA_Y_ACREDITADA | POLITICA_OPERATIVA | INCORPORADA |
| D013-04 | Veracidad desde fuentes primarias, conservación de evidencias históricas y cero invención L4. | PARCIALMENTE_RECUPERADA | POLITICA_OPERATIVA | INCORPORADA_POR_RATIFICACION |
| D013-05 | Definition of Done Quality 100 (procedimiento por lote). | PARCIALMENTE_RECUPERADA | PROCEDIMIENTO | PROCEDIMIENTO_SUBORDINADO (DoD Quality 100 / ADR-017) |
| D013-06 | Quality First NO obliga a perseguir puntuaciones perfectas indefinidamente (iteración acotada; sin certificación automática). | IMPLEMENTADA_SIN_APROBACION_ACREDITADA | POLITICA_OPERATIVA | INCORPORADA — sin certificación automática ni perfeccionamiento indefinido (precisión ratificada) |
| D013-07 | Atribución de ADR-013 a D006. | NO_RECUPERADA | DECISION_TRANSITORIA | NO_ACREDITADA — procedencia D006 no acreditada |

## Conflictos identificados y su resolución
- CF-02 — Procedencia de ADR-013 y ADR-014: RESUELTO (RAT-09/RAT-10): procedencia acreditada solo desde D007; atribución a D006 NO_ACREDITADA
- CF-06 — Atribuciones imprecisas en ADR-017: RESUELTO por enmienda de ADR-017 (RAT-15, 2026-12-19)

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
- RAT-09 — RATIFICADA_CON_PRECISIONES
- RAT-13 — RATIFICADA_CON_PRECISIONES

Reservas vigentes: DM-01 CERRADA el 2026-12-19 por decisión del propietario (ADR-009..ADR-016 ya existen como documentos integrados en `main`); RAT-15 resuelta por enmienda de ADR-017 (2026-12-19); RAT-16 autorizada el 2026-12-11 y ejecutada (integrado el 2026-12-19, PR #16 y #17). ADR-018 formalizado el 2026-12-19.

