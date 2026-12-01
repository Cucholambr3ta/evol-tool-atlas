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
| Checks requeridos | `Validate, Test & Build PWA` y `Evaluate GOV-01 from live GitHub evidence` | Gate técnico y gate de gobernanza |
| Force-push | Bloqueado | Preserva trazabilidad del SHA |
| Borrado de rama | Bloqueado | Preserva historial de `main` |
| Aplicar a administradores | Sí, si la configuración lo permite | Evita bypass implícito |
| Bypass | Ninguno por defecto | Cualquier excepción debe ser explícita, mínima y auditada |
| CODEOWNERS | Solo si existe un propietario elegible distinto del autor | Hoy no existe; no se crea un revisor ficticio |

## 2. Checks requeridos

1. **Técnico:** job `Validate, Test & Build PWA` de `.github/workflows/ci.yml`. Debe ejecutarse
   sobre el SHA del PR e incluir typecheck, lint, tests unitarios, ATDS, build, verificación de
   catálogo, release artifact y E2E.
2. **Gobernanza:** job `Evaluate GOV-01 from live GitHub evidence` de
   `.github/workflows/governance.yml`. Se ejecuta desde la base confiable con
   `pull_request_target`/`pull_request_review`; para PR distintos de #9 devuelve
   `NOT_APPLICABLE` y no bloquea innecesariamente.

El check de gobernanza **no** debe formar parte de `npm run check` ni de las pruebas unitarias:
la ausencia de ratificación es un estado de gobernanza, no un fallo técnico.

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
/scripts/check-governance.mjs             @<revisor-elegible>
/scripts/governance-policy.json           @<revisor-elegible>
/scripts/governance-exceptions.json       @<revisor-elegible>
/.github/workflows/governance.yml         @<revisor-elegible>
/.github/workflows/release-gate.yml       @<revisor-elegible>
/docs/atds/GOV-01-RATIFICACION.md         @<revisor-elegible>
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

1. Incorporar `main` el workflow `governance.yml`, la política y el verificador (bootstrap).
2. Confirmar que el check de gobernanza aparece en un PR de prueba y que devuelve
   `NOT_APPLICABLE` para PR distintos de #9.
3. Incorporar un revisor real con permiso `write`/`admin`.
4. Activar las reglas de §1.
5. Verificar que un push directo y un force-push son rechazados.
6. Verificar que PR #9 sigue bloqueado hasta la ratificación y la revisión independiente.

## 7. Lo que esta propuesta no hace

- No activa protección de rama.
- No crea rulesets.
- No crea `CODEOWNERS`.
- No invita colaboradores.
- No modifica credenciales.
- No ratifica GOV-01.
- No fusiona PR #9.
- No publica ni despliega.
