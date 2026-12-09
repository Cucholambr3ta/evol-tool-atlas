# cargo-audit · Guía técnica de uso seguro

**ID de catálogo:** AT-SEC-005  
**Categoría Atlas:** Pruebas y auditoría técnica · Dependencias  
**Versión de referencia verificada:** `0.23.0` (tag oficial `cargo-audit/v0.23.0`, MSRV Rust `1.88`; desarrollo en `main` apunta a `0.24.0` con MSRV `1.95`)  
**Fecha de verificación documental:** 2026-12-08  
**Estado en este Atlas:** documentado hasta ATDS L3; no instalado ni ejecutado por EVOL Tool Atlas.

> **Aviso metodológico:** Nada de esta guía se ejecutó, descargó, compiló ni instaló desde EVOL Tool Atlas. Se distinguen explícitamente los hechos verificados en código fuente (`[Upstream-código]`), documentación oficial (`[Upstream]`), empaquetados (`[Distribución]`), flujos propuestos (`[Propuesto]`), ejemplos ilustrativos no ejecutados (`[Sintético]`) y registros históricos previos (`[Evidencia histórica]`).

## Introducción

`cargo-audit` es un subcomando de Cargo del proyecto RustSec que inspecciona el grafo de dependencias resuelto en `Cargo.lock` —o ejecutables compilados mediante `cargo audit bin`— frente a la base pública `rustsec/advisory-db` para informar vulnerabilidades conocidas (`RUSTSEC-*`), crates sin mantenimiento (`unmaintained`), problemas de solidez de memoria (`unsound`), avisos (`notice`) y versiones retiradas (`yanked`). `[Upstream]` `[Upstream-código]`

### Rectificación trazable sobre código exacto `cargo-audit/v0.23.0` (`2026-12-08`)

Al contrastar la documentación previa con el código fuente exacto del tag `cargo-audit/v0.23.0` (`Cargo.toml`, `src/commands/audit.rs`, `binary_scanning.rs`, `fix.rs`, `update_db.rs`, `src/config.rs`, `src/auditor.rs`, `src/presenter.rs`) se documentan ocho precisiones verificables conservando intacto `evidencias.json`:

1. **`--format <terminal|json|sarif>` y `--json`:** ambas opciones existen en `v0.23.0` (`output_format` y `output_json` en `AuditCommand`; si se pasan ambas, `--json` prevalece). No existe `--output`; la captura se realiza redirigiendo `stdout` (`> archivo.json`). La evidencia histórica `EV-AT-SEC-005-01` (`--format json`) usaba sintaxis válida de `v0.23.0`, pero queda fuera de L4 por procedencia externa. `[Upstream-código]` `[Evidencia histórica]`
2. **Colocación no global en `AuditCommand`:** las opciones padre (`--db`, `--no-fetch`, `--stale`, `--json`, `--format`, `--deny`, `--ignore`, `--target-*`, `--no-yanked`, `--quiet`, `--color`, `--url`) no llevan `global = true` en `clap` y deben ir **antes** de `bin`, `fix` o `update-db`. Además, `AuditCommand.file` **no se propaga** a `FixCommand`: en `fix`, `--file` debe pasarse **detrás** de `fix` o se auditará silenciosamente `./Cargo.lock` (`fix.rs:15-36`). `[Upstream-código]`
3. **Alcance y compilación de `cargo audit fix`:** exige compilar con `--features=fix` (`Cargo.toml:45`, ausente en `default = ["binary-scanning"]`). Ejecuta `cargo update` en la carpeta padre de `Cargo.lock` y modifica **`Cargo.lock`** según los rangos semver permitidos por `Cargo.toml` —**no** edita `Cargo.toml` directamente (`fix.rs:77-158`). `[Upstream-código]`
4. **Unidades estrictas y bug verificado de `--max-binary-size 0`:** `max_binary_size` (`Option<u64>`) y `audit_data_size_limit` (`Option<usize>`) aceptan solo **enteros decimales en bytes** (`100 MiB = 104857600`, `8 MiB = 8388608`). Aunque el texto de `--help` en `binary_scanning.rs` afirma `use 0 for unlimited`, `auditor.rs` (`read_binary_with_limit`) evalúa `buffer.len() as u64 > limit` con `limit = 0` sin excepción especial, rechazando con `exit 2` cualquier binario no vacío si se pasa `0`. `[Upstream-código]`
5. **Interacción real entre `--no-fetch`, `--stale` e índice `crates.io` (`yanked`):** `--stale` solo controla el parámetro `ensure_fresh` dentro de `Repository::fetch` (cuando `fetch = true` o en `update-db`). Bajo `--no-fetch`, `Auditor::new` abre directamente `Database::open` **sin evaluar `--stale` ni la regla de 90 días**. Asimismo, si `[yanked].enabled = true` (defecto), con red descarga el índice de `crates.io` (`CachedIndex::fetch_as`), y bajo `--no-fetch` intenta abrir caché local en `CARGO_HOME` (`CachedIndex::open`); si falta, emite advertencia y omite comprobación `yanked`. El modo **verdaderamente offline y determinista** exige `--db <ESPEJO> --no-fetch` junto a `--no-yanked` o caché local preaprovisionada del índice `crates.io`. `[Upstream-código]`
6. **Matiz de `exit 2` en `cargo audit bin`:** además de errores de lectura/tamaño o `BinaryReport::None`, en `bin` la existencia de auto-advisories sobre `cargo-audit`/`rustsec` combinada con `--deny warnings` asigna `summary.errors_encountered = true` (`auditor.rs:202-207`) y provoca `exit 2` (frente a `exit 1` en lockfiles). `[Upstream-código]`
7. **Política de antigüedad en modo desconectado:** como `--no-fetch` no verifica caducidad, la antigüedad del espejo local `advisory-db` debe verificarse externamente (`git -C <ESPEJO> log -1 --format='%H %cI'`) antes de aceptar un `exit 0`. `[Propuesto]`
8. **Separación de versión para `--warn-unused-ignores`:** solo existe en `main` (`0.24.0`, `src/commands/mod.rs`), no en `v0.23.0`. `[Upstream-código]`

