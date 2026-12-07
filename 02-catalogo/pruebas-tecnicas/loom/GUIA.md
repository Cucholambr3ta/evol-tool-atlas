# Loom · Guía técnica de uso seguro

**ID de catálogo:** AT-SEC-006  
**Categoría Atlas:** Pruebas y auditoría técnica · Concurrencia  
**Versión de referencia verificada:** 0.7.3 (release publicada el `2026-11-08`)  
**Fecha de verificación documental:** 2026-12-06  
**Estado en este Atlas:** documentado hasta ATDS L3; no instalado ni ejecutado por EVOL Tool Atlas.

> Aviso metodológico: Nada de esta guía se compiló, descargó, instaló ni ejecutó desde EVOL Tool Atlas.
> Los fragmentos y parámetros proceden de `tokio-rs/loom` ([Upstream] y [Upstream-código]) o representan
> ejemplos documentales propuestos ([Propuesto]).

## Introducción

`Loom` es una biblioteca de model checking y verificación determinista de concurrencia para Rust que ejecuta repetidamente una prueba acotada permutando las intercalaciones (interleavings) válidas bajo un subconjunto del modelo de memoria C11, aplicando reducción dinámica de estado basada en técnicas CDSChecker. [Upstream]

La revisión documental de `2026-12-06` confirmó la release `v0.7.3` bajo licencia `MIT`, acotó la compatibilidad probada por CI a Linux (`ubuntu-latest`) por su dependencia de `generator 0.8.1`, y documentó los límites internos del runtime verificados en código (`MAX_THREADS = 5` y `MAX_ATOMIC_HISTORY = 7`). [Upstream-código]

## Requisitos de integración

- Toolchain de Rust estable con Cargo y versión mínima soportada **MSRV `1.73`** (`edition = "2021"`). [Upstream-código]
- Separación condicional de primitivas de sincronización (`Arc`, `AtomicUsize`, `Mutex`, `thread`) mediante `#[cfg(loom)]` para sustituir `std::sync` por `loom::sync` y `loom::thread` durante la verificación. [Upstream]
- Entorno de ejecución aislado (preferentemente Linux x86_64/arm64 validado en CI) debido al uso de conmutación de pilas (`generator = "0.8.1"`). [Upstream-código]

## Autenticación y acceso

`Loom` se integra localmente como dependencia condicional `[target.'cfg(loom)'.dependencies]` en el `Cargo.toml` del crate evaluado; no utiliza tokens, cuentas externas ni servicios de red en tiempo de ejecución. [Upstream-código]

En entornos desconectados o de auditoría reproducible, resolver las dependencias `cfg-if`, `scoped-tls` y `generator` mediante caché vendored y compilar con `--locked --offline`. [Propuesto]

## Instalación manual y disponibilidad

Declarar `Loom` bajo la sección condicional de `Cargo.toml` (sin binario global ni impacto en compilaciones normales, [Upstream]):

```toml
[target.'cfg(loom)'.dependencies]
loom = "0.7.3"
```

Para habilitar persistencia de puntos de control en exploraciones largas (`[Upstream-código]`):

```toml
[target.'cfg(loom)'.dependencies]
loom = { version = "0.7.3", features = ["checkpoint", "futures"] }
```

Disponibilidad por plataforma: `.github/workflows/ci.yml` valida el proyecto en `ubuntu-latest` (Linux); la viabilidad en otros sistemas operativos o arquitecturas depende de `generator = "0.8.1"` y no está cubierta por la matriz de CI upstream. [Upstream-código]

Verificación de resolución y compilación condicional sin ejecutar código (`--no-run`, [Propuesto]):

```bash
RUSTFLAGS="--cfg loom" cargo tree -i loom
RUSTFLAGS="--cfg loom" cargo test --no-run
```

## Configuración

En el código del crate objetivo se define habitualmente un módulo adaptador (`mod sync`) que reexporta `loom::sync` y `loom::thread` cuando `cfg(loom)` está activo, y `std::sync` / `std::thread` en compilaciones ordinarias. [Upstream]

