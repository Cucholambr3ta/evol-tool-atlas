# Miri · Evol Tool Atlas

**ID de catálogo:** `AT-SEC-010`  
**Categoría:** Pruebas y auditoría técnica · Comportamiento indefinido  
**Versión de referencia verificada:** Rust `nightly-2026-12-06` (`rustc 1.102.0-nightly (522d96a57 2026-12-05)` · `[pkg.miri-preview]` en `rust-lang/rust` `522d96a5707c`; CLI/`README.md` coincidentes con `rust-lang/miri` `0b704928bf09` · `MIT OR Apache-2.0`)  
**Verificación documental:** `2026-12-08` · **Estado:** fuente, manifiesto de distribución `channel-rust-nightly.toml` y subcomandos CLI (`cargo-miri/src/phases.rs`, `README.md`) verificados; sin instalación ni ejecución en este host (`BLOCKED` histórico conservado).

`Miri` es el intérprete oficial de Representación Intermedia (MIR) para Rust. Ejecuta suites de pruebas y binarios paso a paso bajo instrumentación de punteros y memoria para detectar comportamiento indefinido (*Undefined Behavior*, UB): desreferencias fuera de límites, *use-after-free*, lectura de bytes sin inicializar, desalineación, fugas de memoria, carreras de datos y violaciones de aliasing (Stacked Borrows por defecto y Tree Borrows experimental con `-Zmiri-tree-borrows`).

No sustituye a verificadores exhaustivos de concurrencia como `loom` ni constituye un *sandbox* de seguridad para ejecutar código no confiable (`build.rs` y las macros procedimentales se compilan nativamente antes de interpretar). Exige aislamiento efectivo (contenedor/VM efímero no-root sin red ni credenciales), autorizaciones independientes para instalación/caché/ejecución (manteniendo estado `BLOCKED` cuando falte el componente `miri`), valores sintéticos mediante `-Zmiri-env-set` / `-Zmiri-env-forward` sin secretos, redacción de informes y separación estricta entre diagnóstico UB, error técnico y pruebas no ejecutadas (`#[cfg_attr(miri, ignore)]`) o con carga reducida (`#[cfg(miri)]`).

## Recursos de la ficha

- [Guía técnica y operativa](GUIA.md) — trazabilidad `nightly-2026-12-06` vs `rust-lang/miri`, requisitos de aislamiento efectivo, autorizaciones independientes, `-Zmiri-report-progress` vs `#[cfg(miri)]` vs `#[cfg_attr(miri, ignore)]`, ejemplo sintético `unsafe`, errores frecuentes y flags *unsound*.
- [Skill para agentes](SKILL.md) — procedimiento documental de decisión (`test`, `nextest`, `env-set`/`env-forward`, `tree-borrows`, `--target`), bloqueo `BLOCKED`, sanitización de secretos y separación en tres estados.
- [Casos de uso documentados](casos-uso.json) — cuatro escenarios coherentes con `nightly-2026-12-06` marcados como `propuesto_no_ejecutado`.
- [Metadatos estructurados](metadata.json) y [registro histórico de evidencias](evidencias.json).

> EVOL Tool Atlas no instala toolchains `nightly` ni compila ni interpreta código Rust durante la compilación del catálogo.
