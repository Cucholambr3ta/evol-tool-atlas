# GOV-01 — Bootstrap de la rama base (preparado, no incorporado)

**Estado:** bootstrap **preparado y verificado por simulación local**; **no incorporado a `main`**.
**Fecha:** 2026-12-05.
**Rama local de bootstrap:** `gov-01/bootstrap-seed` (creada desde `main`, commit `1f22491d`).
**Commit de bootstrap:** `14b157d8d55d161c830eb89cd3b9c5d304c7b3a0`.

> Este documento describe cómo preparar la rama base confiable que contiene el verificador y la
> política remediados, y por qué **no se conserva artificialmente** el SHA auditado `067b973c`. La
> incorporación a `main` es una decisión del propietario y **no se ejecuta** en R4.

## 1. Problema: bootstrap circular y regresión de controles

El control de gobernanza solo es autoritativo si el workflow confiable y la política están en la
rama base (`main`). Pero PR #9 contiene versiones anteriores de esos mismos archivos. Si PR #9 se
fusionara antes o sin un bootstrap, podría **reintroducir** versiones vulnerables del verificador.

Además, el encargo R4 pedía preservar el SHA `067b973c`. Esa exigencia es incompatible con la
remediación: cambiar el código genera un SHA nuevo. **Se prioriza evitar la regresión y preservar la
trazabilidad** (línea base auditada documentada + commits normales) sobre conservar un SHA que ya no
representa el código remediado. No se hace force-push ni se reescribe el historial.

## 2. Estrategia elegida (A: bootstrap desde `main`)

| Estrategia | Descripción | Decisión |
|---|---|---|
| A. Rama de bootstrap desde `main` con solo los archivos de gobernanza remediados | `main` recibe primero el verificador confiable; PR #9 no puede sobrescribirlo | **Elegida** |
| B. Fusionar PR #9 y confiar en su contenido | Depende de que PR #9 no reintroduzca versiones vulnerables y de que el orden de fusión sea correcto | Rechazada: riesgo de regresión |
| C. Conservar `067b973c` y parchear encima | Exigiría reescribir el historial o dejar el SHA auditado sin la remediación | Rechazada: rompe trazabilidad o no remedia |

La rama de bootstrap contiene **solo** los archivos de gobernanza, no el contenido del lote E3-04.
Así, incorporarla a `main` no publica fichas ni cambia el catálogo.

## 3. Contenido exacto de la rama de bootstrap

Archivos añadidos o actualizados (todos idénticos byte a byte a los del commit de remediación R4):

```text
.github/workflows/governance.yml
.github/workflows/governance-review-signal.yml
.github/workflows/release-gate.yml
scripts/lib/governance-policy.mjs
scripts/lib/governance-policy.d.mts
scripts/lib/github-evidence.mjs
scripts/lib/github-evidence.d.mts
scripts/lib/governance-status.mjs
scripts/lib/governance-status.d.mts
scripts/lib/governance-evaluation.mjs
scripts/lib/governance-evaluation.d.mts
scripts/check-governance.mjs
scripts/publish-governance-status.mjs
scripts/check-release-authorization.mjs
scripts/governance-policy.json
scripts/governance-exceptions.json
tests/unit/governance-policy.test.ts
tests/unit/governance-status.test.ts
tests/unit/governance-evaluation.test.ts
docs/atds/GOV-01-RATIFICACION.md
docs/atds/GOV-01-ENFORCEMENT.md
docs/atds/PROTECCION-MAIN-PROPUESTA.md
docs/audits/GOV-01-HISTORICAL-MATRIX.md
package.json  (solo añade governance:check, governance:status, release:check, release:gate)
```

No incluye fichas del catálogo, `dist/`, datos del lote ni cambios de contenido editorial.

## 4. Simulación de fusión (local)

Procedimiento ejecutado:

1. Partir de `main` (`1f22491d`) en un worktree temporal.
2. Fusionar `gov-01/bootstrap-seed` (simula incorporar el bootstrap a `main`).
3. Fusionar la rama de PR #9 con la remediación R4 (simula fusionar PR #9 después).
4. Comprobar que cada archivo de gobernanza del resultado coincide byte a byte con el commit de
   remediación R4 y que no reaparece ninguna versión anterior.

**Resultado:** fusión limpia; los 12 archivos de gobernanza críticos coinciden con el commit R4. La
simulación puso de manifiesto que, si PR #9 conservara las versiones anteriores de la documentación,
la fusión produciría conflictos add/add; por eso la remediación documental también se incorpora a
PR #9 antes de cualquier fusión.

> Una simulación local **no** es una prueba de branch protection ni de required check. Demuestra
> únicamente que el contenido del bootstrap no regresa al fusionar.

## 5. Procedimiento de incorporación (humano, no ejecutado)

1. Revisar el commit de bootstrap y confirmar que solo contiene archivos de gobernanza.
2. Crear un PR desde `gov-01/bootstrap-seed` hacia `main` (o aplicar el commit con revisión humana).
3. Obtener revisión humana real y fusionar el bootstrap **antes** que PR #9.
4. Crear la política de eventos para `pull_request_target` o adoptar la GitHub App (opción B).
5. Crear `GOVERNANCE_READ_TOKEN` (solo lectura) y, si se usa, `GOVERNANCE_STATUS_TOKEN`.
6. Activar la protección de `main` exigiendo el commit status `gov-01/governance`.
7. Verificar el status sobre un PR de prueba y registrar la evidencia.
8. Solo entonces evaluar la fusión de PR #9 con su ratificación y revisión independiente.

## 6. Estado y límites

- Bootstrap: **preparado, no incorporado**.
- `main`: **sin cambios**; sigue en `1f22491d`, sin protección.
- SHA auditado `067b973c`: **conservado en el historial** como línea base; la remediación usa commits
  nuevos y normales.
- No se declara `READY_FOR_MERGE` ni `RELEASE_AUTHORIZED`.
