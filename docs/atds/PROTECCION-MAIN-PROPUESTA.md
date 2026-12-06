# Propuesta de protección de `main` (no activada)

**Estado:** propuesta operativa. No se ha activado ninguna regla, ruleset ni bypass.
**Rama:** `main`.
**Verificado en GitHub:** `main` no está protegida (`protected: false`), no hay rulesets, no hay
`CODEOWNERS`, y el único colaborador es `Cucholambr3ta` con permiso `admin`.
**Decisión:** reservada al propietario. Este documento no la ejecuta.

## 1. Reglas propuestas

| Control | Valor propuesto | Motivo |
|---|---|---|
| Pull request obligatorio | Sí, para todo cambio | Impide pushes directos y exige revisión |
| Revisiones requeridas | 1 `APPROVE` | Revisión humana real |
| Revisor distinto del autor | Sí | GitHub ya impide autoaprobar; la regla lo hace explícito |
| Descartar aprobaciones obsoletas | Sí, al nuevo commit | Una aprobación no cubre código posterior |
| Resolución de conversaciones | Obligatoria | Evita fusionar con objeciones abiertas |
| Checks requeridos | `Validate, Test & Build PWA` y el commit status `gov-01/governance` | Gate técnico y gate de gobernanza |
| Origen del check de gobernanza | Restringido a la app de GitHub Actions (o a la GitHub App dedicada si se adopta la opción B) | Evita que un token ajeno publique un `success` falso |
| Force-push | Bloqueado | Preserva trazabilidad del SHA |
| Borrado de rama | Bloqueado | Preserva historial de `main` |
| Aplicar a administradores | Sí, si la configuración lo permite | Evita bypass implícito |
| Bypass | Ninguno por defecto | Cualquier excepción debe ser explícita, mínima y auditada |
| CODEOWNERS | Solo si existe un propietario elegible distinto del autor | Hoy no existe; no se crea un revisor ficticio |

## 2. Checks requeridos

1. **Técnico:** job `Validate, Test & Build PWA` de `.github/workflows/ci.yml`. Debe ejecutarse
   sobre el SHA del PR e incluir typecheck, lint, tests unitarios, ATDS, build, verificación de
   catálogo, release artifact y E2E.
2. **Gobernanza:** **commit status** con contexto exacto `gov-01/governance`, publicado por
   `.github/workflows/governance.yml` sobre el HEAD del PR y el test merge commit. No se debe exigir
   el nombre del job `Evaluate GOV-01 from live GitHub evidence`: los jobs de `pull_request_target`
   se asocian a la base y los check runs creados con `GITHUB_TOKEN` pueden quedar en `Expected`.
   Para PR distintos de #9 el publicador emite `success` con «GOV-01 no aplica» y no bloquea
   innecesariamente.
3. **Origen (R5-05):** la protección debe restringir el origen del status a la app de GitHub
   Actions (`integration_id` 15368) o a la GitHub App dedicada si se adopta la opción B. En un
   ruleset, el required check debe declarar ese `integration_id`; en branch protection clásica, si
   la interfaz no permite restringir el origen, se documenta como limitación y se usa la App
   dedicada para el control fuerte. `npm run governance:origin` audita en solo lectura si el
   contexto es required y si el origen coincide; devuelve bloqueo si no hay protección o si el
   `integration_id` falta o no coincide.

El check de gobernanza **no** debe formar parte de `npm run check` ni de las pruebas unitarias:
la ausencia de ratificación es un estado de gobernanza, no un fallo técnico.

**Dependencia del 2 de diciembre de 2026:** `pull_request_target` está bloqueado por defecto en
repositorios públicos sin una política de eventos. Antes de exigir el status, el propietario debe
crear la política que permita `governance.yml` o adoptar la GitHub App (opción B). Mientras no
exista, el workflow no se declara operativo y el required check no se activa.

## 3. Dependencia de revisión humana

El repositorio tiene hoy un único colaborador administrativo (`Cucholambr3ta`). Si se activa
“1 aprobación” sin incorporar un revisor real distinto del autor, **ningún PR podrá fusionarse**.
Antes de activar la regla, el propietario debe:

