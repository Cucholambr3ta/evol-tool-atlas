# GOV-01 — Procedimiento de ratificación, revisión independiente y caducidad

**Excepción:** `GOV-01` — referencia documental de procedencia a la distribución externa que
empaqueta MetaCoretex.
**Estado actual:** `PENDIENTE_RATIFICACION` (no existe decisión humana ni revisión independiente
verificable en GitHub).
**PR vinculado:** `#9`.
**Vencimiento:** `2027-06-30` (inclusive; no se renueva automáticamente).
**Control:** `scripts/lib/governance-policy.mjs` + `scripts/lib/github-evidence.mjs` +
`scripts/check-governance.mjs` (`npm run governance:check`).

> Este documento no aprueba nada. Describe cómo el propietario autorizado puede emitir una
> decisión y cómo un verificador confiable la comprueba. Ningún agente, fixture, archivo local,
> URL declarada ni credencial automatizada puede sustituir esa decisión.

## 1. Autoridad y separación de identidades

- **Aprobador:** el propietario del repositorio, `Cucholambr3ta`, fijado en
  `scripts/governance-policy.json`. La política no se amplía en tiempo de ejecución.
- **Revisor independiente:** una cuenta real, distinta del autor del PR y distinta del aprobador,
  con permiso `admin` o `write` verificado en la API de GitHub. No se admiten bots, cuentas
  artificiales ni cuentas controladas por el mismo agente.
- **Limitación de GitHub:** el autor de un PR no puede aprobar su propio PR. Por eso la
  ratificación del propietario es un **comentario estructurado** y la aprobación formal la aporta
  el **revisor independiente**.
- **Límite que GitHub no elimina:** una acción autenticada por GitHub demuestra la identidad de
  una cuenta, no la presencia física de una persona. Esa distinción es el riesgo residual H-04 y
  debe cubrirse con controles operativos, no con código.

## 2. Protocolo de decisión estructurado

La decisión debe publicarse como **comentario de issue del PR #9** con este contenido exacto,
sin texto adicional, citas, bloques de código ni comentarios HTML:

```text
GOV-01
DECISION: APROBAR
SHA: <SHA completo de 40 hex del HEAD real del PR>
ALCANCE: <SHA-256 de 64 hex del objeto alcance>
VENCE: 2027-06-30
```

Reglas deterministas:

1. La primera línea no vacía debe ser exactamente `GOV-01`.
2. Cada campo aparece exactamente una vez y con la etiqueta en mayúsculas.
3. `DECISION` debe ser exactamente `APROBAR`. `RECHAZAR`, `NO APROBAR`, `NO APROBADO`,
   `SOLICITAR CAMBIOS` o cualquier otro valor bloquean.
4. `SHA` debe ser el SHA Git completo de 40 caracteres del HEAD real del PR; un SHA parcial
   bloquea.
5. `ALCANCE` debe ser el SHA-256 canónico del objeto `alcance` del registro. Su valor actual es
   `628aedde4e9129f86d37bbf8870f3fb746d97c7fb0be5440709f4eea5ee11895`.
6. `VENCE` debe ser exactamente `2027-06-30`, el mismo valor de la política y del registro.
7. Una decisión dentro de una cita o de un bloque de código se rechaza; no se “extrae” del
   contenido citado.
8. Dos decisiones contradictorias **para el mismo SHA**, una revocación posterior a la aprobación
   vigente o una decisión de un tercero bloquean. Una decisión de un SHA anterior es histórica: no
   autoriza el SHA nuevo y **no bloquea** una aprobación posterior del SHA vigente (R5-03). Una
   revocación anterior a la aprobación vigente tampoco la invalida. Una aprobación histórica sola
   nunca autoriza. Una frase incidental como `NO APRUEBO GOV-01` no se interpreta como aprobación.
9. El comentario se localiza consultando la API real del PR. Una URL de GitHub incluida en un
   texto no es prueba de autenticidad por sí misma.

## 3. Requisitos para que el control autorice

El control solo devuelve `ALLOWED: RATIFIED_AND_VALID` si se cumplen **todos**:

1. La política fija repositorio, PR, rama base `main`, aprobadores, permisos de revisión,
   vencimiento y hash del alcance.
