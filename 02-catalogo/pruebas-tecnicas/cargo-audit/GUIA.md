# cargo-audit · Guía técnica de uso seguro

**ID de catálogo:** AT-SEC-005  
**Categoría Atlas:** Pruebas y auditoría técnica · Dependencias  
**Versión de referencia verificada:** `0.23.0` (tag oficial `cargo-audit/v0.23.0`, MSRV Rust `1.88`; desarrollo en `main` apunta a `0.24.0` con MSRV `1.95`)  
**Fecha de verificación documental:** 2026-12-08  
**Estado en este Atlas:** documentado hasta ATDS L3; no instalado ni ejecutado por EVOL Tool Atlas.

> **Aviso metodológico:** Nada de esta guía se ejecutó, descargó, compiló ni instaló desde EVOL Tool Atlas. Se distinguen explícitamente los hechos verificados en código fuente (`[Upstream-código]`), documentación oficial (`[Upstream]`), empaquetados (`[Distribución]`), flujos propuestos (`[Propuesto]`), ejemplos ilustrativos no ejecutados (`[Sintético]`) y registros históricos previos (`[Evidencia histórica]`).

## Introducción

`cargo-audit` es un subcomando de Cargo del proyecto RustSec que inspecciona el grafo de dependencias resuelto en `Cargo.lock` —o ejecutables compilados mediante `cargo audit bin`— frente a la base pública `rustsec/advisory-db` para informar vulnerabilidades conocidas (`RUSTSEC-*`), crates sin mantenimiento (`unmaintained`), problemas de solidez de memoria (`unsound`), avisos (`notice`) y versiones retiradas (`yanked`). `[Upstream]` `[Upstream-código]`

### Rectificación trazable sobre revisiones anteriores (`2026-12-08`)

Al contrastar la documentación previa con el código fuente exacto del tag `cargo-audit/v0.23.0` (`src/commands/audit.rs`, `src/commands/audit/binary_scanning.rs`, `src/config.rs`, `src/auditor.rs`, `src/presenter.rs`) se documentan tres precisiones técnicas sin alterar retrospectivamente `evidencias.json`:

1. **`--format <terminal|json|sarif>` y `--json`:** ambas opciones **existen** en `v0.23.0` (`output_format` y `output_json` en `AuditCommand`; si se pasan ambas, `--json` prevalece). No existe `--output`; los informes JSON/SARIF se capturan redirigiendo `stdout` (`> archivo.json`). La evidencia histórica `EV-AT-SEC-005-01` que empleó `--format json` usaba sintaxis válida de `v0.23.0`, aunque permanece fuera de L4 por procedencia externa de binario y fixtures. `[Upstream-código]` `[Evidencia histórica]`
2. **Colocación estricta de flags en `cargo audit bin`:** en `AuditCommand`, las opciones padre (`--db`, `--no-fetch`, `--stale`, `--json`, `--format`, `--deny`, `--ignore`, `--target-arch`, `--target-os`, `--no-yanked`, `--quiet`, `--color`, `--url`) **no** están marcadas como `global = true` en `clap`. Deben colocarse **antes** del subcomando `bin`, y solo las opciones de `BinCommand` (`--max-binary-size`, `--audit-data-size-limit`) van después de `bin`. `[Upstream-código]`
3. **Separación de versión para `--warn-unused-ignores`:** esta opción existe en la rama de desarrollo `main` (`0.24.0`, `src/commands/mod.rs`), pero **no** está presente en el release publicado `v0.23.0` (`src/commands/audit.rs`). `[Upstream-código]`

## Requisitos

- Toolchain Rust con Cargo disponible en el entorno aislado autorizado: **MSRV `1.88`** verificado para `cargo-audit` `0.23.0` en `cargo-audit/Cargo.toml` (`main` `0.24.0` declara `1.95`). `[Upstream-código]`
- Acceso Git a `https://github.com/rustsec/advisory-db` o una copia local previamente verificada y fechada de `advisory-db` para entornos sin salida a Internet. `[Upstream]`
- Un archivo `Cargo.lock` ya generado perteneciente al proyecto autorizado (o binario compilado para `cargo audit bin`). `[Upstream]`

