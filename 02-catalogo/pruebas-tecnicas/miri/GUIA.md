# Miri · Guía técnica de uso seguro

**ID de catálogo:** AT-SEC-010  
**Categoría Atlas:** Pruebas y auditoría técnica · Comportamiento indefinido  
**Tipo:** Componente de toolchain / intérprete  
**Versión de referencia verificada:** Rust `nightly-2026-12-06` (`rustc 1.102.0-nightly (522d96a57 2026-12-05)` · `[pkg.miri-preview]` compilado desde `rust-lang/rust` commit `522d96a5707c154b15960db186c03b84a52b4efb`; commit posterior `rust-lang/miri` `0b704928bf099580349dffceae7866a4b18c9bd3` del `2026-12-06`)  
**Fecha de verificación documental:** 2026-12-08  
**Estado en este Atlas:** documentado hasta ATDS L3; no instalado ni ejecutado por EVOL Tool Atlas.

> **Aviso metodológico:** EVOL Tool Atlas no instala toolchains `nightly`, no limpia cachés compartidas ni compila o interpreta código Rust con Miri. Se distinguen explícitamente hechos verificados en manifiestos y código fuente (`[Upstream]` / `[Upstream-código]`), flujos propuestos (`[Propuesto]`), ejemplos ilustrativos no ejecutados (`[Sintético]`) y registros históricos conservados (`[Evidencia histórica]`).

## Introducción

`Miri` ejecuta código Rust interpretando su MIR (*Mid-level Intermediate Representation*) en lugar de compilarlo a binario nativo de máquina. Al mantener metadatos detallados de procedencia (*provenance*) y etiquetas de préstamo sobre cada asignación y puntero, detecta violaciones de comportamiento indefinido (*Undefined Behavior*, UB) antes de que pasen inadvertidas en código optimizado nativo. `[Upstream]`

Resulta especialmente útil sobre bibliotecas con bloques `unsafe`, estructuras con aritmética de punteros, pruebas unitarias independientes de red y validación multi-target (*endianness*). En cambio, no sustituye el análisis sistemático de memoria débil (`loom` sigue siendo necesario para primitivas atómicas *lock-free*) ni soporta sockets reales ni llamadas masivas a bibliotecas C nativas sin exclusión o desacoplamiento explícito. `[Upstream]`

### Correspondencia verificada entre `nightly-2026-12-06` y upstream `rust-lang/miri` (`2026-12-08`)

Al contrastar el manifiesto oficial de distribución `https://static.rust-lang.org/dist/2026-12-06/channel-rust-nightly.toml` con el árbol `src/tools/miri` en `rust-lang/rust` y el repositorio standalone `rust-lang/miri`, se deja trazabilidad exacta para evitar ambigüedad de versiones (`[Upstream]` `[Upstream-código]`):

- **Paquete distribuido en `nightly-2026-12-06`:** `[pkg.rustc]` declara `1.102.0-nightly (522d96a57 2026-12-05)` y tanto `[pkg.rustc]` como `[pkg.miri-preview]` (`0.1.0-nightly`) comparten `git_commit_hash = 522d96a5707c154b15960db186c03b84a52b4efb` en `rust-lang/rust` (sincronizado con `rust-lang/miri` en `PR #5726` del `2026-12-03` más ajustes LTO `efaa890334d8` del `2026-12-05`).
- **Relación con el commit standalone `0b704928bf099580349dffceae7866a4b18c9bd3`:** dicho commit (`2026-12-06T12:01:44Z`, `PR #5728`) es posterior al corte empaquetado de `nightly-2026-12-06` en `rust-lang/rust` (`src/`, `tests/` y `rust-version` difieren). No obstante, la comparación directa muestra **0 bytes de diferencia** tanto en `README.md` (`44.793` bytes idénticos) como en `cargo-miri/src/phases.rs` (`31.171` bytes idénticos), y cada informe futuro debe registrar **ambos datos**: selector `nightly-2026-12-06` y salida literal de `rustc +nightly-2026-12-06 --version`.

