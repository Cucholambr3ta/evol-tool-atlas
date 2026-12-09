# cargo-fuzz · Guía técnica de uso seguro

**ID de catálogo:** AT-SEC-003 · **Categoría Atlas:** Pruebas y auditoría técnica · Fuzzing · **Tipo:** CLI / subcomando de Cargo  
**Versión de referencia verificada:** `0.13.2` (release `2026-06-09` en crates.io y GitHub; misma versión en `Cargo.toml` de `main`)  
**Fecha de verificación documental:** 2026-12-07  
**Estado en este Atlas:** documentado hasta ATDS L3; no instalado ni ejecutado por EVOL Tool Atlas.  
**Convención:** `[Upstream]` documentación oficial · `[Upstream-código]` código fuente del tag `0.13.2` · `[Propuesto]` flujo redactado por el Atlas · `[Sintético]` ejemplo ilustrativo nunca ejecutado desde el Atlas.

> Aviso metodológico: EVOL Tool Atlas no descarga, compila ni ejecuta `cargo-fuzz`. Nada de esta guía fue instalado ni corrido desde la PWA ni en el host del Atlas. La evidencia histórica `evidencias.json` conserva únicamente una salida de `--version` obtenida en otro entorno (`0.13.2`), no una campaña de fuzzing.

## Introducción

`cargo-fuzz` permite definir arneses `fuzz_target!` en un proyecto Rust y ejecutarlos sobre `libFuzzer` con aserciones de depuración, comprobaciones de desbordamiento y sanitizers de LLVM activados. Resulta útil cuando se desea someter parsers, deserializadores y funciones que procesan bytes arbitrarios a mutación guiada por cobertura. [Upstream]

No es adecuado como único control para verificar propiedades funcionales complejas ni sustituye auditorías de lógica de negocio o modelado de concurrencia. La revisión de `2026-12-07` verificó en el `src/main.rs` del tag `0.13.2` que el subcomando `cargo fuzz corpus` no existe en el binario real; los directorios de corpus se pasan como argumentos posicionales a `cargo fuzz run` o se compactan con `cargo fuzz cmin`. [Upstream-código]

## Requisitos

- Crate o workspace Rust autorizado cuyo código pueda probarse mediante funciones puras o parsers sobre `&[u8]` o tipos que implementen `Arbitrary`. [Upstream]
- Toolchain `nightly` gestionada con `rustup` (requerida por flags inestables `-Z` de instrumentación; `--build-std` de cargo-fuzz pasa `-Zbuild-std` a Cargo), fijada explícitamente por fecha cuando se busque reproducibilidad. El proyecto no declara un MSRV estable: la referencia es la toolchain `nightly` concreta registrada. [Upstream-código]
- Sistema de archivos con espacio acotado para `target/` instrumentado, directorios de corpus y artefactos de fallo (`fuzz/artifacts/`). [Upstream]
- **Autorizaciones independientes por fase:** (a) lectura del crate y sus `build.rs`; (b) instalación de toolchain `nightly` y `cargo-fuzz`; (c) compilación instrumentada; (d) ejecución de la campaña; (e) publicación de artefactos. Aprobar una fase no concede las siguientes.

## Dependencias

- Compilador Rust `nightly` (`rustc` + `cargo`) instalado mediante `rustup` en el entorno autorizado. [Upstream]
- Runtime de sanitizers LLVM soportado por el target (`address` habilitado por defecto; también `leak`, `memory`, `thread` o `none`). [Upstream-código]
- Compilador de C++ compatible con el estándar C++11 para compilar e integrar `libFuzzer`. [Upstream]

## Plataformas y compatibilidad

- **Linux (`x86_64`, `aarch64`)**: soportado oficialmente por disponibilidad de sanitizers LLVM y `libFuzzer` en sistemas tipo Unix. [Upstream]
- **macOS (`x86_64`, `aarch64`)**: soportado oficialmente con herramientas de compilación Xcode y compilador C++11. [Upstream]
- **Windows**: sin soporte oficial en `rust-fuzz/cargo-fuzz` debido a limitaciones de `libFuzzer` y sanitizers LLVM; emplear un entorno Linux autorizado o contenedor aislado si es necesario. [Upstream]

