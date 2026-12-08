# Gitleaks · Evol Tool Atlas

**ID de catálogo:** `AT-SEC-009`  
**Categoría:** Pruebas y auditoría técnica · Secretos  
**Versión de referencia verificada:** `8.30.1` (`MIT`)  
**Verificación documental:** `2026-12-07` · **Estado:** fuente y código Go v8.30.1 verificados; sin ejecución en el Atlas (evidencia histórica mínima conservada). Sin `--redact`, los informes incluyen el secreto literal: el flag por defecto es `0`.

`Gitleaks` es un escáner estático de secretos escrito en Go para detectar credenciales, claves privadas, tokens API y patrones de alta entropía en historiales Git (`gitleaks git`), directorios o archivos planos (`gitleaks dir`) y flujos de entrada estándar (`gitleaks stdin`).

En el código fuente verificado de `v8.30.1` los subcomandos actuales `git`, `dir` y `stdin` reemplazan oficialmente a las órdenes heredadas `detect` y `protect` (que permanecen ocultas y en desuso). Su uso eficaz exige restringir acceso a los reportes generados, activar `--redact` al compartir hallazgos y ejecutar rotación inmediata de cualquier credencial real expuesta en árbol o historial.

## Recursos de la ficha

- [Guía técnica y operativa](GUIA.md) — compatibilidad, instalación fijada a `v8.30.1`, equivalencia oficial entre comandos vigentes y obsoletos, flags de redacción/exportación y límites conocidos.
- [Skill para agentes](SKILL.md) — flujo de revisión sobre corpus sintéticos o copias autorizadas, redacción obligatoria y condiciones de parada ante credenciales reales.
- [Casos de uso documentados](casos-uso.json) — escenarios propuestos marcados como `propuesto_no_ejecutado`.
- [Metadatos estructurados](metadata.json) y [registro histórico de evidencias](evidencias.json).

> EVOL Tool Atlas no descarga, instala ni ejecuta Gitleaks ni almacena secretos reales en repositorios o informes.
