# GOV-01 — Arquitectura de enforcement y política de eventos (R3-01/R3-02/R3-06)

**Estado:** diseño implementado en código; **verificación real de required check pendiente** de
acciones administrativas. No se declara operativo un workflow cuyo evento esté bloqueado.
**Fecha:** 2026-12-05.
**Ámbito:** PR #9 (`Cucholambr3ta/evol-tool-atlas`), rama
`atlas/etapa-03-lote-04-bases-de-datos`.

> Este documento corrige la afirmación anterior de que `pull_request_review` ejecuta el workflow
> confiable de la rama base. **No es así.** `pull_request_review` ejecuta el workflow del merge
> commit del PR (código no confiable), igual que `pull_request`. Solo `pull_request_target`,
> `issue_comment`, `workflow_dispatch` y `workflow_run` ejecutan el workflow de la rama base o por
> defecto.

## 1. Problema que se corrige

El workflow `governance.yml` evaluaba la gobernanza, pero su job no publicaba un resultado sobre el
commit que GitHub comprueba para permitir la fusión. Un job de `pull_request_target` se asocia al
SHA de la base, no al HEAD del PR; además, un check run creado con `GITHUB_TOKEN` puede quedar en
`Expected`. Por eso el control no podía ser un required check fiable.

La corrección publica un **commit status** explícito sobre el HEAD del PR y, cuando existe, sobre el
test merge commit. El status se publica desde el workflow confiable de la base, que nunca ejecuta
código del PR.

## 2. Comparación de alternativas (A/B/C)

| Criterio | A. `pull_request_target` + commit status | B. GitHub App independiente | C. Base confiable + señal no privilegiada + `workflow_run` |
|---|---|---|---|
| Privilegios | `contents: read` + `statuses: write`; token efímero | App con permisos mínimos (`statuses: write`, lecturas concretas) | Igual que A; el workflow de señal no tiene permisos |
| Eventos admitidos | `pull_request_target`, `issue_comment`, `workflow_dispatch`, `workflow_run` | Webhooks de la App; no depende de los eventos de Actions | `workflow_run` + `pull_request_target`/`issue_comment` |
| Asociación SHA/status | Explícita: se publica sobre `head.sha` y `merge_commit_sha` | Explícita: la App elige el SHA | Explícita: el workflow confiable publica el status |
| Required checks | Commit status con contexto estable; compatible con branch protection | Check run de la App; exento de la restricción de eventos elegibles | Igual que A |
| Código no confiable | No se ejecuta: checkout de la base, sin `npm ci` del PR | No se ejecuta: la App no corre el workflow del PR | El workflow de señal ejecuta código del PR, pero sin permisos ni secretos; el verificador real corre en la base |
| Falsificación de estados | Un token con `statuses: write` puede publicar; se limita a `GITHUB_TOKEN` efímero o a una App dedicada | Mayor aislamiento: solo la App puede publicar su check | Igual que A; el workflow de señal no puede publicar |
| Complejidad operativa | Baja/media: un workflow y un token de lectura | Alta: alta disponibilidad, secreto de App, instalación | Media: dos workflows y `workflow_run` |
| Cambio del 2 dic 2026 | `pull_request_target` está bloqueado por defecto en repos públicos sin política de eventos; requiere activación administrativa | No depende de `pull_request_target`; la App usa webhooks | `workflow_run` no depende de `pull_request_target`; la re-evaluación por revisión sí puede usar `pull_request_target` o `workflow_dispatch` |

**Decisión:** se implementa **A** como diseño verificable en el repositorio, con la señal no
privilegiada de **C** para re-evaluar tras una revisión sin ejecutar código del PR en un contexto
privilegiado. **B** queda documentada como alternativa robusta a largo plazo, porque elimina la
dependencia de `GITHUB_TOKEN` y de la política de eventos, a costa de complejidad operativa. No se
adopta A «por simplicidad»: se adopta porque es la única opción que puede prepararse y auditarse
íntegramente en el repositorio sin crear una App externa ni credenciales nuevas, y porque su
verificación real queda claramente pendiente.

## 3. Diseño implementado

### 3.1 Workflow confiable `governance.yml`