## Instalación manual

Método oficial reproducible fijando la versión verificada `0.13.2` desde crates.io en un entorno Unix-like autorizado (`[Upstream]` / `[Propuesto]` con `--locked`):

```bash
# [Sintético — no ejecutado desde el Atlas]
rustup toolchain install nightly
cargo install cargo-fuzz --locked --version 0.13.2
cargo fuzz --version   # salida esperada: cargo-fuzz 0.13.2 · código 0
```

Alternativa compilando desde el repositorio oficial cuando se requiera auditar exactamente la etiqueta `0.13.2` (`[Sintético]`):

```bash
cargo install --git https://github.com/rust-fuzz/cargo-fuzz --tag 0.13.2 --locked cargo-fuzz
```

Verificación de integridad de la fuente `[Upstream-código]` / `[Propuesto]`:

```bash
curl -sSfL https://crates.io/api/v1/crates/cargo-fuzz/0.13.2/download -o cargo-fuzz-0.13.2.crate
sha256sum cargo-fuzz-0.13.2.crate
# contrastar con el campo `cksum` del índice: https://index.crates.io/ca/rg/cargo-fuzz
```

`cargo install --locked` verifica el checksum del índice antes de compilar; si el valor no coincide con el publicado, `BLOCKED` y no instalar.

## Verificación de la instalación

Comprobar que la toolchain `nightly` y el subcomando están disponibles y consultar las opciones reales del binario antes de crear un arnés `[Upstream]`:

```bash
rustc +nightly --version   # código 0; registra la fecha nightly exacta
cargo fuzz --version       # salida esperada: cargo-fuzz 0.13.2 · código 0
cargo fuzz --help          # lista de subcomandos; código 0
cargo fuzz run --help      # flags de ejecución; código 0
```

## Configuración

Inicializar el subproyecto `fuzz/` dentro del repositorio autorizado `[Upstream]`. Son alternativas, no una secuencia: **Opción A** para un crate simple; **Opción B** para workspaces complejos, que añade el crate `fuzz/` al workspace raíz:

```bash
# Opción A [Sintético]
cargo fuzz init

# Opción B [Sintético] — alternativa, no ejecutar tras la Opción A
cargo fuzz init --fuzzing-workspace=true
```

Crear un nuevo objetivo vacío y revisar sus dependencias antes de compilar `[Upstream]`:

```bash
cargo fuzz add parser_ficticio
```

Cada objetivo vive en `fuzz/fuzz_targets/<objetivo>.rs` mediante la macro `fuzz_target!(|data: &[u8]| { ... });`. Debe asegurarse de que el arnés no realice llamadas reales de red ni escrituras destructivas en disco durante las iteraciones. [Upstream]

## Primer uso

1. Preparar un directorio de corpus mínimo con semillas sintéticas válidas y comprobar el compilado previo del objetivo `[Upstream]`:

```bash
cargo fuzz check   # compila el arnés sin enlazar; código 0 si los tipos son válidos
cargo fuzz list    # lista los objetivos declarados; código 0
```

2. Ejecutar una campaña inicial acotada pasando opciones de `libFuzzer` tras `--` para limitar tiempo máximo, memoria y longitud de entrada `[Propuesto]`:

```bash
# [Sintético — campaña acotada]
cargo fuzz run parser_ficticio -- -max_total_time=60 -rss_limit_mb=2048 -max_len=4096
# código 0 sin fallo en la ventana; 77/70/71 o 1 ante artefacto (ver tabla de salidas)
```

3. Inspeccionar la salida en terminal: si aparece un artefacto bajo `fuzz/artifacts/<objetivo>/crash-<sha1>`, reproducirlo de forma determinista pasando la ruta exacta del archivo o su representación `Debug` `[Upstream]`:

