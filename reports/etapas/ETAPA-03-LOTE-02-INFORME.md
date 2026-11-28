# ETAPA 3 · Lote E3-02 — Informe de enriquecimiento documental

**Repositorio:** https://github.com/Cucholambr3ta/evol-tool-atlas
**Baseline (`main`):** `374161209ea466c3f4c60e86880ecada6b164adf` (PR #6 fusionado; coincide con la baseline indicada, sin delta)
**Rama:** `atlas/etapa-03-lote-02-packer-keylogger`
**PR, SHA final y run de CI:** se publican en la descripción del PR y en la entrega (este commit no puede citarse a sí mismo).
**Fecha de consulta de fuentes:** 2026-11-26
**Metodología aplicada:** `docs/atds/METODOLOGIA-ENRIQUECIMIENTO-INCREMENTAL.md`

> Solo se declara implementado el lote E3-02. La etapa 3 global no está completada. La aprobación corresponde a la auditoría independiente y al propietario.

## 1. Alcance

Lote **E3-02** determinado por el planificador oficial (`node scripts/atlas-next-batch.mjs`): 4 herramientas, 2 categorías (Packer y Keylogger), 1 PR. Criterio del planificador: herramientas efectivas ascendentes, empate por `numero`, progreso por ID; las dos categorías con 2 herramientas efectivas van primero y suman 4 (≤ 6), así que se toman completas. Conteo efectivo contrastado con `admitidas` sin discrepancias; `errores_politicas: []`.

| Orden | Categoría (número) | admitidas | efectivas | ID | Ruta |
|---|---|---|---|---|---|
| 1 | Packer (6) | 2 | 2 | `sherlocked` | `02-catalogo/seguridad/catalogo/sherlocked/` |
| 2 | Packer (6) | 2 | 2 | `vbsmin` | `02-catalogo/seguridad/catalogo/vbsmin/` |
| 3 | Keylogger (7) | 2 | 2 | `logkeys` | `02-catalogo/seguridad/catalogo/logkeys/` |
| 4 | Keylogger (7) | 2 | 2 | `python-keylogger` | `02-catalogo/seguridad/catalogo/python-keylogger/` |

Siguen en el orden (fuera de alcance): Firmware (1), Drones (9) y Bases de datos (10) con 3 herramientas.

Archivos autorizados para modificación: por ficha, `metadata.json`, `GUIA.md` (nuevo), `casos-uso.json` (nuevo) y `SHA256SUMS.txt`; `README.md` e `index.html` sin cambios. Además, controles y documentación del lote (§4 y §9).

## 2. Matriz de comparación

| Herramienta | Nivel inicial | Nivel final | Fuentes primarias | Guía | Casos/skill | Bloqueos |
|---|---|---|---|---|---|---|
| Sherlocked | NONE | **L3** | Repositorio elfmaster/sherlocked (README, código y metadatos de GitHub) | CLI, 14 secciones | 2 casos; sin skill | Sin licencia declarada; proyecto de 2014, un commit; no compilado |
| vbsmin | NONE | **L3** | Repositorio noraj/vbsmin (código, gemspec, changelog), RubyGems, docs oficiales, Repology | CLI, 14 secciones | 2 casos; sin skill | Requisito de Ruby difiere entre gem y master; no instalado |
| logkeys | NONE | **L3** | Repositorio kernc/logkeys (README, INSTALL, usage.cc, COPYING), Debian (histórico) | CLI, 14 secciones | 2 casos; sin skill | Release de 2019 con commits posteriores sin release; no compilado; solo Linux/X11 |
| Python Keylogger (GiacomoLaw) | NONE | **L3** | Repositorio GiacomoLaw/Keylogger (README, keylogger.py), PyPI | CLI, 14 secciones | 2 casos; sin skill | Divergencia de versión repo 3.0.0 / dist 2.7.3; variante Linux depende de X11; no ejecutado |

Los niveles los asigna el validador ATDS v1 sin cambios. Ninguna ficha alcanza L4 porque no existe evidencia experimental y este lote no ejecuta herramientas. No se crearon skills: ninguna de las cuatro tiene un uso por agentes fundamentable con las fuentes revisadas; L3 se apoya en casos sustantivos, admitidos por el contrato como alternativa.

## 3. Por herramienta

### 3.1 Sherlocked (Packer)

- **Campos completados:** `tipo` (CLI en C → guía CLI), `categoria` Packer, `descripcion`, `problema_que_resuelve`, `funciones_principales`, `sistema_operativo` (inferido de ELF64/ptrace), `licencia` (no declarada; API de GitHub devuelve licencia nula), `dependencias`, `requisitos`, `estado_mantenimiento` (un commit, 2014-10-30), `fecha_verificacion` 2026-11-26, `fuentes_oficiales`, `registro_fuentes` (5).
- **Identidad y versión:** repositorio `elfmaster/sherlocked`, un único commit `f190c2bd062d`; la versión histórica `1.f190c2b` corresponde a ese commit (git describe). El README se titula «v3» sin número en código.
- **Compatibilidad:** inferencia Linux x86-64 (estructuras `Elf64_*`, `ptrace`) ; no se declara Windows/macOS/BSD.
- **Guía:** compilación con `make` [Upstream-código], uso `./sherlocked <infile> <outfile> <key> <interpreter> [-r]`, modo `-r`, verificación, advertencias (XOR débil, antidepuración elemental, script descifrado en /tmp).
- **Sin verificar / DOC pendientes:** no se compiló ni ejecutó (DOC-10); licencia indeterminada (riesgo jurídico); DOC-09 informativo (sin skill); DOC-12 (enlaces no comprobados por el validador).

### 3.2 vbsmin (Packer)

- **Campos completados:** `tipo` CLI (gema Ruby), `descripcion`, `problema_que_resuelve`, `funciones_principales`, `sistema_operativo` (dependiente de Ruby; sin lista de SO), `licencia` MIT, `dependencias` (docopt, paint), `requisitos`, `estado_mantenimiento` (ACTIVO; release 1.2.0 2026-01-02), `registro_fuentes` (6).
- **Versiones:** release `1.2.0` (2026-01-02); la gema publicada declara Ruby `>= 3.2, < 5.0` mientras master exige `>= 3.3` (contradicción registrada). La versión histórica `v1.2.0.r34.gf907829` es una cadena git describe (34 commits sobre 1.2.0, cabeza f907829, 2026-10-26).
- **Guía:** instalación `gem install vbsmin` y desde git; uso `vbsmin [options] <filepath>`; comportamiento derivado de `lib/vbsmin.rb`; advertencias (minificar no valida seguridad; conservar original).
- **DOC pendientes:** no instalado (DOC-10); DOC-09 informativo; DOC-12.

### 3.3 logkeys (Keylogger)

- **Campos completados:** `tipo` CLI/demonio en C++, `descripcion`, `problema_que_resuelve` (enfoque defensivo), `funciones_principales`, `sistema_operativo` (GNU/Linux exclusivo, /dev/input, dumpkeys/ps), `licencia` (doble GPLv3+/WTFPLv2), `dependencias`, `requisitos` (root, locale UTF-8), `estado_mantenimiento` (MANTENIMIENTO_BAJO; release 0.2.0 2019-10-15), `registro_fuentes` (6).
- **Versiones:** release `0.2.0` (2019-10-15) con commits posteriores en master (hasta `98aac72`, 2022-12-21) sin release; la versión histórica `97.98aac72` = 97 commits con cabeza 98aac72.
- **Guía:** compilación autotools [Upstream, INSTALL], opciones de `src/usage.cc`, prueba controlada en equipo propio, corrección de mapa de teclado, advertencias legales y de privacidad citadas del README.
- **DOC pendientes:** no compilado (DOC-10); DOC-09 informativo; DOC-12. Herramienta sensible: ver §8.

### 3.4 Python Keylogger (GiacomoLaw) (Keylogger)

- **Campos completados:** `tipo` CLI en Python (variantes Windows/Linux/macOS; documentada la Linux), `descripcion`, `problema_que_resuelve` (defensivo/didáctico), `funciones_principales`, `sistema_operativo` (Linux requiere X11 vía pyxhook; sin Wayland), `licencia` MIT, `dependencias` (pyxhook/python-xlib), `requisitos`, `estado_mantenimiento` (MANTENIMIENTO_BAJO), `registro_fuentes` (5).
- **Versiones:** release del repositorio `3.0.0` (2021-03-18); PyPI publica `2.7.3` (2018-12-20), que coincide con el expediente (contradicción registrada).
- **Guía:** instalación `pip3 install -r requirements.txt` (PyPI: `keylogger`), uso `nohup python3 keylogger.py &`, parada con `fg`/`kill`, dependencia explícita de X11, advertencias legales y de privacidad.
- **DOC pendientes:** no ejecutado (DOC-10); DOC-09 informativo; DOC-05 acotado (compatibilidad Wayland no demostrada); DOC-12. Herramienta sensible: ver §8.

## 4. Controles y validaciones (comando · exit · resultado)

Control focalizado del lote: política `scripts/atds-lote-e3-02-policy.json` (las cuatro a L3); en `scripts/atds-gate.mjs`, tres controles específicos nuevos de E3-02 (el gate pasa de 27 a 30): control positivo con la política del lote (exit 0), copia intacta de `logkeys` a L3 (exit 0) y copia de `logkeys` sin `GUIA.md` a L3 (exit 1). `tests/unit/etapa-03-lote-02.test.ts` con 51 pruebas (alcance y categorías, catálogo intacto, nivel ≥ política, identidad sin IDs inventados, valores L1/L2 verificados, sin URLs ficticias, fuentes ↔ referencias, sin evidencias fabricadas, neutralidad editorial PLAT-01/03, compatibilidad no inventada, SHA256SUMS completo). Los controles de neutralidad y compatibilidad verifican propiedades estructurales y textuales de los datos del lote (ausencia de los términos CachyOS/Evol OS/EVOL fuera de la marca, estados de compatibilidad presentes); no sustituyen la verificación humana del contenido de las fuentes upstream, que sigue siendo necesaria. La política de las 12 prioritarias de la etapa 2 y la de E3-01 no cambian. El validador no se modificó.

Los códigos de salida exactos de `npm ci`, `generate:data`, `typecheck`, `lint`, `test:unit`, `validate:atds`, `gate:atds`, `check`, `verify:catalog`, `check:release`, `certify:html:pilot` y `validate:html` se registran en el manifiesto del lote (`ETAPA-03-LOTE-02-MANIFIESTO.json`, campo `validaciones`) y en la evidencia del PR. Todos PASS en checkout limpio del SHA final; ninguno NO VERIFICADO.

## 5. Integridad del catálogo

49 categorías, 2.137 herramientas, 741 exclusiones; `catalogo.json` sin cambios (`bf279af87d037e4e904712c3047aac2bfd42e511d530940d335f54cae3410483`, idéntico a E3-01); ninguna herramienta nueva ni cambio de categoría; evidencias históricas y fichas fuera del lote intactas. `git diff --name-only origin/main...HEAD` limitado a las rutas del lote, los controles y la documentación. No se descargó ni ejecutó software catalogado.

## 6. Hashes SHA-256 de las fichas (estado final)

| Ficha | GUIA.md | casos-uso.json | metadata.json |
|---|---|---|---|
| sherlocked | `90daa9da…` | `a4afc452…` | `e1b611a4…` |
| vbsmin | `600cb9ad…` | `39876409…` | `b4e59f4d…` |
| logkeys | `eb659dad…` | `042940ce…` | `97414691…` |
| python-keylogger | `8374cbf6…` | `e2452b78…` | `688ea8eb…` |

Los hashes completos de todos los archivos están en `ETAPA-03-LOTE-02-MANIFIESTO.json` y en el `SHA256SUMS.txt` de cada ficha (verificados con `sha256sum -c`).

## 7. Distribución ATDS y cambios de clasificación

| | NONE | L1 | L2 | L3 | L4 |
|---|---|---|---|---|---|
| Validado antes (baseline) | 2.124 | 9 | 0 | 4 | 0 |
| Validado después | 2.120 | 9 | 0 | 8 | 0 |

Únicos cambios: las cuatro fichas del lote, NONE → L3. Ninguna otra ficha cambia de nivel (verificado por comparación tool a tool contra la baseline). El piloto HTML (PR #6) sigue certificando 11/11.

## 8. Herramientas sensibles (keyloggers y packer)

Dos fichas documentan registradores de pulsaciones (`logkeys`, `python-keylogger`) y una documenta un empaquetador/ofuscador (`sherlocked`). Son herramientas de doble uso de un catálogo documental de seguridad. El tratamiento editorial:

- Enfoque **defensivo y de investigación**: el problema que resuelven y los casos se redactan para estudiar la amenaza, el aislamiento, los privilegios y la detección, no para desplegar vigilancia.
- Advertencias legales y de privacidad explícitas en `metadata.json` (`advertencia`) y en la guía: uso solo sobre equipos propios o con autorización expresa, en laboratorio aislado, sin credenciales reales.
- No se incluyen artefactos ejecutables, binarios ni instrucciones de evasión; la instalación y el uso reproducen la documentación oficial.
- Los casos exigen VM desechable y texto sintético; su estado es `propuesto_no_ejecutado`.

## 9. Fuera de alcance

Firmware, Drones, Bases de datos y el resto de categorías. No se migró ninguna página HTML adicional (el piloto de PR #6 se preserva), no se modificó `catalogo.json`, la CSP, el escáner de seguridad ni el sistema offline, y no se inició E3-03.

## 10. Limitaciones

- Las guías son documentales; ningún comando se compiló ni ejecutó, y no hay pruebas de hardware ni de ejecución.
- Sherlocked carece de archivo de licencia; su reuso queda jurídicamente indeterminado y su compatibilidad es una inferencia del código y del empaquetado.
- La compatibilidad de la variante Linux de Python Keylogger con Wayland no está demostrada (depende de X11); no se afirma.
- Las páginas `index.html` y `README.md` de las fichas no se rediseñaron; la PWA enlaza la guía y los casos y toma la descripción de `metadata.json`.
- El validador verifica estructura y procedencia, no la corrección técnica de cada paso; los procedimientos [Propuesto] requieren revisión humana.