2. El PR consultado por API es el PR #9 del repositorio autorizado, está abierto, su base es
   `main` y su HEAD pertenece al mismo repositorio (no un fork).
3. El SHA evaluado es el SHA completo del `head.sha` real del PR. Si el SHA cambia, la decisión
   anterior deja de ser válida.
4. Existe una decisión estructurada válida del aprobador autorizado para ese SHA, ese alcance y
   ese vencimiento, sin contradicciones ni revocaciones posteriores.
5. Existe una revisión vigente `APPROVED` de un revisor distinto del autor y del aprobador, sobre
   el mismo SHA, con permiso `admin` o `write` verificado.
6. No existe una revisión `CHANGES_REQUESTED` vigente de un revisor con permiso `admin` o `write`
   verificado. Una solicitud de cambios de un tercero o de un bot se ignora; si el permiso del
   revisor no se puede determinar, se falla cerrado y se bloquea. El agregado `reviewDecision` de
   GitHub no se usa como fuente de bloqueo ni de aprobación (R3-03).
7. La evidencia de comentarios y revisiones está paginada por completo.
8. La fecha de confianza de GitHub no supera `2027-06-30`.

Cualquier registro ausente, incompleto, malformado, contradictorio o vencido devuelve `BLOCKED`.
El campo `estado` del JSON, un archivo local, un fixture o una URL declarada **no autorizan**.

## 4. Hora de confianza y caducidad

- El CLI productivo usa la cabecera `Date` de la primera respuesta de la API de GitHub como
  fuente de tiempo externa. Si la cabecera falta o es inválida, bloquea con error operacional.
- El reloj local no se presenta como prueba criptográfica. La cabecera `Date` depende de la
  infraestructura de GitHub y de la conexión TLS; no es una prueba independiente de presencia
  humana.
- La excepción está vigente hasta el **30 de junio de 2027** inclusive. A partir del **1 de julio
  de 2027** el control bloquea.
- No hay renovación automática. Cualquier extensión exige una nueva política y una nueva decisión
  explícita; no se acepta `--date` ni ningún otro override.

## 5. Revisión independiente y permisos

Para cada revisor candidato, el control:

1. Consulta todas las revisiones del PR con paginación completa.
2. Calcula la revisión vigente por revisor (la última revisión no `COMMENTED`/`PENDING`).
3. Una revisión `CHANGES_REQUESTED` solo bloquea si su autor es una cuenta real (no bot), distinta
   del autor del PR, con permiso `admin` o `write` verificado. Si el permiso no se puede determinar,
   se bloquea por precaución; si el permiso es insuficiente (`read`, `triage`, `none`), la revisión
   no bloquea. Una solicitud de cambios de un tercero o de un bot **no** puede denegar la
   ratificación (R3-03).
4. Exige `APPROVED`, `commit_id` igual al HEAD actual, identidad distinta del autor y del
   aprobador, y permiso `admin` o `write` consultado en
   `GET /repos/{owner}/{repo}/collaborators/{login}/permission`.
5. No usa `author_association` como única prueba de autorización.
6. La API REST empleada no expone `reviewDecision`; el control calcula el estado efectivo por
   revisor (última revisión no `COMMENTED`/`PENDING`), que es al menos tan estricto. El agregado
   `reviewDecision` no se usa como fuente de bloqueo ni de aprobación. Si en el futuro se consulta
   GraphQL, se aplicará el mismo criterio. La limitación queda documentada: el control no inventa
   revisiones ni permisos.

**Corrección de clasificación:** la confianza del revisor es H-03; la vigencia temporal de una
aprobación (que no sobreviva a un cambio de HEAD o a una revisión posterior) es M-01. Son defectos
distintos y se prueban por separado.

## 6. Ejecución del control

```bash
# Token fine-grained de solo lectura; nunca la credencial administrativa del propietario.
export GOVERNANCE_READ_TOKEN="<token-de-solo-lectura>"

npm run governance:check          # texto
node scripts/check-governance.mjs --json
node scripts/check-governance.mjs --help
```

Flags prohibidos (error operacional, exit 2): `--ratification`, `--sha`, `--date`, `--approvers`,
`--pr`, `--no-independent-review`, `--github` y cualquier argumento posicional. El SHA, la fecha,
el PR, los aprobadores y la revisión independiente se obtienen exclusivamente de GitHub y de la
política.

