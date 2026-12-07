# proptest · Guía técnica de uso seguro

**ID de catálogo:** AT-SEC-012  
**Categoría Atlas:** Pruebas y auditoría técnica · Property testing  
**Versión de referencia verificada:** 1.12.0 (publicación en crates.io el `2026-10-10`)  
**Fecha de verificación documental:** 2026-12-06  
**Estado en este Atlas:** documentado hasta ATDS L3; no instalado ni ejecutado por EVOL Tool Atlas.

> Aviso metodológico: Nada de esta guía se compiló, descargó, instaló ni ejecutó desde EVOL Tool Atlas.
> Los fragmentos y configuraciones proceden de `proptest-rs/proptest` ([Upstream] y [Upstream-código]) o
> corresponden a adaptaciones documentales propuestas ([Propuesto]).

## Introducción

`proptest` es una biblioteca de property-based testing para Rust inspirada en Python Hypothesis que genera entradas aleatorias según estrategias componibles por valor (`Strategy`), verifica invariantes expresadas con macros y reduce automáticamente cualquier contraejemplo fallido (shrinking) al caso mínimo reproducible. [Upstream]

La revisión documental de `2026-12-06` constató que el crate se encuentra en mantenimiento pasivo oficial con versión `1.12.0` en crates.io (aunque GitHub Releases solo alcanza hasta `0.9.6`) y bajo licencia dual `MIT OR Apache-2.0` declarada en `proptest/Cargo.toml`. [Upstream-código]

## Requisitos de integración

- Toolchain de Rust estable con Cargo y versión mínima soportada **MSRV `1.88`** (`edition = "2021"`), verificada en `proptest/Cargo.toml` y `.github/workflows/rust.yml`. [Upstream-código]
- Entorno de pruebas aislado para ejecutar `cargo test` sin efectos secundarios sobre sistema de archivos real, red ni estado compartido entre hilos de prueba. [Propuesto]
- Para compilación `no_std`, habilitar `default-features = false` junto con `alloc` (sin `std`, `fork` ni `timeout`). [Upstream-código]

## Autenticación y acceso

`proptest` es una biblioteca de desarrollo local escrita en Rust que se integra en el apartado `[dev-dependencies]` de `Cargo.toml`; no requiere tokens, claves API ni autenticación contra servicios remotos durante la ejecución de pruebas. [Upstream-código]

El único acceso de red opcional ocurre durante la descarga inicial desde crates.io al resolver `Cargo.lock`; en entornos cerrados o auditorías reproducibles debe utilizarse caché vendored o `--offline --locked`. [Propuesto]

## Instalación manual y disponibilidad

Añadir `proptest` como dependencia exclusiva de pruebas en `Cargo.toml` (sin instalar binarios globales, [Upstream]):

```toml
[dev-dependencies]
proptest = "1.12.0"
```

Variante con selección explícita de features sin `fork` ni `timeout` (`[Upstream-código]`):

```toml
[dev-dependencies]
proptest = { version = "1.12.0", default-features = false, features = ["std", "bit-set"] }
```

Disponibilidad por plataforma: el flujo de CI upstream `.github/workflows/rust.yml` ejecuta las pruebas en **Linux (`ubuntu-24.04`)** sobre Rust `1.88.0`, `stable`, `beta` y `nightly`; el funcionamiento en macOS y Windows se infiere del toolchain estándar de Rust, teniendo en cuenta que `fork` y `timeout` dependen de primitivas de subprocesos del sistema operativo. [Upstream-código]

Para verificar resolución y compilación en el entorno autorizado sin ejecutar pruebas (`cargo test --no-run`) [Upstream]:

```bash
cargo tree -i proptest
cargo test --no-run
```

## Configuración

Los parámetros por defecto definidos en `proptest/src/test_runner/config.rs` (`Config::default()`) establecen `cases: 256`, `max_local_rejects: 65_536`, `max_global_rejects: 1024`, `max_shrink_iters: u32::MAX`, `fork: false` y `timeout: 0`. [Upstream-código]

