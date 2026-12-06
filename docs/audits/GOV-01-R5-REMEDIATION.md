# GOV-01 — Informe de remediación R5 (R5-01…R5-06)

**Excepción:** `GOV-01` — referencia documental de procedencia a la distribución externa que
empaqueta MetaCoretex.
**PR:** #9, rama `atlas/etapa-03-lote-04-bases-de-datos`, base `main`.
**Fecha:** 2026-12-06.
**Alcance:** remediación consolidada de los hallazgos R5 sobre el baseline R4, sin ratificar, sin
fusionar, sin modificar `main`, sin activar protección y sin crear tokens, apps ni secretos.
**Etiquetas de evidencia:** `VERIFIED_CODE`, `VERIFIED_TEST`, `VERIFIED_GITHUB`, `SIMULATED`,
`REPORTED_NOT_REPRODUCED`, `PENDING_EXTERNAL`, `FAILED`.

---

## 1. Resumen ejecutivo

R5 corrige seis defectos sobre el baseline R4:

| ID | Defecto | Resultado técnico |
|---|---|---|
| R5-01 | El gate de publicación confiaba en un SHA mutable y no verificaba el checkout real | Corregido en código y pruebas; ejecución real `PENDING_EXTERNAL` |
| R5-02 | Artefactos generados ausentes en ambos refs producían el mismo digest y autorizaban | Corregido con alcance dividido, manifiesto versionado y bytes de compilación |
| R5-03 | Una aprobación histórica de otro SHA bloqueaba una aprobación nueva | Corregido con máquina de estados cronológica |
| R5-04 | Un `success` podía sobrevivir a revocación, caducidad o retirada de permisos; carreras entre ejecuciones | Mitigado con `schedule`, concurrencia estable y guarda de orden; bloqueo real `PENDING_EXTERNAL` |
| R5-05 | El origen de `gov-01/governance` no estaba restringido ni auditado | Identidad explícita y auditoría de solo lectura; activación `PENDING_EXTERNAL` |
| R5-06 | La descripción de PR #9 y los documentos R4 estaban desactualizados | Documentos sincronizados; edición del PR `PENDING_EXTERNAL` |

La remediación técnica está implementada, probada y verificada localmente. **No se declara
enforcement productivo**: la protección de `main`, el required check real, la ratificación, la
revisión independiente, los tokens, la política de eventos y una fusión autorizada siguen sin
existir. `[VERIFIED_CODE]` `[VERIFIED_TEST]` `[PENDING_EXTERNAL]`

## 2. Veredicto único

> **`R5_BLOCKED_EXTERNAL_ENFORCEMENT`**

Este veredicto no afirma `RATIFIED`, `MERGE_AUTHORIZED`, `RELEASE_AUTHORIZED` ni
`PRODUCTION_CERTIFIED`. Significa que la remediación técnica R5 está cerrada o parcialmente cerrada
según cada hallazgo, pero el control no puede considerarse operativo mientras dependa de acciones
externas no ejecutadas. `[VERIFIED_GITHUB]` `[PENDING_EXTERNAL]`

## 3. Baseline y re-verificación inicial

Antes de trabajar se reconsultó GitHub en solo lectura:

| Dato | Valor | Evidencia |
|---|---|---|
| HEAD de la rama del PR | `29dd7b804e1e2395dd662072da0bf44ac90ed54b` | `[VERIFIED_GITHUB]` |
| `main` / `origin/main` | `1f22491dc1b36a295142dcf6fb4fdec0b459dfcf` | `[VERIFIED_GITHUB]` |
| PR #9 | abierto, no fusionado, `MERGEABLE`, sin revisiones ni comentarios | `[VERIFIED_GITHUB]` |
| CI del HEAD R4 | run `47564313588`, `CI Evol Tool Atlas PWA`, `success` | `[VERIFIED_GITHUB]` |
| Commit status `gov-01/governance` | 0 estados sobre el HEAD | `[VERIFIED_GITHUB]` |
| Protección de `main` | `404 Branch not protected` | `[VERIFIED_GITHUB]` |
| Rulesets | 0 | `[VERIFIED_GITHUB]` |
| Secretos / variables de Actions | 0 / 0 | `[VERIFIED_GITHUB]` |
| `CODEOWNERS` | ausente (`404`) | `[VERIFIED_GITHUB]` |
| Política de eventos de Actions | no verificable como habilitada para `pull_request_target` | `[PENDING_EXTERNAL]` |