- Disparadores: `pull_request_target` (`opened`, `synchronize`, `reopened`, `ready_for_review`,
  `edited`), `issue_comment` (`created`, `edited`, `deleted`), `workflow_dispatch` y `workflow_run`
  (del workflow de señal).
- `permissions: contents: read`, `statuses: write`.
- Checkout explícito de `github.event.pull_request.base.sha` o de la rama por defecto;
  `persist-credentials: false`. Nunca del HEAD del PR.
- No ejecuta `npm ci`, scripts, dependencias ni código del PR. Solo `node
  scripts/publish-governance-status.mjs` del checkout base.
- Publica `pending` y luego `success`/`failure` sobre `head.sha` y `merge_commit_sha`. Un error
  operacional publica `error` cuando el SHA es conocido.
- Contexto estable: **`gov-01/governance`**. La protección de rama debe exigir exactamente ese
  contexto.

### 3.2 Señal no privilegiada `governance-review-signal.yml`

- Disparador: `pull_request_review` (`submitted`, `dismissed`, `edited`).
- `permissions: {}`; sin checkout, sin secretos, sin ejecución de código del PR.
- Solo emite una señal para que `governance.yml` se ejecute mediante `workflow_run` desde la rama
  por defecto. Un autor puede modificar el archivo en su PR, pero sin permisos ni secretos no puede
  publicar estados ni leer evidencia privilegiada.

### 3.3 Publicador y evaluador

- `scripts/lib/governance-status.mjs`: resuelve la credencial de publicación, valida SHA/estado/
  contexto/origen y publica el commit status. `statusForDecision` solo devuelve `success` para
  `allowed: true` + `code: RATIFIED_AND_VALID`; todo lo demás es `failure`.
- `scripts/publish-governance-status.mjs`: identifica el PR del evento; si no es el PR de la
  política, publica `success` con «GOV-01 no aplica» para no bloquear PR ajenos; si es el PR de la
  política, publica `pending` y luego el resultado real.
- `scripts/lib/governance-evaluation.mjs`: ruta compartida por el CLI pre-merge y el publicador.
  Obtiene el PR, comentarios, revisiones, permisos y hora de confianza de GitHub.

## 4. Arquitectura de tokens y permisos

| Credencial | Uso | Permisos | Se expone a código del PR |
|---|---|---|---|
| `GOVERNANCE_READ_TOKEN` | Leer PR, comentarios, revisiones, permisos, contenidos y comparaciones | Fine-grained, solo lectura (Contents, Pull requests, Administration/Metadata según el endpoint) | No |
| `GITHUB_TOKEN` del job | Publicar el commit status | `statuses: write`; `contents: read` para el checkout | No |
| `GOVERNANCE_STATUS_TOKEN` (opcional) | Publicar el status sin usar `GITHUB_TOKEN` | `statuses: write` sobre este repositorio | No |

- El publicador nunca reutiliza `GOVERNANCE_READ_TOKEN` como credencial de estado.
- El token de lectura no se imprime, no se incluye en rutas ni en mensajes de error.
- El workflow confiable no pasa secretos a ningún proceso del PR porque no ejecuta código del PR.
- `GITHUB_TOKEN` es efímero y está limitado al repositorio; no tiene `contents: write`, ni
  `pull-requests: write`, ni `administration: write`.

## 5. Matriz de eventos (R3-06)

