# Política de publicación ATDS (ATDS-PUBLISH-01)

Este documento fija qué bloquea una publicación del Atlas y qué solo se informa. Lo aplican
`npm run gate:atds` (STRICT) y `npm run validate:atds` (REPORT), ambos dentro de `npm run check`
y de `npm run check:release`.

## 1. Dos modos, dos propósitos

| Modo | Comando | Alcance | Bloquea |
|---|---|---|---|
| REPORT | `npm run validate:atds` | las 2.137 fichas | solo errores operacionales (exit 2) |
| STRICT | `npm run gate:atds` | políticas explícitas por herramienta | cualquier código de salida inesperado |

REPORT es un diagnóstico: describe el estado heredado y nunca falla por lagunas documentales
históricas. STRICT solo se aplica a las fichas que una política nombra con su nivel mínimo.

## 2. Políticas vigentes

| Política | Archivo | Fichas | Mínimo |
|---|---|---|---|
| E2 — 12 prioritarias | `scripts/atds-strict-policy.json` | semgrep, cargo-fuzz, mcp-inspector, cargo-audit, dm-flakey, dm-log-writes, gitleaks, miri, proptest (L1); promptfoo, loom, cargo-mutants (NONE) | el nivel validado medido en E2 |
| E3-01 — categorías con una herramienta | `scripts/atds-lote-e3-01-policy.json` | threat-dragon, sagan, nfcutils, secure-delete | L3 |

Cada lote nuevo añade **su propia** política con el nivel validado que alcanzó. No se modifica
una política aprobada para que un lote posterior pase.

## 3. Defectos globales frente a mínimos editoriales

- **Defectos estructurales globales** (bloquean en cualquier política, incluso NONE):
  `MISSING_METADATA`, `INVALID_METADATA_JSON`, `INVALID_CASOS_USO_JSON`,
  `INVALID_EVIDENCIAS_JSON`, `EVALUATION_ERROR`, rutas inseguras (`PATH_*`, `SYMLINK_ESCAPE`).
- **Mínimos editoriales por lote**: el nivel que fija cada política. Los hallazgos de niveles
  superiores al mínimo no bloquean esa política.
- **No se impone L1 a las 2.137 fichas históricas.** La línea base verificable es el REPORT de
  cada lote: sus conteos de niveles validados y candidatos se registran en el manifiesto del lote
  (`reports/etapas/*-MANIFIESTO.json`), y un lote no puede reducirlos fuera de su alcance.
  `NONE` nunca se promueve artificialmente a L1.

## 4. Controles del gate

`scripts/atds-gate.mjs` ejecuta el CLI real como subproceso y exige el código exacto:

- positivos (0): REPORT de fixtures, políticas E2 y E3-01, fixtures L1–L4, copias intactas;
- negativos (1): niveles insuficientes, artefacto secundario corrupto, tipo de prueba
  desconocido, versión envuelta (`env … --version`), identidad ajena, artefacto de otra ficha,
  copia degradada de semgrep sin fuentes, threat-dragon sin `GUIA.md`;
- operacionales (2): nivel inválido, target inexistente, política inválida, argumento desconocido.

Las degradaciones se hacen sobre copias temporales (`os.tmpdir`), nunca sobre el corpus. Ningún
paso de CI neutraliza un fallo con `|| true`.

## 5. Excepciones

- **Procedencia de artefactos (ATDS-14):** `scripts/atds-provenance-exceptions.json`. Cada
  excepción cubre un triple exacto (herramienta, ruta, sha256) y exige `motivo`, `aprobado_por` y
  `vence` (AAAA-MM-DD). Al vencer deja de aplicarse sola. Hoy la lista está vacía.
- **Cualquier otra excepción** a una política STRICT la aprueba el propietario del repositorio
  en el PR del lote, con motivo y fecha de vencimiento registrados en el informe del lote. El
  agente que implementa un lote no puede aprobar sus propias excepciones.
