# ADR-012 — Secuencia de infraestructura, UX y producción documental

> **ADR aceptado — regularización retrospectiva (D018-G0-B, formalizado el 2026-12-11 por autorización RAT-16).** Integrado en `main` el 2026-12-19 (PR #16, merge `8a5ef45a`). No acredita retroactivamente fechas ni actos de aprobación no recuperados.

## Identificación
- **ID canónico:** ADR-012
- **Alias histórico:** D006-ADR-012
- **Título acreditado:** UX-01 antes de Tanda 2 (D006-ADR-012)
- **Título provisional identificado:** Secuencia de infraestructura, UX y producción documental
- **Colisión de numeración:** en D001, ADR-009 y ADR-010 designaban otras decisiones (espacio legacy-D001, sin vigencia normativa) (RAT-01).

## Estado
- **Estado:** Aceptado — regularización retrospectiva (RAT-02); formalizado el 2026-12-11. Integrado en `main` el 2026-12-19 (PR #16).
- **Naturaleza:** DECISION_TRANSITORIA
- **Vigencia:** CUMPLIDA_AGOTADA
- **Carácter:** Decisión transitoria CUMPLIDA Y AGOTADA (sin restricciones vigentes).

| Dimensión | Estado |
| --- | --- |
| Decisión recuperada (G0-A) | RECUPERADA_Y_ACREDITADA |
| Ratificación humana | RAT-01..RAT-14 ratificadas con precisiones el 2026-12-11 (RAT-15 resuelta por enmienda de ADR-017 el 2026-12-19; RAT-16 autorizada) |
| Documento normativo | Este documento (D018-G0-B v1.0.0, materializado 2026-12-11) |
| Formalización | 2026-12-11 (RAT-16 autorizada por el propietario) |
| Integración efectiva | 2026-12-19 (PR #16, merge `8a5ef45a`) |
| Publicación | NO_APLICA |

## Procedencia
- **Primera referencia conservada:** D006.1 «Decisiones permanentes» [E012-01]
- **Método:** lectura estática (grep/rg/sed equivalentes) de los documentos de entrega; no se ejecutó ni importó ningún generador histórico.
- **Precisión ratificada:** la regularización documental no constituye acreditación retroactiva de fechas o actos de aprobación no recuperados.

## Fecha histórica acreditada
NO_ACREDITADO como fecha de decisión. Primer documento: D006.1 (archivo 2026-12-06). Cumplimiento: D011 (2026-12-07) y PR #15 integrado.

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
- Tras el desbloqueo técnico de D006.1, la producción documental de Tanda 2 (E3-05b) aún no había comenzado [E012-03].
- Se decidió estabilizar infraestructura (INFRA-01) y presentación (UX-01) antes de escalar la producción [E012-01][E012-02][E012-06].

## Decisión
Decisión TRANSITORIA CUMPLIDA Y AGOTADA. Fijó el orden INFRA-01 → UX-01 (con aprobación visual) → [STD-01/VAL-01, insertado por el propietario en D010] → Tanda 2. Se conserva como antecedente: no ordena ni limita trabajo futuro.

## Justificación
- Consolidar la presentación antes de escalar la producción [E012-06].

## Alternativas acreditadas
NO_ACREDITADO.

## Consecuencias
- Tanda 2 se inició solo tras integrar y publicar UX-01 y completar la evaluación STD-01/VAL-01 (evidencia documental).
- Cumplida y agotada: INFRA-01 (PR #13), UX-01 (PR #14) y Tanda 2 (PR #15) integrados.
- El principio general «estabilizar antes de escalar» NO se adopta como restricción permanente.

## Invariantes
- Ninguno. Esta decisión no genera restricciones vigentes ni puede invocarse para ordenar o bloquear trabajo posterior (RAT-08).

## Excepciones
- Ninguna acreditada.

## Criterios de cumplimiento
- Cumplida y archivada: INFRA-01 (PR #13), UX-01 (PR #14) y Tanda 2 (PR #15, merge 6ad07bf4) integrados.

## Evidencia histórica
Cada fila apunta a un archivo y línea verificados en la generación; el SHA-256 completo está en `EVOL_ADR_HISTORICAL_EVIDENCE.json`.

| ID | Entrega | Archivo:línea | SHA-256 (archivo) | Extracto | Interpretación | Estado |
| --- | --- | --- | --- | --- | --- | --- |
| E010-05 | D006.1 | `EVOL_D006_1_GENERATOR.mjs:L40` | `038a761e7bad39a5…` | infra01: "PROPUESTA", | En D006.1 INFRA-01 es PROPUESTA: ATLAS_OUT_DIR es implementación posterior del principio. | INDICIO (REGISTRO) |
| E011-02 | D006.1 | `EVOL_D006_1_GENERATOR.mjs:L93` | `038a761e7bad39a5…` | "UX-01 debe recibir aprobación visual antes de Tanda 2.", | Aprobación visual como compuerta entre UX-01 y Tanda 2. | INDICIO (REGISTRO) |
| E012-01 | D006.1 | `EVOL_D006_1_GENERATOR.mjs:L75` | `038a761e7bad39a5…` | "D006-ADR-012: UX-01 antes de Tanda 2.", | Primera referencia CONSERVADA a ADR-012 (D006.1). | INDICIO (REGISTRO) |
| E012-02 | D006.1 | `EVOL_D006_1_GENERATOR.mjs:L92` | `038a761e7bad39a5…` | "INFRA-01 debe integrarse antes de UX-01.", | Primer eslabón de la secuencia. | INDICIO (REGISTRO) |
| E012-03 | D006.1 | `EVOL_D006_1_GENERATOR.mjs:L46` | `038a761e7bad39a5…` | "Tanda 2 no comenzó su producción documental.", | Estado de partida: Tanda 2 sin iniciar. | CONTEXTO (REGISTRO) |
| E012-04 | D006.1 | `EVOL_D006_1_GENERATOR.mjs:L108` | `038a761e7bad39a5…` | "Tanda 2: E3-05b" | Flujo de D006.1: INFRA-01 → PR/integración → UX-01 → aprobación visual → publicación estable → Tanda 2 (E3-05b). | INDICIO (REGISTRO) |
| E012-05 | D007/UX-01 | `EVOL_UX_01_PROMPT.md:L37` | `8728c1e949a4adfa…` | - ADR-012: UX-01 antes de Tanda 2. | El propietario lista ADR-012 entre las decisiones vigentes. | ACREDITADA (PROPIETARIO) |
| E012-06 | D008.1 | `EVOL_D008_1_GENERATOR.mjs:L123` | `5f87c1758df65eb4…` | rule: "Consolidar la presentación antes de escalar producción." | Justificación resumida: consolidar presentación antes de escalar. | INDICIO (REGISTRO) |
| E012-07 | D010 | `D010-estandar-validacion/EVOL_D010_CONTEXT.md:L196` | `5d66f47fdac7901e…` | ### Evaluación acotada previa a la Tanda 2 | El propietario insertó STD-01/VAL-01 como evaluación previa a Tanda 2 (título del encargo D010). | ACREDITADA (PROPIETARIO) |
| E012-08 | D010 | `D010-estandar-validacion/EVOL_D010_CONTEXT.md:L173` | `5d66f47fdac7901e…` | \| D006-ADR-012 \| VIGENTE \| Secuencia obligatoria: INFRA-01 -> UX-01 -> evaluación acotada STD-01/VAL-01 -> Tanda 2. \| | D010 reformula ADR-012 incluyendo STD-01/VAL-01: ampliación posterior atribuida retroactivamente a D006. | INDICIO (REGISTRO) |
| E012-09 | D011 | `D011-tanda-2/EVOL_D011_CONTEXT.md:L205` | `5ae6e801b0092301…` | \| D006-ADR-012 \| CONSERVADA \| Secuencia ejecutada sin saltos: INFRA-01 -> UX-01 -> STD-01/VAL-01 -> Tanda 2 E3-05b -> espera aprobación. \| | D011 declara la secuencia ejecutada (INFRA-01 → UX-01 → STD-01/VAL-01 → Tanda 2). | CONTEXTO (REGISTRO) |
| E012-10 | D011 | `D011-tanda-2/EVOL_D011_CONTEXT.md:L273` | `5ae6e801b0092301…` | - UX-01 integrada, publicada y aprobada visualmente 16/16. | El propietario confirma INFRA-01 y UX-01 integradas antes de iniciar Tanda 2. | ACREDITADA (PROPIETARIO) |
| EGOV-01 | D017.1 | `D017-1-pre-d018/EVOL_D017_1_VALIDATION_REPORT.md:L125` | `62aa2556f5666592…` | ### Discrepancia material (DM-01) | DM-01: ADR-009..ADR-016 citados como normativa sin documento. | CONTEXTO (REGISTRO) |
| N012-01 | D006.1 | `EVOL_D006_1_GENERATOR.mjs:(negativa)` | `038a761e7bad39a5…` | /STD-01\|VAL-01/ → 0 coincidencias (esperado 0) | D006.1 no contiene STD-01/VAL-01: la inserción de esa evaluación en ADR-012 es posterior (D010). | NEGATIVA_VERIFICADA (NEGATIVA) |

## Evolución posterior
- D010 inserta STD-01/VAL-01 entre UX-01 y Tanda 2 [E012-07][E012-08].
- D011 declara la secuencia ejecutada sin saltos [E012-09].
- Hechos Git: INFRA-01 (PR #13), UX-01 (PR #14) y Tanda 2 (PR #15, merge 6ad07bf4) integrados.

## Relaciones con otros ADR
- ADR-010: INFRA-01 materializa el aislamiento.
- ADR-011: aprobación visual como compuerta.
- ADR-016: STD-01/VAL-01 fue insertada antes de Tanda 2 (D010).

## Estado de implementación
NO_APLICA: decisión de ordenación temporal ya cumplida. Una secuencia histórica completada NO se convierte en restricción permanente.

## Decisiones recuperadas y clasificación
| ID | Decisión | Recuperación (G0-A) | Naturaleza | Tratamiento en el candidato |
| --- | --- | --- | --- | --- |
| D012-01 | Secuencia INFRA-01 → UX-01 → Tanda 2. | RECUPERADA_Y_ACREDITADA | DECISION_TRANSITORIA | ANTECEDENTE_HISTORICO — cumplida y agotada |
| D012-02 | Inserción de STD-01/VAL-01 antes de Tanda 2. | RECUPERADA_Y_ACREDITADA | DECISION_TRANSITORIA | ANTECEDENTE_HISTORICO — cumplida y agotada |
| D012-03 | Consolidar presentación antes de escalar producción (principio general). | PARCIALMENTE_RECUPERADA | PROPUESTA_NO_AUTORIZADA | NO_INCORPORADA — sin restricción permanente (RAT-08) |
| D012-04 | Protección de la publicación estable durante la secuencia. | RECUPERADA_Y_ACREDITADA | POLITICA_OPERATIVA | CUBIERTA_POR_ADR-010 |

## Conflictos identificados y su resolución
- CF-03 — Ampliación retroactiva de ADR-012: RESUELTO (RAT-08): transitoria cumplida y agotada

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
- RAT-08 — RATIFICADA_CON_PRECISIONES

Reservas vigentes: DM-01 CERRADA el 2026-12-19 por decisión del propietario (ADR-009..ADR-016 ya existen como documentos integrados en `main`); RAT-15 resuelta por enmienda de ADR-017 (2026-12-19); RAT-16 autorizada el 2026-12-11 y ejecutada (integrado el 2026-12-19, PR #16 y #17). ADR-018 formalizado el 2026-12-19.