| Evento | Workflow que ejecuta | Contexto | SHA asociado | Secretos | Elegible como required check |
|---|---|---|---|---|---|
| `pull_request` | El del **merge commit** del PR | Código del PR + base | `GITHUB_SHA` = merge commit; `github.event.pull_request.head.sha` = HEAD | Sí (salvo forks) | Sí, para checks de workflow en eventos elegibles |
| `pull_request_target` | El de la **base/por defecto** | Código confiable | El job se asocia a la base; el status se publica explícitamente sobre el HEAD | Sí | Los jobs se asocian a la base; por eso se usa commit status sobre el HEAD |
| `pull_request_review` | El del **merge commit** del PR | Código del PR + base | `GITHUB_SHA` = merge commit | Sí (salvo forks) | Sí, para checks de workflow en eventos elegibles |
| `issue_comment` | El de la **base/por defecto** | Código confiable | No hay SHA de PR implícito; se resuelve por API | Sí | Los jobs de `issue_comment` no son elegibles como required check; el commit status sí puede satisfacerlo |
| `workflow_dispatch` | El de la rama seleccionada (aquí `main`) | Código confiable | `GITHUB_SHA` = SHA de la rama | Sí | Los jobs de `workflow_dispatch` no son elegibles como required check; el commit status sí |
| `workflow_run` | El de la **rama por defecto** | Código confiable | `GITHUB_SHA` = SHA de la rama por defecto; el PR se obtiene de `workflow_run.pull_requests` o, si viene vacío, del PR fijado por la política | Sí | Los jobs de `workflow_run` no son elegibles como required check; el commit status sí |
| `schedule` | El de la **rama por defecto** | Código confiable | `GITHUB_SHA` = HEAD de la rama por defecto; el PR fijado se resuelve por la política | Sí | Los jobs de `schedule` no son elegibles como required check; el commit status sí. Solo se ejecuta desde la rama por defecto, por lo que depende del bootstrap |

**Conclusión:** el resultado que branch protection debe exigir es el **commit status**
`gov-01/governance`, no el job de un workflow. Los jobs de `pull_request_target`,
`issue_comment`, `workflow_dispatch` y `workflow_run` no son la fuente de verdad para el HEAD del
PR; el status publicado explícitamente sí.

## 6. Compatibilidad con el cambio de GitHub del 2 de diciembre de 2026

- GitHub bloquea `pull_request_target` por defecto en repositorios públicos desde el **2 de
  diciembre de 2026** salvo que una política de eventos lo permita. Hoy es **6 de diciembre de
  2026**; la fecha ya pasó.
- Verificación de solo lectura del repositorio: las políticas de Actions devuelven
  `total_count: 0`. No hay una política que habilite `pull_request_target`.
- Por tanto, **el workflow no se declara operativo**. El código está preparado, pero la activación
  requiere una acción administrativa del propietario: crear una política de eventos que permita
  este workflow, o adoptar la opción B (GitHub App) que no depende de `pull_request_target`.
- `workflow_run` y `workflow_dispatch` no dependen de esa política; la re-evaluación por revisión
  puede seguir funcionando si `governance.yml` se ejecuta por `workflow_run` desde la señal. La
  evaluación inicial de un PR nuevo sigue dependiendo de `pull_request_target` o de una ejecución
  manual.

## 7. Procedimiento de activación (humano, no ejecutado)

1. Incorporar el bootstrap a `main` (ver `docs/atds/GOV-01-BOOTSTRAP.md`).
2. Crear la política de eventos que permita `pull_request_target` para `governance.yml`, o instalar
   la GitHub App de la opción B.
3. Crear `GOVERNANCE_READ_TOKEN` (fine-grained, solo lectura) como secreto del repositorio.
4. Verificar en un PR de prueba que el status `gov-01/governance` aparece sobre el HEAD y que un
   cambio de HEAD lo invalida.
5. Activar la protección de `main` con el required check **`gov-01/governance`**, sin bypass por
   defecto.
6. Verificar que un PR sin ratificación queda bloqueado y que una autorización válida lo desbloquea
   sin ejecutar código del PR.
7. Registrar la evidencia (run, SHA, resultado) y no borrar los estados anteriores.

## 8. Verificación de required check: estado real

| Prueba | Estado | Evidencia |
|---|---|---|
| El publicador envía `success`/`failure`/`error`/`pending` al endpoint correcto | Verificado por prueba unitaria con `fetch` inyectado | `tests/unit/governance-status.test.ts` |
| `success` solo con `RATIFIED_AND_VALID` | Verificado por prueba unitaria | `tests/unit/governance-status.test.ts` |
| El status se publica sobre `head.sha` y `merge_commit_sha` | Verificado por diseño y pruebas de deduplicación | `scripts/publish-governance-status.mjs` |
| Un PR ajeno recibe «no aplica» y no queda bloqueado | Verificado por prueba del orquestador | `tests/unit/governance-evaluation.test.ts` |
| El status satisface un required check real | **NO VERIFICADO** | Requiere política de eventos, token y branch protection; no autorizado en R5 |
| El fallo de gobernanza bloquea la fusión | **NO VERIFICADO** | Requiere branch protection real; no autorizado en R5 |
| Una autorización válida desbloquea la fusión | **NO VERIFICADO** | Requiere ratificación y revisor reales; no autorizado en R5 |
| Una ejecución antigua no pisa un resultado más nuevo | Verificado por contrato unitario (`shouldPublishStatus`) | `tests/unit/governance-status.test.ts`; no prueba la atomicidad de GitHub |
| El required check está restringido a una app | **NO VERIFICADO** | `npm run governance:origin` devuelve bloqueo si no hay protección; activación no autorizada |
| La caducidad se reevalúa sin evento de PR | Diseñado con `schedule`; **NO VERIFICADO en producción** | Solo se ejecuta desde la rama por defecto después del bootstrap |

