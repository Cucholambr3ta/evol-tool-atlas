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

Control focalizado del lote: política `scripts/atds-lote-e3-04-policy.json` (las tres a L3); en `scripts/atds-gate.mjs`, tres controles específicos nuevos de E3-04 (el gate pasa de 33 a 36): control positivo con la política del lote (exit 0), copia intacta de `metacoretex` a L3 (exit 0) y copia de `metacoretex` sin `GUIA.md` a L3 (exit 1). `tests/unit/etapa-03-lote-04.test.ts` con 47 pruebas (alcance y categorías, catálogo intacto, nivel ≥ política, identidad sin IDs inventados, valores L1/L2 verificados, sin URLs ficticias, fuentes ↔ referencias, sin evidencias fabricadas, neutralidad editorial PLAT-01/03, compatibilidad no inventada, SHA256SUMS completo). Los controles de neutralidad y compatibilidad verifican propiedades estructurales y textuales de los datos del lote (ausencia de los términos CachyOS/Evol OS/EVOL fuera de la marca, estados de compatibilidad presentes); no sustituyen la verificación humana del contenido de las fuentes upstream, que sigue siendo necesaria. La política de las 12 prioritarias de la etapa 2 y la de E3-01/E3-02/E3-03 no cambian. El validador ATDS no se modificó.

GOV-01 añade `tests/unit/provenance-policy.test.ts` (21 pruebas adversariales, §8) y sustituye la allowlist interna de `scripts/verify-atlas.mjs` por el módulo puro `scripts/lib/provenance-policy.mjs`. El verificador ya no puede ampliar su propia allowlist: solo recorre ficheros y delega la decisión.

GOV-01 incorpora además `tests/unit/governance-policy.test.ts` (31 pruebas de ratificación y caducidad, §12) y `npm run governance:check`. En el estado actual, sin ratificación humana, el control devuelve `BLOCKED: NOT_RATIFIED` (esperado); no se declara PASS de gobernanza.

Los códigos de salida exactos de `npm ci`, `generate:data`, `typecheck`, `lint`, `test:unit`, `validate:atds`, `gate:atds`, `check`, `verify:catalog`, `check:release`, `certify:html:pilot` y `validate:html` se registran en el manifiesto del lote (`ETAPA-03-LOTE-04-MANIFIESTO.json`, campo `validaciones`) y en la evidencia del PR. Todos PASS en checkout limpio del SHA final; ninguno NO VERIFICADO.

## 5. Integridad del catálogo

49 categorías, 2.137 herramientas, 741 exclusiones; `catalogo.json` sin cambios (`bf279af87d037e4e904712c3047aac2bfd42e511d530940d335f54cae3410483`, idéntico a E3-03); ninguna herramienta nueva ni cambio de categoría; evidencias históricas y fichas fuera del lote intactas. `git diff --name-only origin/main...HEAD` limitado a las rutas del lote, los controles y la documentación. No se descargó ni ejecutó software catalogado.

## 6. Hashes SHA-256 de las fichas (estado final)

| Ficha | GUIA.md | casos-uso.json | metadata.json |
|---|---|---|---|
| metacoretex | `a9faecc7…` | `82f8cab5…` | `5fb54429…` |
| mysql2sqlite | `0023eed9…` | `046055f4…` | `830b67fc…` |
| pgdbf | `93dc966f…` | `6fff1c90…` | `6388bb12…` |

Los hashes completos de todos los archivos están en `ETAPA-03-LOTE-04-MANIFIESTO.json` y en el `SHA256SUMS.txt` de cada ficha (verificados con `sha256sum -c`).

## 7. Distribución ATDS y cambios de clasificación

| | NONE | L1 | L2 | L3 | L4 |
|---|---|---|---|---|---|
| Validado antes (baseline) | 2.114 | 9 | 0 | 14 | 0 |
| Validado después | 2.111 | 9 | 0 | 17 | 0 |

