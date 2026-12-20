# MCP Inspector · Evol Tool Atlas

**ID de catálogo:** `AT-SEC-004`  
**Categoría:** Pruebas y auditoría técnica · MCP  
**Versión de referencia verificada:** `2.18.0` (línea v2; transición `MIT` a `Apache-2.0`)  
**Última versión anunciada, sin verificar:** `2.20.0` (npm `latest`, `2026-12-18`) y `1.0.9` en la línea v1 (`2026-12-11`), consultadas el `2026-12-20`.  
**Verificación documental:** `2026-12-07` · **Estado:** fuente y release verificadas; sin ejecución en este host (`BLOCKED` histórico conservado).

`MCP Inspector` es la herramienta oficial de inspección y prueba determinista del proyecto Model Context Protocol. En su arquitectura v2 (`2.18.0`) agrupa en un único paquete npm una interfaz web interactiva (servidor backend Hono + frontend React en puerto `6274`, junto a un sandbox de MCP Apps en `6275` y un origen dedicado `6278` cuando una App declara `_meta.ui.domain`), un modo consola interactiva (`--tui`) y un cliente automatizable por línea de comandos (`--cli`) sobre transportes `stdio`, Streamable HTTP (`http`) y `sse`.

Sirve para auditar capacidades negociadas (`initialize`), listar y validar esquemas de herramientas, recursos y prompts antes de conectar un servidor MCP a clientes o agentes de IA. No es un escáner de vulnerabilidades de código ni un sandbox de seguridad para servidores no confiables: conectar el Inspector a un servidor malicioso o invocar herramientas destructivas mediante `tools/call` produce efectos reales en el servidor conectado.

## Recursos de la ficha

- [Guía técnica y de interfaz](GUIA.md) — arquitectura v2 verificada, requisitos exactos de Node.js, flujo en interfaz web / `--tui` / `--cli`, transportes, `ALLOWED_ORIGINS` y resguardo de secretos.
- [Skill para agentes](SKILL.md) — procedimiento acotado de inspección contractual, guardrails de red/tokens y criterios de parada.
- [Casos de uso documentados](casos-uso.json) — escenarios propuestos marcados como `propuesto_no_ejecutado`.
- [Metadatos estructurados](metadata.json) y [registro histórico de evidencias](evidencias.json).

> EVOL Tool Atlas no descarga, instala ni ejecuta MCP Inspector ni levanta oyentes en puertos locales durante la compilación del catálogo.