El HEAD no cambió durante la preparación. No se trabajó sobre otra rama ni se sobrescribieron
cambios preexistentes. `[VERIFIED_GITHUB]`

Trazabilidad de commits R5:

| Commit | Contenido |
|---|---|
| `5f7a485c7610f8283d1664ca0036d4636e0e18e5` | Código, pruebas, workflows, política, registro y manifiesto de artefactos R5 |
| `<SHA_DOCS_R5>` | Documentos, informe R5 y descripción propuesta de PR #9 |
| `<SHA_EVIDENCIA_R5>` | Registro del SHA/CI final y simulación de bootstrap |

Los dos últimos se completan tras el push; no se citan como verificados hasta que existan.

## 4. Autorizaciones, límites y no afirmaciones

Se permitió: leer repositorio, Git y GitHub; editar código, pruebas, scripts y documentos de GOV-01;
crear commits convencionales; preparar bootstrap local; ejecutar simulaciones locales; hacer push
normal a PR #9 tras las comprobaciones; consultar GitHub en solo lectura.

No se permitió y no se hizo: ratificar GOV-01; comentar aprobación o aprobar el PR; simular identidad
humana; fusionar PR #9; modificar `main`; activar branch protection o rulesets; crear o modificar
secretos; cambiar permisos administrativos; instalar una GitHub App; crear repositorios externos;
ejecutar pruebas destructivas en GitHub; publicar o desplegar; force-push; debilitar la seguridad para
obtener CI verde. `[VERIFIED_CODE]` `[VERIFIED_GITHUB]`

Tampoco se presenta una prueba unitaria de `fetch` como enforcement productivo, ni una dependencia
externa pendiente como resuelta. `[VERIFIED_TEST]` `[PENDING_EXTERNAL]`

## 5. Metodología y etiquetas

- `VERIFIED_CODE`: comportamiento demostrado por lectura del código versionado.
- `VERIFIED_TEST`: comportamiento demostrado por una prueba automatizada reproducible.
- `VERIFIED_GITHUB`: dato obtenido por consulta de solo lectura a la API real.
- `SIMULATED`: resultado de una simulación local; no es una garantía de GitHub.
- `REPORTED_NOT_REPRODUCED`: afirmación de un informe anterior que no se pudo reproducir.
- `PENDING_EXTERNAL`: requiere una acción humana o administrativa no autorizada en R5.
- `FAILED`: comprobación ejecutada que falló.

Cada sección declara qué etiqueta aplica. Una etiqueta no se extrapola a otro nivel. `[VERIFIED_CODE]`

## 6. R5-01 — SHA inmutable de publicación: problema y remediación

El baseline R4 aceptaba `GITHUB_SHA` como SHA de publicación y no comprobaba que el árbol realmente
compilado correspondiera a ese SHA. Un checkout distinto del SHA autorizado podía leer una política o
un código que no eran los del commit que se pretendía publicar.

Remediación:

- `scripts/lib/checkout-integrity.mjs` resuelve el SHA y exige `RELEASE_SHA` explícito cuando
  `GITHUB_ACTIONS=true`.
- Rechaza un conflicto entre `RELEASE_SHA` y `GITHUB_SHA` (`RELEASE_SHA_CONFLICT`).
- `verifyCheckoutSha` ejecuta `git rev-parse HEAD` y exige igualdad exacta; no hay fallback.
- `scripts/check-release-authorization.mjs` llama a `verifyCheckoutSha` **antes** de consultar
  GitHub, de modo que una política de otro commit no se usa.
