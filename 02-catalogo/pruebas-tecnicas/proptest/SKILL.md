---
name: atlas-proptest
description: Guía operativa para diseñar y revisar pruebas de propiedades con proptest (AT-SEC-012) en crates Rust autorizados con estrategias acotadas, reproducibilidad y sin ejecución desde EVOL Tool Atlas.
---

# proptest — skill documental de property-based testing para Rust (AT-SEC-012)

## Cuándo usar esta skill

- Cuando un agente de desarrollo o auditoría técnica necesite diseñar, estructurar o revisar tests basados en propiedades para parsers, codecs, máquinas de estado o invariantes de lógica pura en Rust.
- Cuando se requiera acotar el espacio de entradas, evitar fallos de `TooManyRejects`, fijar semillas deterministas en CI o gestionar regresiones en `proptest-regressions/`.
- No usar para reemplazar tests unitarios de requisitos concretos, ni para generar datos reales con efectos secundarios sobre red o sistema de archivos en producción.

## Entradas mínimas

- Identificación escrita del crate o módulo Rust autorizado, función pura o interfaz aislada bajo prueba e invariantes explícitas a verificar.
- Verificación previa de versión del compilador Rust (`MSRV 1.88+` requerido por `proptest` `1.12.0`) y licencia dual `MIT OR Apache-2.0`.
- Presupuesto máximo de ejecución (`PROPTEST_CASES`, `PROPTEST_TIMEOUT`, límite de tamaño en colecciones generadas) y definición de datos sintéticos seguros.

## Procedimiento

1. Confirmar autorización del repositorio objetivo, comprobar que la versión de Rust cumple el mínimo `1.88` requerido por `proptest` `1.12.0` y verificar que los tests propuestos actúan exclusivamente en memoria con datos sintéticos.
2. Declarar `proptest = "1.12.0"` en `[dev-dependencies]` dentro del `Cargo.toml` del entorno aislado y validar resolución sin ejecutar código mediante `cargo tree -i proptest` y `cargo test --no-run`.
3. Construir estrategias constructivas con `prop_compose!` y rangos explícitamente acotados (por ejemplo tamaños máximos de `Vec` y `String`), evitando filtros `.prop_filter()` restrictivos que puedan agotar `max_local_rejects`.
4. Implementar la macro `proptest!` con aserciones deterministas sobre la invariante del componente y ejecutar un ensayo controlado fijando `PROPTEST_CASES` (referencia `256`) y `PROPTEST_MAX_SHRINK_ITERS` cuando sea necesario limitar duración.
5. Si aparece un fallo reducido, conservar el archivo generado en `proptest-regressions/`, registrar la semilla `PROPTEST_RNG_SEED` y validar que ningún artefacto de regresión contenga datos sensibles ni rutas privadas.
6. Documentar en el informe de la prueba externa versión de `rustc` y `proptest`, comando literal, variables `PROPTEST_*`, código de salida, limitaciones y hashes SHA-256 antes de proponer adopción.

## Salidas esperadas

- Especificación o código de tests basados en propiedades con estrategias acotadas e invariantes trazables por función.
- Registro reproducible con variables de entorno aplicadas (`PROPTEST_CASES`, `PROPTEST_RNG_SEED`), código de salida, contraejemplo mínimo si hubo fallo y archivo `proptest-regressions/`.
- Evaluación de cobertura dentro del dominio muestreado con limitaciones explícitas sin extrapolar verificación formal exhaustiva.

## Guardrails obligatorios

- Prohibido ejecutar `cargo test` ni instalar `proptest` desde EVOL Tool Atlas ni desde su PWA; esta skill es estrictamente documental y no otorga permisos implícitos de ejecución.
- Prohibido introducir credenciales, claves privadas, direcciones internas o datos personales reales dentro de estrategias de generación o archivos de regresión versionados.
- Acotar siempre cardinalidad y profundidad máxima en estrategias recursivas o colecciones para prevenir agotamiento de memoria o CPU en entornos CI.
- Detener la prueba y reportar estado `BLOCKED` cuando el entorno no alcance Rust `1.88+`, el componente bajo prueba tenga efectos laterales no aislables o falte autorización escrita.
- Si `PROPTEST_FORK=true` o `PROPTEST_TIMEOUT` se utilizan por riesgo de bloqueo en el código evaluado, comprobar antes la compatibilidad de subprocesos en el sistema operativo destino.

## Evidencia y trazabilidad

- Mantener los casos propuestos etiquetados como `propuesto_no_ejecutado` mientras no exista ejecución experimental verificable en un entorno autorizado externo.
- No alterar ni eliminar el registro histórico `EV-AT-SEC-012-BLOCKED-01` mientras no se sustituya por una ejecución externa legítima documentada bajo el esquema `evol-tool-atlas/evidencias/1` con artefactos dentro de la ficha y hashes SHA-256 válidos.
- Nunca declarar `PASS` basándose únicamente en revisión estática o compilación `--no-run`.

## Referencias

- [Repositorio oficial (`proptest-rs/proptest`)](https://github.com/proptest-rs/proptest)
- [Libro oficial de proptest](https://proptest-rs.github.io/proptest/intro.html)
- [Documentación de la API (`docs.rs`)](https://docs.rs/proptest/latest/proptest/)
- [Ficha en crates.io (`proptest`)](https://crates.io/crates/proptest)
- [Configuración fuente (`config.rs`)](https://github.com/proptest-rs/proptest/blob/main/proptest/src/test_runner/config.rs)
