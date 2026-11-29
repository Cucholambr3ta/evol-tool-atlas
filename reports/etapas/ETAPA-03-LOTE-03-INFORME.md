# ETAPA 3 · Lote E3-03 — Informe de enriquecimiento documental

**Repositorio:** https://github.com/Cucholambr3ta/evol-tool-atlas
**Baseline (`main`):** `6729bdc601f79158dc895fc0b8f8eb312e92a423` (PR #7 fusionado; coincide con la baseline indicada, sin delta)
**Rama:** `atlas/etapa-03-lote-03-firmware-drones`
**PR, SHA final y run de CI:** se publican en la descripción del PR y en la entrega (este commit no puede citarse a sí mismo).
**Fecha de consulta de fuentes:** 2026-11-28
**Metodología aplicada:** `docs/atds/METODOLOGIA-ENRIQUECIMIENTO-INCREMENTAL.md`

> Solo se declara implementado el lote E3-03. La etapa 3 global no está completada. La aprobación corresponde a la auditoría independiente y al propietario.

## 1. Alcance

Lote **E3-03** determinado por el planificador oficial (`node scripts/atlas-next-batch.mjs`): 6 herramientas, 2 categorías (Firmware y Drones), 1 PR. Criterio del planificador: herramientas efectivas ascendentes, empate por `numero`, progreso por ID; las dos categorías con 3 herramientas efectivas van primero y suman 6 (≤ 6), así que se toman completas. Conteo efectivo contrastado con `admitidas` sin discrepancias; `errores_politicas: []`.

| Orden | Categoría (número) | admitidas | efectivas | ID | Ruta |
|---|---|---|---|---|---|
| 1 | Firmware (1) | 3 | 3 | `firmware-mod-kit` | `02-catalogo/seguridad/catalogo/firmware-mod-kit/` |
| 2 | Firmware (1) | 3 | 3 | `meanalyzer` | `02-catalogo/seguridad/catalogo/meanalyzer/` |
| 3 | Firmware (1) | 3 | 3 | `uefi-firmware-parser` | `02-catalogo/seguridad/catalogo/uefi-firmware-parser/` |
| 4 | Drones (9) | 3 | 3 | `missionplanner` | `02-catalogo/seguridad/catalogo/missionplanner/` |
| 5 | Drones (9) | 3 | 3 | `skyjack` | `02-catalogo/seguridad/catalogo/skyjack/` |
| 6 | Drones (9) | 3 | 3 | `snoopy-ng` | `02-catalogo/seguridad/catalogo/snoopy-ng/` |

Siguen en el orden (fuera de alcance): Bases de datos (10) y Automoción (8) con 3 y 4 herramientas respectivamente.

Archivos autorizados para modificación: por ficha, `metadata.json`, `GUIA.md` (nuevo), `casos-uso.json` (nuevo) y `SHA256SUMS.txt`; `README.md` e `index.html` sin cambios. Además, controles y documentación del lote (§4 y §9).

## 2. Matriz de comparación

| Herramienta | Nivel inicial | Nivel final | Fuentes primarias | Guía | Casos/skill | Bloqueos |
|---|---|---|---|---|---|---|
| Firmware Mod Kit | NONE | **L3** | Repositorio rampageX/firmware-mod-kit (README, código, binwalk incluido) | CLI, 14 secciones | 2 casos; sin skill | Sin licencia SPDX; binwalk 2.1.1 usa Python 2; no compilado |
| ME Analyzer | NONE | **L3** | Repositorio platomav/MEAnalyzer (releases v1.312.0-r378, README, MEA.py) | CLI, 14 secciones | 2 casos; sin skill | Base de datos independiente; no instalado |
| UEFI Firmware Parser | NONE | **L3** | Repositorio theopolis/uefi-firmware-parser, PyPI 1.17, README, LICENSE | CLI, 14 secciones | 2 casos; sin skill | API GitHub devuelve NOASSERTION; licencia MIT verificada en código; no instalado |
| Mission Planner | NONE | **L3** | Repositorio ArduPilot/MissionPlanner (release 1.3.83, Linux/README.md, sitio oficial) | GUI, 14 secciones | 2 casos; sin skill | Linux sin paridad funcional con Windows; macOS/iOS experimentales |
| SkyJack | NONE | **L3** | Repositorio samyk/skyjack (README, skyjack.pl, sitio samy.pl) | CLI, 14 secciones | 2 casos; sin skill | Sin licencia; histórico (2017); herramienta sensible (deautenticación) |
| Snoopy-ng | NONE | **L3** | Repositorio sensepost/snoopy-ng (README, LICENSE.txt, install.sh, snoopy.py) | CLI, 14 secciones | 2 casos; sin skill | CC BY-NC-SA 4.0 (no comercial); Python 2; herramienta sensible (recolección datos) |

Los niveles los asigna el validador ATDS v1 sin cambios. Ninguna ficha alcanza L4 porque no existe evidencia experimental y este lote no ejecuta herramientas. No se crearon skills: ninguna de las seis tiene un uso por agentes fundamentable con las fuentes revisadas; L3 se apoya en casos sustantivos, admitidos por el contrato como alternativa.

## 3. Por herramienta

### 3.1 Firmware Mod Kit (Firmware)

- **Campos completados:** `tipo` (CLI en shell/C → guía CLI), `categoria` Firmware, `descripcion`, `problema_que_resuelve`, `funciones_principales`, `sistema_operativo` (Linux; POSIX teórico), `licencia` (sin SPDX; EULA en README), `dependencias` (gcc, make, zlib, lzma, python-magic, binwalk 2.1.1), `requisitos` (root, imagen autorizada, backup), `estado_mantenimiento` (exportado Google Code 2015; último commit 2026-02-17; sin releases), `fecha_verificacion` 2026-11-28, `fuentes_oficiales`, `registro_fuentes` (5).
- **Identidad y versión:** repositorio `rampageX/firmware-mod-kit`; último commit `c72f45d7a062` (2026-02-17); versión declarada 0.99 en `firmware_mod_kit_version.txt`; el registro documental usa `0.99.r119.gc72f45d` (git describe). Sin releases oficiales.
- **Compatibilidad:** Linux (README: «Linux platform only»); binwalk 2.1.1 incluido requiere Python 2 para instalarse; `extract-firmware.sh -h` sale con código 1 (comportamiento documentado).
- **Guía:** compilación con `make` en `src/` [Upstream-código]; uso `./extract-firmware.sh firmware.bin` y `./build-firmware.sh [-nopad]`; scripts DD-WRT y Linksys; verificación, errores, advertencias (riesgo brick, Python 2, root, directorio fmk hardcoded).
- **Sin verificar / DOC pendientes:** no se compiló ni ejecutó (DOC-10); licencia indeterminada (riesgo jurídico); DOC-09 informativo (sin skill); DOC-12 (enlaces no comprobados por el validador).

### 3.2 ME Analyzer (Firmware)

- **Campos completados:** `tipo` CLI (Python), `categoria` Firmware, `descripcion`, `problema_que_resuelve`, `funciones_principales`, `sistema_operativo` (Windows/Linux/macOS con Python ≥3.7), `licencia` BSD-2-Clause-Patent, `dependencias` (colorama, crccheck, pltable), `requisitos`, `estado_mantenimiento` (ACTIVO; release v1.312.0-r378 2026-09-06), `registro_fuentes` (5).
- **Versiones:** release `v1.312.0-r378` (2026-09-06); commit `d27ccdba0aad` mismo día. Releases de bases independientes (DB r378, r377…). El expediente registraba 1.273.0; no se equiparan.
- **Guía:** descarga de 4 archivos (MEA.py, MEA.dat, Huffman.dat, FileTable.dat); `pip3 install colorama crccheck pltable`; uso `python3 MEA.py -skip -exit -json -out ./out firmware.bin`; parámetros `-mass`, `-dfpt`, `-unp86`, `-duc`, `-dcm`.
- **Sin verificar / DOC pendientes:** no instalado (DOC-10); DOC-09 informativo; DOC-12. La base de datos puede desactualizarse entre releases.

### 3.3 UEFI Firmware Parser (Firmware)

- **Campos completados:** `tipo` CLI (Python + extensión C), `categoria` Firmware, `descripcion`, `problema_que_resuelve`, `funciones_principales`, `sistema_operativo` (Linux/macOS/Windows con Python ≥3.10; otras compilan extensión C), `licencia` MIT (verificada en LICENSE y README), `dependencias` (extensión C para Tiano/LZMA), `requisitos`, `estado_mantenimiento` (ACTIVO; v1.17 2026-11-15), `registro_fuentes` (5).
- **Versiones:** PyPI `uefi_firmware` 1.17 (2026-11-15); GitHub release v1.17; último commit `eaaa3e4d5f39` (2026-11-25). El expediente registraba `215.c4b8c64` (paquetización, no versión semántica).
- **Guía:** `pip install uefi_firmware`; comando `uefi-firmware-parser`; opciones `--test`, `-j`, `-e`, `-O`, `-g`, `--superbrute`, `--depex`; identificación y extracción.
- **Sin verificar / DOC pendientes:** no instalado (DOC-10); DOC-09 informativo; DOC-12. Inyección no vuelve a firmar; `--superbrute` lento en imágenes grandes.

### 3.4 Mission Planner (Drones)

- **Campos completados:** `tipo` GUI (C#/.NET), `categoria` Drones, `descripcion`, `problema_que_resuelve`, `funciones_principales`, `sistema_operativo` (Windows MSI; Linux x86_64 Mono 6.8+ + dependencias; Android APK; macOS/iOS experimentales), `licencia` GPL-3.0, `dependencias` (Mono, libgdiplus, libmono-system-*, OpenGL), `requisitos`, `estado_mantenimiento` (ACTIVO; estable 1.3.83 2025-09-10; linux-latest 2026-09-29), `registro_fuentes` (5).
- **Versiones:** estable `MissionPlanner1.3.83` (2025-09-10); linux-latest (artefacto desarrollo, no equivalente); último commit `1a3612200303` (2026-11-25).
- **Guía:** Windows MSI; Linux: `sha256sum -c`, `tar -xzf`, `./run.sh` (requiere X11/XWayland); dependencias Ubuntu/Debian; verificación `--self-test`, `--gl-test`; configuración mapas, privacidad, dialout; primer uso con SITL.
- **Sin verificar / DOC pendientes:** no instalado (DOC-10); DOC-09 informativo; DOC-05 acotado (paridad Linux no demostrada); DOC-12. Herramienta sensible: no operar aeronaves reales.

### 3.5 SkyJack (Drones)

- **Campos completados:** `tipo` CLI (Perl), `categoria` Drones, `descripcion`, `problema_que_resuelve` (defensivo), `funciones_principales`, `sistema_operativo` (Linux; 2 adaptadores WiFi), `licencia` (ninguna declarada), `dependencias` (Perl, aircrack-ng, node.js, node-ar-drone), `requisitos`, `estado_mantenimiento` (HISTÓRICO; último commit 2017-11-21), `registro_fuentes` (4).
- **Versiones:** último commit `24e3878` (2017-11-21); sin releases ni etiquetas. Expediente `16.24e3878` = commit.
- **Guía:** clonar repo; `perl -c skyjack.pl`, `node --check drone_control/drone_pwn.js`; dependencias (aircrack-ng, npm install ar-drone); configuración (args posicionales); **no se ejecuta la lógica de red**; verificación estática y análisis de riesgo.
- **Sin verificar / DOC pendientes:** no instalado (DOC-10); DOC-09 informativo; DOC-12. Sin licencia; reuso jurídico indeterminado. Herramienta sensible: guía defensiva, sin procedimientos de intrusión.

### 3.6 Snoopy-ng (Drones)

- **Campos completados:** `tipo` CLI (Python 2), `categoria` Drones, `descripcion`, `problema_que_resuelve` (defensivo), `funciones_principales`, `sistema_operativo` (Linux; probado Kali 1.05/Ubuntu 12.04), `licencia` CC BY-NC-SA 4.0, `dependencias` (Python 2.7, SQLAlchemy 0.7.4, scapy parcheado, requests 0.14.2, aircrack-ng, etc.), `requisitos`, `estado_mantenimiento` (HISTÓRICO; último commit 2015-07-27), `registro_fuentes` (5).
- **Versiones:** README declara 2.0; último commit `eac73f5` (2015-07-27); sin releases. Expediente `128.eac73f5` = commit.
- **Guía:** revisar `install.sh` antes de ejecutar; `sudo bash install.sh` (modifica sistema); `snoopy --help`, `--list`; configuración plugins (`-m`), drone (`-d`), ubicación (`-l`), sync (`-s`, `-k`); primer uso con plugin `example` (sin red).
- **Sin verificar / DOC pendientes:** no instalado (DOC-10); DOC-09 informativo; DOC-12. CC BY-NC-SA 4.0 prohíbe uso comercial; Python 2 y deps antiguas sin soporte. Herramienta sensible: guía defensiva, sin procedimientos de interceptación.

## 4. Controles y validaciones (comando · exit · resultado)

Control focalizado del lote: política `scripts/atds-lote-e3-03-policy.json` (las seis a L3); en `scripts/atds-gate.mjs`, tres controles específicos nuevos de E3-03 (el gate pasa de 30 a 33): control positivo con la política del lote (exit 0), copia intacta de `firmware-mod-kit` a L3 (exit 0) y copia de `firmware-mod-kit` sin `GUIA.md` a L3 (exit 1). `tests/unit/etapa-03-lote-03.test.ts` con 86 pruebas (alcance y categorías, catálogo intacto, nivel ≥ política, identidad sin IDs inventados, valores L1/L2 verificados, sin URLs ficticias, fuentes ↔ referencias, sin evidencias fabricadas, neutralidad editorial PLAT-01/03, compatibilidad no inventada, SHA256SUMS completo). Los controles de neutralidad y compatibilidad verifican propiedades estructurales y textuales de los datos del lote (ausencia de los términos CachyOS/Evol OS/EVOL fuera de la marca, estados de compatibilidad presentes); no sustituyen la verificación humana del contenido de las fuentes upstream, que sigue siendo necesaria. La política de las 12 prioritarias de la etapa 2 y la de E3-01/E3-02 no cambian. El validador no se modificó.

Los códigos de salida exactos de `npm ci`, `generate:data`, `typecheck`, `lint`, `test:unit`, `validate:atds`, `gate:atds`, `check`, `verify:catalog`, `check:release`, `certify:html:pilot` y `validate:html` se registran en el manifiesto del lote (`ETAPA-03-LOTE-03-MANIFIESTO.json`, campo `validaciones`) y en la evidencia del PR. Todos PASS en checkout limpio del SHA final; ninguno NO VERIFICADO.

## 5. Integridad del catálogo

49 categorías, 2.137 herramientas, 741 exclusiones; `catalogo.json` sin cambios (`bf279af87d037e4e904712c3047aac2bfd42e511d530940d335f54cae3410483`, idéntico a E3-02); ninguna herramienta nueva ni cambio de categoría; evidencias históricas y fichas fuera del lote intactas. `git diff --name-only origin/main...HEAD` limitado a las rutas del lote, los controles y la documentación. No se descargó ni ejecutó software catalogado.

## 6. Hashes SHA-256 de las fichas (estado final)

| Ficha | GUIA.md | casos-uso.json | metadata.json |
|---|---|---|---|
| firmware-mod-kit | `2dd785df…` | `25a53a35…` | `93a4f231…` |
| meanalyzer | `6fd50ad8…` | `538a463d…` | `8f43d32d…` |
| uefi-firmware-parser | `01796399…` | `517bc5d7…` | `e5021dda…` |
| missionplanner | `5f899d58…` | `21ffa440…` | `c0b46c82…` |
| skyjack | `c46ea216…` | `1f35451e…` | `94b8aed8…` |
| snoopy-ng | `109bb066…` | `0bd09ac9…` | `85f1b57e…` |

Los hashes completos de todos los archivos están en `ETAPA-03-LOTE-03-MANIFIESTO.json` y en el `SHA256SUMS.txt` de cada ficha (verificados con `sha256sum -c`).

## 7. Distribución ATDS y cambios de clasificación

| | NONE | L1 | L2 | L3 | L4 |
|---|---|---|---|---|---|
| Validado antes (baseline) | 2.120 | 9 | 0 | 8 | 0 |
| Validado después | 2.114 | 9 | 0 | 14 | 0 |

Únicos cambios: las seis fichas del lote, NONE → L3. Ninguna otra ficha cambia de nivel (verificado por comparación tool a tool contra la baseline). El piloto HTML (PR #6) sigue certificando 11/11.

## 8. Herramientas sensibles (drones y firmware)

Cuatro fichas documentan herramientas con potencial de interferencia, secuestro, recolección no consentida o modificación destructiva:
- `firmware-mod-kit`: modifica firmware; riesgo de brick.
- `skyjack`: deautenticación y toma de control de Parrot AR.Drone.
- `snoopy-ng`: recolección distribuida de datos de red (WiFi, Bluetooth, GSM, GPS).
- `missionplanner`: operación de aeronaves reales (armar motores, vuelos).

El tratamiento editorial:
- Enfoque **defensivo y de investigación**: el problema que resuelven y los casos se redactan para estudiar la amenaza, el aislamiento, los privilegios y la detección, no para desplegar vigilancia ni ataques.
- Advertencias legales y de privacidad explícitas en `metadata.json` (`advertencia`) y en la guía: uso solo sobre equipos propios o con autorización expresa, en laboratorio aislado, sin credenciales reales.
- No se incluyen artefactos ejecutables, binarios ni instrucciones de evasión; la instalación y el uso reproducen la documentación oficial.
- Los casos exigen VM desechable y texto sintético; su estado es `propuesto_no_ejecutado`.

## 9. Fuera de alcance

Bases de datos, Automoción, Hardware y el resto de categorías. No se migró ninguna página HTML adicional (el piloto de PR #6 se preserva), no se modificó `catalogo.json`, la CSP, el escáner de seguridad ni el sistema offline, y no se inició E3-04.

## 10. Limitaciones

- Las guías son documentales; ningún comando se compiló ni ejecutó, y no hay pruebas de hardware ni de ejecución.
- Firmware Mod Kit y SkyJack carecen de archivo de licencia; su reuso queda jurídicamente indeterminado.
- Snoopy-ng usa una licencia CC BY-NC-SA 4.0 que prohíbe el uso comercial y depende de Python 2 sin soporte.
- Mission Planner en Linux no ofrece paridad funcional con Windows; la compilación Linux es un artefacto de desarrollo.
- SkyJack y Snoopy-ng son herramientas sensibles: la guía es defensiva y no incluye procedimientos de intrusión.
- `index.html` y `README.md` de las fichas no se rediseñaron; el advisory HTML no es un gate de release.
- El validador verifica estructura y procedencia, no la corrección técnica de cada paso; los procedimientos [Propuesto] requieren revisión humana.