## Dependencias

- Compilación Cargo bajo `edition = "2024"`: activa por defecto la feature `binary-scanning` (`object`, `rustc-demangle`, `syn`), mientras que `cargo audit fix` exige compilar con `--features=fix`. `[Upstream-código]`
- Transporte Git/HTTP mediante la crate `rustsec` al actualizar `~/.cargo/advisory-db` salvo que se invoque `--no-fetch`. `[Upstream]`

## Instalación manual

Instalación fijada por versión desde crates.io para `v0.23.0` (`[Upstream]`):

```bash
cargo install cargo-audit --locked --version 0.23.0
```

Con soporte experimental para `cargo audit fix` (`[Upstream]`):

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

`cargo-audit` busca automáticamente `~/.cargo/audit.toml` o `.cargo/audit.toml` en el proyecto. Su estructura `AuditConfig` en `src/config.rs` declara `#[serde(deny_unknown_fields)]`: cualquier clave o sección desconocida provoca error de carga en lugar de ignorarse. `[Upstream-código]`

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

*Nota interna confirmada en `src/config.rs` (`[Upstream-código]`):* al añadir `"unmaintained"` o `"unsound"` en `[output].deny` (o pasar `-D`), `cargo-audit` inserta automáticamente esa categoría en `informational_warnings` aunque la lista configurada no la incluyera; por defecto sin `informational_warnings` alerta sobre `unmaintained`, `unsound` y `notice`. En CLI, `--deny` añade elementos sobre `config.output.deny` y `--ignore` añade sobre `config.advisories.ignore`.

## Primer uso

En un directorio externo limpio (`/tmp/audit-work` o sandbox equivalente) para no cargar `.cargo/config.toml` del repositorio inspeccionado ni disparar resolución automática (`[Propuesto]`):

```bash
cargo audit --file /ruta/autorizada/Cargo.lock --json > /ruta/privada/audit-report.json
```

Para salida SARIF en CI o lectura desde entrada estándar (`--file -`, sin acceder al árbol del repositorio) (`[Upstream]` `[Propuesto]`):

```bash
cargo audit --file - --format sarif < /ruta/autorizada/Cargo.lock > /ruta/privada/audit.sarif
```

Para auditar un binario compilado en entorno desconectado, colocando los flags padre de `AuditCommand` **antes** de `bin` (`[Upstream-código]` `[Propuesto]`):

```bash
cargo audit --db ./advisory-db --no-fetch --stale --json bin --max-binary-size 104857600 /ruta/al/binario > /ruta/privada/audit-bin.json
```

## Comandos y parámetros principales

Parámetros verificados en `src/commands/audit.rs`, `binary_scanning.rs` y `update_db.rs` del tag `cargo-audit/v0.23.0` (`[Upstream-código]`):

