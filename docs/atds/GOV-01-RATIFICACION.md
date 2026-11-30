# GOV-01 — Procedimiento de ratificación y caducidad

**Excepción:** `GOV-01` — referencia documental de procedencia a la distribución externa que
empaqueta MetaCoretex.
**Estado actual:** `BLOCKED_PENDING_OWNER` (sin ratificación humana).
**Vencimiento:** `2027-06-30` (no se renueva automáticamente).
**Control:** `scripts/lib/governance-policy.mjs` + `scripts/check-governance.mjs`
(`npm run governance:check`).

> Este documento no aprueba nada. Describe cómo el propietario autorizado puede emitir una
> decisión auténtica y cómo se verifica. Un agente no puede ratificar su propia excepción.

## 1. Autoridad

- **Aprobador:** el propietario del repositorio, `Cucholambr3ta` (admin y único colaborador
  verificado en GitHub). Si delega, debe designar explícitamente a otro login en el PR.
- **Revisor independiente:** una persona distinta del autor del PR y del aprobador. No se
  admiten cuentas artificiales, bots ni suplantaciones.
- **Limitación de GitHub:** el autor de un PR no puede emitir una revisión `APPROVE` sobre su
  propio PR. Por eso la ratificación del propietario se registra como **comentario explícito** y
  la aprobación formal la aporta el **revisor independiente**.

## 2. Requisitos para que el control autorice

El control `npm run governance:check` solo devuelve `ALLOWED` si se cumplen **todos**:

1. Existe una ratificación con `decision: APPROVED`.
2. El `approver` está entre los aprobadores autorizados (propietario del repo).
3. El `sha` de la ratificación coincide **exactamente** con el SHA evaluado.
4. La fecha de ratificación es válida y no futura.
5. La evidencia es una URL de GitHub del PR (comentario o revisión).
6. Existe una revisión independiente `APPROVED`, de un revisor distinto del autor y del
   aprobador, sobre el **mismo SHA**.
7. La fecha de evaluación no supera `2027-06-30`.

Cualquier registro incompleto, malformado, vencido o no ratificado devuelve `BLOCKED`.
El campo `estado` del JSON y cualquier archivo local **no** autorizan por sí mismos.

## 3. Instrucciones exactas para el propietario

### Paso 1 — Revisar el expediente

Leer `reports/etapas/ETAPA-03-LOTE-04-INFORME.md` §11 y §12, y el manifiesto del lote
(`gobernanza`). Confirmar alcance, exclusiones, motivo, riesgo residual y vencimiento.

### Paso 2 — Publicar la decisión como comentario en el PR

En <https://github.com/Cucholambr3ta/evol-tool-atlas/pull/9>, comentar **con tu cuenta** el
texto de la plantilla, sustituyendo `<SHA>` por el SHA final del PR (el que muestra la cabecera
del PR). No publiques este comentario mediante credenciales automatizadas: debe ser una
intervención humana auténtica.

```
GOV-01 — DECISIÓN DEL PROPIETARIO

Decisión: APROBAR
SHA ratificado: <SHA>
Alcance: referencia documental a la distribución externa que empaqueta MetaCoretex,
  limitada a las rutas, herramienta, campos, tipo "distribucion", URL canónicas y
  correspondencia fuente↔proyección descritas en el expediente (§11).
Exclusiones: aceptadas tal cual.
Vencimiento: 2027-06-30, sin renovación automática.
Condiciones: revisión si cambia URL canónica, herramienta/categoría, esquema de
  metadata.json o generador; reejecutar pruebas y verify:catalog.
Riesgo residual: aceptado con las mitigaciones documentadas.
```

Para rechazar o pedir cambios, usar `Decisión: RECHAZAR` o `Decisión: SOLICITAR CAMBIOS` y
detallar el motivo. En esos casos el estado pasa a `REJECTED` o `CHANGES_REQUESTED` y no se
fusiona.

### Paso 3 — Invitar y obtener la revisión independiente

1. Invitar a un colaborador real (Settings → Collaborators) o a un revisor externo con acceso.
2. Pedirle que revise el PR y emita una revisión **Approve** sobre el SHA ratificado.
3. Verificar que la revisión figura como `APPROVED` y que su `commit_id` es el SHA final.

Sin revisor independiente, el control devuelve `MISSING_INDEPENDENT_REVIEW` y el PR no puede
declararse listo para fusión.

### Paso 4 — Verificar con el control determinista

```bash
# Lectura de la evidencia real desde GitHub (requiere gh autenticado)
node scripts/check-governance.mjs --github

# O con una fecha concreta para auditar caducidad
node scripts/check-governance.mjs --github --date=2027-07-01
```

Resultado esperado tras la ratificación válida: `ALLOWED: RATIFIED_AND_VALID` (exit 0).
Antes de la ratificación: `BLOCKED: NOT_RATIFIED` (exit 1). Después del vencimiento:
`BLOCKED: EXCEPTION_EXPIRED` (exit 1).

### Paso 5 — Registrar la ratificación (solo tras verificar `ALLOWED`)

Con autorización del propietario, actualizar el informe y el manifiesto para reflejar
`RATIFIED`, **preservando el historial `BLOCKED`**, e incluir: aprobador, fecha, SHA ratificado,
URL de evidencia, revisor independiente y vencimiento. No borrar el estado anterior.

### Paso 6 — Protección de rama y fusión

Antes de fusionar, el propietario debe decidir sobre la propuesta de protección de `main`
(§4). La fusión es una acción separada y requiere todos los checks y revisiones.

## 4. Propuesta de protección de rama (no activada)

Configuración proporcional propuesta para `main`:

- Pull request obligatorio antes de fusionar.
- Check requerido: `Validate, Test & Build PWA`.
- Al menos una revisión `APPROVE` de un revisor distinto del autor.
- Bloquear force-push y borrado de la rama.
- No permitir bypass salvo al propietario, de forma explícita y auditada.

**Impacto:** al no existir hoy protección (la API devuelve `404 Branch not protected`), activar
estas reglas impedirá fusiones directas y exigirá un revisor. Es un cambio de gobernanza que
debe aprobar el propietario; no se activa en este trabajo.

## 5. Caducidad

- Vigente hasta el **30 de junio de 2027** (inclusive).
- El control rechaza cualquier evaluación posterior a esa fecha.
- No hay renovación automática. Cualquier uso posterior requiere nueva ratificación explícita o
  la retirada de la excepción y el retorno a fallo cerrado total.
- Revisión obligatoria si cambia la URL canónica, la herramienta/categoría, el esquema de
  `metadata.json` o el generador de fragmentos.