- `.github/workflows/release-gate.yml` hace checkout de `${{ github.sha }}` con
  `persist-credentials: false` y pasa `RELEASE_SHA: ${{ github.sha }}`.
  `[VERIFIED_CODE]`

## 7. R5-01 — Verificación y límites

Pruebas (`tests/unit/governance-r5-integrity.test.ts`):

- En Actions, sin `RELEASE_SHA` → `RELEASE_SHA_REQUIRED`. `[VERIFIED_TEST]`
- `RELEASE_SHA` igual a `GITHUB_SHA` → aceptado con `source: RELEASE_SHA`. `[VERIFIED_TEST]`
- `RELEASE_SHA` distinto de `GITHUB_SHA` → `RELEASE_SHA_CONFLICT`. `[VERIFIED_TEST]`
- `git rev-parse HEAD` distinto del release → `CHECKOUT_SHA_MISMATCH`. `[VERIFIED_TEST]`

CLI real:

```text
GITHUB_ACTIONS=true GITHUB_SHA=<HEAD> node scripts/check-release-authorization.mjs
→ exit 2: "en GitHub Actions la publicación exige RELEASE_SHA explícito"

RELEASE_SHA=<HEAD> GITHUB_SHA=<otro> node scripts/check-release-authorization.mjs
→ exit 2: "RELEASE_SHA y GITHUB_SHA no coinciden"
```

`[VERIFIED_CODE]` `[VERIFIED_TEST]`

Límite: no se ejecutó `release-gate.yml` en Actions sobre un release real; esa ejecución requiere
fusión autorizada, token y política de eventos. `[PENDING_EXTERNAL]`

## 8. R5-02 — Artefactos generados: problema y remediación

El baseline R4 calculaba un digest de archivos del alcance. Si un artefacto generado faltaba en el
HEAD aprobado y también en el release, ambos lados producían el mismo estado y podían compararse como
iguales; una doble ausencia podía autorizar. Además, los artefactos generados están ignorados por Git
y no pueden leerse con la API de contenidos.

Remediación:

- El alcance se divide en:
  - `rutas_fuente`: archivos versionados (`metadata.json`, `GUIA.md`), leídos por la API de contenidos
    en el HEAD aprobado y en el release.
  - `rutas_generadas`: cuatro artefactos de compilación, comparados con un manifiesto versionado y con
    los bytes reales del árbol compilado.
  - `manifiesto_artefactos`: `reports/etapas/ETAPA-03-LOTE-04-ARTEFACTOS.json`.
- `normalizeScopeFiles` rechaza entradas ausentes, inválidas o duplicadas; `computeScopeFilesDigest`
  devuelve `null` si no puede calcular un digest. Dos ausencias nunca producen un digest válido.
- `matchesScopePathSet` exige que la evidencia cubra **exactamente** las rutas declaradas.
- `validateScopePaths` e `isSafeScopePath` rechazan rutas absolutas, con `..`, con `~` o con
  caracteres de control.
- `github-evidence.mjs` lee el manifiesto en ambos refs y lo valida contra `alcance_sha256`; si falta
  o no cubre las rutas, devuelve evidencia ausente para que el núcleo bloquee.
  `[VERIFIED_CODE]`

## 9. R5-02 — Manifiesto, compilación y verificación

`scripts/generate-artifact-manifest.mjs` escribe el manifiesto canónico y admite `--check`:

```text
npm run artifact:manifest   # escribe reports/etapas/ETAPA-03-LOTE-04-ARTEFACTOS.json
npm run artifact:verify     # falla si el manifiesto no coincide con la compilación
```