- **Procedencia documental (GOV-01, E3-04):** la única excepción al control de neutralidad de
  marca es la referencia factual a la distribución externa que empaqueta MetaCoretex. La decide
  `scripts/lib/provenance-policy.mjs` con autorización mínima y fail-closed (ruta exacta,
  herramienta `metacoretex`, campo estructurado, `tipo: "distribucion"`, URL canónica y
  correspondencia fuente↔proyección); no autoriza directorios completos ni proximidad textual.
  **Estado: BLOQUEADA / pendiente de ratificación del propietario** (PR #9 sin reviews). Hasta la
  ratificación, el lote no puede declararse listo para fusionar. Detalle y vencimiento
  (2027-06-30) en `reports/etapas/ETAPA-03-LOTE-04-INFORME.md` §11 y en el manifiesto del lote.
- **Ratificación y caducidad (GOV-01):** `scripts/lib/governance-policy.mjs`,
  `scripts/lib/github-evidence.mjs` y `scripts/check-governance.mjs` (`npm run governance:check`)
  forman el control determinista y fail-closed. La excepción solo está vigente si existe una
  **decisión estructurada** publicada en el PR por el aprobador autorizado
  (`GOV-01` / `DECISION: APROBAR` / SHA completo de 40 hex / `ALCANCE` con el SHA-256 del alcance /
  `VENCE: 2027-06-30`), una **revisión independiente** `APPROVED` sobre el mismo SHA con permiso
  `admin` o `write` verificado, y la fecha de confianza de GitHub no supera `2027-06-30`. Un campo
  `estado`, un JSON local, un fixture, una URL declarada o un flag (`--ratification`, `--sha`,
  `--date`, `--approvers`, `--pr`, `--no-independent-review`) **no autorizan**. No hay renovación
  automática. Una solicitud de cambios de un tercero o de un bot no bloquea; solo bloquea la de un
  revisor con permiso verificado (R3-03).
- **Publicación posterior al merge (R3-04/R5-01/R5-02):** `npm run release:check` exige que PR #9
  esté realmente fusionado (`merged: true`), que el SHA de publicación descienda del merge commit,
  que la ratificación y la revisión sigan vigentes sobre el HEAD aprobado, y que el contenido
  fuente del alcance sea idéntico entre el HEAD aprobado y el ref de publicación. R5-01 exige
  `RELEASE_SHA` explícito en Actions y verifica que `git rev-parse HEAD` sea exactamente ese SHA.
  R5-02 separa archivos fuente versionados de artefactos generados: estos se comparan con el
  manifiesto versionado `reports/etapas/ETAPA-03-LOTE-04-ARTEFACTOS.json` y con los bytes reales de
  la compilación; una ausencia en cualquiera de los tres lados bloquea. Un PR cerrado sin fusión se
  rechaza; una autorización no se reutiliza para otro contenido, otro SHA o otro release.
- **Gate completo:** `npm run release:gate` ejecuta **primero** los controles técnicos
  (`check:release`, que incluye build, verificación del manifiesto, `verify:release` y E2E) y
  **después** `release:check`, porque la autorización de publicación necesita los artefactos
  compilados. Es la vía única de verificación previa a publicación. No publica, no despliega y no
  fusiona. Procedimiento exacto: `docs/atds/GOV-01-RATIFICACION.md`. La protección de `main`
  propuesta, no activada, está en `docs/atds/PROTECCION-MAIN-PROPUESTA.md`. El diseño de
  enforcement, la re-evaluación periódica, el orden de estados y la procedencia del required check
  están en `docs/atds/GOV-01-ENFORCEMENT.md`.

## 6. Qué significa NO VERIFICADO

Un control que no se ejecutó (falta un navegador, un servicio o una dependencia) se informa como
**NO VERIFICADO**, con el motivo. Nunca cuenta como PASS ni se excluye en silencio. Un lote con
controles obligatorios NO VERIFICADOS no puede declararse listo para fusionar.

## 7. Separación de gates

| Gate | Comando / workflow | Qué decide | Qué no decide |
|---|---|---|---|
| Técnico | `npm run check`, `npm run check:release`, `ci.yml` | Tests, typecheck, lint, ATDS, procedencia, integridad, build, E2E y artefactos | No autoriza gobernanza ni publicación |
| Gobernanza pre-merge | `npm run governance:check`, `governance.yml` | Excepción aplicable, decisión estructurada, alcance, identidad, revisión independiente, SHA, caducidad y estado real del PR abierto | No ejecuta pruebas técnicas ni publica |
| Publicación post-merge | `npm run release:check`, `release-gate.yml` | PR fusionado, ascendencia del merge commit, ratificación y revisión vigentes, digest del alcance aprobado vs. publicado | No publica, no despliega y no fusiona por sí mismo |
| Release completo | `npm run release:gate` | Autorización post-merge y controles técnicos antes de cualquier publicación | No publica, no despliega y no fusiona por sí mismo |

La ausencia de ratificación de GOV-01 se reporta como bloqueo de gobernanza, nunca como fallo de
las pruebas unitarias. El gate de gobernanza se reevalúa con los eventos humanos
(`issue_comment`, `pull_request_review` como señal no privilegiada) o con `workflow_dispatch`, sin
cambiar el SHA. El resultado que branch protection debe exigir es el commit status
`gov-01/governance`, no el nombre del job: `pull_request_target` asocia sus jobs a la base y
`pull_request_review` ejecuta el workflow del merge commit, no el de la base.