## Requisitos

### Aislamiento efectivo verificable (no negociable ante código externo)

Miri **no es un sandbox de seguridad**: su aislamiento predeterminado busca determinismo, y tanto `build.rs` como las macros procedimentales se compilan y ejecutan nativamente antes de interpretar (`README.md`). Cualquier entorno externo autorizado que vaya a ejecutar Miri sobre código externo o candidato debe cumplir (`[Upstream]` `[Propuesto]`):

- **Contenedor o VM efímero y desechable**, ejecutando bajo usuario **no-root** (sin privilegios elevados ni montaje de sockets de contenedores).
- **Sin salida de red** durante compilación y prueba (`--offline` o aislamiento de red una vez preparadas las dependencias).
- **Entorno libre de secretos:** variables de entorno depuradas (`env` mínimo), sin montaje ni presencia de `~/.ssh`, `~/.aws`, `~/.cargo/credentials.toml`, `.env` ni tokens CI; copia de trabajo desechable.
- **Revisión previa del código nativo:** inspeccionar `build.rs`, `Cargo.toml` y macros procedimentales antes de compilar.

### Toolchain, entradas y autorizaciones independientes

- Gestor `rustup` y toolchain Rust `nightly-2026-12-06` (`rustc 1.102.0-nightly`, `522d96a57`) con componente `miri-preview` / `miri`. `[Upstream]` `[Propuesto]`
- Código fuente Rust autorizado con pruebas unitarias o binarios acotados que permitan desacoplar lógica Rust pura de E/S de red o FFI nativa. `[Upstream]`
- **Separación estricta de autorizaciones externas:** la detección de componente ausente o caché corrupta mantiene el flujo en estado **`BLOCKED`**; la **instalación** (`rustup toolchain` / `component add`), el **mantenimiento de caché/sysroot** (`miri clean` / `miri setup`), la **ejecución** (`miri test` / `run`) y cualquier **relajación excepcional de aislamiento** (`-Zmiri-disable-isolation`) exigen autorizaciones externas independientes. `[Propuesto]`

## Dependencias

- Toolchain `nightly-2026-12-06` y componente oficial `miri` instalado previa autorización expresa mediante `rustup +nightly-2026-12-06 component add miri` (Miri prepara fuentes de `std` en el sysroot instrumentado mediante `cargo miri setup` o al ejecutar pruebas). `[Upstream]` `[Upstream-código]`
- Opcionalmente `cargo-nextest` (también bajo autorización independiente de instalación) para ejecutar pruebas unitarias en procesos Miri paralelos mediante `cargo +nightly-2026-12-06 miri nextest run`. Límite documentado en upstream: `cargo-nextest` **no soporta doctests**, recompila por lote/crate de test y no detecta carreras entre pruebas distintas sobre recursos compartidos. `[Upstream]`

## Plataformas y compatibilidad

- **Targets cubiertos:** los targets Tier 1 de Rust forman parte de la matriz continua de Miri y es posible interpretar para otras arquitecturas o convenciones *endianness* mediante `--target <triple>` (por ejemplo `--target x86_64-unknown-linux-gnu` o targets big-endian desde Linux `x86_64`). `[Upstream]`
- **Diferencias entre sistemas:** funciona en Linux, macOS y Windows; en anfitriones Windows donde existan APIs POSIX emuladas parcialmente, el `README.md` oficial recomienda pasar explícitamente `--target x86_64-unknown-linux-gnu` si una prueba requiere mejor soporte de shims POSIX. `[Upstream]`

## Instalación manual

Instalación reproducible en entorno externo **con autorización expresa de aprovisionamiento** fijando la fecha exacta verificada (`[Upstream]` `[Propuesto]`):

```bash
rustup toolchain install nightly-2026-12-06
rustup +nightly-2026-12-06 component add miri
```