El manifiesto contiene `version`, `alcance_sha256`, y por cada ruta `path`, `sha256` y `size`.
`npm run check:release` ejecuta `check` (que incluye build) y después `artifact:verify`;
`npm run release:gate` ejecuta `check:release` antes de `release:check`. La verificación del
manifiesto queda así en la vía de publicación, no en el CI genérico de `main`, para que el bootstrap
inicial no dependa del contenido del lote E3-04.

Verificación ejecutada:

| Comprobación | Resultado | Evidencia |
|---|---|---|
| Manifiesto coincide tras `npm run build` | `OK` (4 rutas) | `[VERIFIED_TEST]` |
| Manifiesto manipulado (tamaño alterado) | exit 1 «está obsoleto» | `[VERIFIED_TEST]` |
| Artefacto generado ausente | exit 2 «faltan artefactos generados» | `[VERIFIED_TEST]` |
| Manifiesto con ruta que escapa del repo | exit 2 | `[VERIFIED_TEST]` |
| Manifiesto con rutas incompletas | bloqueo en el evaluador | `[VERIFIED_TEST]` |
| Doble ausencia aprobado/release | `SCOPE_FILE_MISSING`, digest `null` | `[VERIFIED_TEST]` |
| Fuente de compilación distinta de `release-build` | `GENERATED_ARTIFACT_UNTRUSTED_SOURCE` | `[VERIFIED_TEST]` |
| Bytes de compilación distintos del manifiesto | `GENERATED_ARTIFACT_MISMATCH` | `[VERIFIED_TEST]` |

Límite: la reproducibilidad byte a byte se comprobó en este entorno; una diferencia de toolchain en
el runner de publicación bloquearía el gate, que es el comportamiento fail-closed esperado.
`[VERIFIED_TEST]` `[PENDING_EXTERNAL]`

## 10. R5-03 — Ratificación histórica vs vigente

El baseline R4 podía bloquear una aprobación nueva porque existía una decisión anterior para otro SHA.
También podía tratar una aprobación histórica como si autorizara el SHA vigente.

Remediación en `selectRatification`:

- Ordena los comentarios por fecha e id.
- Ignora por completo decisiones y revocaciones de identidades no autorizadas o bots.
- Distingue decisión estructurada, decisión malformada y revocación.
- Solo las decisiones cuyo `SHA` coincide con el HEAD vigente participan en la autorización.
- Una decisión de otro SHA es histórica: no autoriza y **no bloquea** una aprobación posterior del
  SHA vigente (`SHA_MISMATCH` solo si no existe ninguna decisión del SHA vigente).
- Una revocación anterior a la aprobación vigente no la invalida; una revocación posterior sí
  (`REVOKED`).
- Una decisión malformada bloquea solo cuando es la última expresión de intención relevante; un error
  histórico no inutiliza una aprobación posterior.
- Dos decisiones contradictorias **para el mismo SHA** bloquean (`CONTRADICTORY_DECISIONS`).
  `[VERIFIED_CODE]`

## 11. R5-03 — Pruebas y escenarios históricos

Pruebas ejecutadas en `tests/unit/governance-policy.test.ts`:

- 9: una decisión histórica de otro SHA no bloquea una aprobación nueva → `allowed: true`.
- 9b: una aprobación histórica sola no autoriza el SHA vigente → `SHA_MISMATCH`.
- 9c: una revocación anterior no invalida una aprobación posterior → `allowed: true`.
- 9d: una decisión malformada histórica no bloquea una aprobación posterior → `allowed: true`.
- Se conservan las pruebas de contradicción en el mismo SHA, revocación posterior, decisión de
  tercero/bot ignorada, SHA parcial y protocolo estructurado. `[VERIFIED_TEST]`

Límite: la intención humana y la autenticidad de la cuenta siguen siendo externas (H-04). R5-03 solo
corrige la semántica temporal; no crea una ratificación. `[PENDING_EXTERNAL]`

## 12. R5-04 — Re-evaluación, caducidad y permisos

