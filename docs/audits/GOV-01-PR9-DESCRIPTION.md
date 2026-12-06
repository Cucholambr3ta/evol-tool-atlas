# GOV-01 — Descripción propuesta para PR #9 (R5-06)

**Estado:** propuesta local. **No se ha editado la descripción real de PR #9.**
**Motivo:** R5 solo autoriza consultas de lectura en GitHub. La edición de metadatos del PR requiere
autorización adicional y debe hacerse con el SHA y el run de CI definitivos ya verificados.
**Fecha:** 2026-12-06.

> Instrucción para el propietario: cuando el commit R5 esté publicado y su CI haya terminado,
> sustituir `<SHA_R5>` y `<RUN_R5>` por los valores reales, revisar que no haya cambiado el HEAD y
> aplicar el cuerpo de la sección «Cuerpo propuesto». No aplicar este texto antes de verificar el
> SHA; una descripción que cite un SHA anterior queda obsoleta.

## Cuerpo propuesto

# ETAPA 3 · Lote E3-04 — Enriquecimiento ATDS L3 (Bases de datos)

**Baseline:** `1f22491dc1b36a295142dcf6fb4fdec0b459dfcf` (post-PR #8, origin/main)
**Rama:** `atlas/etapa-03-lote-04-bases-de-datos`
**SHA final R5:** `<SHA_R5>`
**Run de CI R5:** [`<RUN_R5>`](https://github.com/Cucholambr3ta/evol-tool-atlas/actions/runs/<RUN_R5>)

> El PR sigue **abierto y sin fusionar**. GOV-01 está técnicamente remediada y **bloqueada en
> gobernanza** a la espera de ratificación humana, revisión independiente, token de lectura,
> política de eventos y protección de `main`. No se ha autoaprobado nada. No se declara
> `RATIFIED`, `READY_FOR_MERGE`, `RELEASE_AUTHORIZED` ni `PRODUCTION_CERTIFIED`.

## Alcance

3 herramientas en 1 categoría (≤ 6 herramientas, 1 PR):

- **Bases de datos (cat 10):** `metacoretex`, `mysql2sqlite`, `pgdbf`

## Cambios por ficha

Cada ficha: `metadata.json` (enriquecido), `GUIA.md` (nuevo, 14 secciones), `casos-uso.json` (nuevo,
2 casos sustantivos), `SHA256SUMS.txt` (regenerado).

| Herramienta | Nivel inicial | Nivel final | Tipo | Licencia |
|---|---|---|---|---|
| metacoretex | NONE | L3 | CLI (escáner Java) | BSD License |
| mysql2sqlite | NONE | L3 | CLI (script awk/Shell) | MIT |
| pgdbf | NONE | L3 | CLI (programa C compilado) | GPL-3.0-or-later |

## Controles técnicos

- Política: `scripts/atds-lote-e3-04-policy.json` (3 targets L3).
- Gate ATDS: **36/36** controles.
- `npm run check`: typecheck, lint, tests unitarios, `validate:atds`, `gate:atds`, build y
  `verify:catalog`.
- `npm run check:release` / `npm run release:gate`: añaden `artifact:verify`, `verify:release` y
  E2E; la verificación del manifiesto de artefactos se ejecuta en la vía de publicación.
- `verify-atlas`: 36 menciones totales, **36 autorizadas, 0 no autorizadas**.
- `npm run governance:check`: **BLOCKED** mientras no exista una ratificación humana y una revisión
  independiente verificables en GitHub. Es el resultado esperado.
- `npm run governance:origin`: auditoría de solo lectura; devuelve bloqueo mientras no exista
  protección y un required check restringido a una app.

## Remediación R5 (R5-01…R5-06)

| Hallazgo | Cambio |
|---|---|
| R5-01 | `RELEASE_SHA` explícito en Actions, rechazo de conflicto con `GITHUB_SHA` y verificación de `git rev-parse HEAD` antes de consultar GitHub. |
| R5-02 | El alcance separa `rutas_fuente` versionadas de `rutas_generadas`; estas se comparan con `reports/etapas/ETAPA-03-LOTE-04-ARTEFACTOS.json` y con los bytes reales de la compilación. Una ausencia, duplicado o ruta insegura bloquea. Dos ausencias nunca equivalen a un contenido idéntico. |
| R5-03 | Ratificación como máquina de estados cronológica: una decisión de otro SHA es histórica, no autoriza el SHA vigente y no bloquea una aprobación nueva. Una revocación anterior no invalida una aprobación posterior. |
| R5-04 | Reevaluación diaria (`schedule`), grupo de concurrencia estable, guarda de orden por id de ejecución y reevaluación de `workflow_run` aunque `pull_requests` venga vacío. |
| R5-05 | Identidad de publicación explícita (`GOVERNANCE_ALLOW_ACTIONS_IDENTITY=true` mientras se use `GITHUB_TOKEN`), auditoría `npm run governance:origin` y exigencia de `integration_id` en el required check. |
| R5-06 | Documentos sincronizados; esta descripción sustituye a la anterior. |

Informe completo: `docs/audits/GOV-01-R5-REMEDIATION.md`.
Expediente histórico: `docs/audits/GOV-01-HISTORICAL-MATRIX.md`.

## Integridad

- `catalogo.json` sin cambios.
- Distribución ATDS: NONE 2111, L1 9, L2 0, L3 17, L4 0 — solo las 3 fichas del lote pasan NONE→L3;
  ninguna L4 fabricada.
- Políticas E2 y E3-01/E3-02/E3-03 intactas.
- `SHA256SUMS.txt` coherentes (manifiesto ↔ bytes reales ↔ suma individual).
- Artefactos generados: manifiesto versionado con SHA-256 y tamaño de las cuatro rutas declaradas;
  `npm run artifact:verify` falla cerrado si la compilación no coincide.

## Procedencia (GOV-01, implementada)

- `scripts/lib/provenance-policy.mjs`: decisión pura y fail-closed. Autoriza solo ruta exacta,
  herramienta `metacoretex` en `bases-de-datos`, campos documentales, `tipo: "distribucion"`, URL
  canónicas exactas y correspondencia fuente↔proyección.
- `scripts/verify-atlas.mjs` delega y no tiene allowlist propia.
- Pruebas adversariales en `tests/unit/provenance-policy.test.ts`, incluida copia temporal.

## Gobernanza: ratificación, caducidad y liberación

- **Control pre-merge:** `scripts/check-governance.mjs` (`npm run governance:check`); sin flags de
  autorización, sin overrides de SHA/fecha/PR/aprobadores.
- **Control post-merge:** `scripts/check-release-authorization.mjs` (`npm run release:check`); exige
  PR fusionado, SHA de publicación descendiente del merge commit, ratificación y revisión vigentes,
  contenido fuente idéntico y artefactos generados verificados. `release-gate.yml` fija
  `github.sha` y `RELEASE_SHA`.
- **Registro declarativo:** `scripts/governance-exceptions.json` (alcance y vencimiento; **no**
  almacena la ratificación).
- **Condiciones para `ALLOWED`:** comentario humano autenticado del propietario en el PR con
  `GOV-01`, `DECISION: APROBAR`, `SHA`, `ALCANCE` y `VENCE`; revisión independiente `APPROVED` del
  mismo SHA por un revisor distinto del autor y del aprobador con permiso `admin`/`write`; fecha
  ≤ `2027-06-30`; sin renovación automática; sin revocación posterior.
- **Hash del alcance vigente:**
  `628aedde4e9129f86d37bbf8870f3fb746d97c7fb0be5440709f4eea5ee11895`. Una decisión con el hash
  anterior queda obsoleta.
- **Procedimiento exacto:** `docs/atds/GOV-01-RATIFICACION.md`.

## Estado de gobernanza

**`R5_BLOCKED_EXTERNAL_ENFORCEMENT`** — la remediación técnica está implementada y probada
localmente; el enforcement real, la ratificación, la revisión independiente, el token de lectura, la
política de eventos y la protección de `main` siguen pendientes y no se simulan.

### Para el propietario

1. Confirmar el `head.sha` actual del PR #9. No ratificar un SHA anterior.
2. Publicar el comentario estructurado de `docs/atds/GOV-01-RATIFICACION.md` §2 con la cuenta del
   propietario. No usar credenciales automatizadas para simular la decisión.
3. Invitar a un revisor real con permiso `write`/`admin`, distinto del autor y del aprobador, y
   obtener una revisión `APPROVED` sobre el mismo SHA.
4. Crear `GOVERNANCE_READ_TOKEN` (fine-grained, solo lectura) como secreto del repositorio. Si se usa
   una GitHub App dedicada, crear también `GOVERNANCE_STATUS_TOKEN`; mientras se use `GITHUB_TOKEN`,
   el workflow declara `GOVERNANCE_ALLOW_ACTIONS_IDENTITY=true`.
5. Ejecutar `GOVERNANCE_READ_TOKEN=... npm run governance:check`. Resultado esperado tras ratificar:
   `ALLOWED: RATIFIED_AND_VALID`. Antes: `BLOCKED: NOT_RATIFIED`. Después de 2027-06-30:
   `BLOCKED: EXCEPTION_EXPIRED`.
6. Activar la protección de `main` con el required check `gov-01/governance` restringido a la app
   `github-actions` (`integration_id` 15368) o a la App dedicada, sin bypass por defecto.
7. Ejecutar `npm run governance:origin` y comprobar que no devuelve `STATUS_NOT_REQUIRED`,
   `REQUIRED_STATUS_UNATTRIBUTED` ni `REQUIRED_STATUS_WRONG_APP`.
8. Solo entonces, y como acto separado, decidir sobre la fusión. Este PR no fusiona ni publica.

### Protección de rama (propuesta, no activada)

`main` no tiene protección (`404 Branch not protected`), no hay rulesets y no hay `CODEOWNERS`. Se
propone: PR obligatorio, revisiones requeridas, descarte de aprobaciones obsoletas, checks
requeridos `Validate, Test & Build PWA` y `gov-01/governance`, origen del status restringido a una
app, force-push y borrado bloqueados, sin bypass por defecto. Es una decisión del propietario y no se
activa en este PR.

## Limitaciones

- Documental únicamente: ninguna herramienta se compiló/instaló/ejecutó.
- metacoretex: proyecto histórico (2003-2013), sin mantenimiento; drivers JDBC por motor requeridos.
- mysql2sqlite: FOREIGN KEY no recreadas (gist), ENUM/SET→TEXT, hex truncado.
- pgdbf: tipo B ambiguo, tipo G vacío, DROP TABLE por defecto, memos fragmentados.
- Ninguna herramienta se instaló ni ejecutó; las guías documentales requieren revisión humana.

## Aprobación

**No fusionar** hasta que el propietario ratifique GOV-01, exista una revisión independiente, se
creen los tokens, se habilite la política de eventos y se active la protección de rama. El agente no
ratifica, no aprueba, no fusiona y no declara liberación.
