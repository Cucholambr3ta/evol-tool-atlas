# Miri · Guía técnica de uso seguro

**ID de catálogo:** AT-SEC-010 · **Categoría Atlas:** Pruebas y auditoría técnica · Comportamiento indefinido · **Tipo:** Componente de toolchain / intérprete  
**Versión de referencia verificada:** Rust `nightly` (upstream `rust-lang/miri` commit `0b704928bf09`, `2026-12-06`)  
**Fecha de verificación documental:** 2026-12-07  
**Estado en este Atlas:** documentado hasta ATDS L3; no instalado ni ejecutado por EVOL Tool Atlas.  
**Convención:** `[Upstream]` README oficial de `rust-lang/miri` y Rust Reference · `[Propuesto]` flujo reproducible adaptado sin ejecución local.

> Aviso metodológico: EVOL Tool Atlas no instala toolchains `nightly` ni interpreta código Rust con Miri. Todos los comandos proceden de la documentación oficial; la ficha conserva estado histórico `BLOCKED` sin ejecuciones probadas.

## Introducción

`Miri` ejecuta código Rust interpretando su MIR (*Mid-level Intermediate Representation*) en lugar de compilarlo a binario nativo de máquina. Al mantener metadatos detallados sobre cada asignación y cada puntero (*provenance* y etiquetas de préstamo), detecta violaciones de comportamiento indefinido (*UB*) antes de que produzcan fallos silenciosos en producción. `[Upstream]`

Resulta especialmente eficaz sobre bibliotecas con bloques `unsafe`, estructuras de datos concurrentes, código independiente de plataforma y pruebas unitarias acotadas. En cambio, no sustituye comprobaciones exhaustivas de entrelazado en memoria débil (donde el propio README recomienda `loom`) ni permite ejecutar código con intensa E/S de red o llamadas masivas a bibliotecas C nativas sin adaptarlo. `[Upstream]`

## Requisitos

- Gestor `rustup` instalado en un entorno de desarrollo o contenedor sandboxed autorizado. `[Upstream]`
- Toolchain Rust `nightly` (recomendable fijar fecha explícita para reproducibilidad de diagnósticos, ya que Miri evoluciona junto a `rustc`). `[Propuesto]`
- Código fuente Rust propio o autorizado acompañado de pruebas unitarias o binarios pequeños que no dependan de APIs de red ni FFI no soportado. `[Upstream]`

## Dependencias

- Toolchain `nightly` y componente oficial `miri` instalado vía `rustup +nightly component add miri`. `[Upstream]`
- Código fuente de librería estándar recompilable para Miri (Miri compila y prepara el sysroot en la primera ejecución o con `cargo +nightly miri setup`). `[Upstream]`
- Opcionalmente `cargo-nextest` (`cargo +nightly miri nextest run`) para ejecutar tests en paralelo como procesos independientes. `[Upstream]`

## Plataformas y compatibilidad

- **Targets soportados:** todos los targets Tier 1 de Rust están cubiertos en la integración continua oficial de Miri, y permite interpretación cruzada mediante `--target <triple>` (por ejemplo ejecutando `aarch64-unknown-linux-gnu` o targets big-endian desde un host `x86_64`). `[Upstream]`
- **Diferencias por sistema operativo:** disponible en Linux, macOS y Windows mediante `rustup`; en anfitriones Windows, el README aconseja a menudo pasar `--target x86_64-unknown-linux-gnu` cuando un test usa APIs POSIX emuladas con mayor madurez en Linux. `[Upstream]`

## Instalación manual

Método oficial vía `rustup` fijando una toolchain `nightly` concreta para trazabilidad reproducible (`[Upstream]` / `[Propuesto]`):

```bash
rustup toolchain install nightly-2026-12-06
rustup +nightly-2026-12-06 component add miri
```

Para la rama `nightly` móvil estándar cuando se trabaja en un laboratorio efímero `[Upstream]`:

```bash
rustup toolchain install nightly
rustup +nightly component add miri
```

## Verificación de la instalación

Comprobar la versión exacta del compilador y del componente `miri` antes de iniciar análisis `[Upstream]`:

```bash
rustup +nightly component list --installed | grep miri
cargo +nightly miri --version
rustc +nightly --version
```

*(Nota: la primera invocación puede preparar el *sysroot* recompilado para Miri mediante `cargo +nightly miri setup`, lo que también descarga fuentes `rust-src` si no estaban presentes.)* `[Upstream]`

## Configuración

Por defecto, Miri aísla al programa interpretado respecto al anfitrión para garantizar determinismo, reemplazando reloj, variables de entorno y generador aleatorio del sistema por implementaciones simuladas `[Upstream]`:

- Se configuran opciones a través de la variable `MIRIFLAGS` (por ejemplo `-Zmiri-strict-provenance` o `-Zmiri-tree-borrows`).
- Para pasar variables concretas del entorno de pruebas sin abrir el acceso al anfitrión, usar `-Zmiri-env-forward=<VAR>` o `-Zmiri-env-set=<VAR>=<VAL>`. `[Upstream]`
- Para explorar layout no garantizado en structs `#[repr(Rust)]`, combinar con `RUSTFLAGS="-Zrandomize-layout"`. `[Upstream]`

## Primer uso

1. Situarse dentro de un crate autorizado sin secretos ni red y ejecutar primero un subconjunto acotado de pruebas unitarias `[Upstream]` / `[Propuesto]`:

```bash
cargo +nightly miri test parser_acotado
```

2. Activar comprobaciones estrictas adicionales de *provenance*, alineación simbólica y Tree Borrows experimental en código `unsafe` `[Upstream]`:

