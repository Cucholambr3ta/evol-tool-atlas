# cargo-audit · Guía técnica de uso seguro

**ID de catálogo:** AT-SEC-005  
**Categoría Atlas:** Pruebas y auditoría técnica · Dependencias  
**Versión de referencia verificada:** 0.23.0 (release publicada; `0.24.0` declarada en `Cargo.toml` de `main`)  
**Fecha de verificación documental:** 2026-12-06  
**Estado en este Atlas:** documentado hasta ATDS L3; no instalado ni ejecutado por EVOL Tool Atlas.

> Aviso metodológico: Nada de esta guía se ejecutó, descargó, compiló ni instaló desde EVOL Tool Atlas.
> Todos los comandos proceden de la documentación oficial y del código fuente de `rustsec/rustsec`
> ([Upstream] y [Upstream-código]), o bien constituyen adaptaciones documentales propuestas ([Propuesto]) y
> empaquetados de distribución citados en el README oficial ([Distribución]).

## Introducción

`cargo-audit` es un subcomando de Cargo desarrollado bajo el proyecto RustSec que inspecciona el grafo resuelto en `Cargo.lock` (o binarios Rust compilados mediante el subcomando `bin`) frente a la base de avisos pública `rustsec/advisory-db` para informar vulnerabilidades conocidas, crates sin mantenimiento (`unmaintained`), problemas de seguridad de memoria (`unsound`) y versiones retiradas (`yanked`). [Upstream]

En la revisión documental de `2026-12-06` respecto al registro previo de `2026-11-25` se corrigió una discrepancia detectada en el código fuente (`cargo-audit/src/commands/mod.rs`): la opción `--output` no existe en `AuditCommand`, por lo que la salida JSON obtenida con `--json` se redirige mediante `stdout` (`> audit.json`). [Upstream-código]

## Requisitos

- Toolchain de Rust estable con Cargo disponible en el entorno autorizado: MSRV `1.88` para la versión publicada `cargo-audit` `0.23.0` en crates.io, y `1.95` declarada para `0.24.0` en `cargo-audit/Cargo.toml` de la rama `main`. [Upstream-código]
- Acceso Git a `https://github.com/rustsec/advisory-db` o una copia local previamente verificada de la base de avisos para entornos aislados o sin salida a Internet. [Upstream]
- Un archivo `Cargo.lock` válido perteneciente a un proyecto autorizado y de confianza (o un binario ELF/Mach-O/PE para `cargo audit bin`). [Upstream]

## Dependencias

- Subcomando compilado con Rust (`edition = "2024"` en rama `main`); la compilación estándar activa por defecto la característica `binary-scanning` (`object`, `rustc-demangle`, `syn`), mientras que la suborden experimental `fix` requiere compilar explícitamente con `--features=fix`. [Upstream-código]
- En entornos de compilación sin binarios precompilados, Cargo resuelve las dependencias del grafo RustSec (incluyendo transporte Git/HTTP para actualizar `advisory-db` si no se utiliza `--no-fetch`). [Upstream]

## Instalación manual

Método oficial vía Cargo (`v0.23.0` en crates.io, [Upstream]):

```bash
cargo install cargo-audit --locked --version 0.23.0
```

Con soporte experimental para `cargo audit fix` ([Upstream]):

```bash
cargo install cargo-audit --locked --version 0.23.0 --features=fix
```

Empaquetados documentados en el README oficial ([Distribución]):

```bash
# Alpine Linux
apk add cargo-audit

# Arch Linux
pacman -S cargo-audit

# macOS (Homebrew)
brew install cargo-audit

# OpenBSD
pkg_add cargo-audit
```

Para reducir exposición en CI también existen releases oficiales binarias en GitHub (`cargo-audit/v0.23.0`) configuradas en `.github/workflows/release.yml`. [Upstream-código]

## Plataformas y compatibilidad

El flujo oficial `.github/workflows/release.yml` genera artefactos binarios probados para las plataformas siguientes [Upstream-código]:

- **Linux:** `x86_64-unknown-linux-gnu`, `x86_64-unknown-linux-musl`, `aarch64-unknown-linux-gnu` y `armv7-unknown-linux-gnueabihf`.
- **macOS:** `x86_64-apple-darwin` y `aarch64-apple-darwin`.
- **Windows:** `x86_64-pc-windows-msvc`.

Además, el `README.md` oficial documenta disponibilidad mediante gestores de paquetes en Alpine, Arch Linux y OpenBSD. [Upstream]

## Verificación de la instalación

Comprobar que el subcomando quedó disponible en `$CARGO_HOME/bin` o en el `PATH` del entorno aislado y consultar sus opciones soportadas [Upstream]:

```bash
cargo audit --version
cargo audit --help
```

## Configuración

La configuración por defecto busca `Cargo.lock` en el directorio actual y clona o actualiza `~/.cargo/advisory-db`. Se puede fijar configuración reproducible en un archivo `audit.toml` o mediante parámetros explícitos en entornos sin conexión [Upstream]:

```bash
cargo audit --db ./advisory-db --no-fetch --stale --json > audit.json
```

Para ignorar un aviso concreto tras análisis de impacto documentado (o configurarlo en `audit.toml`), se admite repetición de `--ignore` junto con `--warn-unused-ignores=true` para detectar exenciones obsoletas [Upstream-código]:

```bash
cargo audit --ignore RUSTSEC-2017-0001 --warn-unused-ignores=true
```

## Primer uso

En un directorio externo limpio, auditar explícitamente el `Cargo.lock` autorizado sin ejecutar resolución automática de Cargo ni modificar el proyecto [Upstream] [Propuesto]:

```bash
cargo audit --file /ruta/autorizada/Cargo.lock --json > audit-report.json
```

Auditoría estándar en la raíz de un crate propio ya confiable [Upstream]:

```bash
cargo audit
```

## Comandos y parámetros principales

Parámetros confirmados en `AuditCommand` (`cargo-audit/src/commands/mod.rs`) [Upstream-código]:

- `-f`, `--file <PATH>`: ruta al `Cargo.lock` objetivo (acepta `-` para leer desde `STDIN`).
- `-d`, `--db <PATH>`: ruta local al repositorio Git de `advisory-db`.
- `-n`, `--no-fetch`: omite `git fetch` sobre la base local; combinable con `--stale` para aceptar copias antiguas en laboratorio controlado.
- `--no-yanked`: omite la verificación de versiones retiradas en crates.io.
- `-D`, `--deny <TIPO>`: hace fallar el proceso ante avisos de tipo `warnings`, `unmaintained`, `unsound` o `yanked`.
- `--ignore <ADVISORY_ID>`: excluye un identificador `RUSTSEC-YYYY-NNNN` repetible.
- `--target-arch <ARCH>` y `--target-os <OS>`: filtran avisos según `target_arch` / `target_os` de la crate `platforms` (por ejemplo `x86_64`, `aarch64`, `linux`, `macos`, `windows`).
- `--json`: emite el informe completo en formato JSON por salida estándar (`stdout`).
- `-q`, `--quiet` y `-c`, `--color <auto|always|never>`: control de verbosidad y color.
- Subcomandos: `cargo audit bin <RUTA_BINARIO>` para auditar ejecutables (más preciso si fueron compilados con `cargo auditable`), `cargo audit fix --dry-run` (experimental con feature `fix`) y `cargo audit update-db`.

## Entradas esperadas

- Un archivo `Cargo.lock` resuelto (por archivo directo `--file` o por flujo estándar `-f -`). [Upstream-código]
- Opcionalmente un árbol `audit.toml` con filtros de plataforma (`[target]`), exenciones y política de base de datos, más un repositorio local `advisory-db` en modo offline. [Upstream]
- Para `cargo audit bin`, rutas a archivos binarios ejecutables locales (generando mayor precisión cuando contienen secciones insertadas por `cargo auditable`; en ausencia de dichas secciones intenta recuperar dependencias desde mensajes de panic, omitiendo librerías C como OpenSSL y parte de las dependencias optimizadas). [Upstream]

## Salidas esperadas