*(Nota de laboratorio efímero: en contenedores temporales donde se acepte la rama móvil más reciente puede usarse `nightly`, pero en informes comparativos debe fijarse siempre el identificador `nightly-YYYY-MM-DD` exacto y el commit de `rustc --version`.)* `[Propuesto]`

## Verificación de la instalación

Comprobar versión del compilador y presencia del componente `miri` sin ejecutar código objetivo (`[Upstream]` `[Upstream-código]`):

```bash
rustup +nightly-2026-12-06 component list --installed | grep miri
rustc +nightly-2026-12-06 --version
cargo +nightly-2026-12-06 miri --version
```

Si falta el componente `miri`, **detener en estado `BLOCKED`** sin autoinstalar ni limpiar cachés. Cuando exista autorización expresa para mantenimiento de sysroot e inspección de ruta en CI (`cargo-miri/src/phases.rs`, `[Upstream-código]`):

```bash
cargo +nightly-2026-12-06 miri setup
SYSROOT=$(cargo +nightly-2026-12-06 miri setup --print-sysroot)
```

## Configuración

Por defecto, Miri mantiene activado el **aislamiento determinista**: relojes, RNG y acceso al anfitrión se reemplazan por implementaciones simuladas deterministas (`README.md`). `[Upstream]`

- **Variables de entorno sin romper aislamiento ni filtrar secretos (`[Upstream]` `[Propuesto]`):**
  - **Preferido en CI y pruebas reproducibles:** fijar valores sintéticos dentro del intérprete sin leer el entorno anfitrión usando `-Zmiri-env-set=<VAR>=<VAL_SINTETICO>` (ejemplo: `MIRIFLAGS="-Zmiri-env-set=TEST_MODE=ci_bounded"`).
  - **Reenvío selectivo no sensible:** `MIRIFLAGS="-Zmiri-env-forward=TEST_MODE"` expone únicamente esa variable no secreta (ineficaz si se activa `-Zmiri-disable-isolation`; puede repetirse para múltiples variables). **Prohibido** reenviar credenciales, claves API o tokens con `-Zmiri-env-forward`.
  - **Higiene en informes:** redactar o eliminar cualquier secreto, token, valor sensible de `MIRIFLAGS`/`RUSTFLAGS` y ruta privada del host de todos los logs antes de archivar evidencias o calcular SHA-256.
- **Diferencia clave en trazas (`README.md` `[Upstream]`):**
  - `-Zmiri-backtrace=<0|1|full>` configura la traza de diagnósticos **de Miri** ante UB (`1` por defecto recorta marcos internos; `full` muestra la pila completa y **funciona con aislamiento activo**).
  - Por el contrario, `RUST_BACKTRACE=1` (para trazas de `panic!` dentro del programa Rust interpretado) queda bloqueado por aislamiento por defecto y exige `-Zmiri-disable-isolation`, medida restringida únicamente a autorización explícita en sandbox efímero sin credenciales.
- **Decisión operativa entre diagnóstico de progreso, reducción de carga y exclusión de cobertura (`[Upstream]` `[Propuesto]`):**

| Mecanismo | Uso legítimo | Impacto en cobertura | Requisito obligatorio |
| --- | --- | --- | --- |
| `-Zmiri-report-progress=<blocks>` (ej. `100000`) | Observar avance de pruebas muy lentas o detectar bucles sin abortar | **Sin pérdida de cobertura** (mismas iteraciones y ramas) | Registrar bloques/progreso; un timeout nunca equivale a `PASS` |
| `#[cfg(miri)]` (reducción acotada de carga) | Disminuir N iteraciones o tamaño de buffer de stress manteniendo rutas `unsafe` | **Reducción acotada del espacio de entradas/estados** | Prohibido usarlo para suprimir código `unsafe` o esconder UB; documentar ajuste |
| `#[cfg_attr(miri, ignore = "...")]` (exclusión de prueba) | Omitir únicamente tests incompatibles de red, socket o FFI en C | **Pérdida total de cobertura sobre el test omitido** | Listar nombre exacto de cada test omitido y probar aparte la lógica Rust pura |