| Opción / Subcomando | Dónde va | Efecto verificado en código `v0.23.0` |
| --- | --- | --- |
| `-f`, `--file <PATH>` | Flag padre (antes de subcomando) | Ruta al `Cargo.lock` o `-` para `STDIN` |
| `-d`, `--db <PATH>` | Flag padre (o en `update-db`) | Ruta local al repo Git de `advisory-db` (defecto `~/.cargo/advisory-db`) |
| `-n`, `--no-fetch` | Flag padre | Omite `git fetch` sobre la base local (`fetch = false`) |
| `--stale` | Flag padre | Permite usar copias con antigüedad > 90 días junto a `--no-fetch` |
| `--format <FORMAT>` | Flag padre | Formato de salida: `terminal`, `json` o `sarif` |
| `--json` | Flag padre | Activa JSON y prevalece sobre `--format` si ambos están presentes |
| `-D`, `--deny <TIPO>` | Flag padre (repetible) | Fuerza fallo (`exit 1`) en `warnings`, `unmaintained`, `unsound` o `yanked` |
| `--ignore <ID>` | Flag padre (repetible) | Excluye un `RUSTSEC-YYYY-NNNN` concreto |
| `--no-yanked` | Flag padre | Desactiva comprobación de crates retiradas en crates.io |
| `--target-arch` / `--target-os` | Flags padre (repetibles) | Filtran por variantes de la crate `platforms` (`x86_64`, `aarch64`, `linux`, `macos`, `windows`) |
| `-u`, `--url <URL>` | Flag padre (o en `update-db`) | URL alternativa del repositorio `advisory-db` |
| `-q`, `--quiet` / `-c`, `--color` | Flags padre | Silencia salida no crítica (`show_tree = false`) o fija `auto|always|never` |
| `bin [BIN_FLAGS] <RUTA...>` | Subcomando | Escanea uno o varios ejecutables; admite detrás `--max-binary-size <BYTES>` (defecto 100 MB, `0` = ilimitado) y `--audit-data-size-limit <BYTES>` (defecto 8 MB) |
| `update-db [-d PATH] [-u URL]` | Subcomando | Actualiza exclusivamente la copia Git de `advisory-db` sin auditar lockfiles |
| `fix [--file PATH] [--dry-run]` | Subcomando (feature `fix`) | Propone o aplica actualizaciones mínimas en `Cargo.toml` |

*Nota de versión:* `--warn-unused-ignores` solo existe en `main` (`0.24.0`, `mod.rs`) y falla con `unexpected argument` en `v0.23.0`. `[Upstream-código]`

## Entradas esperadas

- Archivo `Cargo.lock` resuelto (`--file <PATH>` o `--file -` por `STDIN`). `[Upstream-código]`
- Opcionalmente configuración `~/.cargo/audit.toml` o `.cargo/audit.toml` válida sin campos desconocidos, y espejo Git local de `advisory-db` para modo desconectado. `[Upstream-código]`
- Para `cargo audit [flags] bin`, ruta(s) a binarios ELF/Mach-O/PE (precisión completa cuando incluyen sección embebida por `cargo-auditable`; respaldo parcial por strings de pánico en caso contrario). `[Upstream]`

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

| Código | Comportamiento verificado (`audit.rs`, `auditor.rs`, `binary_scanning.rs`, `presenter.rs`) | Acción recomendada |
| --- | --- | --- |
| `0` | Auditoría completada sin vulnerabilidades activas ni avisos cubiertos por `--deny` (incluidas auto-advertencias de `cargo-audit` si `--deny warnings` no está activo). | Registrar JSON/SARIF, fecha y commit de `advisory-db` sin extrapolar seguridad universal. |
| `1` | **Doble causa:** (a) se detectó al menos una vulnerabilidad o aviso bajo `--deny` (incluidos avisos sobre la propia cadena de `cargo-audit` si `--deny warnings`), **o (b)** falló `git fetch` o la carga de `advisory-db` (`auditor.rs:64, 412, 420`). | Distinguir ambas causas revisando `stderr` y comprobando `vulnerabilities.found` / `warnings` en `stdout` antes de diagnosticar un hallazgo de seguridad. |
| `2` | Error al localizar/generar o analizar `Cargo.lock` (`locate_or_generate` / `audit_lockfile`), error de lectura en `cargo audit bin`, archivo `audit.toml` inválido (`deny_unknown_fields`), o error de sintaxis CLI en `clap`. | Corregir sintaxis/orden de flags (`flags` padre antes de `bin`), revisar existencia de `Cargo.lock` y validar claves de `audit.toml`. |

## Errores frecuentes