## Requisitos

- Toolchain Rust con Cargo disponible en el entorno aislado autorizado: **MSRV `1.88`** verificado para `cargo-audit` `0.23.0` en `cargo-audit/Cargo.toml` (`main` `0.24.0` declara `1.95`). `[Upstream-código]`
- Acceso Git a `https://github.com/rustsec/advisory-db` o una copia local previamente verificada y fechada de `advisory-db` (más caché local de índice `crates.io` en `CARGO_HOME` o uso explícito de `--no-yanked`) para entornos sin salida a Internet. `[Upstream-código]`
- Un archivo `Cargo.lock` ya generado perteneciente al proyecto autorizado (o binario compilado para `cargo audit bin`). `[Upstream]`
- **Autorizaciones externas independientes:** permiso de auditoría/consulta de solo lectura (`audit`, `fix --dry-run`), permiso de actualización de base/red (`update-db`) y permiso independiente de modificación (`fix` sin `--dry-run`). `[Propuesto]`

## Dependencias

- Compilación Cargo bajo `edition = "2024"`: activa por defecto la feature `binary-scanning` (`object`, `rustc-demangle`, `syn`), mientras que `cargo audit fix` exige compilar explícitamente con `--features=fix`. `[Upstream-código]`
- Transporte Git/HTTP mediante la crate `rustsec` al actualizar `~/.cargo/advisory-db` salvo `--no-fetch`, y consulta al índice de paquetes de `crates.io` salvo `--no-yanked` / `[yanked] enabled = false`. `[Upstream-código]`

## Instalación manual

Instalación fijada por versión desde crates.io para `v0.23.0` (`[Upstream]`):

```bash
cargo install cargo-audit --locked --version 0.23.0
```

Con soporte opcional para `cargo audit fix` (`[Upstream-código]`):

```bash
cargo install cargo-audit --locked --version 0.23.0 --features=fix
```

Empaquetados documentados en `README.md` (`[Distribución]`):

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

Para CI sin compilación desde fuentes existen releases binarias precompiladas del tag `cargo-audit/v0.23.0` en GitHub. `[Upstream]`

## Plataformas y compatibilidad

Matriz binaria configurada en `.github/workflows/release.yml` para `cargo-audit/v0.23.0` (`[Upstream]`):

- **Linux:** `x86_64-unknown-linux-gnu`, `x86_64-unknown-linux-musl`, `aarch64-unknown-linux-gnu`, `armv7-unknown-linux-gnueabihf`.
- **macOS:** `x86_64-apple-darwin`, `aarch64-apple-darwin`.
- **Windows:** `x86_64-pc-windows-msvc`.