Códigos de salida:

| Código | Significado |
|---|---|
| `0` | `ALLOWED: RATIFIED_AND_VALID`, o `NOT_APPLICABLE` si el evento es de otro PR sin excepción |
| `1` | `BLOCKED: <código>` (sin ratificación, SHA distinto, revisor sin permiso, vencida, etc.) |
| `2` | Error operacional: falta token, API inaccesible, respuesta incompleta, flag prohibido |

Resultado esperado hoy: `BLOCKED: NOT_RATIFIED` (exit 1). No es un fallo de las pruebas unitarias;
es el estado correcto de una excepción no ratificada.

## 7. Confianza del verificador y dependencia de bootstrap

El código de un PR no debe poder modificar su propio mecanismo de autorización. Por eso:

- `.github/workflows/governance.yml` se ejecuta con `pull_request_target`, `issue_comment`,
  `workflow_dispatch` y `workflow_run`; todos ellos ejecutan el workflow de la **rama base o por
  defecto**, nunca el del PR. Hace checkout explícito de `pull_request.base.sha` o de la rama por
  defecto. Nunca hace checkout del HEAD del PR.
- **Corrección R3-06:** `pull_request_review` **no** ejecuta el workflow confiable de la rama base;
  ejecuta el workflow del **merge commit** del PR, que puede ser controlado por el autor. Por eso la
  re-evaluación tras una revisión se hace con un workflow separado y sin privilegios,
  `.github/workflows/governance-review-signal.yml` (`permissions: {}`, sin checkout ni secretos),
  que emite una señal para que `governance.yml` se ejecute mediante `workflow_run` desde la rama por
  defecto.
- El workflow confiable no ejecuta `npm ci`, scripts del PR ni dependencias controladas por el PR.
  Solo ejecuta `node scripts/publish-governance-status.mjs` del checkout base.
- `scripts/governance-policy.json` y la política de excepción se leen desde ese checkout base.
- El resultado se publica como **commit status** con contexto estable `gov-01/governance` sobre el
  HEAD real y el test merge commit. La protección de rama debe exigir ese contexto, no el nombre del
  job. El diseño completo está en `docs/atds/GOV-01-ENFORCEMENT.md`.
- **Bootstrap:** mientras este workflow y la política no estén incorporados a `main`, el verificador
  no es autoritativo para PR #9. El resultado del PR es prospectivo. La protección de `main` y la
  incorporación a la rama base son decisiones del propietario y quedan pendientes.
- **Cambio de GitHub del 2 de diciembre de 2026:** `pull_request_target` está bloqueado por defecto
  en repositorios públicos sin una política de eventos que lo permita. El repositorio no tiene hoy
  esa política (`total_count: 0`). El workflow no se declara operativo hasta la activación
  administrativa o la adopción de la opción B (GitHub App).
- La reevaluación tras un comentario, una revisión o un descarte se produce por los eventos
  `issue_comment`, `pull_request_review` (señal no privilegiada) o `workflow_dispatch`, sin cambiar
  el SHA.

## 8. Credenciales y riesgo H-04

- **Lectura:** usar un token fine-grained `GOVERNANCE_READ_TOKEN` con permisos de solo lectura:
  Contents, Pull requests, Administration (para consultar permisos de colaborador cuando aplique) y
  Metadata. No usar el token administrativo del propietario en CI.
- **Publicación del estado:** el workflow confiable usa `GITHUB_TOKEN` con `statuses: write` (token
  efímero y limitado al repositorio) o un `GOVERNANCE_STATUS_TOKEN` dedicado con el mismo permiso
  mínimo. El token de publicación **nunca** se pasa al evaluador ni a código del PR; el token de
  lectura **nunca** se reutiliza para publicar.
- No almacenar secretos en el repositorio, no imprimirlos en logs y no reproducirlos en mensajes de
  error. El cliente no incluye el token en las rutas ni en los errores.
- Separar la identidad administrativa del propietario de la automatización.
- **H-04 sigue siendo un riesgo residual documentado.** El código puede verificar identidad de
  cuenta, permisos y estado del PR; no puede demostrar presencia humana ni impedir que una cuenta
  comprometida actúe. La mitigación es operativa: revisión humana real, protección de rama,
  mínimo privilegio y auditoría.

