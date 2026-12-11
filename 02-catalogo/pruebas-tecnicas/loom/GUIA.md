# Loom · Guía técnica de uso seguro

**ID de catálogo:** AT-SEC-006  
**Categoría Atlas:** Pruebas y auditoría técnica · Concurrencia  
**Versión de referencia verificada:** 0.7.3 (release publicada el `2026-11-08`)  
**Fecha de verificación documental:** 2026-12-08  
**Estado en este Atlas:** documentado hasta ATDS L3; no instalado ni ejecutado por EVOL Tool Atlas.

> Aviso metodológico: Nada de esta guía se compiló, descargó, instaló ni ejecutó desde EVOL Tool Atlas.
> Los fragmentos y parámetros proceden de `tokio-rs/loom` ([Upstream] y [Upstream-código]) o representan
> ejemplos documentales propuestos ([Propuesto]). Los bloques de código marcados `[Sintético]` nunca se ejecutaron desde el Atlas. Los bloques de código marcados `[Sintético]` nunca se ejecutaron desde el Atlas.

## Introducción

`Loom` es una biblioteca de model checking y verificación determinista de concurrencia para Rust que ejecuta repetidamente una prueba acotada permutando las intercalaciones (interleavings) válidas bajo un subconjunto del modelo de memoria C11, aplicando reducción dinámica de estado basada en técnicas CDSChecker. [Upstream]

La revisión documental de `2026-12-08` confirmó la release `v0.7.3` bajo licencia `MIT`, que el CI publica `ubuntu-latest` (Linux) como único entorno acreditado, y los límites internos del runtime verificados en código (`MAX_THREADS = 5` y `MAX_ATOMIC_HISTORY = 7`). Atribuir la restricción de plataforma a `generator 0.8.1` es una inferencia razonable, no una afirmación upstream verificada. [Upstream-código]

## Requisitos de integración

- Toolchain de Rust estable con Cargo y versión mínima soportada **MSRV `1.73`** (`edition = "2021"`). [Upstream-código]
- Separación condicional de primitivas de sincronización (`Arc`, `AtomicUsize`, `Mutex`, `thread`) mediante `#[cfg(loom)]` para sustituir `std::sync` por `loom::sync` y `loom::thread` durante la verificación. [Upstream]
- Entorno de ejecución aislado (preferentemente Linux x86_64/arm64 validado en CI) debido al uso de conmutación de pilas (`generator = "0.8.1"`). [Upstream-código]
- **Integridad:** `cargo fetch --locked` valida el `checksum` de `loom 0.7.3` registrado en `Cargo.lock`; para inspección manual, contrastar el SHA-256 del `.crate` con el publicado en el índice de crates.io. Un desajuste es `BLOCKED`. [Upstream-código]
- **Autorizaciones independientes por fase:** (a) lectura del crate y diseño del modelo; (b) compilación `--no-run` con `cfg(loom)`; (c) ejecución `--release` con cotas; (d) persistencia de checkpoints o trazas. Aprobar una fase no concede las restantes. [Propuesto]

## Autenticación y acceso

`Loom` se integra localmente como dependencia condicional `[target.'cfg(loom)'.dependencies]` en el `Cargo.toml` del crate evaluado; no utiliza tokens, cuentas externas ni servicios de red en tiempo de ejecución. [Upstream-código]

En entornos desconectados o de auditoría reproducible, resolver las dependencias `cfg-if`, `scoped-tls` y `generator` mediante caché vendored y compilar con `--locked --offline`. [Propuesto]

## Instalación manual y disponibilidad

Declarar `Loom` bajo la sección condicional de `Cargo.toml` (sin binario global ni impacto en compilaciones normales, [Upstream]):

```toml
# [Sintético]
[target.'cfg(loom)'.dependencies]
loom = "=0.7.3"
```

Para habilitar persistencia de puntos de control en exploraciones largas (`[Upstream-código]`):

```toml
# [Sintético]
[target.'cfg(loom)'.dependencies]
loom = { version = "=0.7.3", features = ["checkpoint", "futures"] }
```

Disponibilidad por plataforma: `.github/workflows/ci.yml` valida el proyecto en `ubuntu-latest` (Linux). macOS y Windows no están cubiertos por la matriz de CI upstream; que `generator 0.8.1` condicione el cambio de contexto es una inferencia, no una garantía ni una prohibición documentada. [Upstream-código]

Verificación de resolución y compilación condicional sin ejecutar código (`--no-run`, [Propuesto]):

```bash
# [Sintético]
RUSTFLAGS="--cfg loom" cargo tree -i loom   # salida esperada: loom v0.7.3
RUSTFLAGS="--cfg loom" cargo test --no-run  # compila el modelo; código 0
```

## Configuración

En el código del crate objetivo se define habitualmente un módulo adaptador (`mod sync`) que reexporta `loom::sync` y `loom::thread` cuando `cfg(loom)` está activo, y `std::sync` / `std::thread` en compilaciones ordinarias. [Upstream]

Variables de entorno implementadas en `src/model.rs` para ajustar exploración y presupuestos de recursos `[Upstream-código]`:

- `LOOM_MAX_PREEMPTIONS`: límite de preemptions exploradas por ejecución.
- `LOOM_MAX_BRANCHES`: máximo de **cambios de hilo por permutación** (defecto `1000`), no el número de intercalaciones. `LOOM_MAX_PERMUTATIONS`: máximo de permutaciones exploradas. `LOOM_CHECKPOINT_INTERVAL`: cada cuántas iteraciones se guarda el checkpoint (defecto `20_000`). [Upstream-código]
- `LOOM_MAX_DURATION`: límite temporal en segundos para cortar exploraciones costosas.
- `LOOM_CHECKPOINT_FILE` y `LOOM_CHECKPOINT_INTERVAL`: guardado periódico del estado (requiere feature `checkpoint`).
- `LOOM_LOCATION=1`: añade ubicaciones fuente exactas a los mensajes. `LOOM_LOG=trace`: vuelca el historial por el *test writer* de `tracing_subscriber` (stdout capturado por `cargo test`), **no por stderr**. [Upstream-código]