Únicos cambios: las tres fichas del lote, NONE → L3. Ninguna otra ficha cambia de nivel (verificado por comparación tool a tool contra la baseline). El piloto HTML (PR #6) sigue certificando 11/11.

## 8. Sanitización y política de procedencia (GOV-01)

**Problema:** el control de neutralidad de marca detecta el término prohibido (la marca de la distribución externa que empaqueta MetaCoretex) con una expresión regular dinámica en `scripts/verify-atlas.mjs`. La auditoría independiente de PR #9 (SHA `522db9be`) concluyó que la excepción anterior era demasiado amplia: autorizaba directorios completos (`dist/`), todos los fragmentos `public/data/categories/*.json`, `metadata.json` sin restringir campos y ventanas de 300 caracteres, además de permitir menciones incidentales en bloques de código Markdown. Un CI en verde no demuestra que la allowlist sea segura.

**Solución aplicada (autorización mínima, fail-closed):** la decisión se extrae a un módulo puro y testeable, `scripts/lib/provenance-policy.mjs`, que el verificador importa. `scripts/verify-atlas.mjs` ya no contiene allowlist propia ni heurísticas por proximidad; solo recorre ficheros y delega la decisión. La política autoriza exclusivamente:

1. **Ruta exacta:** `02-catalogo/seguridad/catalogo/metacoretex/metadata.json` y `.../GUIA.md` (y sus copias en `dist/02-catalogo/...`); el fragmento generado `public|dist/data/categories/bases-de-datos.json`.
2. **Identidad exacta:** `id === "metacoretex"` y `categorySlug === "bases-de-datos"`.
3. **Campo estructurado:** en la fuente solo `observaciones`, `version_release_verificada`, `version_distribucion`, `nota_version_historica`, y `registro_fuentes[i].{dato|fuente|url}` cuando la entrada declara `tipo: "distribucion"`.
4. **URL canónica:** `url` debe ser exactamente `https://blackarch.org/` o `https://blackarch.org/database.html`; una URL distinta invalida toda la entrada (fuente sustituta o URL falsa no habilitan la marca).
5. **Correspondencia fuente ↔ proyección:** en el fragmento generado solo se aceptan `referenceVersion` (igual a `version_release_verificada`), entradas de `warnings[]` idénticas a un valor autorizado de la fuente y `rawMetadata.<ruta>` que coincida exactamente con la ruta y el valor de la fuente.
6. **Markdown delimitado:** en `GUIA.md` solo la etiqueta `**BlackArch Linux**…` dentro de `## Instalación` y la línea `- BlackArch Package: <URL canónica>` dentro de `## Referencias`. Cualquier otra mención en esas secciones, o fuera de ellas, falla.

Todo contexto desconocido (otra ruta, otra herramienta, otro campo, otra URL, otra sección, bloque de código) se rechaza. El módulo no amplía su propia allowlist en tiempo de ejecución.

**Reporte diferenciado:** `verify-atlas` informa `N occurrence(s), M authorized documentary reference(s), 0 unauthorized`, de modo que «cero menciones no autorizadas» no se confunde con «cero menciones totales».

**Pruebas adversariales:** `tests/unit/provenance-policy.test.ts` (21 pruebas) cubre positivos (metadata de origen, guía, fragmento, copia en `dist/`, metadata proyectada) y negativos obligatorios: marca en nombre/descripción, `dist/index.html`, otra categoría, otra herramienta, URL falsa, mención arbitraria junto a URL permitida, mención a menos de 300 caracteres de un campo permitido, bloque de código, fuente sin URL canónica, `referenceVersion` alterada, warning inyectado y categoría distinta. Incluye una prueba extremo a extremo sobre copia temporal (`os.tmpdir`) que detecta una inyección en `dist/index.html` sin tocar el corpus.

**Estado de gobernanza:** la autorización queda registrada en §11 como **BLOQUEADA / pendiente de ratificación del propietario**. El agente que implementa el lote no puede aprobar su propia excepción (`docs/atds/POLITICA-PUBLICACION.md` §5).

## 9. Limitaciones

- Las guías son documentales; ningún comando se compiló, instaló ni ejecutó, y no hay pruebas de hardware ni de ejecución.
- MetaCoretex: proyecto histórico (2003-2013), sin mantenimiento activo; CVS solo lectura; drivers JDBC específicos requeridos por motor.
- mysql2sqlite: FOREIGN KEY no recreadas en gist original (sí en repo canónico); ENUM/SET→TEXT sin validación; UNSIGNED removido; hex >16 chars truncado; triggers/vistas MySQL-specific pueden fallar.
- pgdbf: tipo B ambiguo (dBASE V binary vs FoxPro double → usa FoxPro); tipo G (General/OLE) salida vacía; DROP TABLE por defecto borra tabla destino; encoding requiere iconv compilado; memo files fragmentados penalizan rendimiento; no valida FOREIGN KEY, CHECK, UNIQUE, triggers.
- Ninguna herramienta se instaló ni ejecutó en el Atlas; guías documentales requieren revisión humana antes de uso.
- `index.html` y `README.md` de las fichas no se rediseñaron; el advisory HTML no es un gate de release.
- La política de procedencia GOV-01 está implementada y probada, pero su excepción sigue **pendiente de ratificación del propietario** (§11); no se autoaprueba ni se fusiona sin esa aprobación.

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
| `scripts/verify-atlas.mjs` | modificado (delega la decisión en la política; sin allowlist propia) |
| `scripts/lib/provenance-policy.mjs` | creado (decisión pura, fail-closed) |
| `scripts/lib/provenance-policy.d.mts` | creado (tipos para el módulo de política) |
| `tests/unit/provenance-policy.test.ts` | creado (21 pruebas adversariales GOV-01) |
| `tests/unit/etapa-03-lote-04.test.ts` | creado (47 tests) |
| `tests/unit/post-e3-01-atds-pwa.test.ts` | actualizado (counts ATDS) |
| `tests/unit/post-e3-01-next-batch.test.ts` | actualizado (E3-05) |
| `tests/unit/post-e3-01-skill.test.ts` | actualizado (E3-05) |
| `reports/etapas/ETAPA-03-LOTE-04-INFORME.md` | creado |
| `reports/etapas/ETAPA-03-LOTE-04-MANIFIESTO.json` | actualizado |

## 11. Autorización de gobernanza GOV-01 (excepción de procedencia)

**Estado: BLOQUEADA — pendiente de ratificación del propietario.** No existe revisión ni aprobación verificable en GitHub para PR #9 (`reviewDecision` vacío, `reviews: []`), y `docs/atds/POLITICA-PUBLICACION.md` §5 establece que el agente que implementa un lote no puede aprobar sus propias excepciones. La excepción se registra aquí para ratificación; **no se declara aprobada** y el PR no debe fusionarse sin ella.

| Campo | Valor |
|---|---|
| Identificador | `GOV-01` |
| Alcance | Solo referencias documentales a la distribución externa que empaqueta MetaCoretex: rutas exactas `02-catalogo/seguridad/catalogo/metacoretex/{metadata.json,GUIA.md}` y sus copias `dist/…`; fragmento `public|dist/data/categories/bases-de-datos.json`; herramienta `metacoretex` en categoría `bases-de-datos`; campos `observaciones`, `version_release_verificada`, `version_distribucion`, `nota_version_historica`, `registro_fuentes[i].{dato|fuente|url}` con `tipo: "distribucion"`; URLs canónicas `https://blackarch.org/` y `https://blackarch.org/database.html`. |
| Exclusiones | Cualquier otra ruta, herramienta, categoría, campo, URL o mención; nombres/descripciones de producto; `dist/index.html` y demás artefactos; bloques de código Markdown; menciones incidentales fuera de las secciones `Instalación`/`Referencias`; entradas `registro_fuentes` que no declaren `tipo: "distribucion"` o cuya URL no sea canónica. |
| Motivo | MetaCoretex solo se distribuye como paquete de esa distribución externa; la referencia factual a la fuente de distribución es procedencia verificable, no branding propio. La excepción mínima evita autorizar el término por proximidad o por directorio. |
| Fecha de registro | 2026-11-30 |
| Aprobador | **PENDIENTE** — propietario `Cucholambr3ta` (identificado como admin y único colaborador; falta ratificación explícita). |
| Revisión independiente | **OBLIGATORIA** — revisor distinto del autor del PR y del aprobador, con revisión `APPROVED` sobre el SHA ratificado. GitHub impide que el autor apruebe su propio PR, por lo que la ratificación del propietario es un comentario y la aprobación formal la aporta el revisor independiente. |
| Vinculación al SHA | La ratificación debe indicar el SHA final. Si el SHA cambia, la ratificación previa deja de ser válida y se exige una nueva. |
| Control de caducidad | `scripts/lib/governance-policy.mjs` + `scripts/check-governance.mjs` (`npm run governance:check`). Evalúa una fecha controlada, reconoce exactamente `GOV-01`, exige ratificación + revisión independiente, rechaza registros malformados y vencidos, y no permite renovación automática. |
| Condiciones de revisión | Revisar si cambia la URL canónica, la herramienta/categoría, el esquema de `metadata.json` o el generador de fragmentos; reejecutar `tests/unit/provenance-policy.test.ts`, `tests/unit/governance-policy.test.ts` y `npm run verify:catalog`. |
| Vencimiento | 2027-06-30 (inclusive); sin renovación automática. Al vencer sin ratificación, retirar la excepción y volver a fallo cerrado total. |
| Evidencia de aprobación | No verificable en GitHub (PR #9 sin reviews). Requiere comentario explícito del propietario en el PR y revisión `APPROVED` independiente sobre el SHA final. |

### 11.1 Correcciones documentales asociadas

- **LWN URL corregida:** `https://lwn.net/Articles/52297/` unificado en metadatos y guía (antes `55297` en guía).
- **URL de distribución unificada:** `https://blackarch.org/database.html` en metadatos y guía (antes `security-distro.org` ficticio).

## 12. Procedimiento de ratificación y control de caducidad

**Registro declarativo:** `scripts/governance-exceptions.json` (solo alcance y vencimiento; no
almacena la ratificación). **Control:** `scripts/check-governance.mjs` (`npm run governance:check`).
**Procedimiento completo:** `docs/atds/GOV-01-RATIFICACION.md`.

### 12.1 Condiciones de autorización

El control solo devuelve `ALLOWED` si se cumplen simultáneamente:

1. Ratificación con `decision: APPROVED` emitida por un aprobador autorizado (propietario).
2. SHA de la ratificación idéntico al SHA evaluado (cambio material ⇒ nueva ratificación).
3. Fecha de ratificación válida y no futura.
4. Evidencia GitHub del PR (comentario/revisión) verificable.
5. Revisión independiente `APPROVED` de un revisor distinto del autor y del aprobador, sobre el
   mismo SHA.
6. Fecha de evaluación ≤ 2027-06-30.

Cualquier registro ausente, incompleto o malformado devuelve `BLOCKED`; el campo `estado` del JSON
y cualquier archivo local no autorizan. No hay renovación automática.

**Pruebas:** `tests/unit/governance-policy.test.ts` (31 pruebas) cubre excepción no ratificada,
aprobador incorrecto, ratificación falsificada en archivos, SHA distinto, cambios materiales
posteriores, fechas anterior/igual/posterior al vencimiento, registro malformado, renovación
automática, autoaprobación y falta de revisión independiente. La prueba del CLI usa copias
temporales y no realiza escrituras en GitHub.

### 12.2 Instrucciones para el propietario

1. Revisar §11 y este §12.
2. Comentar en el PR #9 con la plantilla de `docs/atds/GOV-01-RATIFICACION.md` §3, indicando
   `GOV-01`, `APROBAR` (o `RECHAZAR`/`SOLICITAR CAMBIOS`), SHA final, alcance, vencimiento y
   condiciones. Debe ser una intervención humana auténtica, no una credencial automatizada.
3. Invitar a un revisor real y obtener una revisión `APPROVED` sobre el SHA ratificado. GitHub
   impide que el autor apruebe su propio PR, de ahí la separación entre ratificación (comentario)
   y revisión independiente (aprobación formal).
4. Ejecutar `node scripts/check-governance.mjs --github`. Resultado esperado tras ratificar:
   `ALLOWED: RATIFIED_AND_VALID`. Antes: `BLOCKED: NOT_RATIFIED`. Después de 2027-06-30:
   `BLOCKED: EXCEPTION_EXPIRED`.
5. Solo entonces, con autorización, registrar `RATIFIED` en informe y manifiesto preservando el
   historial `BLOCKED`, e incluir aprobador, fecha, SHA, URL de evidencia y revisor.
6. Decidir sobre la protección de `main` (§12.3) antes de fusionar. La fusión es una acción
   separada.

### 12.3 Protección de rama (propuesta, no activada)

`main` no tiene protección (la API devuelve `404 Branch not protected`). Se propone: PR
obligatorio, check requerido `Validate, Test & Build PWA`, una revisión `APPROVE` de un revisor
distinto del autor, bloqueo de force-push/borrado y bypass solo explícito y auditado. **Impacto:**
impedirá fusiones directas y exigirá revisor; es una decisión del propietario y no se activa en
este trabajo.