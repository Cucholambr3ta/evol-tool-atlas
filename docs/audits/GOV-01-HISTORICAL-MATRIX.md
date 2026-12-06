# GOV-01 — Expediente histórico de hallazgos (H/M/L) y estado R4/R5

**Fecha del expediente:** 2026-12-05. **Actualización R5:** 2026-12-06.
**Ámbito:** excepción de procedencia `GOV-01` (PR #9, rama `atlas/etapa-03-lote-04-bases-de-datos`).
**Origen de las descripciones:** tabla aportada por el propietario en el encargo R4. **No consta en
Git**: la auditoría original anterior a R3 no se conservó en el repositorio. Las descripciones de la
columna «Hallazgo original» son literales de esa tabla y no se reconstruyen a partir del código.
**Regla de estado:** no se marca `CLOSED_VERIFIED` por haber tocado el código; cada cierre exige una
prueba reproducible o una verificación de solo lectura. Los estados posibles son
`CLOSED_VERIFIED`, `PARTIALLY_REMEDIATED`, `OPEN`, `RESIDUAL_ACCEPTANCE_REQUIRED` y
`NOT_VERIFIABLE`.

> **Corrección de clasificación (M-01):** M-01 es «aprobación obsoleta o superada sigue contando».
> No es el defecto de permisos del revisor, que corresponde a H-03. Ambos se remedian en el mismo
> núcleo, pero son hallazgos distintos: H-03 trata de la **confianza del revisor**; M-01 trata de la
> **vigencia temporal de una aprobación** cuando el HEAD o el estado del PR cambian.

## 1. Matriz resumen

| ID | Hallazgo original | Estado R4 | Evidencia principal |
|---|---|---|---|
| H-01 | Autorización fabricable mediante JSON local y overrides CLI | `CLOSED_VERIFIED` | `scripts/check-governance.mjs`; pruebas «CLI productivo sin overrides (H-01)» |
| H-02 | Texto de rechazo interpretado como aprobación | `CLOSED_VERIFIED` | `parseDecisionComment`; pruebas «protocolo estructurado (H-02)» |
| H-03 | Revisor independiente sin verificación de confianza | `CLOSED_VERIFIED` | `selectIndependentReview`; pruebas «revisión independiente y permisos (H-03/M-01)» |
| H-04 | Autoría humana no demostrable técnicamente | `RESIDUAL_ACCEPTANCE_REQUIRED` | `docs/atds/GOV-01-RATIFICACION.md` §1 y §8; no es eliminable por código |
| M-01 | Aprobación obsoleta o superada sigue contando | `CLOSED_VERIFIED` | `commit_id`/SHA anclados; pruebas de SHA anterior y revocación |
| M-02 | Vinculación al SHA eludible y no anclada al HEAD | `CLOSED_VERIFIED` | SHA completo + `expectedSha` + `commit_id`; pruebas «M-02/M-06» |
| M-03 | Caducidad y reloj controlados por el invocador; vencimiento no anclado | `CLOSED_VERIFIED` | `--date` prohibido; cabecera `Date` de GitHub; vencimiento anclado |
| M-04 | Release gate no integrado y sin posibilidad de pasar legítimamente | `PARTIALLY_REMEDIATED` | `evaluateReleaseAuthorization` + `check-release-authorization.mjs`; prueba real post-merge pendiente |
| M-05 | Protección de main ausente, bypass administrativo y CODEOWNERS | `RESIDUAL_ACCEPTANCE_REQUIRED` | `PROTECCION-MAIN-PROPUESTA.md`; activación no autorizada |
| M-06 | Evidencia y PR no vinculados al repositorio/PR correctos | `CLOSED_VERIFIED` | Comprobación de repo/PR/base/HEAD; pruebas «M-02/M-06» |
| M-07 | Documentación y pruebas que sobreestiman el control | `PARTIALLY_REMEDIATED` | Documentación de eventos corregida; enforcement real aún no probado |
| L-01 | Coincidencia permisiva en GUIA.md y bloques de código | `CLOSED_VERIFIED` | `scripts/lib/provenance-policy.mjs`; 29 pruebas adversariales |
| L-02 | Trazabilidad insuficiente del SHA y CI final | `PARTIALLY_REMEDIATED` | SHA/CI nuevos se registran en el PR y en el informe R4; el SHA auditado se conserva |
| L-03 | Cadena de suministro del CI | `CLOSED_VERIFIED` | Acciones fijadas por SHA; `npm ci`; `persist-credentials: false` |
| L-04 | Término restringido en informes fuera del escáner | `RESIDUAL_ACCEPTANCE_REQUIRED` | Informes internos no publicados; el escáner cubre artefactos publicados |
| L-05 | Incidencia menor de formato en verify-atlas.mjs | `CLOSED_VERIFIED` | Mensaje final diferenciado; sin regex dinámica ni allowlist interna |

## 2. Detalle por hallazgo

### H-01 — Autorización fabricable mediante JSON local y overrides CLI

- **Descripción original:** autorización fabricable mediante JSON local y overrides CLI.
- **Evidencia del defecto:** el CLI anterior aceptaba `--ratification`, `--sha`, `--date`,
  `--approvers`, `--pr`, `--no-independent-review` y `--github`, de modo que un archivo local o un
  valor declarado podía sustituir la evidencia real de GitHub.
- **Remediación aplicada:** `scripts/check-governance.mjs` solo admite `--json` y `--help`; el SHA,
  la fecha, el PR, los aprobadores, el alcance y la revisión se obtienen de GitHub y de
  `scripts/governance-policy.json`. Un archivo local, un fixture o una URL declarada no autorizan.
- **Pruebas:** `tests/unit/governance-policy.test.ts` — «CLI productivo sin overrides (H-01)»:
  cada flag prohibido devuelve exit 2; argumentos posicionales exit 2; `--help` exit 0 sin
  autorizar; sin `GOVERNANCE_READ_TOKEN` exit 2; un JSON local no produce `ALLOWED`.
- **Estado:** `CLOSED_VERIFIED`.
- **Riesgo residual:** el camino productivo `ALLOWED` no puede ejecutarse sin token, ratificación y
  revisión reales; eso es una dependencia de bootstrap, no una vía de fabricación.
- **Procedencia:** descripción del propietario (encargo R4); evidencia de código y pruebas en Git.

### H-02 — Texto de rechazo interpretado como aprobación

- **Descripción original:** texto de rechazo interpretado como aprobación.
- **Evidencia del defecto:** el evaluador anterior aceptaba frases como `APPROVED` o
  `NO APRUEBO GOV-01` como si fueran una aprobación, sin protocolo estructurado.
- **Remediación aplicada:** protocolo determinista `GOV-01` / `DECISION: APROBAR` / `SHA` /
  `ALCANCE` / `VENCE`; se rechazan citas, bloques de código, HTML, campos duplicados, texto
  incidental y valores negativos. `NO APRUEBO`, `NO APROBADO`, `RECHAZAR`, `NO APROBAR` y
  `SOLICITAR CAMBIOS` bloquean.
- **Pruebas:** «protocolo estructurado de decisión (H-02)»: ausencia, negaciones, rechazo,
  bloques de código, citas, SHA parcial, alcance distinto, vencimiento distinto, revocación,
  campos duplicados y texto incidental.
- **Estado:** `CLOSED_VERIFIED`.
- **Riesgo residual:** una decisión malformada del propietario bloquea; debe corregirse
  explícitamente. Es el comportamiento conservador exigido.
- **Procedencia:** descripción del propietario; evidencia en Git.

### H-03 — Revisor independiente sin verificación de confianza

- **Descripción original:** revisor independiente sin verificación de confianza.
- **Evidencia del defecto:** se aceptaba una revisión `APPROVED` sin comprobar que el revisor fuera
  distinto del autor y del aprobador, ni que tuviera permiso `admin`/`write`; un bot o una cuenta
  externa podían aparentar independencia.
- **Remediación aplicada:** `selectIndependentReview` exige revisor distinto del autor y del
  aprobador, `APPROVED` sobre el `commit_id` actual, permiso `admin` o `write` consultado en la API,
  rechazo de bots y de revisiones de identidades no autorizadas. Un `CHANGES_REQUESTED` solo
  bloquea si su autor tiene permiso verificado (R3-03).
- **Pruebas:** «revisión independiente y permisos (H-03/M-01)»: revisor externo, autor, aprobador,
  `APPROVED` seguido de `CHANGES_REQUESTED`, `DISMISSED`, aprobación anterior, permisos
  `read`/`triage`/`none`, más de 100 revisiones y paginación incompleta; «denegación de
  ratificación (R3-03)» con los 10 casos obligatorios.
- **Estado:** `CLOSED_VERIFIED`.
- **Riesgo residual:** la independencia real depende de que exista una persona distinta; hoy no hay
  revisor independiente (dependencia humana, no técnica).
- **Procedencia:** descripción del propietario; evidencia en Git.

### H-04 — Autoría humana no demostrable técnicamente

- **Descripción original:** autoría humana no demostrable técnicamente.
- **Evidencia:** GitHub autentica una cuenta, no la presencia física de una persona. El código puede
  verificar identidad, permisos, SHA y estado del PR; no puede demostrar que detrás de la cuenta
  hay una persona.
- **Remediación aplicada:** ninguna técnica puede eliminar el riesgo. Se documenta y se mitiga con
  revisión humana real, mínimo privilegio, protección de rama y auditoría. No se simula presencia
  humana ni se crean cuentas ficticias.
- **Pruebas:** no aplica una prueba de código; la evidencia es la limitación documentada y la
  ausencia de una revisión independiente real en el PR #9.
- **Estado:** `RESIDUAL_ACCEPTANCE_REQUIRED`.
- **Riesgo residual:** una cuenta comprometida podría actuar. Requiere aceptación explícita del
  propietario y controles operativos.
- **Procedencia:** descripción del propietario; `docs/atds/GOV-01-RATIFICACION.md` §1 y §8.

### M-01 — Aprobación obsoleta o superada sigue contando

- **Descripción original:** aprobación obsoleta o superada sigue contando.
- **Evidencia del defecto:** una aprobación anterior al último commit, o una ratificación de un SHA
  anterior, podía seguir contando si no se anclaba al HEAD; una aprobación podía sobrevivir a un
  `CHANGES_REQUESTED` posterior.
- **Remediación aplicada:** la revisión exige `commit_id` igual al HEAD actual; la ratificación
  exige el SHA completo del HEAD; una revocación o un `CHANGES_REQUESTED` posterior invalida; el
  agregado `reviewDecision` ya no se usa como fuente de bloqueo ni de aprobación. **M-01 no es
  H-03:** H-03 es confianza del revisor; M-01 es vigencia temporal.
- **Pruebas:** «rechaza una aprobación anterior al último commit», «rechaza una ratificación de un
  SHA anterior», «rechaza una aprobación revocada después», «rechaza APPROVED seguido de
  CHANGES_REQUESTED», «rechaza una revisión DISMISSED».
- **Estado:** `CLOSED_VERIFIED`.
- **Riesgo residual:** si el HEAD cambia después de la aprobación, la aprobación deja de valer y se
  exige una nueva; es el comportamiento deseado.
- **Procedencia:** descripción del propietario; corrección de clasificación solicitada; evidencia en Git.

### M-02 — Vinculación al SHA eludible y no anclada al HEAD

- **Descripción original:** vinculación al SHA eludible y no anclada al HEAD.
- **Evidencia del defecto:** se aceptaban SHA parciales o un SHA distinto del `head.sha` real; la
  decisión no se anclaba al HEAD del PR.
- **Remediación aplicada:** SHA completo de 40 hex; comparación con `head.sha` de la API y con el
  `EXPECTED_HEAD_SHA` del evento cuando existe; `commit_id` de la revisión; `merge_commit_sha` para
  la autorización post-merge.
- **Pruebas:** «rechaza un SHA que no es el HEAD real del PR», «rechaza un SHA esperado por el
  evento distinto del HEAD», «rechaza un SHA parcial», «rechaza una revisión independiente de otro
  SHA».
- **Estado:** `CLOSED_VERIFIED`.
- **Riesgo residual:** un SHA de 40 hex es trivialmente copiable; la vinculación no demuestra
  intención, solo contenido. H-04 sigue aplicando.
- **Procedencia:** descripción del propietario; evidencia en Git.

### M-03 — Caducidad y reloj controlados por el invocador; vencimiento no anclado

- **Descripción original:** caducidad y reloj controlados por el invocador; vencimiento no anclado.
- **Evidencia del defecto:** el CLI aceptaba `--date`, por lo que el invocador podía fijar la fecha
  de evaluación; el vencimiento no estaba anclado a la política y al registro.
- **Remediación aplicada:** `--date` prohibido; la fecha de evaluación es la cabecera `Date` de la
  primera respuesta de la API de GitHub; el vencimiento debe coincidir con `2027-06-30` en la
  política y en el registro; no hay renovación automática.
- **Pruebas:** «permite el mismo día de vencimiento (inclusive)», «rechaza el día posterior al
  vencimiento», «rechaza una fuente de tiempo no confiable en modo productivo», «rechaza un
  vencimiento del registro distinto del anclado», «rechaza un vencimiento distinto del fijado por
  la política».
- **Estado:** `CLOSED_VERIFIED`.
- **Riesgo residual:** la cabecera `Date` depende de GitHub y de TLS; no es una prueba
  criptográfica de tiempo. Se documenta como fuente de confianza operativa.
- **Procedencia:** descripción del propietario; evidencia en Git.

### M-04 — Release gate no integrado y sin posibilidad de pasar legítimamente

- **Descripción original:** release gate no integrado y sin posibilidad de pasar legítimamente.
- **Evidencia del defecto:** `release:gate` ejecutaba el gate pre-merge, que exige que el PR #9
  permanezca abierto; después de fusionar, el gate quedaba bloqueado para siempre. Además no
  verificaba que el contenido publicado coincidiera con el aprobado.
- **Remediación aplicada:** se separan dos contextos. **Pre-merge:** `governance:check` exige PR
  abierto, ratificación y revisión. **Post-merge:** `evaluateReleaseAuthorization` exige PR
  `merged: true`, SHA de publicación descendiente del merge commit, ratificación y revisión
  vigentes sobre el HEAD aprobado, y **digest SHA-256 por archivo del alcance** idéntico entre el
  HEAD aprobado y el ref de publicación. Un PR cerrado sin fusión se rechaza; una autorización no
  se reutiliza para otro contenido o release. `release-gate.yml` ejecuta `npm run release:gate`
  (`release:check` + `check:release`).
- **Pruebas:** «autorización de publicación posterior al merge (R3-04)»: PR fusionado con contenido
  idéntico, PR abierto, PR cerrado sin fusión, contenido distinto, archivo ausente, release no
  descendiente, ratificación de otro SHA, vencimiento, revocación posterior, revisión de otro SHA y
  estabilidad del digest.
- **Estado:** `PARTIALLY_REMEDIATED`.
- **Riesgo residual:** la prueba real post-merge no se ejecutó porque fusionar PR #9 no está
  autorizado. La vía existe y está cubierta por fixtures; la validación productiva queda pendiente
  y debe repetirse tras una fusión autorizada.
- **Procedencia:** descripción del propietario; evidencia en Git.

### M-05 — Protección de main ausente, bypass administrativo y CODEOWNERS

- **Descripción original:** protección de main ausente, bypass administrativo y CODEOWNERS.
- **Evidencia:** verificado por API de solo lectura: `main` no está protegida (`protected: false`),
  no hay rulesets, no hay `CODEOWNERS` y el único colaborador es `Cucholambr3ta` con `admin`.
- **Remediación aplicada:** propuesta documentada en `docs/atds/PROTECCION-MAIN-PROPUESTA.md`
  (PR obligatorio, revisión, checks requeridos, invalidación de aprobaciones, force-push y borrado
  bloqueados, sin bypass por defecto). **No se activa nada**: es una acción administrativa no
  autorizada en R4.
- **Pruebas:** verificación de solo lectura del estado real; no hay prueba de bloqueo de fusión
  porque no se activó la protección.
- **Estado:** `RESIDUAL_ACCEPTANCE_REQUIRED`.
- **Riesgo residual:** mientras `main` siga sin protección, un administrador puede saltarse el
  gate. Es una dependencia humana/administrativa, no un defecto de código.
- **Procedencia:** descripción del propietario; verificación de GitHub y propuesta en Git.

### M-06 — Evidencia y PR no vinculados al repositorio/PR correctos

- **Descripción original:** evidencia y PR no vinculados al repositorio/PR correctos.
- **Evidencia del defecto:** la evidencia podía provenir de otro repositorio o de otro PR; un fork
  podía aportar el HEAD.
- **Remediación aplicada:** la política fija `owner/name` y `pullRequest: 9`; el PR debe tener la
  base `main`, el mismo repositorio base y un HEAD del mismo repositorio (no un fork). El evento de
  otro PR no aplica la excepción.
- **Pruebas:** «rechaza otro repositorio base», «rechaza un HEAD de otro repositorio (fork)»,
  «rechaza otro número de PR», «rechaza una base distinta de main», «rechaza un PR de la excepción
  distinto del de la política».
- **Estado:** `CLOSED_VERIFIED`.
- **Riesgo residual:** un cambio futuro de la política debe revisarse; la política no se amplía en
  tiempo de ejecución.
- **Procedencia:** descripción del propietario; evidencia en Git.

### M-07 — Documentación y pruebas que sobreestiman el control

- **Descripción original:** documentación y pruebas que sobreestiman el control.
- **Evidencia del defecto:** la documentación afirmaba que `pull_request_review` ejecutaba el
  workflow confiable de la rama base; el job de gobernanza se proponía como required check sin
  publicar un estado sobre el HEAD del PR; las pruebas unitarias no demostraban enforcement real.
- **Remediación aplicada:** se corrige la afirmación de eventos (R3-06) y se documenta que
  `pull_request`/`pull_request_review` ejecutan el workflow del merge commit, mientras que
  `pull_request_target` ejecuta el de la base; se publica un commit status sobre el HEAD y el test
  merge commit; se etiquetan las simulaciones como simulaciones y se marca el enforcement real como
  pendiente. El informe R4 no declara `RATIFIED`, `READY_FOR_MERGE` ni `RELEASE_AUTHORIZED`.
- **Pruebas:** pruebas unitarias y simulaciones; la prueba real de required check y de bloqueo de
  fusión no se ejecutó (requiere administración).
- **Estado:** `PARTIALLY_REMEDIATED`.
- **Riesgo residual:** mientras no se pruebe el required check real, la documentación no debe
  presentar el control como garantía productiva. Queda marcado como pendiente.
- **Procedencia:** descripción del propietario; correcciones en Git.

### L-01 — Coincidencia permisiva en GUIA.md y bloques de código

- **Descripción original:** coincidencia permisiva en GUIA.md y bloques de código.
- **Evidencia del defecto:** la allowlist anterior autorizaba directorios completos, ventanas de
  300 caracteres y bloques de código Markdown, de modo que una mención incidental podía pasar.
- **Remediación aplicada:** `scripts/lib/provenance-policy.mjs` exige ruta exacta, herramienta,
  categoría, campo estructurado, `tipo: "distribucion"`, URL canónica y correspondencia
  fuente↔proyección; rechaza bloques de código, citas, código indentado, texto añadido y cualquier
  contexto desconocido. El verificador delega la decisión y no amplía su allowlist.
- **Pruebas:** `tests/unit/provenance-policy.test.ts` (29 pruebas adversariales, incluida una
  prueba extremo a extremo sobre copia temporal).
- **Estado:** `CLOSED_VERIFIED`.
- **Riesgo residual:** una mención nueva en un campo permitido debe seguir pasando por la política;
  el escáner no sustituye la revisión humana del contenido.
- **Procedencia:** descripción del propietario; evidencia en Git.

### L-02 — Trazabilidad insuficiente del SHA y CI final

- **Descripción original:** trazabilidad insuficiente del SHA y CI final.
- **Evidencia del defecto:** el informe del lote no podía citar su propio SHA final; el SHA
  auditado `067b973c` y su CI `46683444538` quedaban separados de la remediación.
- **Remediación aplicada:** se conserva `067b973c` como línea base auditada; la remediación se
  registra en commits normales y en el PR #9; el SHA final y el run de CI nuevos se registran en el
  informe R4 y en el PR, sin reescribir el historial. El bootstrap conserva la trazabilidad del
  contenido aprobado.
- **Pruebas:** verificación de Git y del CI remoto; la evidencia se registra después del push.
- **Estado:** `PARTIALLY_REMEDIATED`.
- **Riesgo residual:** el nuevo SHA y su CI deben quedar registrados; si el CI no termina o falla,
  no se declara PASS.
- **Procedencia:** descripción del propietario; evidencia en Git/GitHub.

### L-03 — Cadena de suministro del CI

- **Descripción original:** cadena de suministro del CI.
- **Evidencia del defecto:** acciones sin fijar por SHA y riesgo de credenciales persistentes.
- **Remediación aplicada:** `ci.yml`, `governance.yml` y `release-gate.yml` fijan las acciones por
  SHA completo; `npm ci` con lockfile; `persist-credentials: false`; permisos mínimos por workflow;
  no se ejecuta código del PR en el verificador confiable.
- **Pruebas:** revisión de los workflows y del lockfile; CI local/remoto.
- **Estado:** `CLOSED_VERIFIED`.
- **Riesgo residual:** no hay SBOM ni firma de artefactos; fuera del alcance de R4.
- **Procedencia:** descripción del propietario; evidencia en Git.

### L-04 — Término restringido en informes fuera del escáner

- **Descripción original:** término restringido en informes fuera del escáner.
- **Evidencia:** el término aparece en `reports/etapas/ETAPA-03-LOTE-04-INFORME.md` y en este
  expediente, que son registros internos de auditoría, no artefactos publicados en `dist/`. El
  escáner de procedencia cubre `src`, `public`, `scripts`, `tests`, el catálogo, las referencias y
  `dist/`; no cubre `reports/` ni `docs/`.
- **Remediación aplicada:** no se amplía la allowlist para que el escáner acepte el término en
  informes, porque eso debilitaría el control. Se documenta que los informes internos no se
  publican y que la mención es necesaria para explicar la excepción. El escáner sigue fallando
  cerrado sobre los artefactos publicados.
- **Pruebas:** `verify:catalog` sobre el corpus publicado; la mención en informes no se publica.
- **Estado:** `RESIDUAL_ACCEPTANCE_REQUIRED`.
- **Riesgo residual:** si en el futuro se publican los informes, el término quedaría fuera de la
  política y requeriría una decisión explícita. El propietario debe aceptar este límite o autorizar
  una redacción/allowlist acotada.
- **Procedencia:** descripción del propietario; verificación del alcance del escáner.

### L-05 — Incidencia menor de formato en verify-atlas.mjs

- **Descripción original:** incidencia menor de formato en `verify-atlas.mjs`.
- **Evidencia del defecto:** el mensaje final y la construcción dinámica del término dificultaban
  distinguir «cero menciones totales» de «cero menciones no autorizadas»; el script contenía su
  propia lógica de allowlist.
- **Remediación aplicada:** `verify-atlas.mjs` delega en `scanForbiddenMentions`, elimina la regex
  dinámica y la allowlist interna, y emite un mensaje diferenciado
  (`N occurrence(s), M authorized…, 0 unauthorized`). La línea final se reformateó.
- **Pruebas:** `verify:catalog` y las pruebas de procedencia.
- **Estado:** `CLOSED_VERIFIED`.
- **Riesgo residual:** ninguno funcional; el mensaje depende del resultado del módulo puro.
- **Procedencia:** descripción del propietario; evidencia en Git.

## 3. Hallazgos R3 y su relación con H/M/L

| R3 | Título | Relación | Estado R4 |
|---|---|---|---|
| R3-01 | El job de gobernanza no publica un required check sobre el HEAD | Afecta a M-07 y a la garantía de M-05 | Remediado técnicamente; verificación real pendiente |
| R3-02 | Política de eventos y `pull_request_target` bloqueado | Afecta a M-07 | Documentado; activación administrativa pendiente |
| R3-03 | Denegación de ratificación por terceros | Endurece H-03 | Remediado con 10 pruebas |
| R3-04 | Release gate post-merge bloqueado | Cierra M-04 | Remediado con fixtures; prueba real pendiente |
| R3-05 | Matriz histórica no recuperable desde Git | Afecta a L-02/M-07 | Recuperada desde la tabla del propietario |
| R3-06 | Afirmación falsa sobre `pull_request_review` | Afecta a M-07 | Corregida |

## 4. Hallazgos R5 (2026-12-06)

R5 no reabre los IDs H/M/L. Añade hallazgos sobre el baseline R4 y su estado tras la remediación.
La evidencia detallada y el veredicto están en `docs/audits/GOV-01-R5-REMEDIATION.md`.

| ID | Hallazgo R5 | Estado R5 | Evidencia principal |
|---|---|---|---|
| R5-01 | El gate de publicación confiaba en un SHA mutable y no verificaba el checkout real | `CLOSED_VERIFIED` (código/pruebas); ejecución real `PENDING_EXTERNAL` | `checkout-integrity.mjs`; `verifyCheckoutSha`; `release-gate.yml` fija `github.sha` |
| R5-02 | Artefactos generados ausentes en ambos refs producían el mismo digest y autorizaban | `CLOSED_VERIFIED` | `normalizeScopeFiles`, `rutas_fuente`/`rutas_generadas`, manifiesto de artefactos, pruebas adversariales |
| R5-03 | Una aprobación histórica de otro SHA bloqueaba una aprobación nueva | `CLOSED_VERIFIED` | máquina de estados cronológica en `selectRatification`; pruebas 9/9b/9c/9d |
| R5-04 | Un `success` podía sobrevivir a revocación, caducidad o retirada de permisos; carreras entre ejecuciones | `PARTIALLY_REMEDIATED`; verificación real `PENDING_EXTERNAL` | `schedule`, grupo de concurrencia estable, `shouldPublishStatus`; falta branch protection |
| R5-05 | Origen de `gov-01/governance` no estaba restringido ni auditado | `PARTIALLY_REMEDIATED`; activación `PENDING_EXTERNAL` | `resolvePublishIdentity`, `governance:origin`, ruleset `integration_id`; no se creó App |
| R5-06 | Descripción de PR #9 y documentos R4 desactualizados | `PARTIALLY_REMEDIATED`; edición de PR `PENDING_EXTERNAL` | documento propuesto en `docs/audits/GOV-01-PR9-DESCRIPTION.md`; no se editó el PR |

## 5. Procedencia y límites

- Las descripciones H/M/L son **literales de la tabla aportada por el propietario** en el encargo
  R4. No se afirma que provengan de Git; la auditoría original no está en el historial del
  repositorio.
- La evidencia de código, pruebas y verificaciones de GitHub sí está en el repositorio o se obtuvo
  por API de solo lectura.
- Este expediente no ratifica GOV-01, no fusiona PR #9, no activa protección de `main` y no declara
  `RELEASE_AUTHORIZED`.