## Verificación de la instalación

Comprobar binario disponible, versión y árbol real de opciones de la versión instalada antes de planificar una corrida (`[Upstream]`):

```bash
cargo audit --version
cargo audit --help
cargo audit bin --help
```

## Configuración

`cargo-audit` busca automáticamente `~/.cargo/audit.toml` o `.cargo/audit.toml` en el directorio de trabajo actual (sin flag `--config` en `v0.23.0`). Su estructura `AuditConfig` en `src/config.rs` declara `#[serde(deny_unknown_fields)]`: cualquier clave o sección desconocida provoca error de carga en lugar de ignorarse. `[Upstream-código]`

Ejemplo completo compatible con `v0.23.0` (`[Upstream]` basado en `audit.toml.example`):

```toml
# .cargo/audit.toml (v0.23.0 · deny_unknown_fields activo)
[advisories]
ignore = [] # Ej.: ["RUSTSEC-2022-0013"] tras análisis de impacto firmado
informational_warnings = ["unmaintained", "unsound", "notice"]
severity_threshold = "low" # "none" | "low" | "medium" | "high" | "critical"

[database]
path = "~/.cargo/advisory-db"
url = "https://github.com/RustSec/advisory-db.git"
fetch = true
stale = false

[output]
deny = ["unsound", "yanked"] # También admite "warnings" o "unmaintained"
format = "terminal"          # "terminal" | "json" | "sarif"
quiet = false
show_tree = true

[target]
arch = ["x86_64"]
os = ["linux"]

[yanked]
enabled = true
update_index = true
```

*Reglas internas confirmadas en `src/config.rs` y `src/auditor.rs` (`[Upstream-código]`):*
- Al añadir `"unmaintained"` o `"unsound"` en `[output].deny` (o pasar `-D`), `cargo-audit` inserta automáticamente esa categoría en `informational_warnings` aunque la lista configurada no la incluyera; `--deny warnings` expande a todas las categorías (`DenyOption::all()`).
- En entorno air-gapped sin caché de índice `crates.io` en `CARGO_HOME`, fijar `[yanked] enabled = false` (o pasar `--no-yanked` en CLI), o bien sincronizar previamente dicha caché y fijar `update_index = false` junto con `database.fetch = false`.

### Política explícita de aceptación de antigüedad de `advisory-db` (`[Propuesto]`)

Como `--no-fetch` desactiva `Repository::fetch` y no evalúa caducidad ni `--stale`, comprobar la fecha del último commit del espejo (`git -C <ESPEJO> log -1 --format='%H %cI'`) antes de cada auditoría offline:

| Antigüedad del espejo `advisory-db` | Calificación operativa | Criterio para puerta CI / release |
| --- | --- | --- |
| `<= 7 días` | Vigente estándar | Válido para dictamen ordinario registrando commit SHA y fecha de corte |
| `8–30 días` | Condicional | No recomendable en producción crítica; declarar la ventana ciega y registrar siempre el commit SHA y la fecha de corte del espejo (`git -C <ESPEJO> log -1 --format='%H %cI'`) |
| `> 30 días` (y crítico `> 90 días`, umbral *stale* upstream) | Obsoleta | **Rechazar aprobación automática con `exit 0`:** exigir sincronización previa del espejo por canal seguro o excepción escrita firmada y fechada por el propietario, registrando commit SHA y fecha de corte junto a la decisión |

## Primer uso

En un directorio externo limpio (`/tmp/audit-work` o sandbox equivalente) para no cargar `.cargo/config.toml` ni `.cargo/audit.toml` hostiles ni disparar resolución automática (`[Propuesto]`):

```bash
cargo audit --file /ruta/autorizada/Cargo.lock --json > /ruta/privada/audit-report.json
```

Para salida SARIF en CI o lectura desde entrada estándar (`--file -`, sin acceder al árbol del repositorio) (`[Upstream]` `[Propuesto]`):

```bash
cargo audit --file - --format sarif < /ruta/autorizada/Cargo.lock > /ruta/privada/audit.sarif
```

Para auditar de forma verdaderamente offline un binario compilado colocando los flags padre **antes** de `bin`, fijando `--no-yanked` (si no hay caché de índice crates.io) y especificando `--max-binary-size` en **enteros decimales en bytes** (nunca `0` en `v0.23.0`) (`[Upstream-código]` `[Propuesto]`):