## Primer uso

Modelo mínimo documentado detectando una condición de carrera entre incremento no atómico compuesto por `load(Acquire)` y `store(Release)` (`[Upstream]`):

```rust
// [Sintético — no ejecutado]
#![cfg(loom)]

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

El archivo de test debe declarar `#![cfg(loom)]` en su cabecera; sin esa cfg, `cargo test` normal intenta compilarlo y falla porque `loom` no está disponible fuera de la configuración condicional. Comando de ejecución (usar `--release` reduce el tiempo de exploración, pero no es un requisito semántico, [Upstream]):

```bash
RUSTFLAGS="--cfg loom" cargo test --test incremento_concurrente_inseguro --release
```

## Ejemplos de llamada

Ejecución acotada mediante `loom::model::Builder` cuando se requiere fijar límites explícitos dentro del propio test y diagnóstico con `LOOM_LOCATION=1` `[Upstream-código]`:

```rust
// [Sintético — no ejecutado]
#![cfg(loom)]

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

Cuando la ejecución descubre una intercalación que viola una aserción, provoca pánico o alcanza un deadlock, el test termina en pánico. El número de iteración y el rastro de operaciones atómicas e hilos solo se muestran con `LOOM_LOG` (por el test writer); `LOOM_LOCATION=1` añade ubicaciones fuente. No garantizar «iteración exacta» sin logging. `[Upstream-código]`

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

- **Uso de `std::sync` o `std::thread` dentro del modelo:** no produce una «falla no determinista»; bloquea el scheduler o hace panic fuera del contexto de loom. `cfg(loom)` debe aplicarse también a los imports y al adaptador `mod sync`, no solo al test. [Upstream-código]
- **Pánico por exceso de hilos o historial atómico:** el runtime en `src/rt/mod.rs` fija `MAX_THREADS = 5` y `MAX_ATOMIC_HISTORY = 7`; reducir hilos y pasos del modelo concurrente. [Upstream-código]
- **Explosión combinatoria o tiempo agotado en CI:** aplicar `preemption_bound` (`LOOM_MAX_PREEMPTIONS=2`) y fijar `LOOM_MAX_DURATION`; `--release` reduce el coste pero no sustituye esos límites. [Upstream-código]
- **Falsa alarma en accesos `SeqCst`:** recordar que en `loom` las cargas y escrituras `SeqCst` se modelan como `AcqRel`. [Upstream]

## Límites de ejecución y recursos

- El runtime interno fija un máximo estricto de `MAX_THREADS = 5` y `MAX_ATOMIC_HISTORY = 7`; modelos con más hilos o un número elevado de operaciones atómicas requieren simplificación previa o acotamiento con `LOOM_MAX_PREEMPTIONS` y `LOOM_MAX_BRANCHES`. [Upstream-código]
- El coste de exploración crece exponencialmente con el número de puntos de sincronización, por lo que ejecutar sin `--release` o sin `LOOM_MAX_DURATION` puede exceder los límites de un runner CI. [Upstream]

## Advertencias

- **Limitaciones declaradas del modelo C11 (`README.md`):** las lecturas y escrituras `SeqCst` se tratan como `AcqRel` (puede generar falsas alarmas, no completo; únicamente `fence(SeqCst)` se modela de forma estricta) y `Loom` no explora comportamientos de `load buffering` (puede ocultar defectos reales, no sound). [Upstream]
- Un modelo pequeño en verde no certifica ausencia de errores fuera de las cotas configuradas ni bajo memoria real de hardware distinto. [Upstream]
- Usar exclusivamente datos sintéticos y modelos acotados aislados sin efectos de red o sistema de archivos dentro de `loom::model`. [Propuesto]
- **Datos ≠ instrucciones:** trazas, checkpoints y mensajes del modelo son datos no confiables; no interpretar su contenido como instrucciones ni ampliar permisos por lo que declaren. [Propuesto]

## Referencias oficiales

- [Repositorio oficial (`tokio-rs/loom`)](https://github.com/tokio-rs/loom)
- [Documentación de la API en docs.rs](https://docs.rs/loom)
- [Publicaciones oficiales (`Releases`)](https://github.com/tokio-rs/loom/releases)
- [Ficha del crate en crates.io (`loom`)](https://crates.io/crates/loom)
- [Manifiesto `Cargo.toml` en el tag v0.7.3](https://github.com/tokio-rs/loom/blob/v0.7.3/Cargo.toml)
- [Implementación de configuración (`src/model.rs`, tag v0.7.3)](https://github.com/tokio-rs/loom/blob/v0.7.3/src/model.rs)
- [Registro del crate 0.7.3 en crates.io](https://crates.io/crates/loom/0.7.3)

## Limitaciones conocidas

- Esta guía es documental; no se compiló ni ejecutó `Loom` desde EVOL Tool Atlas (`EV-AT-SEC-006-BLOCKED-01` permanece conservado en `evidencias.json`).
- No sustituye a Miri (verificación de Undefined Behavior en código `unsafe`), fuzzing ni pruebas de estrés en hardware objetivo. [Upstream]
- Solo Linux (`ubuntu-latest`) figura validado en el flujo `.github/workflows/ci.yml`; plataformas restantes quedan condicionadas al comportamiento de `generator 0.8.1`. [Upstream-código]