Variables de entorno implementadas en `src/model.rs` para ajustar exploración y presupuestos de recursos `[Upstream-código]`:

- `LOOM_MAX_PREEMPTIONS`: límite de preemptions exploradas por ejecución.
- `LOOM_MAX_BRANCHES` y `LOOM_MAX_PERMUTATIONS`: cotas máximas de ramificaciones e intercalaciones antes de detener el modelo.
- `LOOM_MAX_DURATION`: límite temporal en segundos para cortar exploraciones costosas.
- `LOOM_CHECKPOINT_FILE` y `LOOM_CHECKPOINT_INTERVAL`: guardado periódico del estado (requiere feature `checkpoint`).
- `LOOM_LOCATION=1` y `LOOM_LOG=trace`: habilitan trazado de ubicaciones fuente exactas e historial detallado en stderr ante una falla.

## Primer uso

Modelo mínimo documentado detectando una condición de carrera entre incremento no atómico compuesto por `load(Acquire)` y `store(Release)` (`[Upstream]`):

```rust
use loom::sync::Arc;
use loom::sync::atomic::AtomicUsize;
use loom::sync::atomic::Ordering::{Acquire, Relaxed, Release};
use loom::thread;

#[test]
#[should_panic]
fn incremento_concurrente_inseguro() {
    loom::model(|| {
        let num = Arc::new(AtomicUsize::new(0));
        let ths: Vec<_> = (0..2)
            .map(|_| {
                let num = num.clone();
                thread::spawn(move || {
                    let curr = num.load(Acquire);
                    num.store(curr + 1, Release);
                })
            })
            .collect();

        for th in ths {
            th.join().unwrap();
        }
        assert_eq!(2, num.load(Relaxed));
    });
}
```

Comando de compilación y ejecución con optimizaciones habilitadas (`--release` es importante porque la exploración realiza numerosas iteraciones, [Upstream]):

```bash
RUSTFLAGS="--cfg loom" cargo test --test incremento_concurrente_inseguro --release
```

## Ejemplos de llamada

Ejecución acotada mediante `loom::model::Builder` cuando se requiere fijar límites explícitos dentro del propio test y diagnóstico con `LOOM_LOCATION=1` `[Upstream-código]`:

```rust
use loom::model::Builder;
use loom::sync::atomic::{AtomicBool, Ordering};
use loom::sync::Arc;
use loom::thread;

#[test]
fn modelo_con_limites() {
    let mut builder = Builder::new();
    builder.preemption_bound = Some(2);
    builder.check(|| {
        let flag = Arc::new(AtomicBool::new(false));
        let f2 = flag.clone();
        let h = thread::spawn(move || f2.store(true, Ordering::Release));
        let _v = flag.load(Ordering::Acquire);
        h.join().unwrap();
    });
}
```

Invocación de diagnóstico focalizado ante un fallo reproducible (`[Upstream]`):

```bash
LOOM_LOCATION=1 LOOM_MAX_PREEMPTIONS=2 RUSTFLAGS="--cfg loom" cargo test --release modelo_con_limites
```

## Entradas

- Clausuras deterministas pasadas a `loom::model(|| { ... })` o `Builder::check(|| { ... })` que emplean exclusivamente tipos de `loom::sync`, `loom::thread` o `loom::future`. [Upstream]
- Variables de entorno `LOOM_MAX_*`, `LOOM_LOCATION`, `LOOM_LOG` y bandera de compilación `RUSTFLAGS="--cfg loom"`. [Upstream-código]
- Archivo JSON de punto de control definido en `LOOM_CHECKPOINT_FILE` cuando se habilita la feature `checkpoint` (`serde_json`). [Upstream-código]

## Respuestas y salidas

Cuando la ejecución descubre una intercalación que viola una aserción, provoca pánico o alcanza un deadlock, el test termina en pánico indicando el número de iteración exacta y, si se habilitó `LOOM_LOCATION=1` o `LOOM_LOG`, emite el rastro completo de operaciones atómicas e hilos responsables. `[Upstream]`