No se presenta ninguna simulación como PASS productivo. Las pruebas unitarias demuestran el
contrato del publicador, no la garantía de branch protection.

## 9. Re-evaluación, caducidad y carreras (R5-04)

- **Disparadores:** además de `pull_request_target`, `issue_comment` y `workflow_run`, el workflow
  tiene un `schedule` diario. La caducidad y la retirada de permisos no generan un evento de PR; la
  reevaluación programada vuelve a consultar la evidencia viva y sustituye un `success` obsoleto por
  `failure`.
- **Grupo de concurrencia estable:** `concurrency.group = governance-gov-01` para todos los eventos
  de la política. Antes, si `workflow_run.pull_requests` llegaba vacío, el grupo caía a `run_id` y
  permitía ejecuciones paralelas que se pisaban.
- **Guarda de orden:** antes de publicar, el publicador lee los estados del contexto y compara el id
  de ejecución de `target_url`. Una ejecución antigua no sobrescribe el resultado de una ejecución
  más nueva. Si no puede leer el orden, no publica `success` a ciegas.
- **`workflow_run` sin `pull_requests`:** ya no se abandona la ejecución. Se evalúa el PR fijado por
  la política consultando la API, de modo que una revisión no vinculada no deja el estado anterior
  congelado.
- **Límite:** la guarda reduce la ventana de carrera, pero no sustituye una garantía atómica de
  GitHub. La verificación real de que un `failure` posterior bloquea la fusión sigue requiriendo
  branch protection y un PR real; se mantiene como dependencia externa.

## 10. Procedencia del required status (R5-05)

- El contexto `gov-01/governance` lo publica, por defecto, la app `github-actions` con el
  `GITHUB_TOKEN` efímero del job. Cualquier workflow del repositorio con `statuses: write` podría
  publicar el mismo contexto; por eso la protección debe restringir el required check a una app.
- `GOVERNANCE_ALLOW_ACTIONS_IDENTITY=true` hace explícita la decisión de usar esa identidad. Si se
  configura `GOVERNANCE_STATUS_TOKEN`, el publicador usa un token dedicado y no necesita esa
  declaración.
- `npm run governance:origin` audita, en solo lectura, si el contexto es required y si su
  `integration_id` coincide con `15368` (GitHub Actions) o con la app dedicada, y si el estado
  publicado tiene creador bot esperado. Una protección ausente o sin `integration_id` devuelve
  bloqueo; no se declara verificado.
- **Dependencia externa:** crear una GitHub App dedicada y activar la protección/ruleset con el
  `integration_id` correcto no está autorizado en R5. La opción B sigue siendo la recomendación a
  largo plazo.

## 11. Referencias oficiales

- Eventos y contexto de ejecución: <https://docs.github.com/en/actions/using-workflows/events-that-trigger-workflows>
- `pull_request_target`: <https://docs.github.com/en/actions/using-workflows/events-that-trigger-workflows#pull_request_target>
- `pull_request_review`: <https://docs.github.com/en/actions/using-workflows/events-that-trigger-workflows#pull_request_review>
- `workflow_run`: <https://docs.github.com/en/actions/using-workflows/events-that-trigger-workflows#workflow_run>
- Permisos de `GITHUB_TOKEN`: <https://docs.github.com/en/actions/security-for-github-actions/security-guides/automatic-token-authentication>
- API de commit statuses: <https://docs.github.com/en/rest/commits/statuses>
- Ramas protegidas y required checks: <https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches>