Variables de entorno verificadas en código (`config.rs`) para controlar una ejecución sin recompilar [Upstream-código]:

- `PROPTEST_CASES`: número de casos generados por propiedad (defecto `256`).
- `PROPTEST_RNG_SEED` y `PROPTEST_RNG_ALGORITHM`: fijan semilla y algoritmo del generador para reproducción exacta.
- `PROPTEST_MAX_LOCAL_REJECTS`, `PROPTEST_MAX_GLOBAL_REJECTS`, `PROPTEST_MAX_FLAT_MAP_REGENS`: acotan rechazos cuando se usan filtros `.prop_filter()`.
- `PROPTEST_MAX_SHRINK_ITERS`, `PROPTEST_MAX_SHRINK_TIME`, `PROPTEST_MAX_DEFAULT_SIZE_RANGE`: limitan coste del proceso de reducción y tamaños máximos de colecciones.
- `PROPTEST_FORK` y `PROPTEST_TIMEOUT`: habilitan aislamiento por subproceso y tiempo límite en milisegundos.
- `PROPTEST_DISABLE_FAILURE_PERSISTENCE`: desactiva escritura en `proptest-regressions/` cuando un entorno CI sea de solo lectura.

## Primer uso

Ejemplo mínimo verificando una propiedad conmutativa e invocación en Cargo (`[Upstream]` adaptada):

```rust
use proptest::prelude::*;

fn suma_modular(a: i32, b: i32) -> i32 {
    a.wrapping_add(b)
}

proptest! {
    #[test]
    fn conmutatividad_wrapping(a in any::<i32>(), b in any::<i32>()) {
        prop_assert_eq!(suma_modular(a, b), suma_modular(b, a));
    }
}
```

Ejecución acotada del test concreto desde terminal en el entorno aislado [Upstream]:

```bash
PROPTEST_CASES=256 cargo test conmutatividad_wrapping
```

## Ejemplos de llamada

Definición de estrategia personalizada con `prop_compose!` y configuración explícita mediante `Config::with_cases(512)` `[Upstream]`:

```rust
use proptest::prelude::*;

prop_compose! {
    fn par_ordenado(max: u16)(a in 0..=max)(x in Just(a), y in a..=max) -> (u16, u16) {
        (x, y)
    }
}

proptest! {
    #![proptest_config(ProptestConfig::with_cases(512))]

    #[test]
    fn mantiene_orden((x, y) in par_ordenado(1000)) {
        prop_assert!(x <= y);
    }
}
```

Reproducción con salida completa en pantalla para inspeccionar semillas y casos fallidos (`[Upstream]`):

```bash
PROPTEST_CASES=1000 cargo test -- --nocapture
```

## Entradas

- Estructuras y valores generados mediante estrategias integradas (`any::<T>()`, rangos `0..100u32`, expresiones regulares como `"\\PC*"`, `proptest::collection::vec(..., 0..64)`). [Upstream]
- Configuración programática `ProptestConfig` (estructura `Config` con campo `cases`, `failure_persistence`, `fork`, `timeout`) y variables de entorno `PROPTEST_*`. [Upstream-código]
- Archivos previos de regresión dentro de `proptest-regressions/<modulo>.txt`, leídos automáticamente antes de generar nuevos casos aleatorios. [Upstream]

## Respuestas y salidas

Cuando una invariante falla, `proptest` ejecuta shrinking iterativo sobre la entrada hasta hallar un contraejemplo mínimo e informa el valor reducido junto con los contadores `successes`, `local rejects` y `global rejects`; si está habilitada la persistencia (`FileFailurePersistence`), añade además una línea semilla en `proptest-regressions/`. `[Upstream]`

Esquema de resumen estructurado propuesto (`Config` + registro de ejecución para trazabilidad en auditorías, `[Propuesto]`):