- **Salida humana interactiva (por defecto):** listado de identificadores `RUSTSEC-*`, crate afectada, versión instalada, título, severidad, ruta del árbol de dependencias, estado de parche disponible y advertencias de paquetes `unmaintained`, `unsound` o `yanked`. [Upstream]
- **Salida JSON (`--json` vía `stdout`):** documento estructurado con metadatos de la base de datos (`database`), inventario del lockfile y matriz de vulnerabilidades (`vulnerabilities.list`) y advertencias (`warnings`), apto para archivo y trazabilidad en CI. [Upstream]
- **Códigos de salida:** distinto de cero cuando existen vulnerabilidades activas o avisos incluidos en `--deny`; un aviso en una dependencia transitiva no implica automáticamente explotabilidad sin revisar su uso real. [Upstream]

## Errores frecuentes

- **Fallo de red al actualizar `advisory-db`:** usar `--db <RUTA_LOCAL> --no-fetch` (y `--stale` únicamente bajo control temporal documentado) tras actualizar la copia de `advisory-db` por un canal autorizado. [Upstream]
- **Ausencia de `Cargo.lock` en el proyecto:** `cargo audit` intentará ejecutar `cargo update --workspace`, lo que dispara resolución de manifiestos Cargo; generar o copiar previamente el `Cargo.lock` en un entorno aislado seguro. [Upstream]
- **Ruido por avisos específicos de otro sistema operativo o arquitectura:** acotar mediante `--target-os` y `--target-arch` usando los nombres exactos del crate `platforms` (`macos`, `linux`, `aarch64`, etc.). [Upstream]
- **Error de opción desconocida al pasar `--output`:** `--output` no está definido en `AuditCommand`; capturar `stdout` con redirección shell (`> audit.json`). [Upstream-código]

## Advertencias

- **Advertencia oficial sobre proyectos no confiables (`README.md`):** «Only run it on projects you trust. If `Cargo.lock` is missing, `cargo audit` runs `cargo update --workspace` to generate one, and Cargo can execute code from the project it runs in». Para inspeccionar un proyecto no confiable, pasar explícitamente `--file path/to/Cargo.lock` e invocar el comando **desde un directorio externo** para evitar que Cargo lea configuraciones `.cargo/config.toml` del repositorio objetivo. [Upstream]
- No usar `cargo audit fix` sin inspeccionar el diff de `Cargo.toml` y `Cargo.lock` ni revalidar compilación y pruebas. [Upstream]
- Mantener actualizada `advisory-db` y registrar fecha/commit del espejo local cuando se trabaje offline para acotar la ventana de falsos negativos. [Upstream]
- Conservar como sensible la salida JSON si el lockfile contiene nombres internos de crates privados antes de compartir informes externamente. [Propuesto]

## Referencias oficiales

- [Repositorio oficial RustSec](https://github.com/rustsec/rustsec)
- [Sitio oficial de RustSec](https://rustsec.org/)
- [Base de datos RustSec Advisory Database](https://github.com/rustsec/advisory-db)
- [Ficha en crates.io (`cargo-audit`)](https://crates.io/crates/cargo-audit)
- [Release `cargo-audit/v0.23.0`](https://github.com/rustsec/rustsec/releases/tag/cargo-audit/v0.23.0)
- [Código fuente CLI (`AuditCommand`)](https://github.com/rustsec/rustsec/blob/main/cargo-audit/src/commands/mod.rs)

## Limitaciones conocidas

- Esta guía es puramente documental; el registro histórico `EV-AT-SEC-005-01` en `evidencias.json` conserva pruebas previas sobre fixtures sintéticos (`0.23.0`), pero no acredita nivel L4 bajo los contratos actuales por falta de artefacto binario local en la ficha.
- `cargo audit` evalúa avisos registrados en `advisory-db`; no detecta vulnerabilidades lógicas en código propio, fallos cero-día sin aviso publicado ni sustituye una revisión de cadena de suministro completa. [Propuesto]
- `cargo audit bin` sin metadatos `cargo-auditable` recupera solo una fracción de las dependencias Rust y omite dependencias C embebidas. [Upstream]