Ejemplo mínimo de reducción acotada de carga con `#[cfg(miri)]` y exclusión explícita de test incompatible (`[Upstream]` `[Ejemplo propuesto]`):

```rust
#[cfg(miri)]
const ITERATIONS: usize = 32;
#[cfg(not(miri))]
const ITERATIONS: usize = 10_000;

#[test]
#[cfg_attr(miri, ignore = "Requiere socket TCP real del anfitrión; lógica pura probada aparte")]
fn socket_roundtrip_native_only() {}
```

## Primer uso

1. Desde un contenedor sandboxed efímero, no-root, sin red saliente ni secretos y previa auditoría de `build.rs`, lanzar primero un subconjunto acotado con provenance estricta, alineación simbólica y backtrace completo (`[Propuesto]`):

```bash
MIRIFLAGS="-Zmiri-strict-provenance -Zmiri-symbolic-alignment-check -Zmiri-backtrace=full" \
  cargo +nightly-2026-12-06 miri test unsafe_slice_tests
```

2. Comparar resultados entre Stacked Borrows (por defecto) y Tree Borrows experimental conservando íntegros ambos registros (`[Upstream]`):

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

Subcomandos confirmados en `cargo-miri/src/phases.rs` (idénticos en `rust-lang/rust@522d96a5707c` y `rust-lang/miri@0b704928bf09`) y opciones `MIRIFLAGS` verificadas en `README.md` (`[Upstream-código]` `[Upstream]`):

| Subcomando / Flag | Efecto verificado en documentación y código |
| --- | --- |
| `cargo +nightly-2026-12-06 miri test [filtro]` | Compila e interpreta pruebas unitarias/integración coincidentes (`alias: t`) |
| `cargo +nightly-2026-12-06 miri run [-- args]` | Interpreta el binario objetivo (`alias: r`) |
| `cargo +nightly-2026-12-06 miri nextest run` | Ejecuta pruebas unitarias en paralelo vía `cargo-nextest` (sin doctests) |
| `cargo +nightly-2026-12-06 miri setup [--print-sysroot]` | Precompila el sysroot instrumentado o imprime su ruta (bajo autorización de caché) |
| `cargo +nightly-2026-12-06 miri clean` | Limpia caché de sysroot Miri y directorio `target` (requiere autorización de caché) |
| `--target <triple>` | Interpretación cruzada (*endianness* / ABI Tier 1) |
| `-Zmiri-env-forward=<VAR>` / `-Zmiri-env-set=<K>=<V>` | Reenvía variables no sensibles o fija valores sintéticos manteniendo aislamiento |
| `-Zmiri-backtrace=<0\|1\|full>` | Controla detalle del backtrace de errores UB de Miri (`1` defecto; activo bajo aislamiento) |
| `-Zmiri-tree-borrows` | Activa modelo experimental Tree Borrows frente a Stacked Borrows |
| `-Zmiri-strict-provenance` / `-Zmiri-permissive-provenance` | Prohíbe o tolera casts entero-a-puntero (`with_exposed_provenance`) |
| `-Zmiri-symbolic-alignment-check` | Comprueba alineación sobre desplazamiento simbólico en lugar de dirección casual |
| `-Zmiri-many-seeds=[a]..b` / `-Zmiri-seed=N` | Prueba múltiples semillas (`0..64` por defecto) + `-Zmiri-many-seeds-keep-going` |
| `-Zmiri-preemption-rate=<p>` / `-Zmiri-deterministic-concurrency` | Controla preemptions del planificador (`0.01` defecto) o fija ejecución determinista |
| `-Zmiri-track-pointer-tag=<tag>` / `-Zmiri-track-alloc-id=<id>` | Traza creación, paso y expulsión de etiquetas o ciclo de vida de asignaciones |
| `-Zmiri-report-progress=<blocks>` | Imprime traza periódica de progreso cada N bloques básicos sin perder cobertura |
| `-Zmiri-isolation-error=<abort\|hide\|warn\|warn-nobacktrace>` | Configura respuesta ante operaciones bloqueadas por aislamiento |
| `-Zmiri-ignore-leaks` | Desactiva detección de memoria fugada al terminar `main` |
| **Flags *unsound* (prohibidos para `PASS`)** | `-Zmiri-disable-validation`, `-Zmiri-disable-stacked-borrows`, `-Zmiri-disable-alignment-check`, `-Zmiri-disable-data-race-detector`, `-Zmiri-native-lib` (WIP Unix) |

