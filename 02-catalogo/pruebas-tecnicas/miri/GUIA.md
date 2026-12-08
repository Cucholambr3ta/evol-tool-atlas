# Miri · Guía técnica de uso seguro

**ID de catálogo:** AT-SEC-010  
**Categoría Atlas:** Pruebas y auditoría técnica · Comportamiento indefinido  
**Tipo:** Componente de toolchain / intérprete  
**Versión de referencia verificada:** Rust `nightly-2026-12-06` (upstream `rust-lang/miri` commit `0b704928bf099580349dffceae7866a4b18c9bd3`, `2026-12-06`)  
**Fecha de verificación documental:** 2026-12-08  
**Estado en este Atlas:** documentado hasta ATDS L3; no instalado ni ejecutado por EVOL Tool Atlas.

> **Aviso metodológico:** EVOL Tool Atlas no instala toolchains `nightly` ni compila ni interpreta código Rust con Miri. Se distinguen explícitamente hechos verificados en documentación y código fuente (`[Upstream]` / `[Upstream-código]`), flujos propuestos (`[Propuesto]`), ejemplos ilustrativos no ejecutados (`[Sintético]`) y registros históricos conservados (`[Evidencia histórica]`).

## Introducción

`Miri` ejecuta código Rust interpretando su MIR (*Mid-level Intermediate Representation*) en lugar de compilarlo a binario nativo de máquina. Al mantener metadatos detallados de procedencia (*provenance*) y etiquetas de préstamo sobre cada asignación y puntero, detecta violaciones de comportamiento indefinido (*Undefined Behavior*, UB) antes de que pasen inadvertidas en código optimizado nativo. `[Upstream]`

Resulta especialmente útil sobre bibliotecas con bloques `unsafe`, estructuras con aritmética de punteros, pruebas unitarias independientes de red y validación multi-target (*endianness*). En cambio, no sustituye el análisis sistemático de memoria débil (`loom` sigue siendo necesario para primitivas atómicas *lock-free*) ni soporta sockets reales ni llamadas masivas a bibliotecas C nativas sin exclusión o aislamiento explícito. `[Upstream]`

## Requisitos

- Gestor `rustup` instalado en un contenedor o máquina virtual sandboxed autorizada, libre de credenciales y secretos. `[Upstream]` `[Propuesto]`
- Toolchain Rust `nightly` **fijada por fecha** (`nightly-2026-12-06`) para reproducibilidad entre informes, dado que la semántica exacta de aliasing y los diagnósticos de MIR evolucionan continuamente junto con `rustc`. `[Propuesto]`
- Código fuente Rust autorizado con pruebas unitarias o binarios acotados que permitan aislar E/S de red o FFI nativo mediante `#[cfg_attr(miri, ignore)]`. `[Upstream]`

## Dependencias

- Toolchain `nightly-2026-12-06` y componente oficial `miri` instalado con `rustup +nightly-2026-12-06 component add miri` (Miri prepara automáticamente las fuentes de biblioteca estándar en el sysroot instrumentado al primer uso o mediante `setup`). `[Upstream]` `[Upstream-código]`
- Opcionalmente `cargo-nextest` (`cargo install --locked cargo-nextest`) para ejecutar pruebas en procesos Miri paralelos independientes mediante `cargo +nightly-2026-12-06 miri nextest run`. Nota documentada en upstream: `cargo-nextest` **no soporta doctests**, recompila por lote/crate de test y no detecta carreras entre dos pruebas distintas sobre recursos compartidos del host. `[Upstream]`

## Plataformas y compatibilidad

- **Targets cubiertos:** los targets Tier 1 de Rust forman parte de la matriz continua de Miri y es posible interpretar para otras arquitecturas o convenciones *endianness* mediante `--target <triple>` (por ejemplo `--target x86_64-unknown-linux-gnu` o targets big-endian desde Linux `x86_64`). `[Upstream]`
- **Diferencias entre sistemas:** funciona en Linux, macOS y Windows; en anfitriones Windows donde existan APIs POSIX emuladas parcialmente, el `README.md` oficial recomienda pasar explícitamente `--target x86_64-unknown-linux-gnu` si una prueba requiere mejor soporte de shims POSIX. `[Upstream]`

## Instalación manual

Instalación reproducible con selector explícito de toolchain fijado a la fecha de referencia verificada (`[Upstream]` `[Propuesto]`):

```bash
rustup toolchain install nightly-2026-12-06
rustup +nightly-2026-12-06 component add miri
```

*(Nota de laboratorio efímero: en contenedores temporales donde se acepte la rama móvil más reciente puede usarse `nightly`, pero en informes comparativos debe fijarse siempre el identificador `nightly-YYYY-MM-DD` exacto.)* `[Propuesto]`

