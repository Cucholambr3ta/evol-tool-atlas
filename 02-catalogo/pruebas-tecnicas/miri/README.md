# Miri · Evol Tool Atlas

**ID de catálogo:** `AT-SEC-010`  
**Categoría:** Pruebas y auditoría técnica · Comportamiento indefinido  
**Versión de referencia verificada:** `nightly-2026-12-06` (commit `rust-lang/miri` `0b704928bf099580349dffceae7866a4b18c9bd3` · `MIT OR Apache-2.0`)  
**Verificación documental:** `2026-12-08` · **Estado:** fuente y subcomandos CLI (`cargo-miri/src/phases.rs`, `README.md`) verificados; sin ejecución en este host (`BLOCKED` histórico conservado).

`Miri` es el intérprete oficial de Representación Intermedia (MIR) para Rust. Ejecuta suites de pruebas y binarios paso a paso bajo instrumentación de punteros y memoria para detectar comportamiento indefinido (*Undefined Behavior*, UB): desreferencias fuera de límites, *use-after-free*, lectura de bytes sin inicializar, desalineación, fugas de memoria, carreras de datos y violaciones de aliasing (Stacked Borrows por defecto y Tree Borrows experimental con `-Zmiri-tree-borrows`).

No sustituye a verificadores exhaustivos de concurrencia como `loom` ni constituye un *sandbox* de seguridad para ejecutar código no confiable (tanto las macros procedimentales y `build.rs` se compilan nativamente como su aislamiento busca determinismo, no defensa frente a exploits). Su reproducibilidad exige fijar la fecha de toolchain `nightly-2026-12-06`, reenviar variables de entorno selectivamente mediante `-Zmiri-env-forward` / `-Zmiri-env-set` sin abrir el host y documentar los parámetros `MIRIFLAGS` empleados.

## Recursos de la ficha

- [Guía técnica y operativa](GUIA.md) — instalación unificada con `nightly-2026-12-06`, subcomandos `phases.rs`, tabla completa de `MIRIFLAGS`, ejemplo sintético `unsafe` y salida UB ilustrativa, `cfg(miri)`, errores frecuentes y flags *unsound*.
- [Skill para agentes](SKILL.md) — procedimiento documental de decisión (`test`, `nextest`, `env-forward`, `tree-borrows`, `--target`), recuperación de fallos, límites estrictos y condiciones de parada.
- [Casos de uso documentados](casos-uso.json) — cuatro escenarios coherentes con `nightly-2026-12-06` marcados como `propuesto_no_ejecutado`.
- [Metadatos estructurados](metadata.json) y [registro histórico de evidencias](evidencias.json).

> EVOL Tool Atlas no instala toolchains `nightly` ni compila ni interpreta código Rust durante la compilación del catálogo.
