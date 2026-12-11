# cargo-audit · Evol Tool Atlas

**ID de catálogo:** AT-SEC-005  
**Categoría:** Pruebas y auditoría técnica · Dependencias  
**Verificación documental:** 2026-12-08 (tag `cargo-audit/v0.23.0`).  
**Versión de referencia:** 0.23.0 (`MSRV 1.88`, rama `main` en desarrollo `0.24.0` con `MSRV 1.95`).  
**Estado:** fuente, CLI (`audit.rs`, `binary_scanning.rs`, `fix.rs`, `update_db.rs`, `auditor.rs`, `presenter.rs`, `config.rs`) y release verificados; instalación y ejecución local NO realizadas.

## Utilidad para auditoría técnica

Inspección reproducible y de solo lectura de archivos `Cargo.lock` y binarios compilados (`cargo audit bin`, especialmente con `cargo-auditable`) frente a `rustsec/advisory-db` para detectar vulnerabilidades conocidas, crates `unsound`, `unmaintained` o retirados (`yanked`), con salida JSON/SARIF, política declarativa `audit.toml` y parcheo controlado de `Cargo.lock` (`fix` bajo `--features=fix` con permiso independiente).

## Fuente original

- Repositorio RustSec: https://github.com/rustsec/rustsec
- Sitio de RustSec: https://rustsec.org/
- Base de avisos: https://github.com/rustsec/advisory-db
- Paquete en crates.io: https://crates.io/crates/cargo-audit

## Datos técnicos

- **Licencia:** `Apache-2.0 OR MIT` (`cargo-audit/Cargo.toml`); `CC0-1.0` para `rustsec/advisory-db`.
- **Plataformas:** Linux (`x86_64 GNU/musl`, `aarch64`, `armv7`), macOS (`x86_64`, `aarch64`) y Windows (`x86_64 MSVC`).
- **Requisitos:** `Cargo.lock` explícito (o binario Rust para `cargo audit bin`), copia local fechada de `advisory-db` (con política de frescura), estrategia `yanked` en modo offline (`--no-yanked` o caché `CARGO_HOME`) y directorio externo limpio para lockfiles no confiables.
- **Particularidades CLI `v0.23.0`:** flags padre (`--db`, `--no-fetch`, `--stale`, `--json`, `--format`, `--deny`, `--no-yanked`) deben anteceder a `bin`/`fix`/`update-db`; en `fix`, `--file` va detrás de `fix` y actualiza solo `Cargo.lock` (con `--features=fix`); `--max-binary-size` exige enteros en bytes (bug conocido con `0`); `--warn-unused-ignores` solo existe en `main` (`0.24.0`).

## Recursos técnicos

- [Guía técnica](GUIA.md) — sintaxis verificada en código `v0.23.0`, precedencia `clap`, bug de `--max-binary-size 0`, modo verdaderamente offline, política de antigüedad de base, `audit.toml`, códigos `0`/`1`/`2` y ejemplo JSON sintético.
- [Skill para agentes](SKILL.md) — árbol de decisión, colocación exacta de flags, autorizaciones independientes de lectura vs modificación, recuperación de errores y protección contra `build.rs` y prompt injection.
- [Casos de uso](casos-uso.json) — escenarios propuestos (`propuesto_no_ejecutado`).
- [Evidencias históricas](evidencias.json) — registro externo previo conservado sin modificación retroactiva.

## Riesgos / restricciones

- Si falta `Cargo.lock` (o al ejecutar `fix`), Cargo puede invocar `cargo update` y ejecutar scripts `build.rs` o cargar `.cargo/config.toml` locales.
- En `v0.23.0`, `exit 1` en lockfile ocurre tanto por hallazgos/políticas como por error de fetch/carga de `advisory-db`; en `bin`, el auto-aviso denegado retorna `exit 2`.
- `--no-fetch` no evalúa `--stale` ni caducidad de 90 días y omite descargar el índice `crates.io`; un espejo obsoleto (> 30 días) no es apto para gate sin excepción firmada.
- Separar siempre permisos de ejecución de solo lectura frente a modificación de `Cargo.lock` (`cargo audit fix`).

## Validación pendiente

- Instalación mediante método autorizado en entorno aislado.
- Compatibilidad con arquitectura local, espejo offline con frescura verificada y estrategia `yanked`.
- Prueba funcional acotada y reproducible (L4 externo) sin modificar el inventario histórico sin autorización.

**Importante:** no se ha copiado software de terceros ni se ha ejecutado la herramienta desde este repositorio.