## Verificación de la instalación

Comprobar versión del compilador, presencia del componente `miri` y preparación previa del sysroot sin mezclar resultados de pruebas (`[Upstream]` `[Upstream-código]`):

```bash
rustup +nightly-2026-12-06 component list --installed | grep miri
rustc +nightly-2026-12-06 --version
cargo +nightly-2026-12-06 miri --version
cargo +nightly-2026-12-06 miri setup
```

Para inspeccionar únicamente la ruta del sysroot instrumentado generado por `setup` en CI (`cargo-miri/src/phases.rs`):

```bash
SYSROOT=$(cargo +nightly-2026-12-06 miri setup --print-sysroot)
```

## Configuración

Por defecto, Miri mantiene activado el **aislamiento determinista**: relojes, RNG y acceso al anfitrión se reemplazan por implementaciones simuladas deterministas (`README.md`). `[Upstream]`

- **Variables de entorno sin romper aislamiento (`[Upstream]`):**
  - Reenviar selectivamente una variable concreta desde el entorno autorizado: `MIRIFLAGS="-Zmiri-env-forward=TEST_MODE"` (no tiene efecto si se combina con `-Zmiri-disable-isolation`; puede repetirse para múltiples variables).
  - Fijar un valor sintético explícito dentro del intérprete sin leer el host: `MIRIFLAGS="-Zmiri-env-set=TEST_MODE=ci_bounded"`.
- **Diferencia clave en trazas (`README.md` `[Upstream]`):**
  - `-Zmiri-backtrace=<0|1|full>` configura la traza de diagnósticos **de Miri** ante UB (`1` por defecto recorta marcos internos; `full` muestra la pila completa y **funciona con aislamiento activo**).
  - Por el contrario, `RUST_BACKTRACE=1` (para trazas de `panic!` dentro del programa Rust interpretado) queda bloqueado por aislamiento por defecto y requiere `-Zmiri-disable-isolation` únicamente en un sandbox sin secretos.
- **Compilación condicional idiomática (`#[cfg(miri)]` y `#[cfg_attr(miri, ignore)]`):** permite acotar iteraciones lentas bajo el intérprete y excluir pruebas con sockets/FFI declarando explícitamente qué casos quedaron sin cobertura (`[Upstream]` `[Ejemplo propuesto]`):

```rust
#[cfg(miri)]
const ITERATIONS: usize = 32;
#[cfg(not(miri))]
const ITERATIONS: usize = 10_000;

#[test]
#[cfg_attr(miri, ignore = "Requiere socket TCP real del anfitrión")]
fn socket_roundtrip_native_only() {}
```

## Primer uso

1. Desde un contenedor sandboxed libre de secretos y sin ejecutar en producción, lanzar primero un subconjunto acotado con provenance estricta, alineación simbólica y backtrace completo (`[Propuesto]`):

```bash
MIRIFLAGS="-Zmiri-strict-provenance -Zmiri-symbolic-alignment-check -Zmiri-backtrace=full" \
  cargo +nightly-2026-12-06 miri test unsafe_slice_tests
```

2. Comparar resultados entre Stacked Borrows (por defecto) y Tree Borrows experimental (`[Upstream]`):

```bash
MIRIFLAGS="-Zmiri-tree-borrows -Zmiri-strict-provenance -Zmiri-backtrace=full" \
  cargo +nightly-2026-12-06 miri test unsafe_slice_tests
```

3. Explorar entrelazados de memoria/hilos múltiples y distribuciones de memoria (`[Upstream]`):

```bash
MIRIFLAGS="-Zmiri-many-seeds=0..16" cargo +nightly-2026-12-06 miri test concurrent_queue
RUSTFLAGS="-Zrandomize-layout" cargo +nightly-2026-12-06 miri test layout_sensitive
```

### Ejemplo sintético reproducible en Rust `unsafe` e ilustración de salida UB (`[Ejemplo propuesto · Sintético]`)

Caso mínimo que infringe las reglas de aliasing Stacked Borrows al leer mediante un puntero crudo derivado antes de crear una referencia exclusiva `&mut`:

```rust
// [Ejemplo propuesto · Sintético — NO ejecutado desde EVOL Tool Atlas]
#[test]
fn stacked_borrows_aliasing_demo() {
    let mut x = 10_i32;
    let raw = &raw mut x;
    let alias = unsafe { &mut *raw };
    *alias = 20;
    // Acceder a `raw` después de activar y mutar `alias` invalida su etiqueta previa
    let _val = unsafe { *raw };
}
```

