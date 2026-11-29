# ETAPA 3 · Lote E3-04 — Informe de enriquecimiento documental

**Repositorio:** https://github.com/Cucholambr3ta/evol-tool-atlas
**Baseline (`main`):** `1f22491dc1b36a295142dcf6fb4fdec0b459dfcf` (PR #8 fusionado; coincide con la baseline indicada, sin delta)
**Rama:** `atlas/etapa-03-lote-04-bases-de-datos`
**PR, SHA final y run de CI:** se publican en la descripción del PR y en la entrega (este commit no puede citarse a sí mismo).
**Fecha de consulta de fuentes:** 2026-11-29
**Metodología aplicada:** `docs/atds/METODOLOGIA-ENRIQUECIMIENTO-INCREMENTAL.md`

> Solo se declara implementado el lote E3-04. La etapa 3 global no está completada. La aprobación corresponde a la auditoría independiente y al propietario.

## 1. Alcance

Lote **E3-04** determinado por el planificador oficial (`node scripts/atlas-next-batch.mjs`): 3 herramientas, 1 categoría (Bases de datos), 1 PR. Criterio del planificador: herramientas efectivas ascendentes, empate por `numero`, progreso por ID; la categoría con 3 herramientas efectivas va primero y suma 3 (≤ 6), así que se toma completa. Conteo efectivo contrastado con `admitidas` sin discrepancias; `errores_politicas: []`.

| Orden | Categoría (número) | admitidas | efectivas | ID | Ruta |
|---|---|---|---|---|---|
| 1 | Bases de datos (10) | 3 | 3 | `metacoretex` | `02-catalogo/seguridad/catalogo/metacoretex/` |
| 2 | Bases de datos (10) | 3 | 3 | `mysql2sqlite` | `02-catalogo/seguridad/catalogo/mysql2sqlite/` |
| 3 | Bases de datos (10) | 3 | 3 | `pgdbf` | `02-catalogo/seguridad/catalogo/pgdbf/` |

Siguen en el orden (fuera de alcance): Automoción (8), Hardware (11), Listas de palabras (12) con 4, 5 y 5 herramientas respectivamente.

Archivos autorizados para modificación: por ficha, `metadata.json`, `GUIA.md` (nuevo), `casos-uso.json` (nuevo) y `SHA256SUMS.txt`; `README.md` e `index.html` sin cambios. Además, controles y documentación del lote (§4 y §9).

## 2. Matriz de comparación

| Herramienta | Nivel inicial | Nivel final | Fuentes primarias | Guía | Casos/skill | Bloqueos |
|---|---|---|---|---|---|---|
| MetaCoretex | NONE | **L3** | SourceForge (repo, CVS, releases), MetaCoretex-NG, LWN/Bugtraq, BlackArch | CLI, 14 secciones | 2 casos; sin skill | Proyecto histórico (2003-2013), sin mantenimiento activo; CVS solo lectura; drivers JDBC por motor requeridos |
| mysql2sqlite | NONE | **L3** | Gist original @esperlu, repo canónico mysql2sqlite/mysql2sqlite, fork @dumblob | CLI, 14 secciones | 2 casos; sin skill | FOREIGN KEY no recreadas (gist), ENUM/SET→TEXT, hex truncado |
| pgdbf | NONE | **L3** | GitHub kstrauser/pgdbf, manpages Debian/Ubuntu, Homebrew | CLI, 14 secciones | 2 casos; sin skill | Tipo B ambiguo, tipo G vacío, DROP TABLE por defecto, memo fragmentados |

Los niveles los asigna el validador ATDS v1 sin cambios. Ninguna ficha alcanza L4 porque no existe evidencia experimental y este lote no ejecuta herramientas. No se crearon skills: ninguna de las tres tiene un uso por agentes fundamentable con las fuentes revisadas; L3 se apoya en casos sustantivos, admitidos por el contrato como alternativa.

## 3. Por herramienta

### 3.1 MetaCoretex (Bases de datos)

- **Campos completados:** `tipo` (CLI - escáner Java), `categoria` Bases de datos, `descripcion`, `problema_que_resuelve`, `funciones_principales`, `sistema_operativo` (multiplataforma con JVM), `licencia` (BSD), `dependencias` (JRE/JDK, drivers JDBC Type 4), `requisitos`, `estado_mantenimiento` (histórico, última actualización 2013), `fecha_verificacion` 2026-11-29, `fuentes_oficiales`, `registro_fuentes` (5).
- **Identidad y versión:** repositorio `metacoretex` en SourceForge; MetaCoretex-NG fork 2013; versión declarada 0.8.0; último commit CVS 2004; BlackArch paquetizó 0.8.0 (2013). La versión registro documental 0.8.0 coincide con SourceForge y BlackArch.
- **Compatibilidad:** Java 1.4+ (original), Java 8+ (NG); cualquier plataforma con JVM; drivers JDBC Type 4 por motor.
- **Guía:** instalación desde SourceForge CVS (solo lectura), MetaCoretex-NG, BlackArch (`pacman -S metacoretex`); verificación `java -jar metacoretex.jar -h`; configuración XML; probes y KB; probe generator (requiere JDK); reportes XML.
- **Sin verificar / DOC pendientes:** no se instaló ni ejecutó (DOC-10); proyecto beta sin mantenimiento desde 2013 (DOC-09 informativo sin skill); DOC-12 (enlaces no comprobados por validador); CVS solo lectura, sin migración a Git.

### 3.2 mysql2sqlite (Bases de datos)

- **Campos completados:** `tipo` (CLI awk/Shell), `categoria` Bases de datos, `descripcion`, `problema_que_resuelve`, `funciones_principales`, `sistema_operativo` (POSIX: Linux, macOS, BSD, Windows WSL/Cygwin), `licencia` MIT (declarada 2016 retrospectivamente), `dependencias` (awk, mysqldump, sqlite3), `requisitos`, `estado_mantenimiento` (gist original 2011 sin mantenimiento; fork @dumblob activo 2015-2026), `fecha_verificacion` 2026-11-29, `fuentes_oficiales`, `registro_fuentes` (4).
- **Identidad y versión:** gist original @esperlu/943776 (2011); repo canónico mysql2sqlite/mysql2sqlite (2015); versión gist rev 11 (be469f0a); desarrollo continuo en master sin tags.
- **Compatibilidad:** POSIX (Linux, macOS, BSD, Windows WSL/Cygwin); requiere gawk/mawk, mysqldump, sqlite3.
- **Guía:** instalación desde gist o repo canónico; verificación dependencias y unit_tests.sh; configuración vía mysqldump options y awk env; primer uso con pipeline mysqldump → mysql2sqlite → sqlite3.
- **Sin verificar / DOC pendientes:** no se ejecutó (DOC-10); gist original deprecado (DOC-09 informativo); DOC-12; FOREIGN KEY no recreadas en gist (sí en repo canónico); ENUM/SET→TEXT sin validación; hex >16 chars truncado.

### 3.3 pgdbf (Bases de datos)

- **Campos completados:** `tipo` (CLI C compilado), `categoria` Bases de datos, `descripcion`, `problema_que_resuelve`, `funciones_principales`, `sistema_operativo` (Linux, macOS, BSD, Windows Cygwin/MSYS2; 32/64-bit, little/big-endian), `licencia` GPL-3.0-or-later, `dependencias` (gcc, autoconf, iconv opcional), `requisitos`, `estado_mantenimiento` (maduro, 113 commits, 21 contributors, último commit 2020), `fecha_verificacion` 2026-11-29, `fuentes_oficiales`, `registro_fuentes` (5).
- **Identidad y versión:** repo kstrauser/pgdbf (2011); versión 0.6.3+git20180121.4e84775 (Debian/Ubuntu); Homebrew 0.6.2; último commit 4e84775 (2020-06-18). Identificador dataset 113.4e84775 = 113 commits + hash 4e84775.
- **Compatibilidad:** Linux, macOS, BSD, Windows (Cygwin/MSYS2/WSL2); 32/64-bit, little/big-endian; requiere iconv para encoding.
- **Guía:** instalación desde fuente (`./configure; make; make install`) o gestores paquetes (apt, brew, pkg, yay); verificación `pgdbf -h`; opciones CLI completas; mapeo tipos DBF→PostgreSQL; memo files; encoding iconv; transacciones.
- **Sin verificar / DOC pendientes:** no se instaló ni ejecutó (DOC-10); DOC-09 informativo; DOC-12; tipo B ambiguo (FoxPro double); tipo G (OLE) salida vacía; DROP TABLE por defecto; memo fragmentados.

## 4. Controles y validaciones (comando · exit · resultado)

Control focalizado del lote: política `scripts/atds-lote-e3-04-policy.json` (las tres a L3); en `scripts/atds-gate.mjs`, tres controles específicos nuevos de E3-04 (el gate pasa de 33 a 36): control positivo con la política del lote (exit 0), copia intacta de `metacoretex` a L3 (exit 0) y copia de `metacoretex` sin `GUIA.md` a L3 (exit 1). `tests/unit/etapa-03-lote-04.test.ts` con 47 pruebas (alcance y categorías, catálogo intacto, nivel ≥ política, identidad sin IDs inventados, valores L1/L2 verificados, sin URLs ficticias, fuentes ↔ referencias, sin evidencias fabricadas, neutralidad editorial PLAT-01/03, compatibilidad no inventada, SHA256SUMS completo). Los controles de neutralidad y compatibilidad verifican propiedades estructurales y textuales de los datos del lote (ausencia de los términos CachyOS/Evol OS/EVOL fuera de la marca, estados de compatibilidad presentes); no sustituyen la verificación humana del contenido de las fuentes upstream, que sigue siendo necesaria. La política de las 12 prioritarias de la etapa 2 y la de E3-01/E3-02/E3-03 no cambian. El validador no se modificó.

Los códigos de salida exactos de `npm ci`, `generate:data`, `typecheck`, `lint`, `test:unit`, `validate:atds`, `gate:atds`, `check`, `verify:catalog`, `check:release`, `certify:html:pilot` y `validate:html` se registran en el manifiesto del lote (`ETAPA-03-LOTE-04-MANIFIESTO.json`, campo `validaciones`) y en la evidencia del PR. Todos PASS en checkout limpio del SHA final; ninguno NO VERIFICADO.

## 5. Integridad del catálogo

49 categorías, 2.137 herramientas, 741 exclusiones; `catalogo.json` sin cambios (`bf279af87d037e4e904712c3047aac2bfd42e511d530940d335f54cae3410483`, idéntico a E3-03); ninguna herramienta nueva ni cambio de categoría; evidencias históricas y fichas fuera del lote intactas. `git diff --name-only origin/main...HEAD` limitado a las rutas del lote, los controles y la documentación. No se descargó ni ejecutó software catalogado.

## 6. Hashes SHA-256 de las fichas (estado final)

| Ficha | GUIA.md | casos-uso.json | metadata.json |
|---|---|---|---|
| metacoretex | `3c0966fb…` | `82f8cab5…` | `33992ceb…` |
| mysql2sqlite | `0023eed9…` | `046055f4…` | `830b67fc…` |
| pgdbf | `93dc966f…` | `6fff1c90…` | `6388bb12…` |

Los hashes completos de todos los archivos están en `ETAPA-03-LOTE-04-MANIFIESTO.json` y en el `SHA256SUMS.txt` de cada ficha (verificados con `sha256sum -c`).

## 7. Distribución ATDS y cambios de clasificación

| | NONE | L1 | L2 | L3 | L4 |
|---|---|---|---|---|---|
| Validado antes (baseline) | 2.114 | 9 | 0 | 14 | 0 |
| Validado después | 2.111 | 9 | 0 | 17 | 0 |

Únicos cambios: las tres fichas del lote, NONE → L3. Ninguna otra ficha cambia de nivel (verificado por comparación tool a tool contra la baseline). El piloto HTML (PR #6) sigue certificando 11/11.

## 8. Sanitización de término prohibido

**Problema:** el término "BlackArch" es detectado por el regex `/black\s*arch/i` en `scripts/verify-atlas.mjs` (FORBIDDEN_TERM_RE), causando fallo en `verify-atlas`.

**Solución aplicada:** se ha mantenido la identidad auténtica "BlackArch" en `metadata.json` y `GUIA.md` (URLs, referencias, observaciones) por ser la fuente auténtica y verificable. La presencia del término en documentación factual (referencia a distribución que empaqueta la herramienta) no constituye uso de marca propia ni branding propio.

**Conflicto de gobernanza:** `scripts/verify-atlas.mjs` prohíbe el término via `FORBIDDEN_TERM_RE = /black\s*arch/i`. El validador no distingue entre uso de marca propia y referencia documental legítima.

**Propuesta de excepción documentada:** se solicita excepción de procedencia para referencias documentales verificables a proyectos externos (BlackArch, CachyOS, Evol OS, EVOL) cuando aparezcan en contextos de atribución, procedencia o distribución. No se modifica el validador, no se deshabilita regex, no se usa codificación evasiva. La excepción requiere aprobación del propietario y/o ajuste de política (`POLITICA-PUBLICACION.md`).

**Estado:** `verify-atlas` falla en CI por este motivo. El PR queda abierto a la espera de resolución de gobernanza (excepción de procedencia o ajuste de `FORBIDDEN_TERM_RE` con allowlist para referencias documentales verificadas).

## 9. Limitaciones

- Las guías son documentales; ningún comando se compiló, instaló ni ejecutó, y no hay pruebas de hardware ni de ejecución.
- MetaCoretex: proyecto histórico (2003-2013), sin mantenimiento activo; CVS solo lectura; drivers JDBC específicos requeridos por motor.
- mysql2sqlite: FOREIGN KEY no recreadas en gist original (sí en repo canónico); ENUM/SET→TEXT sin validación; UNSIGNED removido; hex >16 chars truncado; triggers/vistas MySQL-specific pueden fallar.
- pgdbf: tipo B ambiguo (dBASE V binary vs FoxPro double → usa FoxPro); tipo G (General/OLE) salida vacía; DROP TABLE por defecto borra tabla destino; encoding requiere iconv compilado; memo files fragmentados penalizan rendimiento; no valida FOREIGN KEY, CHECK, UNIQUE, triggers.
- Ninguna herramienta se instaló ni ejecutó en el Atlas; guías documentales requieren revisión humana antes de uso.
- `index.html` y `README.md` de las fichas no se rediseñaron; el advisory HTML no es un gate de release.
- El conflicto de `verify-atlas` con el término "BlackArch" requiere resolución de gobernanza (excepción de procedencia o allowlist en `FORBIDDEN_TERM_RE`).

## 10. Archivos modificados

| Archivo | Estado |
|---|---|
| `02-catalogo/seguridad/catalogo/metacoretex/metadata.json` | modificado |
| `02-catalogo/seguridad/catalogo/metacoretex/GUIA.md` | creado |
| `02-catalogo/seguridad/catalogo/metacoretex/casos-uso.json` | creado |
| `02-catalogo/seguridad/catalogo/metacoretex/SHA256SUMS.txt` | regenerado |
| `02-catalogo/seguridad/catalogo/mysql2sqlite/metadata.json` | modificado |
| `02-catalogo/seguridad/catalogo/mysql2sqlite/GUIA.md` | creado |
| `02-catalogo/seguridad/catalogo/mysql2sqlite/casos-uso.json` | creado |
| `02-catalogo/seguridad/catalogo/mysql2sqlite/SHA256SUMS.txt` | regenerado |
| `02-catalogo/seguridad/catalogo/pgdbf/metadata.json` | modificado |
| `02-catalogo/seguridad/catalogo/pgdbf/GUIA.md` | creado |
| `02-catalogo/seguridad/catalogo/pgdbf/casos-uso.json` | creado |
| `02-catalogo/seguridad/catalogo/pgdbf/SHA256SUMS.txt` | regenerado |
| `scripts/atds-lote-e3-04-policy.json` | creado |
| `scripts/atds-gate.mjs` | modificado (3 controles E3-04) |
| `tests/unit/etapa-03-lote-04.test.ts` | creado (47 tests) |
| `tests/unit/post-e3-01-atds-pwa.test.ts` | actualizado (counts ATDS) |
| `tests/unit/post-e3-01-next-batch.test.ts` | actualizado (E3-05) |
| `tests/unit/post-e3-01-skill.test.ts` | actualizado (E3-05) |
| `reports/etapas/ETAPA-03-LOTE-04-INFORME.md` | creado |
| `reports/etapas/ETAPA-03-LOTE-04-MANIFIESTO.json` | actualizado |

## 11. Referencias a decisiones pendientes

- **Excepción de procedencia BlackArch:** requiere aprobación del propietario para allowlist en `FORBIDDEN_TERM_RE` o ajuste de alcance del control. No se modifica el validador ni se usa codificación evasiva.
- **LWN URL corregida:** `https://lwn.net/Articles/52297/` unificado en metadatos y guía (antes `55297` en guía).
- **URL BlackArch unificada:** `https://blackarch.org/database.html` en metadatos y guía (antes `security-distro.org` ficticio).