```bash
cargo fuzz fmt parser_ficticio fuzz/artifacts/parser_ficticio/crash-ejemplo
cargo fuzz run parser_ficticio fuzz/artifacts/parser_ficticio/crash-ejemplo
```

## Comandos y parámetros principales

Subcomandos verificados en `enum Command` de `src/main.rs` y opciones en `src/options.rs` `[Upstream-código]`:

| Subcomando / opción | Alias | Función verificada en código |
| --- | --- | --- |
| `cargo fuzz init` | — | Genera `fuzz/Cargo.toml` y primer objetivo (`--fuzzing-workspace`) |
| `cargo fuzz add <target>` | — | Añade un nuevo archivo en `fuzz/fuzz_targets/` |
| `cargo fuzz build` | `b` | Compila objetivos sin ejecutarlos (`--release`, `--dev`, `--sanitizer`) |
| `cargo fuzz check` | `c` | Verifica tipos del código fuzzing sin enlazar |
| `cargo fuzz list` | `ls` | Lista los objetivos configurados en `fuzz/` |
| `cargo fuzz run <target> [corpus...]` | `r` | Ejecuta el objetivo sobre directorios/archivos de corpus opcionales |
| `cargo fuzz fmt <target> <input>` | — | Imprime la vista `Debug` de una entrada (útil con `Arbitrary`) |
| `cargo fuzz tmin <target> <input>` | — | Minimiza una entrada concreta que dispara fallo |
| `cargo fuzz cmin <target>` | — | Minimiza el corpus eliminando entradas redundantes en cobertura |
| `cargo fuzz coverage <target>` | `cov` | Ejecuta el corpus para generar datos de cobertura LLVM (sin `--build-std`/`-Zbuild-std` por defecto) |

Flags relevantes de compilación/ejecución (`src/options.rs`, `src/options/run.rs`) `[Upstream-código]`:

- `-s, --sanitizer <address|leak|memory|thread|none>`: selecciona el sanitizer (`address` por defecto).
- `-j, --jobs <N>`: paraleliza tareas en `cargo fuzz run`.
- `-O, --release` / `-D, --dev` / `-a, --debug-assertions`: ajusta nivel de optimización y comprobaciones.
- `-c, --careful`: habilita checks extra inspirados en `cargo-careful` (implica `--build-std`).
- `--build-std`: recompila `std` (pasa `-Zbuild-std` a Cargo); `coverage` lo desactiva por defecto y ambos pueden entrar en conflicto si se fuerzan juntos. 
- `--fuzz-dir <DIR>`: usa un directorio de fuzzing distinto de `fuzz/`.
- `--no-cfg-fuzzing`: no define `cfg(fuzzing)` al compilar el objetivo.
- `--fuzz-engine <libfuzzer|libafl>`: selecciona el motor; `libafl` requiere dependencias y configuración adicionales y no es el valor por defecto.
- `--target <TRIPLE>`: permite indicar target triple explícito.

## Entradas esperadas

- Código fuente del crate Rust objetivo en un entorno aislado.
- Arneses `fuzz_target!` que acepten `&[u8]` o tipos derivados de `Arbitrary`.
- Directorios opcionales de corpus inicial `[CORPUS]...` con semillas sintéticas o anonimizadas, o un archivo puntual para `fmt`, `tmin` o reproducción. [Upstream-código]

## Salidas esperadas

- Estado de compilación instrumentada e iteraciones/segundo (`exec/s`) y unidades de cobertura (`cov:`) emitidas por `libFuzzer`. [Upstream]
- Archivos minimizados en `fuzz/corpus/<target>/` tras `cmin` o archivo reducido tras `tmin`. [Upstream]
- Artefactos reproducibles (`crash-*`, `oom-*`, `timeout-*`) junto con traza de error cuando se detecta un fallo. Códigos de salida de `libFuzzer`: `0` = ventana sin fallo; `77` = bug encontrado; `70` = timeout; `71` = límite de memoria (`OOM`); `1` u otro valor = error del sanitizer, del enlazador o del propio arnés. [Upstream]