Salida diagnóstica ilustrativa esperada ante una violación de Stacked Borrows (`[Salida sintética ilustrativa — NO ejecutada en EVOL Tool Atlas]`):

```text
error: Undefined Behavior: attempting a read access using <TAG> at allocN[0x0],
       but that tag does not exist in the borrow stack for this location
  --> src/lib.rs:9:25
   |
 9 |     let _val = unsafe { *raw };
   |                         ^^^^ this error occurs as part of an access at allocN[0x0..0x4]
   = help: pass MIRIFLAGS="-Zmiri-track-pointer-tag=<TAG>" to trace tag creation and invalidation
```

Diagnóstico recomendado cuando ocurra un error similar: volver a correr de forma aislada con `MIRIFLAGS="-Zmiri-track-pointer-tag=<TAG> -Zmiri-backtrace=full"` (o `-Zmiri-track-alloc-id=<N>` en *use-after-free*) y contrastar además con `-Zmiri-tree-borrows` sin usar flags *unsound* para ocultarlo.

## Comandos y parámetros principales

Subcomandos confirmados en `cargo-miri/src/phases.rs` y opciones `MIRIFLAGS` verificadas en `README.md` (`commit 0b704928bf09`, `[Upstream-código]` `[Upstream]`):

| Subcomando / Flag | Efecto verificado en documentación y código |
| --- | --- |
| `cargo +nightly-2026-12-06 miri test [filtro]` | Compila e interpreta pruebas unitarias/integración coincidentes (`alias: t`) |
| `cargo +nightly-2026-12-06 miri run [-- args]` | Interpreta el binario objetivo (`alias: r`) |
| `cargo +nightly-2026-12-06 miri nextest run` | Ejecuta pruebas unitarias en paralelo vía `cargo-nextest` (sin doctests) |
| `cargo +nightly-2026-12-06 miri setup [--print-sysroot]` | Precompila el sysroot instrumentado o imprime su ruta |
| `cargo +nightly-2026-12-06 miri clean` | Limpia caché de sysroot Miri y directorio `target` afectado |
| `--target <triple>` | Interpretación cruzada (*endianness* / ABI Tier 1) |
| `-Zmiri-env-forward=<VAR>` / `-Zmiri-env-set=<K>=<V>` | Reenvía variables concretas o fija valores sintéticos manteniendo aislamiento |
| `-Zmiri-backtrace=<0|1|full>` | Controla detalle del backtrace de errores UB de Miri (`1` defecto) |
| `-Zmiri-tree-borrows` | Activa modelo experimental Tree Borrows frente a Stacked Borrows |
| `-Zmiri-strict-provenance` / `-Zmiri-permissive-provenance` | Prohíbe o tolera casts entero-a-puntero (`with_exposed_provenance`) |
| `-Zmiri-symbolic-alignment-check` | Comprueba alineación sobre desplazamiento simbólico en lugar de dirección casual |
| `-Zmiri-many-seeds=[a]..b` / `-Zmiri-seed=N` | Prueba múltiples semillas (`0..64` por defecto) + `-Zmiri-many-seeds-keep-going` |
| `-Zmiri-preemption-rate=<p>` / `-Zmiri-deterministic-concurrency` | Controla preemptions del planificador (`0.01` defecto) o fija ejecución determinista |
| `-Zmiri-track-pointer-tag=<tag>` / `-Zmiri-track-alloc-id=<id>` | Traza creación, paso y expulsión de etiquetas o ciclo de vida de asignaciones |
| `-Zmiri-report-progress=<blocks>` | Imprime traza periódica de progreso cada N bloques básicos si un test parece colgado |
| `-Zmiri-isolation-error=<abort|hide|warn|warn-nobacktrace>` | Configura respuesta ante operaciones bloqueadas por aislamiento |
| `-Zmiri-ignore-leaks` | Desactiva detección de memoria fugada al terminar `main` |
| **Flags *unsound* (no usar para `PASS`)** | `-Zmiri-disable-validation`, `-Zmiri-disable-stacked-borrows`, `-Zmiri-disable-alignment-check`, `-Zmiri-disable-data-race-detector`, `-Zmiri-native-lib` (WIP Unix) |

## Entradas esperadas

- Proyecto Rust autorizado (`Cargo.toml`, `src/`, `tests/`) con dependencias FFI/externas inspeccionadas previamente antes de compilar `build.rs`. `[Upstream]`
- Selector de toolchain exacto `nightly-2026-12-06`, filtro `#[test]` acotado, valores `MIRIFLAGS` previstos y confirmación explícita de entorno sandboxed sin secretos. `[Propuesto]`

## Salidas esperadas