```json
{
  "crate": "proptest",
  "version": "1.12.0",
  "config": {
    "cases": 256,
    "fork": false,
    "timeout_ms": 0,
    "max_local_rejects": 65536,
    "max_global_rejects": 1024
  },
  "status": "PROPUESTO_NO_EJECUTADO",
  "minimal_failing_input": null,
  "regression_file": "proptest-regressions/<modulo>.txt"
}
```

## Errores frecuentes

- **Error de compilación por MSRV:** `proptest` `1.12.0` declara `rust-version = "1.88"`; compiladores anteriores rechazan el crate y requieren actualizar Rust o fijar una versión compatible anterior según historial. [Upstream-código]
- **Fallo `TooManyRejects`:** uso excesivo de `.prop_filter()` que descarta demasiadas muestras generadas antes de alcanzar `max_local_rejects` (`65_536`) o `max_global_rejects` (`1024`); sustituir filtros amplios por estrategias constructivas (`prop_compose!`). [Upstream]
- **Tiempo excesivo durante shrinking o ejecución:** estrategias sin límite superior en colecciones (`Vec`, `String`) o `max_shrink_iters` ilimitado; acotar tamaños y definir `PROPTEST_MAX_SHRINK_TIME` o `PROPTEST_TIMEOUT` con feature `timeout`. [Upstream-código]
- **Regresión no reproducida en CI de solo lectura:** verificar que `proptest-regressions/` esté versionado en el repositorio o pasar `PROPTEST_RNG_SEED`. [Upstream]

## Límites de ejecución y recursos

- Por defecto el ejecutor corre `256` casos secuenciales sin `fork` ni `timeout` (`timeout: 0`, `fork: false`), por lo que un bucle infinito o un `panic`/abort nativo en FFI no se intercepta salvo que se habiliten explícitamente `PROPTEST_FORK=true` y `PROPTEST_TIMEOUT`. [Upstream-código]
- Al trabajar en CI con caché o almacenamiento de solo lectura, escribir archivos en `proptest-regressions/` puede fallar si no se desactiva mediante `PROPTEST_DISABLE_FAILURE_PERSISTENCE=1`. [Upstream-código]

## Advertencias

- No introducir credenciales reales, tokens de acceso ni datos personales en las estrategias generadoras ni versionar secretos capturados en `proptest-regressions/`. [Propuesto]
- Acotar explícitamente la cardinalidad de colecciones anidadas para impedir consumo desproporcionado de RAM durante la fase de generación o reducción. [Upstream]
- La superación de `N` iteraciones aleatorias incrementa confianza empírica pero **no equivale a una verificación formal exhaustiva** sobre el dominio de entrada completo. [Upstream]

## Referencias oficiales

- [Repositorio oficial (`proptest-rs/proptest`)](https://github.com/proptest-rs/proptest)
- [Libro oficial de proptest](https://proptest-rs.github.io/proptest/intro.html)
- [Documentación de la API en docs.rs](https://docs.rs/proptest/latest/proptest/)
- [Ficha del crate en crates.io (`proptest`)](https://crates.io/crates/proptest)
- [Manifiesto `proptest/Cargo.toml`](https://github.com/proptest-rs/proptest/blob/main/proptest/Cargo.toml)
- [Código fuente de configuración (`config.rs`)](https://github.com/proptest-rs/proptest/blob/main/proptest/src/test_runner/config.rs)

## Limitaciones conocidas

- Esta guía es documental; no se compiló ni ejecutó `proptest` desde EVOL Tool Atlas (`EV-AT-SEC-012-BLOCKED-01` permanece conservado en `evidencias.json`).
- El proyecto se encuentra bajo mantenimiento pasivo según su `README.md` y el listado de GitHub Releases no refleja versiones posteriores a `0.9.6`, requiriendo consultar crates.io y `Cargo.toml` para conocer la versión actual (`1.12.0`). [Upstream-código]
- El comportamiento en macOS y Windows no forma parte de la matriz visible en `.github/workflows/rust.yml` (`ubuntu-24.04`), aunque es consistente con el soporte estándar de Cargo salvo particularidades de `fork`. [Upstream-código]
