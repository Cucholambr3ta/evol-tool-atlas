# EVOL ADR GOVERNANCE — D018-G0-B

> Fuente única de gobernanza normativa propuesta (C04). Formalizada el 2026-12-11 (RAT-16); integrada en `main` el 2026-12-19 (PR #16, merge `8a5ef45a`). No modifica Curator, ADR-017, ATDS ni metodología.

## 1. Índice normativo

| ADR | Título | Estado | Naturaleza | Alias histórico |
| --- | --- | --- | --- | --- |
| ADR-009 | Workspace físico único y aislamiento de tareas | Aceptado — regularización retrospectiva (formalizado 2026-12-11) | INVARIANTE_PERMANENTE | D004-ADR-009 |
| ADR-010 | Aislamiento de desarrollo, compilaciones y publicación | Aceptado — regularización retrospectiva (formalizado 2026-12-11) | DECISION_ARQUITECTONICA | D006-ADR-010 |
| ADR-011 | Revisión visual humana | Aceptado — regularización retrospectiva (formalizado 2026-12-11) | INVARIANTE_PERMANENTE | D006-ADR-011 |
| ADR-012 | Secuencia de infraestructura, UX y producción documental | Aceptado; decisión transitoria cumplida y agotada | DECISION_TRANSITORIA | D006-ADR-012 |
| ADR-013 | Product Quality First | Aceptado — regularización retrospectiva (formalizado 2026-12-11) | INVARIANTE_PERMANENTE | D006-ADR-013 (no acreditado) |
| ADR-014 | Arquitectura extensible de conocimiento | Aceptado — regularización retrospectiva (formalizado 2026-12-11) | DECISION_ARQUITECTONICA | D006-ADR-014 (no acreditado) |
| ADR-015 | Roadmap de evolución del conocimiento | Aceptado; roadmap seleccionado, no vinculante | ROADMAP | D008-ADR-015 |
| ADR-016 | Investigación y validación automatizada | Aceptado; procedimiento (capacidades no acreditadas) | PROCEDIMIENTO | D010-ADR-016 |
| ADR-017 | Patrón de refinamiento Quality V2.1 | Aceptado y materializado — INTACTO (SHA-256 protegido) | DECISION_ARQUITECTONICA | D014 |
| ADR-018 | Knowledge Layer v1 | Aceptado (formalizado 2026-12-19) | DECISION_ARQUITECTONICA | D017.1 DEC-01 |

Formalización: 2026-12-11 (RAT-16). Integración efectiva en `main`: 2026-12-19 (PR #16, merge `8a5ef45a`). ADR-018 formalizado el 2026-12-19; no autoriza por sí mismo ninguna etapa del plan D018.

## 2. Autorizaciones independientes (definición transversal)

| Autorización | Alcance | Requisito |
| --- | --- | --- |
| Planificación | Analizar, leer y proponer sin modificar el repositorio ni su entorno. | Autorización del encargo (P0). |
| Modificación | Editar archivos de alcance nombrado en la rama asignada. | Autorización expresa que nombre alcance, lote y rama. |
| Integración remota | Commit, push y apertura o actualización de PR. | Autorización específica distinta de la de modificación. |
| Fusión | Merge de un PR con el SHA autorizado y las compuertas cumplidas. | Autorización específica; aprobación humana (ADR-011) y CI acumulativos. |
| Publicación estable | Promoción a la PWA estable desde main integrada y verificada. | Autorización específica; respaldo y reversibilidad (ADR-010). |

La autorización de un nivel no implica la de otro. Una autorización expresa es necesaria pero no suficiente: deben cumplirse además los invariantes y contratos ejecutables vigentes.

## 3. Política de precedencia

| Nivel | Fuente | Regla |
| --- | --- | --- |
| P0 | Autorización expresa del propietario | COMPUERTA DE AUTORIZACIÓN: determina el alcance autorizado. Es necesaria pero no suficiente. No deroga invariantes ni contratos ejecutables. |
| P1 | ADR ratificados e integrados (invariantes) y contratos ejecutables (ATDS-v1, atds-gate, políticas JSON) | Un ADR sustituye a otro solo por declaración expresa y versionada. En conflicto, detenerse y aplicar provisionalmente la restricción más estricta. |
| P2 | Skill atlas-catalog-curator | Puede ser más estricta que un ADR; no puede relajarlo. |
| P3 | Metodología y Política de publicación | Subordinadas; las cláusulas incompatibles permanecen bloqueadas sin modificarse. |
| P4 | Handoffs, contextos, informes y prompts históricos | Evidencia, no norma. |
| P5 | Propuestas, roadmaps y planes (ADR-015, D017, D017.1) | Sin carácter normativo hasta aprobación expresa e individual. |

### Reglas de aplicación

- Las excepciones históricas son evidencia de evolución; no constituyen autorización actual.
- Las decisiones transitorias caducan al cumplirse y pasan a antecedente histórico (ADR-012).
- La ausencia de evidencia histórica no elimina una restricción vigente: se conserva y se marca NO_ACREDITADO.
- La evidencia de implementación no sustituye a la de aprobación, ni viceversa.
- La modificación de una norma requiere una decisión explícita, versionada y trazable.
- Los identificadores canónicos son ADR-0NN; los alias acotados históricos son solo trazabilidad.

## 4. Distinción de contenido

- **Invariantes arquitectónicos:** reglas permanentes de los ADR.
- **Configuración operativa:** valores ajustables (puertos, nombres de destino, valores por defecto) que no enmiendan un ADR.
- **Procedimientos:** pasos que se aplican por autorización específica.

## 5. Reservas vigentes

- DM-01 CERRADA el 2026-12-19 por decisión del propietario; RAT-15 resuelta por enmienda de ADR-017 (2026-12-19); RAT-16 autorizada el 2026-12-11 sobre el candidato identificado por la huella `82720b8fbba24f397804f0c82ca3bf26d72498724093ab5f11c5933ec06a06b0` e integrada el 2026-12-19.
- Los 16 criterios históricos de revisión visual permanecen sin acreditar; las cuatro correcciones históricas originales de ADR-009 permanecen NO_RECUPERADAS.

## 6. Cambios futuros del Curator (NO aplicados)

| ID | Ubicación | Cambio |
| --- | --- | --- |
| C-01 | skills/atlas-catalog-curator/SKILL.md (precedencia L14 y L18) | Referenciar el índice y esta política en lugar de rangos «ADR-009 a ADR-017». |
| C-02 | SKILL.md (worktrees/clones) | Alinear con ADR-009 (prohibición sin excepción normativa). |
| C-03 | SKILL.md (autorizaciones) | Referenciar la definición única de esta fuente de gobernanza. |
| C-04 | .opencode/skills/atlas-catalog-curator/SKILL.md | Actualizar el puntero. |
| C-05 | tests/unit/quality-01-curator.test.ts (L41–61) | Actualizar contratos que fijan literalmente «ADR-009 a ADR-017». |
| C-06 | METODOLOGIA / POLITICA-PUBLICACION | NO modificar sin autorización independiente. |
| C-07 | ADR-017 | Enmendado el 2026-12-19 (RAT-15, decisión del propietario): solo las dos atribuciones imprecisas a ADR-010/013; sin otros cambios. |

## 7. Procedimiento de integración (ejecutado: RAT-16 autorizada 2026-12-11; PR #16 fusionado 2026-12-19)

1. Autorización posterior vinculada a la huella SHA-256 definitiva del manifiesto G0-B.
2. Verificar el paquete con `--verify` y la huella esperada; comprobar ADR-009 local y ADR-017 por sus SHA-256 protegidos.
3. Con autorización: `git fetch origin`; comprobar que `origin/main` es el main integrado verificado; comprobar la disponibilidad de `docs/d018-adr-recovery` local y remota; comprobar que ADR-009 no existe en el destino.
4. `git switch -c docs/d018-adr-recovery --no-track origin/main` (Git rechaza sobrescribir archivos sin seguimiento).
5. Copiar candidatos con `cp -n` y verificar SHA-256; commits lógicos; pasar hooks, CI y Ruleset vigentes.
Prohibido: git reset --hard, git clean, rm -rf sobre entregables, force push, worktrees o clones adicionales.