- Resumen de `cargo test` / `cargo nextest` con estado `0` (sin UB ni fugas en los casos ejecutados) o informe de diagnóstico UB con ubicación en código fuente, `alloc`/`tag`, backtrace y código de salida distinto de cero (`101` en fallo de test/UB o `1` en error CLI/toolchain). `[Upstream]` `[Upstream-código]`
- Lista explícita de pruebas excluidas (`#[cfg_attr(miri, ignore)]`), fecha `nightly` exacta, salida literal de `rustc +nightly-2026-12-06 --version` y combinación `MIRIFLAGS` registrada para auditoría. `[Propuesto]`

## Errores frecuentes

- **`unsupported operation: ... when isolation is enabled` (lectura de `env::var`, reloj o archivo):** no desactivar el aislamiento global salvo necesidad auditada en contenedor sin secretos; usar preferentemente `-Zmiri-env-forward=<VAR>` o `-Zmiri-env-set=<VAR>=<VAL>` para variables de prueba puntuales, o inyectar entradas sintéticas. `[Upstream]`
- **`can't call foreign function` (llamada C/FFI o socket de red):** aislar la lógica Rust pura / `unsafe` de la capa FFI o marcar exclusivamente la prueba de integración con `#[cfg_attr(miri, ignore)]` e inventariarla como no cubierta (no usar `-Zmiri-native-lib` para certificar `PASS`, ya que vuelve el análisis *unsound*). `[Upstream]`
- **Error `component 'miri' is missing` o fallo tras actualizar sysroot:** instalar el componente sobre la fecha exacta (`rustup +nightly-2026-12-06 component add miri`) o limpiar caché incompatible con `cargo +nightly-2026-12-06 miri clean && cargo +nightly-2026-12-06 miri setup` antes de reintentar. `[Upstream-código]` `[Propuesto]`
- **Prueba aparentemente colgada o lentitud extrema:** acotar iteraciones con `#[cfg(miri)]`, activar `-Zmiri-report-progress=100000` para identificar bucles y paralelizar casos independientes con `cargo +nightly-2026-12-06 miri nextest run` (asumiendo la exclusión de doctests y carreras entre procesos). `[Upstream]`

## Advertencias

- **Miri NO es un sandbox de seguridad:** su aislamiento persigue determinismo; `build.rs` y macros procedimentales se compilan y ejecutan nativamente antes de interpretar, y el propio `README.md` aclara que los fallos de aislamiento son bugs de funcionalidad, no fronteras de seguridad. `[Upstream]`
- **RNG simulado y criptografía:** prohibido emplear salidas generadas bajo Miri como claves, semillas reales o nonces criptográficos. `[Upstream]`
- **No usar flags *unsound* para forzar `PASS`:** ocultar fallos con `-Zmiri-disable-validation`, `-Zmiri-disable-stacked-borrows`, `-Zmiri-disable-data-race-detector` o `-Zmiri-native-lib` invalida la verificación de UB. `[Upstream]` `[Propuesto]`

## Referencias oficiales

- [Repositorio oficial rust-lang/miri](https://github.com/rust-lang/miri)
- [Documentación oficial en README de Miri](https://github.com/rust-lang/miri#readme)
- [README de Miri fijado al commit `0b704928bf09`](https://github.com/rust-lang/miri/blob/0b704928bf099580349dffceae7866a4b18c9bd3/README.md)
- [Subcomandos CLI en `cargo-miri/src/phases.rs` (`0b704928bf09`)](https://github.com/rust-lang/miri/blob/0b704928bf099580349dffceae7866a4b18c9bd3/cargo-miri/src/phases.rs)
- [Commit verificado en rama `master` (2026-12-06)](https://github.com/rust-lang/miri/commit/0b704928bf099580349dffceae7866a4b18c9bd3)
- [The Rust Reference — Behavior considered undefined](https://doc.rust-lang.org/reference/behavior-considered-undefined.html)
- [Licencia MIT en rust-lang/miri](https://github.com/rust-lang/miri/blob/master/LICENSE-MIT)

## Limitaciones conocidas

- La ficha mantiene intacto su registro histórico `BLOCKED` en `evidencias.json` (`EV-AT-SEC-010-BLOCKED-01`); ningún crate ni ejemplo Rust fue ejecutado desde EVOL Tool Atlas. `[Evidencia histórica]`
- Superar `cargo miri test` nunca demuestra solidez (*soundness*) universal del código `unsafe` ante entradas no probadas, tests excluidos por `#[cfg_attr(miri, ignore)]` ni módulos FFI enlazados en C. `[Upstream]`
- Su emulación parcial de memoria débil no reemplaza la exploración sistemática de entrelazados atómicos mediante `loom`. `[Upstream]`