```bash
cargo audit --db ./advisory-db --no-fetch --no-yanked --json \
  bin --max-binary-size 157286400 /ruta/al/binario > /ruta/privada/audit-bin.json
```

Para simular parches sin modificar archivos en un proyecto autorizado y confiable (`--features=fix` compilado y `--file` **después** de `fix`):

```bash
cargo audit --db ./advisory-db --no-fetch --no-yanked fix --file /ruta/autorizada/Cargo.lock --dry-run
```

## Comandos y parámetros principales

Parámetros verificados en `src/commands/audit.rs`, `binary_scanning.rs`, `fix.rs` y `update_db.rs` del tag `cargo-audit/v0.23.0` (`[Upstream-código]`):

| Opción / Subcomando | Dónde va | Efecto verificado en código `v0.23.0` |
| --- | --- | --- |
| `-f`, `--file <PATH>` | Flag padre (audit lockfile) o tras `fix` | Ruta al `Cargo.lock` o `-` para `STDIN`; en `fix` **no** hereda el `-f` padre (`fix.rs`) |
| `-d`, `--db <PATH>` | Flag padre (o tras `update-db`) | Ruta local al repo Git de `advisory-db` (defecto `~/.cargo/advisory-db`) |
| `-n`, `--no-fetch` | Flag padre | Omite `Repository::fetch` y actualización de índice `crates.io`; abre DB local sin comprobar caducidad |
| `--stale` | Flag padre | Desactiva el bloqueo > 90 días en `Repository::fetch` (`fetch = true` u `update-db`); **sin efecto bajo `--no-fetch`** |
| `--format <FORMAT>` | Flag padre | Formato de salida: `terminal`, `json` o `sarif` |
| `--json` | Flag padre | Activa JSON y prevalece sobre `--format` si ambos están presentes |
| `-D`, `--deny <TIPO>` | Flag padre (repetible) | Fuerza fallo en `warnings`, `unmaintained`, `unsound` o `yanked` (`warnings` activa todas) |
| `--ignore <ID>` | Flag padre (repetible) | Excluye un `RUSTSEC-YYYY-NNNN` concreto |
| `--no-yanked` | Flag padre | Desactiva comprobación de crates retiradas en el índice de `crates.io` |
| `--target-arch` / `--target-os` | Flags padre (repetibles) | Filtran por variantes de la crate `platforms` (`x86_64`, `aarch64`, `linux`, `macos`, `windows`) |
| `-u`, `--url <URL>` | Flag padre (o tras `update-db`) | URL alternativa del repositorio `advisory-db` |
| `-q`, `--quiet` / `-c`, `--color` | Flags padre | Silencia salida informativa (`show_tree = false`) o fija `auto\|always\|never` |
| `bin [BIN_FLAGS] <RUTA...>` | Subcomando (`binary-scanning`) | Admite detrás `--max-binary-size <BYTES>` (`u64` entero decimal, defecto `104857600` = `100 MiB`; bug con `0` en `v0.23.0`) y `--audit-data-size-limit <BYTES>` (`usize`, defecto `8388608` = `8 MiB`) |
| `update-db [-d PATH] [-u URL]` | Subcomando | Actualiza exclusivamente la copia Git de `advisory-db` sin auditar lockfiles (`--stale` va antes si aplica) |
| `fix [--file PATH] [--dry-run]` | Subcomando (feature `fix`) | Ejecuta `cargo update` en el directorio del `Cargo.lock` para actualizar **solo `Cargo.lock`** dentro de los rangos de `Cargo.toml` |

*Nota de versión:* `--warn-unused-ignores` solo existe en `main` (`0.24.0`, `src/commands/mod.rs`) y falla con `unexpected argument` en `v0.23.0`. `[Upstream-código]`

## Entradas esperadas

- Archivo `Cargo.lock` resuelto (`--file <PATH>` o `--file -` por `STDIN`, o `--file <PATH>` detrás de `fix`). `[Upstream-código]`
- Opcionalmente configuración `~/.cargo/audit.toml` o `.cargo/audit.toml` válida sin campos desconocidos, espejo Git local de `advisory-db` con fecha/commit verificados y caché local del índice `crates.io` en `CARGO_HOME` si no se pasa `--no-yanked`. `[Upstream-código]`
- Para `cargo audit [flags] bin`, ruta(s) a binarios ELF/Mach-O/PE (precisión completa cuando incluyen sección embebida por `cargo-auditable`; recuperación parcial desde mensajes de pánico en caso contrario). `[Upstream]`

