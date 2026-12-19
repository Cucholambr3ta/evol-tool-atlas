# ADR-014 — Extensible Knowledge Architecture

> **ADR aceptado — regularización retrospectiva (D018-G0-B, formalizado el 2026-12-11 por autorización RAT-16).** Integrado en `main` el 2026-12-19 (PR #16, merge `8a5ef45a`). No acredita retroactivamente fechas ni actos de aprobación no recuperados.

## Identificación
- **ID canónico:** ADR-014
- **Alias histórico:** D006-ADR-014 (atribución a D006 no acreditada)
- **Título acreditado:** Extensible Knowledge Architecture
- **Título provisional identificado:** Extensible Knowledge Architecture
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
- **Primera referencia conservada:** D007 (encargo UX-01 del propietario) [E014-01]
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
- Las 2.137 herramientas actuales son un inventario inicial, no un límite arquitectónico [E014-03].

## Decisión
- La arquitectura no se fija al inventario actual [E014-04].
- Identificadores estables y fuentes canónicas; derivados generados desde los documentos originales [E014-05][E014-08].
- Presentación común reutilizable, independiente de los datos; sin componentes manuales por herramienta [E014-06][E014-07].
- Esquemas y estándares con evolución versionada y compatibilidad con fichas incompletas o antiguas [E014-09][E014-10].

## Justificación
- Permitir crecimiento sin rediseño y reutilizar contratos y componentes [E014-12].

## Alternativas acreditadas
NO_ACREDITADO.

## Consecuencias
- Habilita capas derivadas (índices, bibliotecas) sin alterar la fuente.
- API y MCP son posibilidades futuras, no obligaciones [E014-11].

## Invariantes
- El inventario actual no limita la arquitectura.
- Identificadores estables y fuentes canónicas; los derivados se generan desde los documentos originales.
- Presentación común reutilizable, independiente de los datos; sin componentes manuales por herramienta.
- Esquemas versionados y compatibilidad con fichas incompletas o antiguas.
- Este ADR no autoriza API ni MCP. ADR-018 (formalizado el 2026-12-19) concreta la capa de conocimiento sin modificar estos principios.

## Excepciones
- Ninguna acreditada.

## Criterios de cumplimiento
- Ausencia de inventarios codificados en el código de presentación; IDs persistentes; contratos validados; derivados regenerables.

## Evidencia histórica
Cada fila apunta a un archivo y línea verificados en la generación; el SHA-256 completo está en `EVOL_ADR_HISTORICAL_EVIDENCE.json`.

| ID | Entrega | Archivo:línea | SHA-256 (archivo) | Extracto | Interpretación | Estado |
| --- | --- | --- | --- | --- | --- | --- |
| E014-01 | D007/UX-01 | `EVOL_UX_01_PROMPT.md:L39` | `8728c1e949a4adfa…` | - ADR-014: Extensible Knowledge Architecture. | Primera referencia CONSERVADA a ADR-014, en el encargo UX-01 del propietario (D007), no en D006.1. | ACREDITADA (PROPIETARIO) |
| E014-02 | D007 | `EVOL_D007_GENERATOR.mjs:L277` | `444bdc28e08bd80b…` | ["ADR-014", "Extensible Knowledge Architecture", "ACORDADO"], | D007 registra ADR-014 como ACORDADO. | INDICIO (REGISTRO) |
| E014-03 | D007 | `evol-documentacion/D007-estandar-visual/EVOL_D007_CONTEXT.md:L319` | `119495c597fb52cb…` | Las 2.137 herramientas actuales son un inventario inicial, no un límite arquitectónico. | Declaración del propietario: el inventario no limita la arquitectura. | ACREDITADA (PROPIETARIO) |
| E014-04 | D007 | `EVOL_D007_GENERATOR.mjs:L211` | `444bdc28e08bd80b…` | "No fijar la arquitectura al inventario actual.", | Evitar inventarios hardcodeados / límites artificiales. | INDICIO (REGISTRO) |
| E014-05 | D007 | `EVOL_D007_GENERATOR.mjs:L212` | `444bdc28e08bd80b…` | "IDs estables y fuentes canónicas.", | Identificadores persistentes y fuente canónica. | INDICIO (REGISTRO) |
| E014-06 | D007 | `EVOL_D007_GENERATOR.mjs:L213` | `444bdc28e08bd80b…` | "Presentación común reutilizable.", | Independencia entre datos y presentación. | INDICIO (REGISTRO) |
| E014-07 | D007 | `EVOL_D007_GENERATOR.mjs:L214` | `444bdc28e08bd80b…` | "No crear componentes manuales por herramienta.", | Escalabilidad: sin componentes manuales por herramienta. | INDICIO (REGISTRO) |
| E014-08 | D007 | `EVOL_D007_GENERATOR.mjs:L215` | `444bdc28e08bd80b…` | "Derivados generados desde los documentos originales.", | Vistas derivadas generadas desde la fuente original. | INDICIO (REGISTRO) |
| E014-09 | D007 | `EVOL_D007_GENERATOR.mjs:L216` | `444bdc28e08bd80b…` | "Evolución versionada de esquemas y estándares.", | Contratos versionados. | INDICIO (REGISTRO) |
| E014-10 | D007 | `EVOL_D007_GENERATOR.mjs:L217` | `444bdc28e08bd80b…` | "Compatibilidad con herramientas incompletas y antiguas.", | Compatibilidad histórica. | INDICIO (REGISTRO) |
| E014-11 | D007 | `EVOL_D007_GENERATOR.mjs:L218` | `444bdc28e08bd80b…` | "API y MCP son posibilidades futuras, no tareas actuales." | API y MCP: posibilidades futuras, no obligaciones. | INDICIO (REGISTRO) |
| E014-12 | D008.1 | `EVOL_D008_1_GENERATOR.mjs:L135` | `5f87c1758df65eb4…` | rule: "Crecer mediante contratos y componentes reutilizables." | Resumen de D008.1. | INDICIO (REGISTRO) |
| E014-13 | D008.1 | `EVOL_D008_1_GENERATOR.mjs:L92` | `5f87c1758df65eb4…` | "El inventario inicial no constituye un límite arquitectónico.", | Visión de D008.1. | INDICIO (REGISTRO) |
| E014-14 | D009.1 | `evol-documentacion/D009-1-cierre-ux-01/EVOL_D009_1_CONTEXT.md:L73` | `7cc1d7b78438fb53…` | \| D006-ADR-014 \| VIGENTE \| Extensible Knowledge Architecture: parser AST, presentación común y renderizado reutilizable sin límites fijos de inventario. \| | D009.1 añade 'parser AST': detalle de implementación de UX-01, no parte de la decisión original. | INDICIO (REGISTRO) |
| E014-15 | D011 | `D011-tanda-2/EVOL_D011_CONTEXT.md:L207` | `5ae6e801b0092301…` | \| D006-ADR-014 \| CONSERVADA \| Arquitectura extensible sin mutar catalogo.json ni limitaciones de inventario (2.137 herramientas / 49 categorías). \| | D011: arquitectura extensible sin mutar catalogo.json. | INDICIO (REGISTRO) |
| E014-16 | D017.1 | `D017-1-pre-d018/EVOL_D017_1_VALIDATION_REPORT.md:L143` | `62aa2556f5666592…` | \| `CAP-03` \| Versionado \| IMPLEMENTADO_PARCIAL \| `src/types/catalog.ts (solo sourceCheckedOn)` \| | D017.1: versionado implementado parcialmente (solo sourceCheckedOn). | IMPLEMENTADA (IMPLEMENTACION) |
| E014-17 | D017.1 | `D017-1-pre-d018/EVOL_D017_1_VALIDATION_REPORT.md:L141` | `62aa2556f5666592…` | \| `CAP-01` \| Identidad y contrato de indice \| IMPLEMENTADO \| `src/lib/contracts.ts#validateCatalogIndex` \| | D017.1: identidad y contrato de índice implementados. | IMPLEMENTADA (IMPLEMENTACION) |
| E014-18 | D017.1 | `D017-1-pre-d018/EVOL_D018_IMPLEMENTATION_PROMPT.md:L273` | `dfd01c794ba4e61f…` | - **DEC-01** — Formalizar ADR-018 'Knowledge Layer v1: identidad, evidencia e indice derivado'. | ADR-018 'Knowledge Layer v1' es PROPUESTA de D017.1 (no autorizada): especializaría identidad/evidencia/índice derivado. | CONTEXTO (REGISTRO) |
| E014-19 | D017.1 | `D017-1-pre-d018/EVOL_D017_1_D018_PLAN.json:L18` | `9a1d67e1fa096ac2…` | "siguiente_identificador_propuesto": "ADR-018", | ADR-018 es el siguiente identificador libre propuesto; no formalizado. | CONTEXTO (REGISTRO) |
| EGOV-01 | D017.1 | `D017-1-pre-d018/EVOL_D017_1_VALIDATION_REPORT.md:L125` | `62aa2556f5666592…` | ### Discrepancia material (DM-01) | DM-01: ADR-009..ADR-016 citados como normativa sin documento. | CONTEXTO (REGISTRO) |
| N013-01 | D006.1 | `EVOL_D006_1_GENERATOR.mjs:(negativa)` | `038a761e7bad39a5…` | /ADR-01[3-4]/ → 0 coincidencias (esperado 0) | D006.1 NO contiene ADR-013 ni ADR-014: su atribución a 'D006' por documentos posteriores no está acreditada. | NEGATIVA_VERIFICADA (NEGATIVA) |
| N013-02 | D006.1 | `evol-documentacion/D006-1-desbloqueo-tecnico/EVOL_D006_1_CONTEXT.md:(negativa)` | `4b8d19220cc37e5d…` | /ADR-01[3-4]/ → 0 coincidencias (esperado 0) | El contexto D006.1 tampoco los contiene. | NEGATIVA_VERIFICADA (NEGATIVA) |

## Evolución posterior
- D008.1 la resume como crecimiento mediante contratos y componentes reutilizables [E014-12][E014-13].
- D009.1 añade el parser AST (detalle de UX-01) [E014-14].
- D017.1: identidad/contrato de índice implementados; versionado parcial [E014-16][E014-17].
- ADR-018 (Knowledge Layer v1) es PROPUESTA de D017.1, no autorizada [E014-18][E014-19].

## Relaciones con otros ADR
- ADR-013: calidad de los datos fuente.
- ADR-015: el roadmap se apoya en esta arquitectura.
- ADR-018 (formalizado el 2026-12-19): Knowledge Layer v1 concreta identidad, evidencia e índice derivado [E014-18].

## Estado de implementación
PARCIAL: identidad/contrato de índice IMPLEMENTADOS; versionado PARCIAL; dependencias sin grafo; capa de conocimiento L1/L2 no autorizada [E014-16][E014-17].

## Decisiones recuperadas y clasificación
| ID | Decisión | Recuperación (G0-A) | Naturaleza | Tratamiento en el candidato |
| --- | --- | --- | --- | --- |
| D014-01 | El inventario no es un límite arquitectónico; crecimiento sin límites artificiales. | RECUPERADA_Y_ACREDITADA | INVARIANTE_PERMANENTE | INCORPORADA |
| D014-02 | IDs estables, fuentes canónicas, derivados generados, presentación común, sin componentes manuales por herramienta. | PARCIALMENTE_RECUPERADA | DECISION_ARQUITECTONICA | INCORPORADA_POR_RATIFICACION |
| D014-03 | Esquemas versionados y compatibilidad histórica. | PARCIALMENTE_RECUPERADA | DECISION_ARQUITECTONICA | INCORPORADA_POR_RATIFICACION |
| D014-04 | API y MCP como posibilidades futuras, no tareas actuales. | RECUPERADA_Y_ACREDITADA | PROPUESTA_NO_AUTORIZADA | NO_NORMATIVA — posibilidad futura |
| D014-05 | ADR-018 Knowledge Layer v1 (identidad, evidencia, índice derivado). | NO_RECUPERADA | PROPUESTA_NO_AUTORIZADA | NO_INCORPORADA — ADR-018 no formalizado |
| D014-06 | Parser AST de UX-01 como parte de la decisión. | SUPERADA | PROCEDIMIENTO | ANTECEDENTE_HISTORICO |

## Conflictos identificados y su resolución
- CF-02 — Procedencia de ADR-013 y ADR-014: RESUELTO (RAT-09/RAT-10): procedencia acreditada solo desde D007; atribución a D006 NO_ACREDITADA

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
- RAT-10 — RATIFICADA_CON_PRECISIONES

Reservas vigentes: DM-01 CERRADA el 2026-12-19 por decisión del propietario (ADR-009..ADR-016 ya existen como documentos integrados en `main`); RAT-15 resuelta por enmienda de ADR-017 (2026-12-19); RAT-16 autorizada el 2026-12-11 y ejecutada (integrado el 2026-12-19, PR #16 y #17). ADR-018 formalizado el 2026-12-19.

