---
name: atlas-gitleaks
description: Procedimiento documental específico para planificar escaneos de secretos con Gitleaks v8.30.1 (AT-SEC-009) mediante comandos vigentes (git, dir, stdin), redacción obligatoria (--redact) y manejo exclusivo de datos sintéticos o copias autorizadas.
---

# Gitleaks — skill documental de detección de secretos (AT-SEC-009)

## Cuándo usar

- Cuando un agente o ingeniero necesite diseñar, revisar o auditar controles de detección de secretos con `gitleaks` (`v8.30.1`) sobre repositorios Git (`git`), directorios/artefactos (`dir`) o flujos de texto (`stdin`).
- Cuando se requiera actualizar pipelines heredados de `detect`/`protect` (ocultos y obsoletos en `v8.30.1`) a la interfaz actual `gitleaks git`, `gitleaks dir` y `gitleaks stdin` con redacción segura de informes.
- **Cuándo NO utilizarla:** prohibido usarla para escanear repositorios ajenos no autorizados, para almacenar o inspeccionar secretos reales en logs/reportes en claro sin `--redact`, o como sustituto de rotación de credenciales tras una exposición confirmada.

## Entradas mínimas

- Identificación escrita del repositorio o directorio autorizado (preferiblemente corpus sintético en pruebas), confirmando ausencia de envío hacia servicios externos.
- Versión fijada (`8.30.1`) con checksum SHA-256 del binario o etiqueta Go verificada y cliente `git` disponible si se ejecuta `gitleaks git`.
- Archivo de configuración TOML revisado (`--config`, `.gitleaks.toml` o reglas por defecto) junto con política obligatoria `--redact=100` y ubicación privada de reportes.

## Procedimiento

1. Confirmar autorización escrita sobre el repositorio o directorio objetivo y verificar previamente versión exacta mediante `gitleaks version`, asegurando el uso de ejemplos sintéticos al validar reglas.
2. Seleccionar el subcomando vigente en `v8.30.1` evitando órdenes obsoletas (`detect`/`protect` están ocultos en `cmd/`): `gitleaks git` para historial completo, `gitleaks git --pre-commit --staged` para diffs en staging, `gitleaks dir` para archivos planos o `gitleaks stdin` para flujos.
3. Configurar redacción obligatoria y salida estructurada en ubicación privada: `--redact=100 --report-format json --report-path <ruta-privada> --no-banner` (o formato `sarif`), verificando si procede definir `--max-archive-depth` y `--timeout`.
4. Ejecutar el análisis en entorno aislado evaluando el código de retorno (`--exit-code`, por defecto `1` si hay hallazgos) y sin imprimir secretos reales en stdout ni logs de CI.
5. Triar manualmente cada hallazgo separando falsos positivos de exposiciones reales; ante falsos positivos repetitivos documentados usar `.gitleaksignore` por huella o `--baseline-path` con revisión justificada, nunca allowlists globales ciegas.
6. En caso de detectar una credencial real en repositorio autorizado, notificar de inmediato para rotar y revocar en origen antes de limpiar historial Git, y archivar únicamente métricas redactadas y SHA-256 del informe cifrado o privado.

## Salidas esperadas

- Informe estructurado (`json` o `sarif`) generado con `--redact=100`, código de retorno registrado, listado de reglas activadas y resumen de triaje libre de secretos literales.
- **Interpretación de resultados:** un hallazgo acredita coincidencia con regla regex o entropía (no prueba validez activa de la clave); un resultado limpio garantiza cobertura limitada a las reglas TOML y parámetros de decodificación/archivos aplicados en esa ejecución.

## Errores y limitaciones conocidas

- Ejecutar `gitleaks detect` o `gitleaks protect` depende de alias ocultos (`Hidden: true`) en `v8.30.1` sujetos a futura retirada.
- Por defecto `--max-archive-depth` es `0`, por lo que archivos comprimidos anidados no se analizan salvo activación explícita.
- Las pruebas documentales anteriores (`EV-AT-SEC-009-01`) solo cubren ~55 bytes sin comando conservado; nunca extrapolar esa evidencia a repositorios completos.

## Guardrails obligatorios

- **Esta skill es estrictamente documental y no autoriza descargar ni ejecutar `gitleaks` sobre repositorios desde EVOL Tool Atlas ni su PWA.**
- **Prohibición de exposición de credenciales reales:** prohibido generar informes compartibles sin `--redact=100`, prohibido copiar secretos reales en notas, PRs, commits o registros de evidencia, y prohibido usar valores de credenciales verdaderos en ejemplos de prueba.
- **Integridad de historial y reglas:** prohibido desactivar controles añadiendo allowlists permisivas para silenciar fallos de CI sin aprobación del responsable de seguridad.
- **Condiciones de parada (`BLOCKED`):** detener inmediatamente si falta autorización del repositorio, si no se garantiza custodia privada de salidas o enmascaramiento `--redact`, o si una prueba pretende inspeccionar secretos productivos sin protocolo de rotación listo.

## Evidencia y trazabilidad

- Mantener casos propuestos bajo `estado: "propuesto_no_ejecutado"` (sin observaciones inventadas) y preservar intacta la evidencia histórica `EV-AT-SEC-009-01` en `evidencias.json`.
- Al registrar ejecuciones externas reales bajo `evol-tool-atlas/evidencias/1`, conservar comando literal con `--redact`, versión `8.30.1`, hash SHA-256 de informe redactado y ausencia absoluta de credenciales literales.

## Referencias

- [Repositorio oficial (`gitleaks/gitleaks`)](https://github.com/gitleaks/gitleaks)
- [Publicaciones oficiales (`gitleaks/gitleaks`)](https://github.com/gitleaks/gitleaks/releases)
- [README oficial de Gitleaks](https://github.com/gitleaks/gitleaks#readme)
- [Código fuente CLI (`cmd/root.go` en `v8.30.1`)](https://github.com/gitleaks/gitleaks/blob/v8.30.1/cmd/root.go)
- [Configuración por defecto (`config/gitleaks.toml` en `v8.30.1`)](https://github.com/gitleaks/gitleaks/blob/v8.30.1/config/gitleaks.toml)