## Salidas esperadas

- **Salida textual (defecto):** lista de vulnerabilidades `RUSTSEC-*`, crate/versión, URL, árbol inverso de dependencias, parches disponibles y bloque de `warnings` (`unmaintained`, `unsound`, `notice`, `yanked`). `[Upstream]`
- **Salida JSON (`--json` o `--format json` por `stdout`) y SARIF (`--format sarif`):** esquema estructurado capturable mediante redirección `> archivo.json`. `[Upstream-código]`

Ejemplo de estructura JSON (`[Sintético — ejemplo ilustrativo, no ejecutado en EVOL Tool Atlas]`):

```json
{
  "database": {
    "advisory-count": 720,
    "last-commit": "0000000000000000000000000000000000000000",
    "last-updated": "2026-12-08T00:00:00Z"
  },
  "lockfile": { "dependency-count": 42 },
  "settings": { "target_arch": [], "target_os": [], "severity": null, "ignore": [] },
  "vulnerabilities": { "found": false, "count": 0, "list": [] },
  "warnings": { "unmaintained": [], "unsound": [], "yanked": [] }
}
```

### Códigos de salida verificados en código fuente (`v0.23.0`)

| Subcomando | Código `0` | Código `1` | Código `2` |
| --- | --- | --- | --- |
| **Lockfile (`audit.rs`)** | Sin vulnerabilidades activas ni avisos denegados | Vulnerabilidad o aviso denegado (incluidos auto-avisos si `--deny warnings`) **o** fallo `git fetch` / apertura de `advisory-db` (`auditor.rs:64,412,420`) | Error al localizar/generar o analizar `Cargo.lock`, `audit.toml` inválido o error CLI `clap` |
| **Binarios (`bin`, `binary_scanning.rs`)** | Binario escaneado sin vulnerabilidades ni avisos denegados | `vulnerabilities_found` **o** fallo en `Auditor::new` al cargar/actualizar `advisory-db` | Error de lectura de binario, exceso de `--max-binary-size` / `--audit-data-size-limit`, ausencia de metadatos (`BinaryReport::None`), **auto-aviso denegado en `cargo-audit`** (`auditor.rs:202-207`) o error `clap`/`audit.toml` |
| **Parches (`fix.rs`)** | Sin vulnerabilidades, `--dry-run` con todas parcheables o corrida `fix` terminada | `--dry-run` encontró vulnerabilidades sin parche compatible | Error cargando `Cargo.lock`, error al ejecutar `cargo update` o error CLI/configuración |
| **Base (`update-db.rs`)** | Espejo `advisory-db` actualizado y cargado | Fallo en `Repository::fetch` o carga de `advisory-db` (`auditor.rs:412,420`) | Error CLI `clap` o `audit.toml` inválido |

## Errores frecuentes

- **`unexpected argument '--db' found` o `--file` ignorado en `fix`:** `AuditCommand` en `v0.23.0` no usa `global = true`; mover `--db`, `--no-fetch`, `--json` y `--format` **antes** de `bin`/`fix`, y colocar `--file <PATH>` **detrás** de `fix`. `[Upstream-código]`
- **Fallo en `--max-binary-size` (`invalid digit` o rechazo con `0`):** usar solo **enteros decimales en bytes** (`157286400` para `150 MiB`, `188743680` para `180 MiB`, `262144000` para `250 MiB`), nunca sufijos (`150M`), y **no pasar `0`** en `v0.23.0` por el bug en `read_binary_with_limit` (`buffer.len() as u64 > 0`). `[Upstream-código]`
- **`unexpected argument '--output'` o `--warn-unused-ignores`:** `--output` no existe (usar `> archivo.json`) y `--warn-unused-ignores` existe solo en `main` (`0.24.0`). `[Upstream-código]`
- **Exit `1` sin JSON en `stdout`:** fallo al clonar/actualizar o abrir `advisory-db`; verificar `stderr` y en modo desconectado usar `--db <ESPEJO> --no-fetch --no-yanked` (o caché `crates.io`) controlando externamente la antigüedad del espejo. `[Upstream-código]`
- **Error `unknown field` al leer `audit.toml`:** `AuditConfig` usa `#[serde(deny_unknown_fields)]`; validar secciones y claves exactas contra `audit.toml.example`. `[Upstream-código]`

## Advertencias

