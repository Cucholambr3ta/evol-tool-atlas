# ADR-011 — Revisión visual humana previa a integración y publicación

> **ADR aceptado — regularización retrospectiva (D018-G0-B, formalizado el 2026-12-11 por autorización RAT-16).** Integrado en `main` el 2026-12-19 (PR #16, merge `8a5ef45a`). No acredita retroactivamente fechas ni actos de aprobación no recuperados.

## Identificación
- **ID canónico:** ADR-011
- **Alias histórico:** D006-ADR-011
- **Título acreditado:** Aprobación visual humana (D006-ADR-011)
- **Título provisional identificado:** Revisión visual humana previa a integración y publicación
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
- **Primera referencia conservada:** D006.1 «Decisiones permanentes» [E011-01]
- **Método:** lectura estática (grep/rg/sed equivalentes) de los documentos de entrega; no se ejecutó ni importó ningún generador histórico.
- **Precisión ratificada:** la regularización documental no constituye acreditación retroactiva de fechas o actos de aprobación no recuperados.

## Fecha histórica acreditada
NO_ACREDITADO como fecha de decisión. Primer documento: D006.1 (archivo 2026-12-06). Aplicación expresa documentada: D007 y D009.1 (aprobación 16/16).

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
- La presentación documental (UX-01) y las fichas son visibles para personas y agentes; la corrección visual no se verifica por CI.
- D006.1 fija la aprobación visual humana como decisión permanente [E011-01] y como compuerta previa a Tanda 2 [E011-02].

## Decisión
- Ningún candidato con cambios visibles (UX, PWA, HTML, fichas) se integra ni publica sin aprobación humana expresa del propietario.
- La aprobación se emite sobre un SHA exacto del candidato; solo ese SHA puede integrarse (RAT-06).
- Un cambio material invalida la aprobación y obliga a detenerse y a obtener una aprobación nueva. Se define cambio material como cualquier cambio de SHA del candidato que altere contenido o comportamiento visible (RAT-06).
- No se declara aprobación visual sin evidencia humana.
- La aprobación humana y el CI son compuertas ACUMULATIVAS: ninguna sustituye a la otra.
- Alcance (RAT-07 aplicado): este ADR rige los cambios visibles. Que otras integraciones exijan además aprobación humana expresa se decide por la autorización de integración específica (fuente de gobernanza), no se eleva aquí a invariante.
- Los 16 criterios históricos de aceptación visual NO se recuperaron y permanecen sin acreditar; cualquier lista nueva requiere ratificación propia.

## Justificación
- Evitar que validadores automáticos sustituyan el juicio humano sobre calidad percibida y legibilidad [E011-06].

## Alternativas acreditadas
NO_ACREDITADO.

## Consecuencias
- Cada integración visible exige un ciclo de revisión humana y un candidato inmutable.
- Cambios posteriores al SHA aprobado obligan a detenerse y reportar evidencia [E011-13].

## Invariantes
- Sin aprobación humana expresa no hay merge ni publicación estable del candidato visible.
- La aprobación cubre un SHA exacto y se invalida ante cambio material.
- El CI satisfactorio no equivale a aprobación humana ni viceversa.
- No se afirma aprobación sin evidencia humana.

## Excepciones
- Ninguna acreditada.

## Criterios de cumplimiento
- Registro del SHA aprobado y de sus criterios; verificación de identidad entre SHA del PR y SHA aprobado; ausencia de merge/publicación previos a la aprobación.

## Evidencia histórica
Cada fila apunta a un archivo y línea verificados en la generación; el SHA-256 completo está en `EVOL_ADR_HISTORICAL_EVIDENCE.json`.

| ID | Entrega | Archivo:línea | SHA-256 (archivo) | Extracto | Interpretación | Estado |
| --- | --- | --- | --- | --- | --- | --- |
| E011-01 | D006.1 | `EVOL_D006_1_GENERATOR.mjs:L74` | `038a761e7bad39a5…` | "D006-ADR-011: aprobación visual humana obligatoria.", | Primera referencia CONSERVADA a ADR-011 (D006.1). | INDICIO (REGISTRO) |
| E011-02 | D006.1 | `EVOL_D006_1_GENERATOR.mjs:L93` | `038a761e7bad39a5…` | "UX-01 debe recibir aprobación visual antes de Tanda 2.", | Aprobación visual como compuerta entre UX-01 y Tanda 2. | INDICIO (REGISTRO) |
| E011-03 | D007/UX-01 | `EVOL_UX_01_PROMPT.md:L36` | `8728c1e949a4adfa…` | - ADR-011: aprobación visual humana. | El propietario lista ADR-011 entre las decisiones vigentes (UX-01). | ACREDITADA (PROPIETARIO) |
| E011-04 | D007 | `evol-documentacion/D007-estandar-visual/EVOL_D007_CONTEXT.md:L311` | `119495c597fb52cb…` | No autorizo el merge ni la publicación estable de UX-01 hasta recibir aprobación visual expresa. | Aplicación expresa de ADR-011 por el propietario: sin aprobación visual no hay merge ni publicación. | ACREDITADA (PROPIETARIO) |
| E011-05 | D007 | `EVOL_D007_GENERATOR.mjs:L205` | `444bdc28e08bd80b…` | "No afirmar aprobación visual sin evidencia humana.", | No se puede declarar aprobación visual sin evidencia humana. | INDICIO (REGISTRO) |
| E011-06 | D008.1 | `EVOL_D008_1_GENERATOR.mjs:L117` | `5f87c1758df65eb4…` | rule: "Revisión de las fichas antes de integrar." | D008.1 resume ADR-011 como revisión de las fichas antes de integrar. | INDICIO (REGISTRO) |
| E011-07 | D009 | `evol-documentacion/D009-revision-ux-01/EVOL_D009_CONTEXT.md:L66` | `9e40425d84ef07f2…` | - SHA candidato: bfc79322415f7ca798a2690a473e36db9c492070 | La revisión visual se asocia a un SHA candidato exacto (D009). | INDICIO (REGISTRO) |
| E011-08 | D009 | `evol-documentacion/D009-revision-ux-01/EVOL_D009_CONTEXT.md:L106` | `9e40425d84ef07f2…` | - No fusionar PR 14 sin aprobacion expresa. | Sin aprobación expresa no se fusiona el PR. | INDICIO (REGISTRO) |
| E011-09 | D009.1 | `evol-documentacion/D009-1-cierre-ux-01/EVOL_D009_1_CONTEXT.md:L124` | `7cc1d7b78438fb53…` | - 16/16 criterios CORRECTOS. | Resultado de la revisión visual del propietario: 16/16. La LISTA de los 16 criterios no se localizó en las fuentes inspeccionadas. | ACREDITADA (PROPIETARIO) |
| E011-10 | D009.1 | `evol-documentacion/D009-1-cierre-ux-01/EVOL_D009_1_CONTEXT.md:L128` | `7cc1d7b78438fb53…` | SHA candidato aprobado visualmente: | El propietario consigna el SHA aprobado visualmente. | ACREDITADA (PROPIETARIO) |
| E011-11 | D009.1 | `evol-documentacion/D009-1-cierre-ux-01/EVOL_D009_1_CONTEXT.md:L152` | `7cc1d7b78438fb53…` | - SHA del PR idéntico al aprobado visualmente. | Precondición de integración: el SHA del PR debe ser idéntico al aprobado. | ACREDITADA (PROPIETARIO) |
| E011-12 | D009.1 | `evol-documentacion/D009-1-cierre-ux-01/EVOL_D009_1_CONTEXT.md:L171` | `7cc1d7b78438fb53…` | Si se detectan defectos que requieren modificar el SHA candidato, detenerse y entregar evidencia. No fusionar un candidato diferente del aprobado. | Una aprobación solo cubre el SHA aprobado. | ACREDITADA (PROPIETARIO) |
| E011-13 | D009.1 | `evol-documentacion/D009-1-cierre-ux-01/EVOL_D009_1_CONTEXT.md:L171` | `7cc1d7b78438fb53…` | Si se detectan defectos que requieren modificar el SHA candidato, detenerse y entregar evidencia. No fusionar un candidato diferente del aprobado. | Un cambio de SHA exige detenerse: base de la invalidación por cambio material (regla general no formulada). | ACREDITADA (PROPIETARIO) |
| E011-14 | D009.1 | `evol-documentacion/D009-1-cierre-ux-01/EVOL_D009_1_CONTEXT.md:L161` | `7cc1d7b78438fb53…` | Realizar únicamente comprobaciones diferenciales pendientes: | Revisión diferencial acotada tras la aprobación visual (procedimiento de esa entrega). | ACREDITADA (PROPIETARIO) |
| E011-15 | D009.1 | `evol-documentacion/D009-1-cierre-ux-01/EVOL_D009_1_CONTEXT.md:L154` | `7cc1d7b78438fb53…` | - CI obligatorio SUCCESS. | CI obligatorio se exige además de la aprobación humana: son compuertas distintas. | ACREDITADA (PROPIETARIO) |
| E011-16 | D010 | `D010-estandar-validacion/EVOL_D010_CONTEXT.md:L127` | `5d66f47fdac7901e…` | \| 7. Revisión humana y aprobación visual \| Revisor humano (Alejandro) \| Inspecciona PWA candidata aislada (127.0.0.1:4175), variantes HTML y handoff técnico-visual antes de autorizar merge y publicación. \| Regla ADR-011: cero merge y cero publicación sin aprobación humana expresa. \| | D010 amplía la redacción: aprobación humana expresa (no solo visual) antes de merge y publicación. | INDICIO (REGISTRO) |
| E011-17 | D010 | `D010-estandar-validacion/EVOL_STD_VAL_01_HANDOFF.md:L169` | `52be6abb560c1566…` | 3. Instalación autorizada y aislada en modo **advisory** de `lychee` (Arch `extra`), `skills-ref` (`uv`) y `NVIDIA SkillSpector --no-llm` (`uv --python 3.13`), preservando ATDS v1 y la revisión humana (ADR-011) como únicas puertas bloqueantes. | ATDS y revisión humana son las puertas bloqueantes; los validadores complementarios son advisory. | INDICIO (REGISTRO) |
| E011-18 | D011 | `D011-tanda-2/EVOL_D011_CONTEXT.md:L204` | `5ae6e801b0092301…` | \| D006-ADR-011 \| CONSERVADA \| Aprobación visual y técnica humana expresa (Alejandro) obligatoria antes de fusionar PR #15 o publicar en estable. \| | D011 aplica ADR-011 al PR #15 (producción documental), ampliando su alcance de lo visual a lo técnico-documental. | INDICIO (REGISTRO) |
| E011-19 | D007/UX-01 | `EVOL_UX_01_PROMPT.md:L45` | `8728c1e949a4adfa…` | Realiza una revisión diferencial del contrato ATLAS_OUT_DIR, especialmente: | Revisión diferencial como método de cierre de INFRA-01 (procedimiento). | ACREDITADA (PROPIETARIO) |
| EGOV-01 | D017.1 | `D017-1-pre-d018/EVOL_D017_1_VALIDATION_REPORT.md:L125` | `62aa2556f5666592…` | ### Discrepancia material (DM-01) | DM-01: ADR-009..ADR-016 citados como normativa sin documento. | CONTEXTO (REGISTRO) |

## Evolución posterior
- D009/D009.1: aprobación 16/16 vinculada al SHA bfc79322… [E011-07][E011-10].
- D010 amplía la redacción a 'aprobación humana expresa' general [E011-16]; D010H la nombra puerta bloqueante junto con ATDS [E011-17].
- D011 la aplica al PR #15 (documental) [E011-18].

## Relaciones con otros ADR
- ADR-010: la publicación estable posterior sigue su procedimiento.
- ADR-012: la aprobación visual es compuerta entre UX-01 y Tanda 2.
- ADR-016: la etapa 7 del pipeline es esta revisión humana [E011-17].

## Estado de implementación
PROCEDIMENTAL: no existe un mecanismo de software que impida el merge sin aprobación; se apoya en encargos del propietario, Ruleset y revisión de agentes. La lista de los 16 criterios no se recuperó.

## Decisiones recuperadas y clasificación
| ID | Decisión | Recuperación (G0-A) | Naturaleza | Tratamiento en el candidato |
| --- | --- | --- | --- | --- |
| D011-01 | Aprobación visual humana expresa antes de integrar o publicar cambios visibles. | RECUPERADA_Y_ACREDITADA | INVARIANTE_PERMANENTE | INCORPORADA |
| D011-02 | No afirmar aprobación sin evidencia humana. | RECUPERADA_Y_ACREDITADA | INVARIANTE_PERMANENTE | INCORPORADA |
| D011-03 | Aprobación ligada al SHA exacto del candidato. | PARCIALMENTE_RECUPERADA | PROCEDIMIENTO | INCORPORADA_POR_RATIFICACION |
| D011-04 | Invalidación de la aprobación ante cambios materiales (regla general). | NO_RECUPERADA | PROCEDIMIENTO | INCORPORADA_POR_RATIFICACION |
| D011-05 | Separación entre CI y aprobación humana. | PARCIALMENTE_RECUPERADA | POLITICA_OPERATIVA | INCORPORADA_POR_RATIFICACION |
| D011-06 | Ampliación del alcance a toda integración/publicación (D010/D011). | PARCIALMENTE_RECUPERADA | POLITICA_OPERATIVA | ALCANCE_ACOTADO — ver ADR-011 (RAT-07) |
| D011-07 | Lista de los 16 criterios de aceptación visual. | NO_RECUPERADA | PROCEDIMIENTO | NO_ACREDITADA — reserva: los 16 criterios no se recuperaron |
| D011-08 | Revisión diferencial tras la aprobación (comprobaciones de D009.1). | RECUPERADA_Y_ACREDITADA | PROCEDIMIENTO | ANTECEDENTE_HISTORICO |

## Conflictos identificados y su resolución
- CF-08 — Restricciones repetidas en varias capas: RESUELTO (RAT-14, C04): fuente única de gobernanza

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
- RAT-06 — RATIFICADA_CON_PRECISIONES
- RAT-07 — RATIFICADA_CON_PRECISIONES

Reservas vigentes: DM-01 CERRADA el 2026-12-19 por decisión del propietario (ADR-009..ADR-016 ya existen como documentos integrados en `main`); RAT-15 resuelta por enmienda de ADR-017 (2026-12-19); RAT-16 autorizada el 2026-12-11 y ejecutada (integrado el 2026-12-19, PR #16 y #17). ADR-018 formalizado el 2026-12-19.