El baseline R4 publicaba el estado en eventos de PR, pero no re-evaluaba la caducidad ni la retirada
de permisos si no llegaba un evento nuevo. Un `success` podía sobrevivir a una revocación o al
vencimiento.

Remediación:

- `.github/workflows/governance.yml` añade `schedule: cron '17 3 * * *'`. La reevaluación programada
  consulta la evidencia viva y sustituye un `success` obsoleto por `failure`.
- `workflow_run` ya no abandona la ejecución cuando `pull_requests` viene vacío: evalúa el PR fijado
  por la política consultando la API.
- La revocación, la caducidad y la retirada de permisos se resuelven en el mismo núcleo que ya
  devuelve `REVOKED`, `EXCEPTION_EXPIRED` y los códigos de permisos; el publicador traduce cualquier
  resultado no autorizado a `failure`.
  `[VERIFIED_CODE]` `[VERIFIED_TEST]`

Límite: el `schedule` solo se ejecuta desde la rama por defecto; mientras `governance.yml` no esté en
`main`, no habrá reevaluación programada real. `[PENDING_EXTERNAL]`

## 13. R5-04 — Concurrencia, orden y carreras

- `concurrency.group = governance-gov-01` es constante para todos los eventos de la política. Antes,
  un grupo basado en `workflow_run.pull_requests[0].number` caía a `run_id` si el campo venía vacío y
  permitía ejecuciones paralelas que se pisaban.
- `cancel-in-progress: false` evita que una ejecución en curso sea cancelada a mitad de publicación.
- `shouldPublishStatus` lee los estados del contexto y compara el id de ejecución extraído de
  `target_url`. Una ejecución antigua no sobrescribe el resultado de una ejecución más nueva.
- Si no puede leer el orden, no publica `success` a ciegas; un `failure` sigue siendo seguro.
  `[VERIFIED_CODE]` `[VERIFIED_TEST]`

Pruebas (`tests/unit/governance-status.test.ts`):

- selecciona el estado más reciente por fecha e id;
- una ejecución antigua no pisa un resultado más nuevo;
- la ejecución más nueva sí puede publicar;
- sin estado previo publica.
  `[VERIFIED_TEST]`

Límite: la guarda reduce la ventana de carrera, pero no sustituye una garantía atómica de GitHub ni
la protección de rama. `[PENDING_EXTERNAL]`

## 14. R5-05 — Origen del required status

Un contexto `gov-01/governance` correcto no demuestra qué app lo publicó. El baseline R4 no auditaba
el origen ni exigía que el required check estuviera restringido a una app.

Remediación:

- `scripts/lib/status-origin.mjs` evalúa:
  - que el contexto aparezca como required check;
  - que no aparezca duplicado;
  - que declare `integration_id` (o `app_id`) y que coincida con la app esperada;
  - que el estado más reciente tenga creador bot esperado.
- `scripts/verify-governance-status-origin.mjs` (`npm run governance:origin`) audita en solo lectura
  branch protection y rulesets, lee los estados del HEAD del PR y devuelve bloqueo si no hay
  protección, si falta atribución o si el origen no coincide.
  `[VERIFIED_CODE]` `[VERIFIED_TEST]`

Verificación real de solo lectura:

```text
GOVERNANCE_READ_TOKEN=<token> node scripts/verify-governance-status-origin.mjs --json
→ exit 1, STATUS_NOT_REQUIRED
→ protected: false, rulesets: 0, requiredChecks: []
→ latestStatus: null
```

Esto demuestra que el auditor detecta correctamente la ausencia de enforcement; **no** demuestra que
el required check funcione. `[VERIFIED_GITHUB]` `[PENDING_EXTERNAL]`

## 15. R5-05 — Identidad de GitHub Actions y límite

