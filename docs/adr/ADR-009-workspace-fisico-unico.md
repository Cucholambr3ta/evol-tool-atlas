# ADR-009 — Workspace físico único y aislamiento de tareas

> **ADR aceptado — regularización retrospectiva (D018-G0-B, formalizado el 2026-12-11 por autorización RAT-16).** Integrado en `main` el 2026-12-19 (PR #16, merge `8a5ef45a`). No acredita retroactivamente fechas ni actos de aprobación no recuperados.

## Identificación
- **ID canónico:** ADR-009
- **Alias histórico:** D004-ADR-009
- **Título acreditado:** Workspace único (D004-ADR-009)
- **Título del documento local:** Workspace físico único y aislamiento de tareas
- **Colisión de numeración:** en D001, ADR-009 designaba «Resolver gobernanza antes de otro lote» (y ADR-010 «Respaldo MJS, MD y HTML»); ese espacio (legacy-D001) no tiene vigencia normativa (C01, RAT-01).

## Estado
- **Estado:** Aceptado — regularización retrospectiva (RAT-02); formalizado el 2026-12-11. El estado «Formalizado» del archivo local queda superado (C01). Integrado en `main` el 2026-12-19 (PR #16).
- **Naturaleza:** INVARIANTE_PERMANENTE
- **Vigencia:** VIGENTE

| Dimensión | Estado |
| --- | --- |
| Decisión recuperada (G0-A) | RECUPERADA_Y_ACREDITADA |
| Ratificación humana | RAT-01..RAT-14 ratificadas con precisiones el 2026-12-11 (RAT-15 resuelta por enmienda de ADR-017 el 2026-12-19; RAT-16 autorizada) |
| Documento normativo | Este documento (D018-G0-B v1.0.0, materializado 2026-12-11) |
| Formalización | 2026-12-11 (RAT-16 autorizada por el propietario) |
| Integración efectiva | 2026-12-19 (PR #16, merge `8a5ef45a`) |
| Publicación | NO_APLICA |

## Procedencia
- **Decisión original:** D004.1 (D004-ADR-009), consolidada en D005; documentada en D006.1–D016 como evidencia **documental**.
- **Documento local:** borrador del propietario (D017.1) materializado el 2026-12-11, sin seguimiento Git; SHA-256 protegido 113a9eab44136093b24ac12714dc0faa3d2d87f16e1effc7765d5ea73df63420.
- **Correcciones consolidadas C01..C04:** decisiones NUEVAS (2026-12-11) sin procedencia histórica; las cuatro instrucciones históricas originales del propietario permanecen NO_RECUPERADAS.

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
EVOL Tool Atlas requiere una única fuente de trabajo física para evitar divergencias entre repositorios, duplicación de archivos y pérdida de trazabilidad entre agentes. La regla nace en D004.1, que sustituye la estrategia anterior de worktrees permanentes por tanda. Este ADR regula el **workspace de código**; el aislamiento de compilaciones respecto a la PWA estable es objeto de ADR-010.

## Decisión
- EVOL Tool Atlas mantiene un único workspace físico de código autorizado: `/mnt/evol-dev/workspaces/evol-tool-atlas/` (C02).
- Se prohíbe crear clones adicionales y nuevos worktrees del repositorio (C02, ratificación: no se autorizan nuevos clones ni worktrees).
- Las iniciativas se gestionan mediante ramas Git, previa autorización específica, con una única iniciativa activa y un único escritor autorizado (C02).
- Los respaldos, evidencias y artefactos externos permanecen fuera del repositorio de código; el área externa autorizada es `/mnt/evol-dev/workspaces/evol tool atlas auditoria/`, que no es un repositorio Git (C02).
- La decisión se aplica exclusivamente a EVOL Tool Atlas; otros repositorios de la misma máquina no la incumplen ni quedan restringidos por ella (C02).

## Justificación
- Evitar divergencias, duplicación y pérdida de trazabilidad (evidencia documental D004.1/D005).

## Alternativas acreditadas
La alternativa anterior —worktrees permanentes por tanda— fue sustituida por D004-ADR-009 (D005). Otras alternativas: NO_ACREDITADO.

## Consecuencias
- Un solo árbol de trabajo; la concurrencia se resuelve por rama y escritor único.
- El estado de un momento dado (HEAD, rama, worktrees) NO forma parte de la decisión: se conserva en el Anexo A como observación fechada (C03).

## Invariantes
- Un único workspace físico de código para EVOL Tool Atlas.
- Sin clones adicionales ni nuevos worktrees.
- Una iniciativa activa, un escritor autorizado, ramas por autorización específica.
- Respaldos y evidencias fuera del repositorio de código.
- No alterar la historia Git ni repositorios ajenos sin autorización.
- Las autorizaciones de planificación, modificación, integración remota, fusión y publicación estable son independientes; su definición transversal reside en la fuente única de gobernanza (C04).

## Excepciones
No existen excepciones normativas vigentes. La excepción histórica de D004.1 («worktrees temporales solo por necesidad justificada y autorización») se conserva **exclusivamente como evidencia de la evolución** de ADR-009; no es una excepción vigente ni una autorización operativa, y su recuperación no autoriza usarla (C02, RAT-03).

## Criterios de cumplimiento
- Verificación del workspace físico y de la rama activa.
- Comprobación de que `git worktree list` muestra un único worktree.
- Trazabilidad entre tarea, rama y PR.
- Ausencia de escrituras fuera del alcance autorizado.

## Autorizaciones independientes y gobernanza
- Se mantiene la separación entre planificación, modificación, integración remota, fusión y publicación estable; su definición reside en `EVOL_ADR_GOVERNANCE.md` (fuente única, C04).
- P0 determina el alcance autorizado; no deroga invariantes ni contratos ejecutables.
- Una autorización expresa es necesaria pero no suficiente para ejecutar una acción.
- Los conflictos normativos materiales obligan a detenerse y aplicar provisionalmente la restricción más estricta.
- La modificación de una norma requiere una decisión explícita, versionada y trazable.
- Esta regularización no modifica ADR-017, Curator, ATDS ni la metodología.

## Evidencia histórica
Evidencia **documental**: acredita la existencia y evolución de la regla, no la ejecución material de cada operación. D004.1 advierte que sus datos proceden del resumen del agente local. Las referencias de línea fueron reverificadas por ancla en G0-A (10/10 confirmadas) y se reverifican en G0-B (REF-01).

La evidencia es **documental** (generadores de etapa conservados en el área externa). D004.1 advierte expresamente que sus datos proceden del resumen del agente local, que no se inspeccionó directamente el sistema de archivos y que las operaciones propuestas no se consideran ejecutadas; por tanto, esta sección acredita la **existencia y evolución de la regla**, no la ejecución material de cada operación histórica.

| Etapa | Ubicación | Evidencia |
| --- | --- | --- |
| D004.1 | `EVOL_D004_1_GENERATOR.mjs` L43–47, L65 | Inventario de tres worktrees **enlazados** (principal, Tanda 0, Tanda 1), explícitamente «no tres clones independientes». |
| D004.1 | L87–95 | «Política permanente»: una carpeta física de desarrollo, una rama por tanda, una sola tanda activa, documentación y respaldos externos, worktrees temporales solo por necesidad justificada y autorización. |
| D004.1 | L115, L125 | Flujo hacia «Workspace único» y «Aplica D004-ADR-009: workspace único y ramas por tanda». |
| D004.1 | L97–100 | Limitaciones declaradas: datos del resumen del agente, sin inspección directa del sistema de archivos, operaciones no ejecutadas, ahorro proyectado. |
| D005 | `EVOL_D005_GENERATOR.mjs` L191–201 | «D004-ADR-009 modifica la estrategia anterior de worktrees permanentes»; retirada de Tanda 0 sin `force`; «No crear más clones ni worktrees permanentes». |
| D005 | L360–372 | «WORKSPACE PERMANENTE»; «No crear worktrees o clones nuevos»; prohibición de `rm -rf`, `reset --hard`, `git clean`, `worktree remove --force` y force push. |
| D005 | L388 | Dictamen «WORKSPACE ÚNICO: CONSEGUIDO / PENDIENTE». |
| D006.1 | `EVOL_D006_1_GENERATOR.mjs` L34, L65, L76 | `workspaceCount: 1`; «Un único workspace y node_modules»; «No duplicar repositorios ni worktrees». |
| D007 | `EVOL_D007_GENERATOR.mjs` L86, L159, L272 | `workspaces: 1`; «Workspace único conseguido»; `ADR-009 · Workspace único · CONSEGUIDO`. |
| D008 | `EVOL_D008_GENERATOR.mjs` L41, L264, L303 | `workspace: 1`; `ADR-009 · Workspace unico`; «Workspace unico conseguido». |
| D008.1 | `EVOL_D008_1_GENERATOR.mjs` L52, L81, L503 | Ruta del workspace; `physicalWorkspaces: 1`; «No crear clones ni worktrees permanentes por tanda». |
| D009 | `EVOL_D009_GENERATOR.mjs` L58, L167, L208 | `workspaceCount: 1`; `ADR-009 · Workspace unico`; «Workspace unico conservado». |
| D010 | `D010-estandar-validacion/EVOL_D010_GENERATOR.mjs` L65, L71, L302–303 | `worktrees: 1`; `D004-ADR-009 · VIGENTE`; «No crear clones ni worktrees». |
| D011 | `D011-tanda-2/EVOL_D011_GENERATOR.mjs` L87, L103, L417 | `worktrees: 1`; `D004-ADR-009 · CONSERVADA`; «WORKSPACE ÚNICO: CONSERVADO». |
| D013 | `D013-quality-01/EVOL_D013_GENERATOR.mjs` (skill canónica) | «Prohibido crear clones adicionales o `git worktree`»; «único workspace físico autorizado»; separación de cinco permisos (planificación, modificación, integración remota, fusión, publicación estable). |
| D015 | `D015-final-fix/EVOL_D015_GENERATOR.mjs` L78 | Intervención correctiva «sin nuevas ramas, clones, worktrees ni PRs». |

## Evolución posterior
- D005 retira el worktree de Tanda 0 sin force y reafirma 'no crear más clones ni worktrees permanentes' [E009-06][E009-07].
- D013/D014: el Curator PROHÍBE nuevos worktrees y clones [E009-12] (más estricto que la excepción de D004.1).
- D017.1 (DM-01): no existía documento ADR-009 [E009-17]; el propietario aportó un borrador y se materializó el archivo local sin seguimiento.

## Relaciones con otros ADR
- ADR-010: aislamiento de compilaciones y publicación (no se duplica aquí).
- ADR-011: aprobación humana como compuerta acumulativa.
- ADR-017: intacto; lo cita como relacionado.
- Fuente de gobernanza: autorizaciones independientes y precedencia.

## Estado de implementación
Cumplida en el estado observado (un único worktree) — observación fechada en el Anexo A; no acredita ausencia forense de desviaciones.

## Decisiones recuperadas y clasificación
| ID | Decisión | Recuperación (G0-A) | Naturaleza | Tratamiento en el candidato |
| --- | --- | --- | --- | --- |
| D009-01 | Mantener un único workspace físico de código. | RECUPERADA_Y_ACREDITADA | INVARIANTE_PERMANENTE | INCORPORADA |
| D009-02 | Una rama por iniciativa y una sola tanda activa. | RECUPERADA_Y_ACREDITADA | POLITICA_OPERATIVA | INCORPORADA |
| D009-03 | Respaldos y evidencias documentales fuera del repositorio. | RECUPERADA_Y_ACREDITADA | POLITICA_OPERATIVA | INCORPORADA |
| D009-04 | Excepción: worktrees temporales con justificación y autorización. | PARCIALMENTE_RECUPERADA | DECISION_TRANSITORIA | ANTECEDENTE_HISTORICO — evidencia de la evolución; NO es excepción normativa vigente ni autorización operativa (C02) |
| D009-05 | Retirada del worktree de Tanda 0 (operación puntual). | RECUPERADA_Y_ACREDITADA | DECISION_TRANSITORIA | ANTECEDENTE_HISTORICO |
| D009-06 | Separación de autorizaciones edición/integración/publicación (invariante del documento local). | IMPLEMENTADA_SIN_APROBACION_ACREDITADA | INVARIANTE_PERMANENTE | INCORPORADA — definición transversal en la fuente de gobernanza (C04, RAT-05) |

## Correspondencia entre observaciones y correcciones consolidadas
| Observación (ADR-009.PROPUESTA-MODIFICACIONES, G0-A) | Corrección consolidada |
| --- | --- |
| 1 — Cabecera «Estado» | ADR009-C01 |
| 2 — Invariantes (worktrees temporales) | ADR009-C02 |
| 3 — «Verificación del estado actual» | ADR009-C03 |
| 4 — «Autorizaciones» | ADR009-C04 |
| 5 — «Procedencia» | ADR009-C01 y ADR009-C03 |
| 6 — Identificadores | ADR009-C01 |
| 7 — Referencias de línea | ADR009-C03 |

## Conflictos identificados y su resolución
- CF-01 — Colisión de numeración con D001: RESUELTO (RAT-01): alias y espacio legacy-D001
- CF-05 — Excepción de worktrees temporales frente a prohibición vigente: RESUELTO (RAT-03, C02): la excepción es solo antecedente histórico
- CF-12 — Estado Git citado por ADR-009: RESUELTO (C03): hechos fechados trasladados a anexo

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
- RAT-03 — RATIFICADA_CON_PRECISIONES
- RAT-05 — RATIFICADA_CON_PRECISIONES
- RAT-17 — ACEPTADA_PARCIALMENTE_RESUELTA_PROSPECTIVAMENTE_POR_C01_C04_EN_SU_ALCANCE_DOCUMENTAL

Reservas vigentes: DM-01 CERRADA el 2026-12-19 por decisión del propietario (ADR-009..ADR-016 ya existen como documentos integrados en `main`); RAT-15 resuelta por enmienda de ADR-017 (2026-12-19); RAT-16 autorizada el 2026-12-11 y ejecutada (integrado el 2026-12-19, PR #16 y #17). ADR-018 formalizado el 2026-12-19.

RAT-17: aceptada parcialmente; resuelta prospectivamente por las correcciones consolidadas C01..C04 en su alcance documental, sin eliminar el vacío histórico (las cuatro instrucciones originales siguen NO_RECUPERADAS). El archivo local ADR-009 NO se modifica.

## Anexo A — Observaciones históricas fechadas (C03)
> Valores trasladados desde la sección «Verificación del estado actual (2026-12-11)» del documento local. Son observaciones de un momento determinado, NO componentes de la decisión. Reflejan el estado al crear el borrador local (HEAD 748bd66e, antes del merge del PR #15 en 6ad07bf4).

Comprobación directa, de solo lectura, antes de crear este documento:

| Criterio | Evidencia | Veredicto |
| --- | --- | --- |
| Workspace físico | `/mnt/evol-dev/workspaces/evol-tool-atlas` existe y es repositorio Git | CUMPLE |
| Rama activa | `docs/e3-05b-tanda-2` | CUMPLE |
| Worktrees | `git worktree list` = 1 (solo el principal) | CUMPLE |
| Estado Git | HEAD `748bd66e8d55b1dd21aa075972f23a5a3b0b0876`, árbol limpio, 0 cambios sin confirmar | CUMPLE |
| Clones adicionales | Solo el propio repositorio apunta al origin `Cucholambr3ta/evol-tool-atlas`; `atlas` es otro proyecto (`atlas-evol`) | CUMPLE |
| Área externa de artefactos | `/mnt/evol-dev/workspaces/evol tool atlas auditoria` no es repositorio Git | CUMPLE |
| Respaldos fuera del repositorio | `D016-respaldo-estable-pre-publicacion/` fuera del repo, 8937 ficheros | CUMPLE |

