# cargo-fuzz · Evol Tool Atlas

**ID de catálogo:** `AT-SEC-003`  
**Categoría:** Pruebas y auditoría técnica · Fuzzing  
**Versión de referencia verificada:** `0.13.2` (`MIT OR Apache-2.0`)  
**Verificación documental:** `2026-12-07` · **Estado:** fuente y release verificadas; instalación local no verificada en este host.

`cargo-fuzz` es un subcomando oficial del ecosistema `rust-fuzz` que automatiza la generación, compilación instrumentada con sanitizers LLVM (por defecto `AddressSanitizer`) y ejecución de arneses de fuzzing basados en `libFuzzer` sobre proyectos Rust. Se emplea para descubrir `panics`, desbordamientos aritméticos y fallos de seguridad de memoria en parsers, decodificadores y fronteras de entrada no confiable.

No constituye un auditor estático automático por sí mismo ni certifica la corrección formal de un componente: solo explora las rutas alcanzadas por cada objetivo `fuzz_target!` dentro del presupuesto de tiempo y corpus asignado. Además, la compilación de objetivos ejecuta scripts `build.rs` del crate evaluado, por lo que requiere entorno aislado cuando se evalúe código de terceros.

## Recursos de la ficha

- [Guía técnica y operativa](GUIA.md) — compatibilidad, instalación fijada por versión, subcomandos verificados en código fuente, configuración de sanitizers y límites conocidos.
- [Skill para agentes](SKILL.md) — procedimiento acotado, entradas mínimas, guardrails y criterios de evidencia sin ejecución automática.
- [Casos de uso documentados](casos-uso.json) — escenarios propuestos marcados como `propuesto_no_ejecutado`.
- [Metadatos estructurados](metadata.json) y [registro histórico de evidencias](evidencias.json).

> EVOL Tool Atlas no descarga, instala ni ejecuta software catalogado. Los comandos incluidos proceden de fuentes oficiales verificadas y deben ejecutarse únicamente en entornos aislados y autorizados.