```bash
MIRIFLAGS="-Zmiri-strict-provenance -Zmiri-symbolic-alignment-check -Zmiri-tree-borrows" cargo +nightly miri test
```

3. Explorar múltiples semillas deterministas cuando intervengan direcciones de memoria o concurrencia entre hilos `[Upstream]`:

```bash
MIRIFLAGS="-Zmiri-many-seeds=0..16" cargo +nightly miri test
```

## Comandos y uso por tareas

Comandos principales y opciones `MIRIFLAGS` verificados en `rust-lang/miri` `README.md` `[Upstream]`:

| Mecanismo / flag | Efecto verificado en documentación upstream |
| --- | --- |
| `cargo +nightly miri test [filtro]` | Ejecuta tests unitarios filtrados bajo el intérprete |
| `cargo +nightly miri run` | Interpreta la función `main` del binario objetivo |
| `cargo +nightly miri setup` | Precompila el sysroot instrumentado útil en pasos separados de CI |
| `cargo +nightly miri nextest run` | Lanza un intérprete Miri por prueba en paralelo vía `cargo-nextest` |
| `--target <triple>` | Interpreta para otro sistema operativo o arquitectura (*endianness* distinto) |
| `-Zmiri-tree-borrows` | Activa el modelo experimental Tree Borrows en lugar de Stacked Borrows |
| `-Zmiri-strict-provenance` | Prohíbe reconstruir punteros mediante conversiones entero-puntero sin origen |
| `-Zmiri-symbolic-alignment-check` | Endurece la comprobación de alineación de punteros más allá de la dirección numérica |
| `-Zmiri-many-seeds=[a]..b` / `-Zmiri-seed=N` | Prueba rangos de semillas aleatorias para direcciones y planificador de hilos |
| `-Zmiri-preemption-rate=<p>` / `-Zmiri-deterministic-concurrency` | Controla probabilidad de cambio de contexto o desactiva aleatoriedad de planificación |
| `-Zmiri-disable-isolation` / `-Zmiri-isolation-error=<accion>` | Expone APIs reales del host (`abort`, `hide`, `warn`, `warn-nobacktrace`) |
| `-Zmiri-ignore-leaks` | Desactiva detección de memoria fugada al salir `main` |

## Entradas esperadas

- Código fuente Rust (`Cargo.toml`, `src/`, `tests/`) junto con filtros de prueba y variables `MIRIFLAGS` o target `--target` seleccionados. `[Upstream]`

## Salidas esperadas

- Resumen de ejecución de Cargo (`test result: ok`) o informe detallado de diagnóstico de error UB con backtrace (`-Zmiri-backtrace=full` para traza sin recorte) señalando exactamente la línea, puntero/etiqueta violada o carrera de datos, y código de salida distinto de cero ante fallo. `[Upstream]`

## Errores frecuentes

- **`unsupported operation: ... when isolation is enabled`:** el código intenta leer reloj real, archivos reales o entorno fuera de aislamiento; adaptar la prueba con entradas sintéticas, usar `-Zmiri-env-set` o evaluar `-Zmiri-isolation-error=warn` únicamente en sandbox aislado. `[Upstream]`
- **`can't call foreign function` / llamada FFI o socket de red:** Miri no emula red ni la mayoría de librerías C externas; aislar la lógica pura y `unsafe` en módulos sin dependencia FFI o excluir el test de integración con `#[cfg_attr(miri, ignore)]`. `[Upstream]`
- **Ejecución excesivamente lenta:** la interpretación es órdenes de magnitud más lenta que el código nativo; reducir iteraciones de test cuando `cfg(miri)` esté activo y paralelizar pruebas unitarias con `cargo +nightly miri nextest run`. `[Upstream]`

## Advertencias

- **Miri NO es un sandbox de seguridad:** su aislamiento persigue determinismo; el README advierte expresamente que sus fallos son errores normales de funcionalidad, no fronteras de seguridad, y además Cargo compila y ejecuta `build.rs` y macros procedimentales de forma nativa antes de interpretar. Aislar externamente cualquier código no confiable. `[Upstream]`
- **Aleatoriedad simulada:** prohibido generar claves, tokens o material criptográfico bajo Miri debido a que sus APIs de entropía son deterministas y simuladas. `[Upstream]`
- **Sin prueba universal de solidez (*soundness*):** superar `cargo miri test` solo descarta UB en las ejecuciones y semillas concretas exploradas; nunca demuestra que un bloque `unsafe` sea sólido ante otras entradas o condiciones de memoria débil. `[Upstream]`

## Limitaciones conocidas

- La ficha mantiene estado histórico `BLOCKED` en `evidencias.json` (`EV-AT-SEC-010-BLOCKED-01`); ningún crate ni código `unsafe` fue ejecutado en este Atlas.
- Requiere toolchain `nightly` y puede producir diagnósticos cambiantes entre fechas de publicación si varía el compilador o Stacked/Tree Borrows. `[Upstream]`
- Emulación incompleta de operaciones atómicas bajo memoria débil; el código concurrente libre de bloqueos exige validación complementaria con herramientas como `loom`. `[Upstream]`

## Referencias oficiales

- [Repositorio oficial rust-lang/miri](https://github.com/rust-lang/miri)
- [Documentación oficial en README de Miri](https://github.com/rust-lang/miri#readme)
- [Commit verificado en rama master (2026-12-06)](https://github.com/rust-lang/miri/commit/0b704928bf099580349dffceae7866a4b18c9bd3)
- [The Rust Reference — Behavior considered undefined](https://doc.rust-lang.org/reference/behavior-considered-undefined.html)
- [Licencia MIT en rust-lang/miri](https://github.com/rust-lang/miri/blob/master/LICENSE-MIT)