1. Invitar a una persona real con permiso `write` o `admin`, distinta del autor y del aprobador.
2. Verificar su permiso con la API de GitHub.
3. Obtener una revisión `APPROVE` real sobre el SHA del PR.

No se debe crear una cuenta adicional controlada por el mismo agente para simular independencia.
Eso no satisface el control y agrava H-04.

## 4. CODEOWNERS (no creado)

No se crea `CODEOWNERS` porque no existe un propietario elegible distinto del autor. Cuando exista,
la propuesta mínima es:

```text
# Solo tras incorporar un revisor real distinto del autor.
/scripts/lib/governance-policy.mjs        @<revisor-elegible>
/scripts/lib/github-evidence.mjs          @<revisor-elegible>
/scripts/lib/governance-evaluation.mjs    @<revisor-elegible>
/scripts/lib/governance-status.mjs        @<revisor-elegible>
/scripts/check-governance.mjs             @<revisor-elegible>
/scripts/check-release-authorization.mjs  @<revisor-elegible>
/scripts/publish-governance-status.mjs    @<revisor-elegible>
/scripts/governance-policy.json           @<revisor-elegible>
/scripts/governance-exceptions.json       @<revisor-elegible>
/.github/workflows/governance.yml         @<revisor-elegible>
/.github/workflows/governance-review-signal.yml @<revisor-elegible>
/.github/workflows/release-gate.yml       @<revisor-elegible>
/docs/atds/GOV-01-RATIFICACION.md         @<revisor-elegible>
/docs/atds/GOV-01-ENFORCEMENT.md          @<revisor-elegible>
/docs/audits/GOV-01-HISTORICAL-MATRIX.md  @<revisor-elegible>
```

Mientras no exista ese revisor, la revisión independiente sigue siendo un requisito del gate de
gobernanza, no una regla de `CODEOWNERS` ficticia.

## 5. Bypass y emergencias

- No se propone ningún bypass permanente, ni siquiera para el propietario.
- Si en el futuro se autoriza un bypass de emergencia, debe ser: explícito, limitado a una
  operación, con motivo registrado, con revisión posterior y con auditoría del evento. No debe
  usarse para evitar la ratificación de GOV-01.
- El bypass administrativo no sustituye la decisión humana ni la revisión independiente.

## 6. Orden de activación (cuando el propietario lo decida)

1. Incorporar a `main` el bootstrap de gobernanza (`docs/atds/GOV-01-BOOTSTRAP.md`).
2. Crear la política de eventos que permita `pull_request_target` para `governance.yml`, o instalar
   la GitHub App de la opción B.
3. Crear `GOVERNANCE_READ_TOKEN` (fine-grained, solo lectura) como secreto del repositorio. Si se
   usa una GitHub App dedicada, crear también `GOVERNANCE_STATUS_TOKEN`; mientras se use
   `GITHUB_TOKEN`, el workflow declara `GOVERNANCE_ALLOW_ACTIONS_IDENTITY=true` y la protección debe
   restringir el required check a la app `github-actions` (`integration_id` 15368).
4. Confirmar que el commit status `gov-01/governance` aparece sobre el HEAD de un PR de prueba y
   que un cambio de HEAD lo invalida; para PR distintos de #9 debe ser `success` con «no aplica».
   Ejecutar `npm run governance:origin` y comprobar que no devuelve `STATUS_NOT_REQUIRED`,
   `REQUIRED_STATUS_UNATTRIBUTED` ni `REQUIRED_STATUS_WRONG_APP`.
5. Incorporar un revisor real con permiso `write`/`admin`.
6. Activar las reglas de §1, exigiendo el status `gov-01/governance` y el check técnico.
7. Verificar que un push directo y un force-push son rechazados.
8. Verificar que PR #9 sigue bloqueado hasta la ratificación y la revisión independiente.
9. Verificar que una autorización válida desbloquea la fusión sin ejecutar código del PR.
10. Registrar la evidencia y no borrar los estados anteriores.

## 7. Lo que esta propuesta no hace

- No activa protección de rama.
- No crea rulesets.
- No crea `CODEOWNERS`.
- No invita colaboradores.
- No modifica credenciales.
- No ratifica GOV-01.
- No fusiona PR #9.
- No publica ni despliega.
