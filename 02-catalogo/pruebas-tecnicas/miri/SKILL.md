---
name: atlas-miri
description: Procedimiento documental específico para verificar código unsafe en Rust con Miri (AT-SEC-010, toolchain nightly) usando MIRIFLAGS de aliasing/provenance, aislamiento en sandbox y límites estrictos ante FFI y aleatoriedad simulada.
---

# Miri — skill documental de detección de UB en Rust (AT-SEC-010)

## Cuándo usar

- Cuando un agente o ingeniero necesite diseñar o documentar pruebas dinámicas sobre código Rust que contiene bloques `unsafe`, punteros crudos o manipulación manual de memoria y concurrencia mediante `Miri` (`cargo +nightly miri test` / `run`).
- Cuando se requiera detectar accesos fuera de límites, *use-after-free*, datos sin inicializar, violaciones de alineación, *data races* o conflictos de *provenance*/aliasing (`Stacked Borrows` y `-Zmiri-tree-borrows`) o verificar comportamiento multi-target con `--target`.
- **Cuándo NO utilizarla:** prohibido emplear Miri como sandbox de seguridad frente a código no confiable, para generar claves/números aleatorios criptográficos (RNG simulado), ni como sustituto único en código con llamadas intensivas a FFI/red o concurrencia lock-free compleja (que requiere además `loom`).

## Entradas mínimas

- Identificación escrita del crate Rust autorizado y confirmación de entorno sandboxed aislado (contenedor/VM sin acceso a secretos, ya que `build.rs` y proc-macros compilan nativamente).
- Toolchain `nightly` fijada explícitamente por fecha (`rustup toolchain install nightly-YYYY-MM-DD`) con componente `miri` instalado y lista de filtros `#[test]` acotados sin sockets ni FFI bloqueante.
- Parámetros previstos de `MIRIFLAGS` (por ejemplo `-Zmiri-strict-provenance`, `-Zmiri-tree-borrows`, `-Zmiri-many-seeds`) y presupuesto de ejecución dada la sobrecarga de interpretación.

## Procedimiento

1. Confirmar autorización escrita, aislamiento del entorno (sin secretos ni credenciales) y comprobar disponibilidad mediante `rustup +nightly component list --installed | grep miri`, `rustc +nightly --version` y `cargo +nightly miri --version`.
2. Revisar previamente `build.rs`, dependencias FFI y licencias del crate evaluado antes de permitir compilación; cuando se requiera aislar pasos en CI, separar `cargo +nightly miri setup` del paso de pruebas.
3. Ejecutar primero los tests unitarios acotados manteniendo el aislamiento por defecto y activando comprobaciones estrictas (`MIRIFLAGS="-Zmiri-strict-provenance -Zmiri-symbolic-alignment-check -Zmiri-backtrace=full" cargo +nightly miri test <filtro>`), sin usar `-Zmiri-disable-isolation` salvo necesidad explícita auditada.
4. En pruebas concurrentes o dependientes de direcciones, ampliar exploración mediante `-Zmiri-many-seeds=0..16` (o paralelización con `cargo +nightly miri nextest run`) y, si procede análisis de aliasing alternativo, registrar por separado resultados con `-Zmiri-tree-borrows`.
5. Inventariar explícitamente qué tests quedaron omitidos o fallaron por operaciones FFI/red no soportadas por el intérprete (`#[cfg_attr(miri, ignore)]`), evitando silenciar problemas desactivando validadores con `-Zmiri-disable-validation`.
6. Documentar fecha exactísima de `nightly`, `rustc --version`, `MIRIFLAGS`, lista de pruebas excluidas y hashes SHA-256 de registros externos manteniendo `BLOCKED` si no se realizó ejecución real verificable.

## Salidas esperadas

- Registro técnico trazable detallando fecha `nightly`, versión del compilador, flags `MIRIFLAGS`/`RUSTFLAGS` (`-Zrandomize-layout`), filtro de pruebas, trazas completas de cualquier UB hallado y alcance real cubierto.
- **Interpretación de resultados:** detectar un UB bajo Miri confirma invariablemente un defecto real (o incompatibilidad temporal documentada si solo ocurre bajo flags experimentales); superar `cargo miri test` nunca certifica *soundness* universal ni cubre módulos FFI o tests excluidos.

## Errores y limitaciones conocidas

- La interpretación en Miri es mucho más lenta que la ejecución nativa y carece de soporte para sockets de red y gran parte de APIs FFI del sistema operativo (`-Zmiri-native-lib` es experimental).
- Miri no implementa emulación exhaustiva de memoria débil (*weak memory*), por lo que algoritmos atómicos críticos requieren verificación complementaria con `loom`.
- Las versiones móviles de `nightly` cambian continuamente; los informes sin fecha fija de toolchain ni valor exacto de `MIRIFLAGS` no son reproducibles.

## Guardrails obligatorios

- **Esta skill es exclusivamente documental y NO autoriza instalar toolchains `nightly` ni compilar o interpretar crates desde EVOL Tool Atlas ni su PWA.**
- **Falsa sensación de sandbox:** jamás ejecutar `cargo miri` fuera de contenedores/VMs aislados sobre crates externos no auditados (`build.rs`, macros procedimentales y vulnerabilidades de aislamiento pueden acceder al entorno).
- **Prohibición de uso criptográfico:** nunca usar datos aleatorios generados bajo Miri como claves, semillas reales o nonces.
- **Condiciones de parada (`BLOCKED`):** detener inmediatamente si falta autorización del proyecto, no existe sandbox aislado para código externo, la toolchain `nightly` carece del componente `miri`, o el componente crítico depende íntegramente de llamadas FFI/red imposibles de aislar.

## Evidencia y trazabilidad

- Mantener los casos propuestos como `estado: "propuesto_no_ejecutado"` y conservar sin alteración `EV-AT-SEC-010-BLOCKED-01` en `evidencias.json`.
- Al documentar ejecuciones reales externas en `evol-tool-atlas/evidencias/1`, incluir salida literal `rustc +nightly --version`, valor completo de `MIRIFLAGS`, pruebas excluidas por `cfg(miri)` y SHA-256 del registro de salida.

## Referencias

- [Repositorio oficial (`rust-lang/miri`)](https://github.com/rust-lang/miri)
- [Documentación oficial (`README.md` de Miri)](https://github.com/rust-lang/miri#readme)
- [Commit verificado (`0b704928bf09` en `master`)](https://github.com/rust-lang/miri/commit/0b704928bf099580349dffceae7866a4b18c9bd3)
- [Rust Reference — Behavior considered undefined](https://doc.rust-lang.org/reference/behavior-considered-undefined.html)
- [Archivo de licencia (`LICENSE-MIT`)](https://github.com/rust-lang/miri/blob/master/LICENSE-MIT)