- **`unexpected argument '--db' found` al pasar `--db` detrás de `bin`:** en `v0.23.0` los flags de `AuditCommand` no son globales en `clap`; mover `--db`, `--no-fetch`, `--stale`, `--json` y `--format` **antes** de `bin`. `[Upstream-código]`
- **`unexpected argument '--output' found` o `--warn-unused-ignores`:** `--output` no existe (redirigir `> archivo.json`) y `--warn-unused-ignores` pertenece únicamente a `main` (`0.24.0`, no `v0.23.0`). `[Upstream-código]`
- **Exit `1` sin JSON en `stdout`:** fallo de red al clonar/actualizar `advisory-db` o repositorio corrupto en `~/.cargo/advisory-db`; pasar `--db <RUTA_LOCAL> --no-fetch` tras actualizar el espejo por canal seguro (o `--stale` documentando antigüedad). `[Upstream-código]`
- **Error `unknown field` al leer `audit.toml`:** `AuditConfig` usa `#[serde(deny_unknown_fields)]`; validar ortografía exacta de secciones y claves contra `audit.toml.example`. `[Upstream-código]`

## Advertencias

- **Riesgo de ejecución involuntaria en proyectos no confiables (`README.md`):** «Only run it on projects you trust. If `Cargo.lock` is missing, `cargo audit` runs `cargo update --workspace` to generate one, and Cargo can execute code from the project it runs in». Pasar `--file /ruta/exacta/Cargo.lock` e invocar siempre **desde un directorio externo limpio** para evitar la carga de `.cargo/config.toml` hostiles. `[Upstream]`
- No invocar `cargo audit fix` sin aprobación humana ni revisión posterior del diff y compilación. `[Upstream]`
- Un `exit 0` con `--no-fetch` o `--stale` únicamente descarta avisos hasta el commit exacto del espejo `advisory-db`; registrar siempre commit SHA y fecha de corte. `[Propuesto]`
- Tratar informes JSON/SARIF como sensibles si enumeran crates o rutas internas privadas. `[Propuesto]`

## Referencias oficiales

- [Repositorio oficial RustSec](https://github.com/rustsec/rustsec)
- [Sitio oficial de RustSec](https://rustsec.org/)
- [Base de datos RustSec Advisory Database](https://github.com/rustsec/advisory-db)
- [Ficha en crates.io (`cargo-audit`)](https://crates.io/crates/cargo-audit)
- [Release `cargo-audit/v0.23.0`](https://github.com/rustsec/rustsec/releases/tag/cargo-audit/v0.23.0)
- [CLI v0.23.0 (`src/commands/audit.rs`)](https://github.com/rustsec/rustsec/blob/cargo-audit/v0.23.0/cargo-audit/src/commands/audit.rs)
- [Subcomando `bin` v0.23.0 (`binary_scanning.rs`)](https://github.com/rustsec/rustsec/blob/cargo-audit/v0.23.0/cargo-audit/src/commands/audit/binary_scanning.rs)
- [Configuración `src/config.rs` (`v0.23.0`)](https://github.com/rustsec/rustsec/blob/cargo-audit/v0.23.0/cargo-audit/src/config.rs)
- [Ejemplo `audit.toml.example` (`v0.23.0`)](https://github.com/rustsec/rustsec/blob/cargo-audit/v0.23.0/cargo-audit/audit.toml.example)
- [Código fuente CLI en `main` (`src/commands/mod.rs`)](https://github.com/rustsec/rustsec/blob/main/cargo-audit/src/commands/mod.rs)

## Limitaciones conocidas

- Esta guía es estrictamente documental; no se ejecutó ni instaló `cargo-audit` en este entorno.
- El registro histórico `EV-AT-SEC-005-01` en `evidencias.json` se conserva íntegro sin alterar hechos pasados y sigue sin acreditar L4 bajo los contratos actuales (procedencia externa del binario y ausencia de artefacto local dentro de la ficha). `[Evidencia histórica]`
- `cargo audit` detecta avisos registrados en `advisory-db`; no detecta vulnerabilidades lógicas en código propio, fallos cero-día sin publicar ni código malicioso en `build.rs`. `[Propuesto]`
- `cargo audit bin` sin metadatos `cargo-auditable` recupera solo parte de las dependencias Rust y omite bibliotecas C enlazadas (como OpenSSL). `[Upstream]`