## Entradas esperadas

- Proyecto Rust autorizado (`Cargo.toml`, `src/`, `tests/`) con dependencias FFI/externas, `build.rs` y macros procedimentales inspeccionados antes de compilar. `[Upstream]`
- Selector de toolchain exacto `nightly-2026-12-06`, filtro `#[test]` acotado, `MIRIFLAGS` sin secretos, inventario de exclusiones/reducciones y confirmación del sandbox efectivo. `[Propuesto]`

## Salidas esperadas

Cada informe reproducible de Miri debe separar estrictamente tres estados sin mezclar diagnósticos ni enmascarar lagunas (`[Upstream]` `[Upstream-código]` `[Propuesto]`):

1. **Diagnóstico UB confirmado (`exit 101`):** violación detectada por Miri (`Undefined Behavior`, aliasing, *out-of-bounds*, *data race*, *memory leak*) con ubicación, etiqueta/asignación y backtrace.
2. **Error técnico / de entorno (`exit 1` / `101` no UB):** fallo de toolchain/sysroot, compilación, `unsupported operation` por aislamiento o `can't call foreign function`. **No acredita `PASS` ni confirma UB por sí mismo.**
3. **Pruebas no ejecutadas o cobertura reducida:** casos con `#[cfg_attr(miri, ignore)]`, doctests excluidos por `cargo-nextest`, llamadas en C/FFI y bucles acotados con `#[cfg(miri)]`. Ninguno queda acreditado como libre de UB.

Registro obligatorio en cualquier corrida externa autorizada: selector `nightly-2026-12-06`, salida literal `rustc +nightly-2026-12-06 --version`, `MIRIFLAGS`/`RUSTFLAGS` sanitizados sin secretos ni rutas privadas, relación nominal de exclusiones y SHA-256 del artefacto archivado.

## Errores frecuentes

- **`unsupported operation: ... when isolation is enabled` (lectura de `env::var`, reloj o archivo):** usar preferentemente `-Zmiri-env-set=<VAR>=<VAL_SINTETICO>` o `-Zmiri-env-forward=<VAR>` (nunca secretos reales) o fixtures sintéticos; si hiciera falta `RUST_BACKTRACE=1` en un `panic!`, restringirlo a VM/contenedor efímero sin credenciales con autorización de seguridad aparte (`-Zmiri-disable-isolation`). `[Upstream]` `[Propuesto]`
- **`can't call foreign function` (llamada C/FFI o socket de red):** clasificar como error técnico de cobertura no emulada; desacoplar y probar aparte la lógica Rust pura, marcando exclusivamente el test de integración FFI con `#[cfg_attr(miri, ignore)]` e inventariándolo como no ejecutado (prohibido usar `-Zmiri-native-lib` para certificar `PASS`). `[Upstream]`
- **Error `component 'miri' is missing` o sysroot inconsistente:** detener inmediatamente en estado **`BLOCKED`** y documentar la remediación externa condicionada a autorizaciones independientes de instalación (`rustup toolchain` / `component add miri`) y limpieza de caché (`cargo +nightly-2026-12-06 miri clean && cargo +nightly-2026-12-06 miri setup`). `[Upstream-código]` `[Propuesto]`
- **Prueba aparentemente colgada o lentitud extrema:** distinguir inspección con `-Zmiri-report-progress=100000` (sin pérdida de cobertura) frente a reducción controlada de iteraciones de stress con `#[cfg(miri)]` (menor espacio de estados) o paralelización con `cargo +nightly-2026-12-06 miri nextest run` (asumiendo ausencia de doctests y carreras entre procesos). `[Upstream]`