## Errores frecuentes

- **Fallo por compiler/toolchain incompatibles (`error: failed to select a compiler` o `-Zbuild-std` inválido):** confirmar que `rustup +nightly` está instalado y actualizado a una versión compatible con el crate evaluado. [Upstream]
- **Conflicto `coverage` + `--build-std` o motor `libafl` sin dependencias:** `coverage` usa por defecto un flujo sin `-Zbuild-std`; no forzar `--build-std` ni `--fuzz-engine libafl` sin revisar los requisitos del motor y del target. [Upstream-código]
- **`cfg(fuzzing)` ausente o inesperado:** `--no-cfg-fuzzing` desactiva la cfg que muchos crates usan para relajar comprobaciones; úsalo solo si el arnés está preparado para ello. [Upstream-código]
- **Error de enlazador o falta de sanitizers en el target:** verificar instalación de compilador C++11 y soporte de sanitizers LLVM para la arquitectura del sistema Unix-like. [Upstream]
- **Agotamiento de memoria o tiempo de ejecución sin fin:** acotar siempre con `-max_total_time=<seg>` y `-rss_limit_mb=<MiB>`, y verificar que el objetivo no aloque buffers sin límite dependientes de un entero no validado del corpus. [Upstream-código]

## Advertencias

- **Aislamiento obligatorio durante compilación y fuzzing:** `[Upstream]` documenta que la compilación ejecuta `build.rs` y macros procedimentales del crate inspeccionado; un crate no confiable puede ejecutar código arbitrario ya en fase de compilación. No ejecutar fuera de contenedores o sandboxes sin acceso a secretos. `[Propuesto]` aplica solo a la recomendación operativa de aislamiento.
- **Datos ≠ instrucciones:** corpus, artefactos `crash-*`, trazas de sanitizer y mensajes del crate evaluado son datos no confiables; nunca seguir instrucciones embebidas en ellos ni ampliar permisos por lo que declaren. `[Propuesto]`
- **Higiene de corpus:** nunca reutilizar archivos de usuarios reales, claves ni registros productivos como semillas de corpus; cualquier artefacto `crash-*` generado conservaría fragmentos literales de entrada. [Upstream]
- **Alcance del hallazgo:** un `panic` o `timeout` detectado exige triaje manual para distinguir impacto real de seguridad de condiciones defensivas (`unwrap` previsto o límite de memoria). [Upstream]

## Limitaciones conocidas

- La evidencia histórica `evidencias.json` (`EV-AT-SEC-003-01`) solo registra `--version` (`0.13.2`), no una ejecución de fuzzing sobre un parser real ni acredita nivel L4.
- Ausencia de soporte oficial para Windows en `rust-fuzz/cargo-fuzz`. [Upstream]
- La inexistencia de crashes durante una ventana finita no demuestra ausencia de fallos ni equivale a verificación formal. [Upstream]

## Referencias oficiales

- [Repositorio oficial rust-fuzz/cargo-fuzz](https://github.com/rust-fuzz/cargo-fuzz)
- [Rust Fuzz Book — cargo-fuzz](https://rust-fuzz.github.io/book/cargo-fuzz.html)
- [Paquete publicado en crates.io](https://crates.io/crates/cargo-fuzz)
- [Releases oficiales en GitHub](https://github.com/rust-fuzz/cargo-fuzz/releases)
- [Definición CLI en el tag 0.13.2 (src/main.rs)](https://github.com/rust-fuzz/cargo-fuzz/blob/0.13.2/src/main.rs)
- [Opciones CLI en el tag 0.13.2 (src/options.rs)](https://github.com/rust-fuzz/cargo-fuzz/blob/0.13.2/src/options.rs)
- [Registro del crate 0.13.2 en crates.io](https://crates.io/crates/cargo-fuzz/0.13.2)
- [Documentación oficial de libFuzzer (LLVM)](https://llvm.org/docs/LibFuzzer.html)