- Por defecto, el estado lo publica la app `github-actions` con el `GITHUB_TOKEN` efímero del job.
  Cualquier workflow del repositorio con `statuses: write` podría publicar el mismo contexto.
- `resolvePublishIdentity` exige una decisión explícita:
  - `GOVERNANCE_STATUS_TOKEN` dedicado, o
  - `GITHUB_TOKEN` con `GOVERNANCE_ALLOW_ACTIONS_IDENTITY=true`.
  Sin ninguna de las dos, falla cerrado (`STATUS_IDENTITY_NOT_AUTHORIZED` / `MISSING_STATUS_TOKEN`).
- `governance.yml` declara `GOVERNANCE_ALLOW_ACTIONS_IDENTITY: 'true'` mientras no exista un token
  dedicado. La protección debe restringir el required check al `integration_id` 15368 (GitHub
  Actions) o a la App dedicada.
  `[VERIFIED_CODE]` `[VERIFIED_TEST]`

Límite: no se creó una GitHub App, no se activó la protección y no se comprobó que GitHub aplique la
restricción de origen. La opción B (App dedicada) sigue siendo la recomendación a largo plazo.
`[PENDING_EXTERNAL]`

## 16. R5-06 — Sincronización de PR y documentación

- Se actualizaron `docs/atds/GOV-01-RATIFICACION.md`, `docs/atds/GOV-01-ENFORCEMENT.md`,
  `docs/atds/POLITICA-PUBLICACION.md`, `docs/atds/PROTECCION-MAIN-PROPUESTA.md`,
  `docs/atds/GOV-01-BOOTSTRAP.md`, `docs/audits/GOV-01-HISTORICAL-MATRIX.md`, el informe y el
  manifiesto del lote.
- El hash del alcance vigente es
  `628aedde4e9129f86d37bbf8870f3fb746d97c7fb0be5440709f4eea5ee11895`; el hash anterior
  `7d51fa92…` quedó eliminado de documentos, política, registro, informe y manifiesto.
- Se preparó `docs/audits/GOV-01-PR9-DESCRIPTION.md` con el cuerpo propuesto para PR #9, incluidos
  comandos correctos (`npm run governance:check`, `governance:origin`, `release:gate`), el estado
  `R5_BLOCKED_EXTERNAL_ENFORCEMENT` y los pasos humanos.
  `[VERIFIED_CODE]`

Límite: la descripción real de PR #9 **no se editó**; requiere autorización adicional y el SHA/run
definitivos. `[PENDING_EXTERNAL]`

## 17. Matriz adversarial de pruebas R5

| Escenario | Resultado esperado | Resultado | Etiqueta |
|---|---|---|---|
| `RELEASE_SHA` ausente en Actions | `RELEASE_SHA_REQUIRED` | Cumple | `VERIFIED_TEST` |
| `RELEASE_SHA` ↔ `GITHUB_SHA` en conflicto | `RELEASE_SHA_CONFLICT` | Cumple | `VERIFIED_TEST` |
| Checkout distinto del release | `CHECKOUT_SHA_MISMATCH` | Cumple | `VERIFIED_TEST` |
| Ruta generada ausente | `SCOPE_FILE_MISSING` / manifiesto ausente | Cumple | `VERIFIED_TEST` |
| Doble ausencia aprobado/release | Bloqueo; nunca digest igual | Cumple | `VERIFIED_TEST` |
| Ruta con `..` o absoluta | `INVALID_SCOPE_PATH` / escape | Cumple | `VERIFIED_TEST` |
| Ruta duplicada | `DUPLICATE_SCOPE_PATH` | Cumple | `VERIFIED_TEST` |
| Manifiesto obsoleto | exit 1 | Cumple | `VERIFIED_TEST` |
| Manifiesto con alcance distinto | `GENERATED_MANIFEST_SCOPE_MISMATCH` | Cumple | `VERIFIED_TEST` |
| Compilación distinta del manifiesto | `GENERATED_ARTIFACT_MISMATCH` | Cumple | `VERIFIED_TEST` |
| Aprobación histórica de otro SHA | No autoriza; no bloquea una nueva | Cumple | `VERIFIED_TEST` |
| Revocación anterior a la aprobación | No invalida | Cumple | `VERIFIED_TEST` |
| Revocación posterior | `REVOKED` | Cumple | `VERIFIED_TEST` |
| Decisión malformada histórica | No bloquea una nueva | Cumple | `VERIFIED_TEST` |
| Ejecución antigua tras una nueva | No publica | Cumple | `VERIFIED_TEST` |
| Required check no requerido | `STATUS_NOT_REQUIRED` | Cumple en verificación real | `VERIFIED_GITHUB` |
| Required check sin `integration_id` | `REQUIRED_STATUS_UNATTRIBUTED` | Cumple | `VERIFIED_TEST` |
| Required check de otra app | `REQUIRED_STATUS_WRONG_APP` | Cumple | `VERIFIED_TEST` |
| Estado publicado por usuario | `STATUS_CREATOR_UNTRUSTED` | Cumple | `VERIFIED_TEST` |