## 8.1 Autorización de publicación posterior al merge (R3-04)

El gate pre-merge y el gate post-merge son contextos distintos:

| Contexto | Comando | Exige |
|---|---|---|
| Pre-merge | `npm run governance:check` | PR #9 abierto, ratificación y revisión vigentes, SHA y alcance |
| Post-merge | `npm run release:check` | PR #9 `merged: true`, release descendiente del merge commit, ratificación y revisión vigentes sobre el HEAD aprobado, digest de las rutas fuente idéntico y artefactos generados verificados contra el manifiesto y la compilación |

`npm run release:gate` ejecuta **primero** `check:release` (que incluye build, `artifact:verify`,
`verify:release` y E2E) y **después** `release:check`, porque la autorización necesita los artefactos
compilados. No publica, no despliega y no fusiona. Un PR cerrado sin fusión se rechaza; una
autorización no se reutiliza para otro contenido o release.

R5-01 exige `RELEASE_SHA` explícito en Actions y rechaza un conflicto con `GITHUB_SHA`; además
verifica que `git rev-parse HEAD` sea exactamente ese SHA antes de consultar GitHub. R5-02 separa
`rutas_fuente` (versionadas, leídas por la API de contenidos) de `rutas_generadas` (no versionadas).
Las generadas se comparan con el manifiesto versionado `reports/etapas/ETAPA-03-LOTE-04-ARTEFACTOS.json`
y con los bytes reales de la compilación (`GENERATED_ARTIFACTS_SOURCE=release-build`). Una ausencia,
duplicado o ruta insegura bloquea; dos ausencias nunca equivalen al mismo contenido. El digest de las
rutas fuente se calcula por archivo (SHA-256) en el HEAD aprobado y en el ref de publicación, de modo
que un cambio no autorizado bloquea aunque el merge sea squash o rebase. La prueba real post-merge
queda pendiente porque fusionar PR #9 no está autorizado; la vía está cubierta por fixtures.

## 9. Pasos para el propietario (intervención humana)

1. Revisar el expediente: `reports/etapas/ETAPA-03-LOTE-04-INFORME.md` §11 y §12, y el manifiesto
   del lote.
2. Confirmar el SHA actual del HEAD del PR #9. No ratificar un SHA anterior.
3. Publicar el comentario estructurado de §2 con la cuenta del propietario. No usar credenciales
   automatizadas para simular la decisión.
4. Invitar a un revisor real con permiso `write` o `admin`, distinto del autor y del aprobador, y
   obtener una revisión `APPROVE` sobre el mismo SHA.
5. Ejecutar `npm run governance:check` con `GOVERNANCE_READ_TOKEN`. Esperado tras la ratificación:
   `ALLOWED: RATIFIED_AND_VALID`. El verificador confiable publica el commit status
   `gov-01/governance` sobre el HEAD y el test merge commit. Ejecutar también
   `npm run governance:origin` y comprobar que el contexto es required y su origen está restringido
   a una app (`integration_id` 15368 o la App dedicada).
6. Solo entonces, y como acto separado, decidir sobre la propuesta de protección de `main`
   (`docs/atds/PROTECCION-MAIN-PROPUESTA.md`) y sobre la fusión. Este procedimiento no fusiona.
7. Tras una fusión autorizada, ejecutar `npm run release:gate` con `RELEASE_SHA` y
   `GENERATED_ARTIFACTS_SOURCE=release-build` (el workflow `release-gate.yml` ya los fija) para la
   autorización post-merge; no reutilizar la autorización pre-merge para otro contenido o release.
8. Registrar la decisión y la evidencia en el informe y el manifiesto preservando el historial
   `BLOCKED`; no borrar estados anteriores.

## 10. Rechazo o solicitud de cambios

Para rechazar o pedir cambios, el propietario puede publicar `DECISION: RECHAZAR` o
`DECISION: SOLICITAR CAMBIOS` con el mismo protocolo. El control devolverá bloqueo
(`DECISION_NOT_APPROVAL`) y no se considerará ratificada. Una revocación posterior a una
aprobación también bloquea.