Esquema propuesto de resumen de diagnóstico y punto de control estructurado (`[Propuesto]`, basado en las opciones reales de `src/model.rs` y `checkpoint`):

```json
{
  "crate": "loom",
  "version": "0.7.3",
  "model_limits": {
    "max_threads": 5,
    "max_atomic_history": 7,
    "preemption_bound": 2,
    "max_duration_secs": 30
  },
  "status": "PROPUESTO_NO_EJECUTADO",
  "failing_iteration": null,
  "checkpoint_file": null
}
```

## Errores frecuentes

- **Loom no intercepta la sincronización y falla de forma no determinista:** el código bajo prueba importa `std::sync` en lugar de `loom::sync` cuando `cfg(loom)` está activo. [Upstream]
- **Pánico por exceso de hilos o historial atómico:** el runtime en `src/rt/mod.rs` fija `MAX_THREADS = 5` y `MAX_ATOMIC_HISTORY = 7`; reducir hilos y pasos del modelo concurrente. [Upstream-código]
- **Explosión combinatoria o tiempo agotado en CI:** aplicar `preemption_bound` (`LOOM_MAX_PREEMPTIONS=2`), compilar siempre con `--release` y fijar `LOOM_MAX_DURATION`. [Upstream-código]
- **Falsa alarma en accesos `SeqCst`:** recordar que en `loom` las cargas y escrituras `SeqCst` se modelan como `AcqRel`. [Upstream]

## Límites de ejecución y recursos

- El runtime interno fija un máximo estricto de `MAX_THREADS = 5` y `MAX_ATOMIC_HISTORY = 7`; modelos con más hilos o un número elevado de operaciones atómicas requieren simplificación previa o acotamiento con `LOOM_MAX_PREEMPTIONS` y `LOOM_MAX_BRANCHES`. [Upstream-código]
- El coste de exploración crece exponencialmente con el número de puntos de sincronización, por lo que ejecutar sin `--release` o sin `LOOM_MAX_DURATION` puede exceder los límites de un runner CI. [Upstream]

## Advertencias

- **Limitaciones declaradas del modelo C11 (`README.md`):** las lecturas y escrituras `SeqCst` se tratan como `AcqRel` (puede generar falsas alarmas, no completo; únicamente `fence(SeqCst)` se modela de forma estricta) y `Loom` no explora comportamientos de `load buffering` (puede ocultar defectos reales, no sound). [Upstream]
- Un modelo pequeño en verde no certifica ausencia de errores fuera de las cotas configuradas ni bajo memoria real de hardware distinto. [Upstream]
- Usar exclusivamente datos sintéticos y modelos acotados aislados sin efectos de red o sistema de archivos dentro de `loom::model`. [Propuesto]

## Referencias oficiales

- [Repositorio oficial (`tokio-rs/loom`)](https://github.com/tokio-rs/loom)
- [Documentación de la API en docs.rs](https://docs.rs/loom)
- [Publicaciones oficiales (`Releases`)](https://github.com/tokio-rs/loom/releases)
- [Ficha del crate en crates.io (`loom`)](https://crates.io/crates/loom)
- [Manifiesto `Cargo.toml`](https://github.com/tokio-rs/loom/blob/master/Cargo.toml)
- [Implementación de configuración (`src/model.rs`)](https://github.com/tokio-rs/loom/blob/master/src/model.rs)

## Limitaciones conocidas

- Esta guía es documental; no se compiló ni ejecutó `Loom` desde EVOL Tool Atlas (`EV-AT-SEC-006-BLOCKED-01` permanece conservado en `evidencias.json`).
- No sustituye a Miri (verificación de Undefined Behavior en código `unsafe`), fuzzing ni pruebas de estrés en hardware objetivo. [Upstream]
- Solo Linux (`ubuntu-latest`) figura validado en el flujo `.github/workflows/ci.yml`; plataformas restantes quedan condicionadas al comportamiento de `generator 0.8.1`. [Upstream-código]