## 18. Resultados de verificación local

| Comprobación | Resultado | Etiqueta |
|---|---|---|
| `npm run typecheck` | Sin errores | `VERIFIED_TEST` |
| `npm run lint` | Sin errores | `VERIFIED_TEST` |
| `npm run test:unit` | 1106/1106 en 26 archivos | `VERIFIED_TEST` |
| Pruebas de gobernanza R5 | 168/168 en 4 archivos | `VERIFIED_TEST` |
| `npm run check` | Completo, incluido build y `verify:catalog` | `VERIFIED_TEST` |
| `npm run artifact:verify` | `OK`, ejecutado por separado y como parte del build | `VERIFIED_TEST` |
| Gate ATDS | 36/36 controles con el código esperado | `VERIFIED_TEST` |
| `verify:catalog` | 36 menciones autorizadas, 0 no autorizadas | `VERIFIED_TEST` |
| Parseo YAML de los tres workflows | `OK` con `js-yaml` | `VERIFIED_TEST` |

No se ejecutó `test:e2e` en R5 porque no cambió la aplicación; `check:release` lo incluye y queda
disponible para el gate de publicación. `[VERIFIED_TEST]` `[PENDING_EXTERNAL]`

## 19. Validación de workflows y CLIs

Workflows:

- `governance.yml`: `pull_request_target`, `issue_comment`, `workflow_dispatch`, `workflow_run` y
  `schedule`; permisos `contents: read` y `statuses: write`; concurrencia estable; checkout de la
  base o rama por defecto, nunca del HEAD del PR. `[VERIFIED_CODE]`
- `governance-review-signal.yml`: `permissions: {}`, sin checkout ni secretos. `[VERIFIED_CODE]`
- `release-gate.yml`: checkout de `${{ github.sha }}`, `persist-credentials: false`, `RELEASE_SHA` y
  `GENERATED_ARTIFACTS_SOURCE=release-build`. `[VERIFIED_CODE]`

CLIs negativos:

```text
check-release-authorization --help                → exit 0
check-release-authorization sin entorno           → exit 2
check-release-authorization con SHA incorrecto    → exit 2
check-release-authorization flag no permitido     → exit 2
verify-governance-status-origin --help            → exit 0
verify-governance-status-origin sin token         → exit 2
verify-governance-status-origin flag no permitido → exit 2
```

`[VERIFIED_TEST]`

## 20. Bootstrap local y simulación de fusión

- La rama local de bootstrap se sembró desde `main` con solo los archivos de gobernanza y su
  contenido R5. No se empujó a GitHub.
- La simulación local fusiona primero el bootstrap y después PR #9 con la remediación R5, y compara
  cada archivo de gobernanza byte a byte con el commit de remediación.