- **Riesgo de ejecución involuntaria en proyectos no confiables (`README.md`):** «Only run it on projects you trust. If `Cargo.lock` is missing, `cargo audit` runs `cargo update --workspace` to generate one, and Cargo can execute code from the project it runs in». Pasar `--file /ruta/exacta/Cargo.lock` e invocar siempre **desde un directorio externo limpio** para evitar la carga de `.cargo/config.toml` y `.cargo/audit.toml` locales. `[Upstream]`
- **Autorizaciones separadas para `cargo audit fix`:** lanzar `fix` sin `--dry-run` modifica `Cargo.lock` mediante `cargo update` y requiere autorización de modificación independiente, proyecto confiable, revisión del diff y ejecución de pruebas posterior. `[Upstream-código]` `[Propuesto]`
- Un `exit 0` con `--no-fetch` no comprueba antigüedad ni consulta el índice remoto de `crates.io`; registrar siempre commit SHA, fecha de corte y estado `yanked`, rechazando espejos > 30 días en gates críticos sin excepción firmada. `[Propuesto]`
- Tratar informes JSON/SARIF como sensibles si enumeran crates o rutas internas privadas. `[Propuesto]`

## Referencias oficiales

- [Repositorio oficial RustSec](https://github.com/rustsec/rustsec)
- [Sitio oficial de RustSec](https://rustsec.org/)
- [Base de datos RustSec Advisory Database](https://github.com/rustsec/advisory-db)
- [Ficha en crates.io (`cargo-audit`)](https://crates.io/crates/cargo-audit)
- [Release `cargo-audit/v0.23.0`](https://github.com/rustsec/rustsec/releases/tag/cargo-audit/v0.23.0)
- [Manifiesto `Cargo.toml` (`v0.23.0`)](https://github.com/rustsec/rustsec/blob/cargo-audit/v0.23.0/cargo-audit/Cargo.toml)
- [CLI v0.23.0 (`src/commands/audit.rs`)](https://github.com/rustsec/rustsec/blob/cargo-audit/v0.23.0/cargo-audit/src/commands/audit.rs)
- [Subcomando `bin` v0.23.0 (`binary_scanning.rs`)](https://github.com/rustsec/rustsec/blob/cargo-audit/v0.23.0/cargo-audit/src/commands/audit/binary_scanning.rs)
- [Subcomando `fix` v0.23.0 (`fix.rs`)](https://github.com/rustsec/rustsec/blob/cargo-audit/v0.23.0/cargo-audit/src/commands/audit/fix.rs)
- [Núcleo `src/auditor.rs` (`v0.23.0`)](https://github.com/rustsec/rustsec/blob/cargo-audit/v0.23.0/cargo-audit/src/auditor.rs)
- [Presentador y salida `src/presenter.rs` (`v0.23.0`)](https://github.com/rustsec/rustsec/blob/cargo-audit/v0.23.0/cargo-audit/src/presenter.rs)
- [Configuración `src/config.rs` (`v0.23.0`)](https://github.com/rustsec/rustsec/blob/cargo-audit/v0.23.0/cargo-audit/src/config.rs)
- [Ejemplo `audit.toml.example` (`v0.23.0`)](https://github.com/rustsec/rustsec/blob/cargo-audit/v0.23.0/cargo-audit/audit.toml.example)
- [Código fuente CLI en `main` (`src/commands/mod.rs`)](https://github.com/rustsec/rustsec/blob/main/cargo-audit/src/commands/mod.rs)

## Limitaciones conocidas

- Esta guía es estrictamente documental; no se ejecutó ni instaló `cargo-audit` en este entorno.
- El registro histórico `EV-AT-SEC-005-01` en `evidencias.json` se conserva íntegro sin alterar hechos pasados y sigue sin acreditar L4 bajo los contratos actuales (procedencia externa del binario y ausencia de artefacto local dentro de la ficha). `[Evidencia histórica]`
- `cargo audit` detecta avisos registrados en `advisory-db`; no detecta vulnerabilidades lógicas en código propio, fallos cero-día sin publicar ni código malicioso en `build.rs`. `[Propuesto]`
- `cargo audit bin` sin metadatos `cargo-auditable` recupera solo parte de las dependencias Rust y omite bibliotecas C enlazadas (como OpenSSL); además, en `v0.23.0` `--max-binary-size 0` rechaza binarios no vacíos por bug en `auditor.rs`. `[Upstream-código]`
