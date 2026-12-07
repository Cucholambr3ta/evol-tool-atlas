---
name: atlas-cargo-audit
description: Guía operativa para planificar y ejecutar auditorías documentadas con cargo-audit (AT-SEC-005) sobre Cargo.lock o binarios Rust autorizados, con salida JSON trazable y sin ejecución desde EVOL Tool Atlas.
---

# cargo-audit — skill documental de auditoría de dependencias Rust (AT-SEC-005)

## Cuándo usar

- Cuando un agente o ingeniero necesite diseñar, preparar o revisar una auditoría de dependencias Rust contra RustSec Advisory Database sobre un `Cargo.lock` o binario ejecutable propio o explícitamente autorizado.
- Cuando se requiera verificación offline en laboratorio mediante espejo local de `advisory-db` (`--db` y `--no-fetch`), o exportación estructurada JSON en integración continua.
- No usar para escanear repositorios ajenos no confiables ejecutando resolución automática de Cargo, ni como único control sustitutivo de auditoría de código fuente o revisión de licencias.

## Entradas mínimas

- Identificación escrita del proyecto autorizado, ubicación explícita de su archivo `Cargo.lock` (o ruta del binario para `cargo audit bin`) y autorización del propietario.
- Versión fijada de `cargo-audit` (referencia `0.23.0`), toolchain Rust compatible (`1.88+` en `v0.23.0`) y ubicación de `rustsec/advisory-db` (en línea o copia local con fecha/commit).
- Criterios de aceptación (`--deny`), arquitectura/OS objetivo (`--target-arch`, `--target-os`) y directorio de trabajo externo donde guardar los informes JSON.

## Procedimiento

1. Confirmar autorización por escrito y comprobar la presencia de un archivo `Cargo.lock` explícito antes de preparar ningún comando, situando la ejecución en un directorio externo al repositorio inspeccionado para impedir lectura de configuraciones locales no confiables de Cargo.
2. Verificar en el entorno autorizado la versión disponible con `cargo audit --version` y, si opera sin salida a Internet, registrar el commit SHA y fecha de la copia local de `rustsec/advisory-db`.
3. Ejecutar la auditoría acotada en solo lectura pasando explícitamente `--file` y los filtros de plataforma cuando correspondan, capturando la salida JSON por `stdout` (`cargo audit --file /ruta/autorizada/Cargo.lock --json > audit.json`, ya que el flag `--output` no existe en `AuditCommand`).
4. Si el artefacto autorizado es un binario compilado sin lockfile, utilizar `cargo audit bin --no-fetch --db ./advisory-db --json /ruta/al/binario > audit-bin.json`, dejando constancia de si fue compilado con `cargo auditable`.
5. Revisar manualmente cada aviso `RUSTSEC-*` devuelto verificando ruta de dependencia transitiva, versión fija, características habilitadas y aplicabilidad real antes de recomendar actualizaciones o exenciones con `--ignore`.
6. Si un resultado debe conservarse en un entorno que integre resultados reales externos, registrar versión, comando exacto, código de salida, fecha, entorno y hash SHA-256 de los artefactos dentro del esquema `evol-tool-atlas/evidencias/1` sin sobrescribir ni alterar evidencias históricas.

## Salidas esperadas

- Informe JSON estructurado (`audit.json`) generado desde `stdout` y acompañado de su hash SHA-256, fecha de consulta y commit de `advisory-db`.
- Tabla de hallazgos clasificando vulnerabilidades aplicables, avisos `unmaintained`/`unsound`/`yanked` y falsos positivos por arquitectura o feature no utilizada.
- Recomendación documentada de actualización, mitigación o rechazo, junto con condiciones de parada si `Cargo.lock` está ausente o la base local supera el límite de antigüedad admitido.

## Guardrails obligatorios

- Prohibido ejecutar `cargo audit` directamente dentro de directorios de repositorios no confiables o sin `Cargo.lock`: si falta `Cargo.lock`, `cargo audit` invoca `cargo update --workspace` y Cargo puede ejecutar código arbitrario vía `build.rs`. Usar siempre `--file` desde un directorio externo seguro.
- Prohibido utilizar `cargo audit fix` para mutar `Cargo.toml` o `Cargo.lock` automáticamente sin aprobación explícita, revisión de diff y revalidación completa de compilación y pruebas.
- Esta skill es exclusivamente documental y no concede permiso implícito de ejecución automática ni autoriza descargar, instalar o correr `cargo-audit` desde EVOL Tool Atlas ni desde su PWA.
- Limitar cualquier ejemplo o validación preliminar a lockfiles de proyectos propios, sintéticos o entornos desechables autorizados, sin incluir secretos, rutas privadas sensibles ni datos personales en los informes.
- Detener la evaluación y marcar estado `BLOCKED` si falta autorización, no existe `Cargo.lock`, falta el espejo local de `advisory-db` en modo offline o no se dispone de toolchain compatible.

## Evidencia y trazabilidad

- Separar estrictamente los casos propuestos (`estado: "propuesto_no_ejecutado"`) de cualquier prueba funcional real; nunca declarar `PASS` sin ejecución verificable ni fabricar resultados L4.
- Para documentar una ejecución real realizada externamente, usar `evol-tool-atlas/evidencias/1` incluyendo comando literal, versión, fecha ISO, entorno, salida guardada dentro de la ficha y su SHA-256 verificable.
- La ausencia de ejecución local o el uso de fixtures sintéticos debe mantenerse clasificada según el contrato de integridad del Atlas (no presentar evidencia histórica de fixtures como certificación en producción).

## Referencias

- [Repositorio oficial RustSec (`rustsec/rustsec`)](https://github.com/rustsec/rustsec)
- [Sitio oficial RustSec](https://rustsec.org/)
- [Base de avisos (`rustsec/advisory-db`)](https://github.com/rustsec/advisory-db)
- [Paquete en crates.io (`cargo-audit`)](https://crates.io/crates/cargo-audit)
- [Código fuente CLI (`cargo-audit/src/commands/mod.rs`)](https://github.com/rustsec/rustsec/blob/main/cargo-audit/src/commands/mod.rs)