- Resultado: fusión limpia; no reaparecen las versiones anteriores del verificador ni de la
  documentación. `[SIMULATED]`
- La simulación **no** prueba branch protection, required check, política de eventos ni una fusión
  real. `[PENDING_EXTERNAL]`

El SHA final del bootstrap y el resultado exacto de la simulación se registran en
`docs/atds/GOV-01-BOOTSTRAP.md` y en el commit de evidencia R5.

## 21. Dependencias externas y riesgos residuales

`PENDING_EXTERNAL`:

1. Ratificación humana del propietario sobre el HEAD final.
2. Revisión independiente real con permiso `admin`/`write`.
3. `GOVERNANCE_READ_TOKEN` de solo lectura (y, si se adopta, `GOVERNANCE_STATUS_TOKEN`).
4. Política de eventos que permita `pull_request_target`, o GitHub App dedicada.
5. Protección de `main` / ruleset con `gov-01/governance` required y origen restringido a una app.
6. Ejecución real de `release-gate.yml` y autorización post-merge.
7. Edición efectiva de la descripción de PR #9.

Riesgos residuales:

- H-04: GitHub demuestra identidad de cuenta, no presencia humana; no se elimina por código.
- La guarda de orden no es una garantía atómica de GitHub.
- La reproducibilidad de artefactos depende de la toolchain de compilación; una diferencia bloquea.
- Mientras `main` siga sin protección, un administrador puede saltarse el gate.
- La auditoría de origen depende de permisos de lectura suficientes para branch protection/rulesets.
  `[PENDING_EXTERNAL]`

## 22. Conclusión, evidencia y veredicto

La remediación R5 cierra técnicamente R5-01, R5-02 y R5-03 con código y pruebas reproducibles, y
mitiga R5-04, R5-05 y R5-06 con diseño verificable y documentación sincronizada. No convierte esas
mitigaciones en enforcement productivo.

Evidencia principal:

- Código: `scripts/lib/checkout-integrity.mjs`, `scripts/lib/generated-artifacts.mjs`,
  `scripts/lib/governance-policy.mjs`, `scripts/lib/github-evidence.mjs`,
  `scripts/lib/governance-status.mjs`, `scripts/lib/status-origin.mjs`,
  `scripts/check-release-authorization.mjs`, `scripts/publish-governance-status.mjs`,
  `scripts/verify-governance-status-origin.mjs`, `scripts/generate-artifact-manifest.mjs`.
- Pruebas: `tests/unit/governance-policy.test.ts`, `tests/unit/governance-status.test.ts`,
  `tests/unit/governance-evaluation.test.ts`, `tests/unit/governance-r5-integrity.test.ts`.
- Datos: `reports/etapas/ETAPA-03-LOTE-04-ARTEFACTOS.json`, `scripts/governance-exceptions.json`,
  `scripts/governance-policy.json`.
- Documentos: `docs/atds/GOV-01-RATIFICACION.md`, `docs/atds/GOV-01-ENFORCEMENT.md`,
  `docs/atds/POLITICA-PUBLICACION.md`, `docs/atds/PROTECCION-MAIN-PROPUESTA.md`,
  `docs/atds/GOV-01-BOOTSTRAP.md`, `docs/audits/GOV-01-HISTORICAL-MATRIX.md`,
  `docs/audits/GOV-01-PR9-DESCRIPTION.md`.

> **Veredicto único: `R5_BLOCKED_EXTERNAL_ENFORCEMENT`.**

No se declara `RATIFIED`, `MERGE_AUTHORIZED`, `RELEASE_AUTHORIZED` ni `PRODUCTION_CERTIFIED`. La
decisión de ratificar, proteger `main`, crear tokens/apps, fusionar o publicar sigue reservada al
propietario. `[VERIFIED_CODE]` `[VERIFIED_TEST]` `[VERIFIED_GITHUB]` `[SIMULATED]`
`[PENDING_EXTERNAL]`
