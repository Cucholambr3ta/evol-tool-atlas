# Miri · Evol Tool Atlas

**ID de catálogo:** `AT-SEC-010`  
**Categoría:** Pruebas y auditoría técnica · Comportamiento indefinido  
**Versión de referencia verificada:** `nightly` (commit `rust-lang/miri` `0b704928bf09` del `2026-12-06` · `MIT OR Apache-2.0`)  
**Verificación documental:** `2026-12-07` · **Estado:** fuente oficial verificada; sin ejecución en este host (`BLOCKED` histórico conservado).

`Miri` es el intérprete oficial de Representación Intermedia (MIR) para Rust. Ejecuta suites de pruebas y binarios paso a paso bajo instrumentación de punteros y memoria para detectar comportamiento indefinido (*Undefined Behavior*, UB): desreferencias fuera de límites, *use-after-free*, lectura de bytes sin inicializar, desalineación, fugas de memoria, carreras de datos y violaciones de aliasing (Stacked Borrows por defecto y Tree Borrows experimental con `-Zmiri-tree-borrows`).

No sustituye a verificadores exhaustivos de concurrencia como `loom` ni constituye un *sandbox* de seguridad para ejecutar código no confiable (tanto las macros procedimentales y `build.rs` se compilan nativamente como su aislamiento busca determinismo, no defensa frente a exploits). Su aprobación requiere fijar la fecha de toolchain `nightly` y documentar los parámetros `MIRIFLAGS` empleados.

## Recursos de la ficha

- [Guía técnica y operativa](GUIA.md) — instalación vía `rustup +nightly`, flags `MIRIFLAGS` verificados, interpretación cruzada `--target`, integración `nextest`, errores frecuentes y límites frente a FFI/red.
- [Skill para agentes](SKILL.md) — procedimiento acotado de análisis `unsafe`, aislamiento de `build.rs`, uso de múltiples semillas y condiciones de parada.
- [Casos de uso documentados](casos-uso.json) — escenarios propuestos marcados como `propuesto_no_ejecutado`.
- [Metadatos estructurados](metadata.json) y [registro histórico de evidencias](evidencias.json).

> EVOL Tool Atlas no instala toolchains `nightly` ni compila ni interpreta código Rust durante la compilación del catálogo.
