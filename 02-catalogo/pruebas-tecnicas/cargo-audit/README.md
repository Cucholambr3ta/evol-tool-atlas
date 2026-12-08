# cargo-audit · Evol Tool Atlas

**ID de catálogo:** AT-SEC-005  
**Categoría:** Pruebas y auditoría técnica · Dependencias  
**Verificación documental:** 2026-12-08 (tag `cargo-audit/v0.23.0`).  
**Versión de referencia:** 0.23.0 (`MSRV 1.88`, rama `main` en desarrollo `0.24.0` con `MSRV 1.95`).  
**Estado:** fuente, CLI (`audit.rs` / `binary_scanning.rs` / `config.rs`) y release verificados; instalación y ejecución local NO realizadas.

## Utilidad para auditoría técnica

Inspección reproducible y de solo lectura de archivos `Cargo.lock` y binarios compilados (`cargo audit bin`, especialmente con `cargo-auditable`) frente a `rustsec/advisory-db` para detectar vulnerabilidades conocidas, crates `unsound`, `unmaintained` o retirados (`yanked`), con salida JSON/SARIF y política declarativa `audit.toml`.

## Fuente original

- Repositorio RustSec: https://github.com/rustsec/rustsec
- Sitio de RustSec: https://rustsec.org/
- Base de avisos: https://github.com/rustsec/advisory-db
- Paquete en crates.io: https://crates.io/crates/cargo-audit

## Datos técnicos

- **Licencia:** `Apache-2.0 OR MIT` (`cargo-audit/Cargo.toml`); `CC0-1.0` para `rustsec/advisory-db`.
- **Plataformas:** Linux (`x86_64 GNU/musl`, `aarch64`, `armv7`), macOS (`x86_64`, `aarch64`) y Windows (`x86_64 MSVC`).
- **Requisitos:** `Cargo.lock` explícito (o binario Rust para `cargo audit bin`), copia local o acceso Git a `advisory-db` y ejecución en directorio externo seguro para lockfiles no confiables.
- **Particularidades CLI `v0.23.0`:** admite `--format <terminal|json|sarif>` y `--json` (prevalece `--json`), las opciones padre (`--db`, `--no-fetch`, `--stale`, `--json`, `--format`, `--deny`) deben anteceder a `bin`, no existe `--output` y `--warn-unused-ignores` solo existe en `main` (`0.24.0`).

## Recursos técnicos

- [Guía técnica](GUIA.md) — sintaxis verificada en código `v0.23.0`, precedencia `clap`, `audit.toml`, códigos de salida `0`/`1`/`2` y ejemplo JSON sintético.
- [Skill para agentes](SKILL.md) — árbol de decisión, colocación exacta de flags, recuperación de errores y protección contra `build.rs` y prompt injection.
- [Casos de uso](casos-uso.json) — escenarios propuestos (`propuesto_no_ejecutado`).
- [Evidencias históricas](evidencias.json) — registro externo previo conservado sin modificación retroactiva.

## Riesgos / restricciones

- Si falta `Cargo.lock`, `cargo audit` invoca `cargo update --workspace` (puede ejecutar scripts `build.rs` del repositorio analizado).
- En `v0.23.0`, tanto un hallazgo de seguridad como un fallo al abrir o actualizar `advisory-db` devuelven código de salida `1`.
- La base de avisos requiere actualización controlada; un espejo obsoleto produce falsos negativos.
- No ejecutar `cargo audit fix` sin aprobación explícita ni revisión previa de diff y pruebas.

## Validación pendiente

- Instalación mediante método autorizado en entorno aislado.
- Compatibilidad con arquitectura local y estrategia de espejo offline de `advisory-db`.
- Prueba funcional acotada y reproducible (L4 externo) sin modificar el inventario histórico sin autorización.

**Importante:** no se ha copiado software de terceros ni se ha ejecutado la herramienta desde este repositorio.