## Advertencias

- **Miri NO es un sandbox de seguridad:** su aislamiento persigue determinismo; `build.rs` y macros procedimentales se compilan y ejecutan nativamente antes de interpretar, y el propio `README.md` aclara que los fallos de aislamiento son bugs de funcionalidad, no fronteras de seguridad. Exigir siempre contenedor/VM efímero no-root sin red ni secretos. `[Upstream]`
- **RNG simulado y criptografía:** prohibido emplear salidas generadas bajo Miri como claves, semillas reales o nonces criptográficos. `[Upstream]`
- **Higiene de secretos en entorno e informes:** prohibido exponer credenciales reales en `MIRIFLAGS`/`-Zmiri-env-forward` y obligatorio sanitizar cualquier token o ruta privada en logs antes de guardar evidencias o hashes. `[Propuesto]`
- **No usar flags *unsound* para forzar `PASS`:** ocultar fallos con `-Zmiri-disable-validation`, `-Zmiri-disable-stacked-borrows`, `-Zmiri-disable-alignment-check`, `-Zmiri-disable-data-race-detector` o `-Zmiri-native-lib` invalida la verificación de UB. `[Upstream]` `[Propuesto]`

## Referencias oficiales

- [Manifiesto Rust `nightly-2026-12-06` (`channel-rust-nightly.toml`)](https://static.rust-lang.org/dist/2026-12-06/channel-rust-nightly.toml)
- [Subárbol `src/tools/miri` en `rust-lang/rust` (`522d96a5707c`)](https://github.com/rust-lang/rust/tree/522d96a5707c154b15960db186c03b84a52b4efb/src/tools/miri)
- [Repositorio oficial rust-lang/miri](https://github.com/rust-lang/miri)
- [Documentación oficial en README de Miri](https://github.com/rust-lang/miri#readme)
- [README de Miri fijado al commit `0b704928bf09`](https://github.com/rust-lang/miri/blob/0b704928bf099580349dffceae7866a4b18c9bd3/README.md)
- [Subcomandos CLI en `cargo-miri/src/phases.rs` (`0b704928bf09`)](https://github.com/rust-lang/miri/blob/0b704928bf099580349dffceae7866a4b18c9bd3/cargo-miri/src/phases.rs)
- [Commit verificado en rama `master` (2026-12-06)](https://github.com/rust-lang/miri/commit/0b704928bf099580349dffceae7866a4b18c9bd3)
- [The Rust Reference — Behavior considered undefined](https://doc.rust-lang.org/reference/behavior-considered-undefined.html)
- [Licencia MIT en rust-lang/miri](https://github.com/rust-lang/miri/blob/master/LICENSE-MIT)

## Limitaciones conocidas

- La ficha mantiene intacto su registro histórico `BLOCKED` en `evidencias.json` (`EV-AT-SEC-010-BLOCKED-01`); ningún crate ni ejemplo Rust fue instalado ni ejecutado desde EVOL Tool Atlas. `[Evidencia histórica]`
- Superar `cargo miri test` nunca demuestra solidez (*soundness*) universal del código `unsafe` ante entradas no probadas, tests excluidos por `#[cfg_attr(miri, ignore)]`, iteraciones acotadas por `#[cfg(miri)]` ni módulos FFI enlazados en C. `[Upstream]`
- Su emulación parcial de memoria débil no reemplaza la exploración sistemática de entrelazados atómicos mediante `loom`. `[Upstream]`
