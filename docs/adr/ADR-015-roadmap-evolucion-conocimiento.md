# ADR-015 — Roadmap de evolución del conocimiento

> **ADR aceptado — regularización retrospectiva (D018-G0-B, formalizado el 2026-12-11 por autorización RAT-16).** Integrado en `main` el 2026-12-19 (PR #16, merge `8a5ef45a`). No acredita retroactivamente fechas ni actos de aprobación no recuperados.

## Identificación
- **ID canónico:** ADR-015
- **Alias histórico:** D008-ADR-015
- **Título acreditado:** Strategic Product Roadmap (D008-ADR-015)
- **Título provisional identificado:** Roadmap de evolución del conocimiento
- **Colisión de numeración:** en D001, ADR-009 y ADR-010 designaban otras decisiones (espacio legacy-D001, sin vigencia normativa) (RAT-01).

## Estado
- **Estado:** Aceptado — regularización retrospectiva (RAT-02); formalizado el 2026-12-11. Integrado en `main` el 2026-12-19 (PR #16).
- **Naturaleza:** ROADMAP
- **Vigencia:** SELECCIONADO_SIN_AUTORIZACION_DE_IMPLEMENTACION
- **Carácter:** Roadmap SELECCIONADO, no vinculante para implementación (sin autorización de implementación).

| Dimensión | Estado |
| --- | --- |
| Decisión recuperada (G0-A) | RECUPERADA_Y_ACREDITADA |
| Ratificación humana | RAT-01..RAT-14 ratificadas con precisiones el 2026-12-11 (RAT-15 resuelta por enmienda de ADR-017 el 2026-12-19; RAT-16 autorizada) |
| Documento normativo | Este documento (D018-G0-B v1.0.0, materializado 2026-12-11) |
| Formalización | 2026-12-11 (RAT-16 autorizada por el propietario) |
| Integración efectiva | 2026-12-19 (PR #16, merge `8a5ef45a`) |
| Publicación | NO_APLICA |

## Procedencia
- **Primera referencia conservada:** D008 (benchmark) [E015-01]; detalle en D008.1 [E015-02]
- **Método:** lectura estática (grep/rg/sed equivalentes) de los documentos de entrega; no se ejecutó ni importó ningún generador histórico.
- **Precisión ratificada:** la regularización documental no constituye acreditación retroactiva de fechas o actos de aprobación no recuperados.

## Fecha histórica acreditada
NO_ACREDITADO como fecha de aprobación. Documentos: D008 (archivo 2026-12-07) y D008.1 (fecha META 2026-12-07).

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
- Tras el benchmark estratégico (D008) se seleccionó un backlog de doce iniciativas EVOL-R01..R12 en cinco fases [E015-01][E015-05][E015-08].

## Decisión
- Se adopta como visión la plataforma Cybersecurity Knowledge & Agent Skills Platform.
- EVOL-R01..R12 se conservan como backlog SELECCIONADO, pendiente de evaluación y autorización individual.
- Este ADR es un roadmap NO VINCULANTE para implementación: ningún elemento (bibliotecas, Trust & Evidence Center, API estática, MCP, KE-01..KE-10, etapas D018/D019/D020) constituye autorización ni obligación.

## Justificación
- Ordenar la evolución del producto sin comprometer implementación [E015-04][E015-17].

## Alternativas acreditadas
NO_ACREDITADO.

## Consecuencias
- Las prioridades (Alta/Media/Baja) y fases son históricas; cada iniciativa requiere autorización expresa.
- API estática (R11) y MCP de solo lectura (R12) son prioridad baja, fase 5, no autorizados [E015-09][E015-10].

## Invariantes
- Ninguna iniciativa del roadmap se inicia sin evaluación y autorización individual expresa.

## Excepciones
- Ninguna acreditada.

## Criterios de cumplimiento
- Ninguna iniciativa implementada sin autorización documentada; cualquier propuesta de D017/D018 se trata como propuesta.

## Evidencia histórica
Cada fila apunta a un archivo y línea verificados en la generación; el SHA-256 completo está en `EVOL_ADR_HISTORICAL_EVIDENCE.json`.

| ID | Entrega | Archivo:línea | SHA-256 (archivo) | Extracto | Interpretación | Estado |
| --- | --- | --- | --- | --- | --- | --- |
| E013-10 | D008.1 | `EVOL_D008_1_GENERATOR.mjs:L90` | `5f87c1758df65eb4…` | "Calidad, veracidad, utilidad y completitud antes que cantidad.", | Principio de la visión de D008.1. | INDICIO (REGISTRO) |
| E014-11 | D007 | `EVOL_D007_GENERATOR.mjs:L218` | `444bdc28e08bd80b…` | "API y MCP son posibilidades futuras, no tareas actuales." | API y MCP: posibilidades futuras, no obligaciones. | INDICIO (REGISTRO) |
| E015-01 | D008 | `EVOL_D008_GENERATOR.mjs:L270` | `97198403f5837770…` | ["ADR-015", "Backlog estrategico seleccionado; detalle en D008.1"] | Primera referencia CONSERVADA a ADR-015 (D008): backlog estratégico seleccionado; detalle en D008.1. | INDICIO (REGISTRO) |
| E015-02 | D008.1 | `EVOL_D008_1_GENERATOR.mjs:L49` | `5f87c1758df65eb4…` | decision: "D008-ADR-015", | D008.1 identifica la decisión como D008-ADR-015. | INDICIO (REGISTRO) |
| E015-03 | D008.1 | `EVOL_D008_1_GENERATOR.mjs:L61` | `5f87c1758df65eb4…` | roadmapStatus: "SELECCIONADO", | Estado: SELECCIONADO (no aprobado para implementación). | INDICIO (REGISTRO) |
| E015-04 | D008.1 | `EVOL_D008_1_GENERATOR.mjs:L62` | `5f87c1758df65eb4…` | implementationAuthorized: false | Implementación NO autorizada. | INDICIO (REGISTRO) |
| E015-05 | D008.1 | `EVOL_D008_1_GENERATOR.mjs:L141` | `5f87c1758df65eb4…` | rule: "Doce iniciativas pendientes de evaluación y autorización." | Las doce iniciativas EVOL-R01..R12 están pendientes de evaluación y autorización. | INDICIO (REGISTRO) |
| E015-06 | D008.1 | `EVOL_D008_1_GENERATOR.mjs:L667` | `5f87c1758df65eb4…` | No iniciar iniciativas futuras sin autorización. | Regla: ninguna iniciativa se inicia sin autorización. | INDICIO (REGISTRO) |
| E015-07 | D008.1 | `EVOL_D008_1_GENERATOR.mjs:L86` | `5f87c1758df65eb4…` | title: "Cybersecurity Knowledge & Agent Skills Platform", | Visión del producto. | INDICIO (REGISTRO) |
| E015-08 | D008.1 | `EVOL_D008_1_GENERATOR.mjs:L444` | `5f87c1758df65eb4…` | title: "Fundamentos del producto", | Fase 1 del roadmap por fases (cinco fases). | INDICIO (REGISTRO) |
| E015-09 | D008.1 | `EVOL_D008_1_GENERATOR.mjs:L391` | `5f87c1758df65eb4…` | title: "API estática de conocimiento", | EVOL-R11: prioridad baja, fase 5. | INDICIO (REGISTRO) |
| E015-10 | D008.1 | `EVOL_D008_1_GENERATOR.mjs:L416` | `5f87c1758df65eb4…` | title: "MCP documental de solo lectura", | EVOL-R12: prioridad baja, fase 5. | INDICIO (REGISTRO) |
| E015-11 | D008.1 | `EVOL_D008_1_GENERATOR.mjs:L1239` | `5f87c1758df65eb4…` | ["Knowledge Library", "Documentación técnica"], | Arquitectura visual objetivo (diagrama de D008.1): Knowledge Library. | INDICIO (REGISTRO) |
| E015-12 | D008.1 | `EVOL_D008_1_GENERATOR.mjs:L1240` | `5f87c1758df65eb4…` | ["Agent Skills Library", "Capacidades reutilizables"], | Arquitectura visual objetivo: Agent Skills Library. | INDICIO (REGISTRO) |
| E015-13 | D008.1 | `EVOL_D008_1_GENERATOR.mjs:L1252` | `5f87c1758df65eb4…` | Trust &amp; Evidence Center<br> | Arquitectura visual objetivo: Trust & Evidence Center. | INDICIO (REGISTRO) |
| E015-14 | D009 | `EVOL_D009_GENERATOR.mjs:L173` | `6648332950ad6266…` | ["ADR-015", "Roadmap estrategico R01-R12"] | D009 renombra ADR-015 como 'Roadmap estratégico R01-R12'. | INDICIO (REGISTRO) |
| E015-15 | D009.1 | `evol-documentacion/D009-1-cierre-ux-01/EVOL_D009_1_CONTEXT.md:L146` | `7cc1d7b78438fb53…` | - Decisiones: ADR-009 a ADR-015. | El propietario cita ADR-009 a ADR-015 como decisiones de referencia (D009.1). | ACREDITADA (PROPIETARIO) |
| E015-16 | D010 | `D010-estandar-validacion/EVOL_D010_CONTEXT.md:L244` | `5d66f47fdac7901e…` | Conservar ADR-009 a ADR-015. | El propietario ordena conservar ADR-009 a ADR-015 (D010). | ACREDITADA (PROPIETARIO) |
| E015-17 | D010 | `D010-estandar-validacion/EVOL_D010_CONTEXT.md:L242` | `5d66f47fdac7901e…` | - Backlog estratégico seleccionado, no implementado. | El propietario describe el backlog como seleccionado y NO implementado. | ACREDITADA (PROPIETARIO) |
| E015-18 | D009.1 | `evol-documentacion/D009-1-cierre-ux-01/EVOL_D009_1_CONTEXT.md:L74` | `7cc1d7b78438fb53…` | \| D008-ADR-015 \| SELECCIONADO \| Strategic Product Roadmap EVOL-R01 a EVOL-R12 (pendiente de evaluación y autorización individual; sin inicio automático). \| | D009.1: pendiente de evaluación y autorización individual; sin inicio automático. | INDICIO (REGISTRO) |
| E015-19 | D017 | `D017-research-fusion/EVOL_D017_ROADMAP.md:L3` | `f708422ce358329d…` | Plan propuesto. No autoriza implementacion. | D017 es una propuesta de adopción; no autoriza implementación. | CONTEXTO (REGISTRO) |
| E015-20 | D017 | `D017-research-fusion/EVOL_D017_ARCHITECTURE.md:L497` | `975ab4a5e43a3ee4…` | \| EVOL-R01 \| KE-03 \| Organizacion documental \| | D017 asigna EVOL-R01..R12 a contratos KE-01..KE-10 (mapa de propuesta). | CONTEXTO (REGISTRO) |
| E015-21 | D017 | `D017-research-fusion/EVOL_D017_ROADMAP.md:L12` | `f708422ce358329d…` | \| KE-LATER \| Advanced Discovery & Distribution \| Bibliotecas, colecciones offline, API y MCP. \| Necesidad acreditada y autorizacion independiente. \| | Bibliotecas, API y MCP quedan en KE-LATER con autorización independiente. | CONTEXTO (REGISTRO) |
| E015-22 | D017.1 | `D017-1-pre-d018/EVOL_D018_IMPLEMENTATION_PROMPT.md:L275` | `dfd01c794ba4e61f…` | - **DEC-02** — Decidir si se regulariza la ausencia documental de ADR-009..ADR-016 o se actualiza la precedencia normativa. | D017.1 plantea regularizar ADR-009..016 (DM-01); D018 sigue sin implementación autorizada. | CONTEXTO (REGISTRO) |
| EGOV-01 | D017.1 | `D017-1-pre-d018/EVOL_D017_1_VALIDATION_REPORT.md:L125` | `62aa2556f5666592…` | ### Discrepancia material (DM-01) | DM-01: ADR-009..ADR-016 citados como normativa sin documento. | CONTEXTO (REGISTRO) |

## Evolución posterior
- D009 renombra ADR-015 'Roadmap estratégico R01-R12' [E015-14].
- D017 mapea EVOL-R01..R12 a KE-01..KE-10 y propone etapas D018/D019/D020 [E015-19][E015-20][E015-21].
- D017.1 propone un plan D018 y pide decidir ADR-018/DM-01; sin implementación autorizada [E015-22].

## Relaciones con otros ADR
- ADR-014: arquitectura que sustenta el roadmap.
- D017/D017.1: mapa KE-01..KE-10, etapas D018–D020 y plan T01–T12 son PROPUESTAS que no modifican este ADR [E015-19]-[E015-22].

## Estado de implementación
NO_APLICA: es un roadmap. Capacidades futuras (bibliotecas, Trust & Evidence Center, API, MCP) NO están implementadas ni autorizadas.

## Decisiones recuperadas y clasificación
| ID | Decisión | Recuperación (G0-A) | Naturaleza | Tratamiento en el candidato |
| --- | --- | --- | --- | --- |
| D015-01 | Visión: Cybersecurity Knowledge & Agent Skills Platform (calidad antes que cantidad). | RECUPERADA_Y_ACREDITADA | ROADMAP | INCORPORADA |
| D015-02 | Ninguna iniciativa se inicia sin evaluación y autorización individual. | RECUPERADA_Y_ACREDITADA | INVARIANTE_PERMANENTE | INCORPORADA |
| D015-03 | Backlog EVOL-R01..R12 con prioridades y cinco fases (histórico, pendiente de evaluación). | RECUPERADA_Y_ACREDITADA | ROADMAP | ANTECEDENTE_HISTORICO |
| D015-04 | Arquitectura objetivo: Knowledge Library, Agent Skills Library, Use Case Library, Trust & Evidence Center. | PARCIALMENTE_RECUPERADA | PROPUESTA_NO_AUTORIZADA | NO_NORMATIVA — visión no autorizada |
| D015-05 | API estática de conocimiento (R11) y MCP documental de solo lectura (R12). | RECUPERADA_Y_ACREDITADA | PROPUESTA_NO_AUTORIZADA | NO_NORMATIVA — no autorizada |
| D015-06 | Mapa KE-01..KE-10 y etapas D018/D019/D020 de D017; plan D018 de D017.1. | RECUPERADA_Y_ACREDITADA | PROPUESTA_NO_AUTORIZADA | NO_NORMATIVA — propuesta |
| D015-07 | Fuente canónica única y distribución futura como obligación. | NO_RECUPERADA | PROPUESTA_NO_AUTORIZADA | NO_ACREDITADA |

## Conflictos identificados y su resolución
- CF-10 — Deriva de nombre de ADR-015: RESUELTO (RAT-11)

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
- RAT-11 — RATIFICADA_CON_PRECISIONES

Reservas vigentes: DM-01 CERRADA el 2026-12-19 por decisión del propietario (ADR-009..ADR-016 ya existen como documentos integrados en `main`); RAT-15 resuelta por enmienda de ADR-017 (2026-12-19); RAT-16 autorizada el 2026-12-11 y ejecutada (integrado el 2026-12-19, PR #16 y #17). ADR-018 formalizado el 2026-12-19.

