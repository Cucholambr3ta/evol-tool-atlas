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

GOV-01 añade `tests/unit/provenance-policy.test.ts` (29 pruebas adversariales, §8) y sustituye la allowlist interna de `scripts/verify-atlas.mjs` por el módulo puro `scripts/lib/provenance-policy.mjs`. El verificador ya no puede ampliar su propia allowlist: solo recorre ficheros y delega la decisión.

GOV-01 incorpora además `tests/unit/governance-policy.test.ts`, `tests/unit/governance-status.test.ts` y `tests/unit/governance-evaluation.test.ts` (136 pruebas adversariales de gobernanza y enforcement, §12 y §13) y `npm run governance:check`. En el estado actual, sin ratificación humana, el control devuelve `BLOCKED: NOT_RATIFIED` (esperado); no se declara PASS de gobernanza.

Los códigos de salida exactos de `npm ci`, `generate:data`, `typecheck`, `lint`, `test:unit`, `validate:atds`, `gate:atds`, `check`, `verify:catalog`, `check:release`, `certify:html:pilot`, `validate:html`, `governance:check` y `release:check` se registran en el manifiesto del lote (`ETAPA-03-LOTE-04-MANIFIESTO.json`, campo `validaciones`) y en la evidencia del PR. Todos los controles técnicos PASS en checkout limpio del SHA final; `governance:check` devuelve `BLOCKED: NOT_RATIFIED` (estado de gobernanza esperado, no un fallo técnico). El enforcement real de required check y la autorización post-merge quedan **NO VERIFICADOS** porque requieren acciones administrativas y una fusión no autorizadas en R4; se declaran como pendientes, no como PASS.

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
6. **Markdown delimitado:** en `GUIA.md` solo la etiqueta exacta `**BlackArch Linux**` con una nota parentética acotada y `[Upstream]` opcionales dentro de `## Instalación`, y la línea `- BlackArch Package: <URL canónica>` dentro de `## Referencias`. Cualquier texto añadido, cita, bloque de código (``` o ~~~), código indentado o encabezado dentro de un bloque se rechaza.

Todo contexto desconocido (otra ruta, otra herramienta, otro campo, otra URL, otra sección, bloque de código) se rechaza. El módulo no amplía su propia allowlist en tiempo de ejecución.

**Reporte diferenciado:** `verify-atlas` informa `N occurrence(s), M authorized documentary reference(s), 0 unauthorized`, de modo que «cero menciones no autorizadas» no se confunde con «cero menciones totales».

**Pruebas adversariales:** `tests/unit/provenance-policy.test.ts` cubre positivos (metadata de origen, guía, fragmento, copia en `dist/`, metadata proyectada) y negativos obligatorios: marca en nombre/descripción, `dist/index.html`, otra categoría, otra herramienta, URL falsa, mención arbitraria junto a URL permitida, mención a menos de 300 caracteres de un campo permitido, bloque de código, bloque con tildes, cita, código indentado, texto añadido antes/después de la etiqueta o de la referencia, fuente sin URL canónica, `referenceVersion` alterada, warning inyectado y categoría distinta. Incluye una prueba extremo a extremo sobre copia temporal (`os.tmpdir`) que detecta una inyección en `dist/index.html` sin tocar el corpus.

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
| `scripts/lib/provenance-policy.mjs` | creado y endurecido (decisión pura, fail-closed) |
| `scripts/lib/provenance-policy.d.mts` | creado (tipos para el módulo de política) |
| `tests/unit/provenance-policy.test.ts` | creado y ampliado (29 pruebas adversariales GOV-01: etiquetas exactas, citas y bloques de código) |
| `tests/unit/etapa-03-lote-04.test.ts` | creado (47 tests) |
| `tests/unit/post-e3-01-atds-pwa.test.ts` | actualizado (counts ATDS) |
| `tests/unit/post-e3-01-next-batch.test.ts` | actualizado (E3-05) |
| `tests/unit/post-e3-01-skill.test.ts` | actualizado (E3-05) |
| `scripts/check-governance.mjs` | reescrito (modo productivo GitHub, sin overrides) |
| `scripts/lib/governance-policy.mjs` | reescrito (protocolo estructurado, alcance, permisos, caducidad) |
| `scripts/lib/github-evidence.mjs` | creado (API de solo lectura, paginación, permisos, hora de confianza) |
| `scripts/lib/governance-policy.d.mts` | actualizado (tipos del núcleo) |
| `scripts/lib/github-evidence.d.mts` | creado (tipos del cliente) |
| `scripts/governance-policy.json` | creado (política de confianza de GOV-01) |
| `scripts/governance-exceptions.json` | actualizado (hash de alcance, protocolo, sin ratificación almacenada) |
| `tests/unit/governance-policy.test.ts` | reescrito (pruebas adversariales y CLI sin overrides) |
| `.github/workflows/ci.yml` | actualizado (acciones fijadas por SHA, sin credenciales persistentes) |
| `.github/workflows/governance.yml` | creado (verificador confiable desde la base) |
| `.github/workflows/release-gate.yml` | creado (verificación de release, sin publicación) |
| `docs/atds/GOV-01-RATIFICACION.md` | reescrito (protocolo, confianza, bootstrap, H-04) |
| `docs/atds/POLITICA-PUBLICACION.md` | actualizado (gates y control real) |
| `docs/atds/PROTECCION-MAIN-PROPUESTA.md` | creado (propuesta no activada) |
| `package.json` | actualizado (`release:gate` exige gobernanza primero) |
| `reports/etapas/ETAPA-03-LOTE-04-INFORME.md` | creado |
| `reports/etapas/ETAPA-03-LOTE-04-MANIFIESTO.json` | actualizado |

## 11. Autorización de gobernanza GOV-01 (excepción de procedencia)

**Estado: PENDIENTE_RATIFICACION — sin decisión humana ni revisión independiente verificable en GitHub.** PR #9 sigue sin revisiones (`reviews: []`; la API REST del PR no expone `reviewDecision`, por lo que el control calcula el estado efectivo por revisor). La remediación corrige los defectos técnicos confirmados por la auditoría, pero **no ratifica** la excepción y **no fusiona** el PR. El agente que implementa el lote no puede aprobar su propia excepción.

| Campo | Valor |
|---|---|
| Identificador | `GOV-01` |
| PR vinculado | `#9` (fijado en `scripts/governance-policy.json`) |
| Alcance | Solo referencias documentales a la distribución externa que empaqueta MetaCoretex: rutas exactas `02-catalogo/seguridad/catalogo/metacoretex/{metadata.json,GUIA.md}` y sus copias `dist/…`; fragmento `public|dist/data/categories/bases-de-datos.json`; herramienta `metacoretex` en categoría `bases-de-datos`; campos `observaciones`, `version_release_verificada`, `version_distribucion`, `nota_version_historica`, `registro_fuentes[i].{dato|fuente|url}` con `tipo: "distribucion"`; URLs canónicas `https://blackarch.org/` y `https://blackarch.org/database.html`. |
| Hash del alcance | `628aedde4e9129f86d37bbf8870f3fb746d97c7fb0be5440709f4eea5ee11895` (SHA-256 canónico del objeto `alcance`; una decisión con otro hash se rechaza). |
| Protocolo de decisión | Comentario de issue del PR con líneas exactas: `GOV-01`, `DECISION: APROBAR`, `SHA: <40 hex>`, `ALCANCE: <64 hex>`, `VENCE: 2027-06-30`. Sin texto adicional, citas, bloques de código ni HTML. |
| Exclusiones | Cualquier otra ruta, herramienta, categoría, campo, URL o mención; nombres/descripciones de producto; `dist/index.html` y demás artefactos; bloques de código Markdown; menciones incidentales fuera de las secciones `Instalación`/`Referencias`; entradas `registro_fuentes` que no declaren `tipo: "distribucion"` o cuya URL no sea canónica. |
| Motivo | MetaCoretex solo se distribuye como paquete de esa distribución externa; la referencia factual a la fuente de distribución es procedencia verificable, no branding propio. La excepción mínima evita autorizar el término por proximidad o por directorio. |
| Fecha de registro | 2026-11-30 (actualizado 2026-12-01 tras la remediación) |
| Aprobador | **PENDIENTE** — propietario `Cucholambr3ta` (admin y único colaborador verificado). No existe decisión estructurada en el PR. |
| Revisión independiente | **OBLIGATORIA** — revisor distinto del autor y del aprobador, con `APPROVED` sobre el SHA del HEAD, permiso `admin` o `write` verificado por API y sin `CHANGES_REQUESTED` vigente. GitHub impide que el autor apruebe su propio PR, por lo que la ratificación es un comentario y la aprobación formal la aporta el revisor. |
| Vinculación al SHA | El SHA debe ser el `head.sha` real del PR, completo (40 hex). Si el SHA cambia, la decisión anterior deja de ser válida. No se aceptan SHA parciales ni ratificaciones de versiones anteriores. |
| Control | `scripts/lib/governance-policy.mjs` (núcleo puro) + `scripts/lib/github-evidence.mjs` (API de solo lectura) + `scripts/check-governance.mjs` (CLI productivo). |
| Flags prohibidos | `--ratification`, `--sha`, `--date`, `--approvers`, `--pr`, `--no-independent-review`, `--github` y argumentos posicionales. Cualquiera devuelve error operacional (exit 2). |
| Hora de confianza | Cabecera `Date` de la primera respuesta de la API de GitHub. El reloj local no se usa en producción y no se presenta como prueba criptográfica. |
| Vencimiento | 2027-06-30 (inclusive); sin renovación automática. Desde 2027-07-01 el control bloquea. |
| Bootstrap | `.github/workflows/governance.yml` verifica desde el checkout de la base (`pull_request_target`, `issue_comment`, `workflow_dispatch` y `workflow_run`; checkout de `base.sha` o rama por defecto; la protección de `main` sigue pendiente). **`pull_request_review` no ejecuta el workflow confiable**: ejecuta el del merge commit, por lo que la reevaluación por revisión usa una señal no privilegiada (`governance-review-signal.yml`) y `workflow_run` (R3-06). Mientras el workflow no esté incorporado a `main`, el resultado es prospectivo y no autoritativo para PR #9. |
| Riesgo residual H-04 | GitHub demuestra identidad de cuenta, no presencia humana. Una cuenta comprometida podría actuar. Se mitiga con revisión humana real, mínimo privilegio, protección de rama y auditoría; no se declara eliminado por código. |
| Evidencia de aprobación | No verificable en GitHub (PR #9 sin reviews). Requiere decisión estructurada del propietario y revisión `APPROVED` independiente sobre el SHA final. |

### 11.1 Correcciones documentales asociadas

- **LWN URL corregida:** `https://lwn.net/Articles/52297/` unificado en metadatos y guía (antes `55297` en guía).
- **URL de distribución unificada:** `https://blackarch.org/database.html` en metadatos y guía (antes `security-distro.org` ficticio).

## 12. Procedimiento de ratificación, revisión y control de caducidad

**Registro declarativo:** `scripts/governance-exceptions.json` (alcance, hash y vencimiento; no almacena la ratificación). **Política de confianza:** `scripts/governance-policy.json` (repositorio, PR, base, aprobadores, permisos, vencimiento y hash). **Control:** `scripts/check-governance.mjs` (`npm run governance:check`). **Procedimiento completo:** `docs/atds/GOV-01-RATIFICACION.md`.

### 12.1 Condiciones de autorización

El control solo devuelve `ALLOWED: RATIFIED_AND_VALID` si se cumplen simultáneamente:

1. La política fija repositorio, PR #9, base `main`, aprobadores, permisos de revisión, vencimiento y hash del alcance.
2. El PR consultado por API es el #9 del repositorio autorizado, está abierto, su base es `main` y su HEAD pertenece al mismo repositorio (no un fork).
3. El SHA evaluado es el SHA completo del `head.sha` real del PR y coincide con el SHA esperado por el evento cuando este se conoce.
4. Existe una decisión estructurada válida del aprobador autorizado para ese SHA, alcance y vencimiento, sin contradicciones ni revocaciones posteriores.
5. Existe una revisión vigente `APPROVED` de un revisor distinto del autor y del aprobador, sobre el mismo SHA, con permiso `admin` o `write` verificado.
6. No existe `CHANGES_REQUESTED` vigente de un revisor con permiso `admin`/`write` verificado. Una solicitud de cambios de un tercero o de un bot se ignora; si el permiso no se puede determinar, se falla cerrado. El agregado `reviewDecision` no se usa como fuente de bloqueo ni de aprobación (R3-03).
7. Comentarios y revisiones están paginados por completo.
8. La fecha de confianza de GitHub no supera 2027-06-30.

Cualquier registro ausente, incompleto, malformado, contradictorio o vencido devuelve `BLOCKED`; el campo `estado` del JSON, un archivo local, un fixture y una URL declarada no autorizan. No hay renovación automática.

**Pruebas:** `tests/unit/governance-policy.test.ts` cubre el camino válido, caducidad inclusiva/exclusiva, decisiones negativas (`NO APRUEBO`, `RECHAZAR`, `NO APROBAR`, `SOLICITAR CAMBIOS`), decisiones en citas/bloques de código, campos duplicados, SHA parcial, terceros, bots, revocaciones, alcance/vencimiento distintos, repositorio/PR/base/fork incorrectos, SHA anterior, permisos `read`/`triage`/`none`, autor/aprobador como revisor, `APPROVED` seguido de `CHANGES_REQUESTED`, `DISMISSED`, aprobación obsoleta, más de 100 revisiones, paginación incompleta, renovación automática, registro con autorización almacenada y fuente de tiempo no confiable. El CLI se prueba para demostrar que rechaza todos los flags prohibidos y que no devuelve `ALLOWED` sin token ni evidencia real. El bloque «cliente de evidencia GitHub», en el mismo archivo, cubre paginación por `Link`, cabecera `Date`, errores de API, permisos 404 y origen no autorizado. No se realizan escrituras en GitHub.

### 12.2 Instrucciones para el propietario

1. Revisar §11 y este §12.
2. Confirmar el SHA actual del HEAD del PR #9. No ratificar un SHA anterior.
3. Publicar el comentario estructurado de `docs/atds/GOV-01-RATIFICACION.md` §2 con la cuenta del propietario. No usar credenciales automatizadas para simular la decisión.
4. Invitar a un revisor real con permiso `write`/`admin`, distinto del autor y del aprobador, y obtener una revisión `APPROVED` sobre el mismo SHA.
5. Ejecutar `GOVERNANCE_READ_TOKEN=... npm run governance:check`. Resultado esperado tras ratificar: `ALLOWED: RATIFIED_AND_VALID`. Antes: `BLOCKED: NOT_RATIFIED`. Después de 2027-06-30: `BLOCKED: EXCEPTION_EXPIRED`. La reevaluación se dispara con `issue_comment`, `pull_request_review` o `workflow_dispatch`, sin cambiar el SHA.
6. Solo entonces, y como acto separado, decidir sobre la protección de `main` (§12.3) y sobre la fusión. Este procedimiento no fusiona.

### 12.3 Protección de rama (propuesta, no activada)

`main` no tiene protección (`protected: false`), no hay rulesets ni `CODEOWNERS`, y el único colaborador es admin. La propuesta completa está en `docs/atds/PROTECCION-MAIN-PROPUESTA.md`: PR obligatorio, checks `Validate, Test & Build PWA` y el **commit status** `gov-01/governance` (no el nombre del job), una revisión `APPROVE` de un revisor distinto del autor, invalidación de aprobaciones obsoletas, resolución de conversaciones, bloqueo de force-push/borrado, aplicación a administradores cuando sea compatible y bypass nulo por defecto. **No se activa nada.** Activar “1 aprobación” sin incorporar antes un revisor real distinto del autor bloquearía todas las fusiones; el propietario debe resolver esa dependencia humana.

### 12.4 Separación de gates y confianza

- **Técnico:** `npm run check`, `npm run check:release` y `ci.yml`. No autoriza gobernanza.
- **Gobernanza pre-merge:** `npm run governance:check` y `governance.yml`. Exige PR #9 abierto, ratificación y revisión vigentes; consulta GitHub real y no ejecuta código del PR. Publica el commit status `gov-01/governance` sobre el HEAD y el test merge commit.
- **Publicación post-merge:** `npm run release:check` y `release-gate.yml`. Exige PR `merged: true`, release descendiente del merge commit, ratificación y revisión vigentes sobre el HEAD aprobado, y digest SHA-256 por archivo del alcance idéntico entre el HEAD aprobado y el ref de publicación. Rechaza PR cerrado sin fusión y no reutiliza una autorización para otro contenido o release.
- **Release completo:** `npm run release:gate` ejecuta primero `check:release` (build, `artifact:verify`, `verify:release` y E2E) y después `release:check`, porque la autorización necesita los artefactos compilados; no publica, no despliega y no fusiona.

El verificador confiable se ejecuta desde la base (`pull_request_target`, `issue_comment`, `workflow_dispatch` y `workflow_run`; checkout de `base.sha` o rama por defecto, `persist-credentials: false`) y no ejecuta `npm ci` ni scripts del PR. La reevaluación por revisión usa `governance-review-signal.yml` (`permissions: {}`) y `workflow_run`, no `pull_request_review` en el contexto privilegiado (R3-06). El token de lectura es `GOVERNANCE_READ_TOKEN`, fine-grained y de solo lectura; el estado se publica con `GOVERNANCE_STATUS_TOKEN` dedicado o, mientras no exista, con `GITHUB_TOKEN` (`statuses: write`) declarando explícitamente `GOVERNANCE_ALLOW_ACTIONS_IDENTITY=true`, nunca con el token de lectura. La dependencia de bootstrap queda documentada: hasta que el workflow y la política estén en `main`, el enforcement es prospectivo.

### 12.5 Riesgos residuales

- **H-04:** identidad de cuenta ≠ presencia humana. No se elimina por código.
- **Bootstrap:** la protección de `main` y el workflow confiable no son autoritativos para PR #9 hasta su incorporación a la rama base.
- **Revisor ausente:** no existe hoy un revisor independiente real; el PR debe permanecer bloqueado.
- **Permisos de API:** el endpoint de permisos de colaborador puede requerir permisos de lectura adicionales en el token fine-grained; un error de permisos bloquea, no autoriza.
- **Enforcement real:** el commit status `gov-01/governance` está implementado y probado, pero no se ha verificado contra branch protection real; requiere política de eventos, token y activación administrativa.

## 13. Remediación R4 (R3-01…R3-06) y bootstrap

**Veredicto R4:** `R4_BLOCKED_EXTERNAL_ENFORCEMENT`. La remediación técnica está implementada y
probada localmente; el enforcement real y la autorización post-merge no pueden verificarse sin
acciones administrativas y una fusión que R4 no autoriza. No se declara `RATIFIED`,
`READY_FOR_MERGE` ni `RELEASE_AUTHORIZED`.

| Hallazgo R3 | Remediación | Estado |
|---|---|---|
| R3-01 | Commit status `gov-01/governance` sobre HEAD y test merge commit; `statuses: write`; `success` solo con `RATIFIED_AND_VALID` | Implementado; verificación real pendiente |
| R3-02 | Matriz de eventos y dependencia del bloqueo de `pull_request_target` del 2026-12-02 documentadas; activación administrativa pendiente | Documentado; activación pendiente |
| R3-03 | Decisiones de terceros/bots ignoradas; `CHANGES_REQUESTED` solo bloquea con permiso verificado; 10 pruebas obligatorias | Cerrado con pruebas |
| R3-04 | `evaluateReleaseAuthorization` + `release:check` + digest del alcance; PR cerrado sin fusión rechazado | Implementado; prueba real pendiente |
| R3-05 | Matriz histórica H/M/L recuperada en `docs/audits/GOV-01-HISTORICAL-MATRIX.md` con descripciones del propietario | Cerrado documentalmente |
| R3-06 | Corregida la afirmación falsa sobre `pull_request_review`; señal no privilegiada + `workflow_run` | Cerrado documentalmente |

- **Expediente histórico:** `docs/audits/GOV-01-HISTORICAL-MATRIX.md` contiene H-01…H-04, M-01…M-07 y
  L-01…L-05 con descripción original, evidencia, remediación, pruebas, estado, riesgo residual y
  procedencia. M-01 se clasifica como «aprobación obsoleta/superada», distinto de H-03.
- **Arquitectura de enforcement:** `docs/atds/GOV-01-ENFORCEMENT.md` compara las opciones A
  (`pull_request_target` + commit status), B (GitHub App) y C (base confiable + señal no
  privilegiada), y documenta la matriz de eventos, los tokens y el procedimiento de activación.
- **Bootstrap:** `docs/atds/GOV-01-BOOTSTRAP.md` describe la rama local de bootstrap creada desde
  `main` con solo los archivos de gobernanza remediados y la simulación de fusión que demuestra que
  PR #9 no reintroduce las versiones vulnerables. La incorporación a `main` queda pendiente.
- **Trazabilidad:** el SHA auditado `067b973c` y su CI se conservan como línea base; la remediación
  se registra en commits normales y en PR #9, sin force-push ni reescritura de historial. El código
  remediado quedó en `4a0347a9`, la documentación en `7259d6e6` y su CI (run `47563976470`,
  `Validate, Test & Build PWA`) terminó en `success`. El commit que registra esta evidencia es
  posterior; su SHA y CI se anotan en la descripción del PR y en el informe R4.

## 14. Remediación R5 (R5-01…R5-06)

**Veredicto R5:** el informe completo, con las etiquetas de evidencia y las 22 secciones exigidas,
está en `docs/audits/GOV-01-R5-REMEDIATION.md`. R5 no ratifica, no fusiona y no declara
`RELEASE_AUTHORIZED`; el enforcement real sigue dependiendo de acciones externas no autorizadas.

| Hallazgo | Remediación R5 | Estado técnico | Límite |
|---|---|---|---|
| R5-01 | `RELEASE_SHA` explícito en Actions, rechazo de conflicto con `GITHUB_SHA` y verificación de `git rev-parse HEAD` antes de consultar GitHub | `CLOSED_VERIFIED` | La ejecución real del workflow queda `PENDING_EXTERNAL` |
| R5-02 | `rutas_fuente` versionadas + `rutas_generadas` con manifiesto versionado y bytes reales de la compilación; ausencia/duplicado/ruta insegura bloquean | `CLOSED_VERIFIED` | Requiere que la compilación de publicación sea reproducible; se verifica con `artifact:verify` |
| R5-03 | Máquina de estados cronológica: una decisión de otro SHA es histórica y no bloquea una aprobación nueva; una aprobación histórica sola no autoriza | `CLOSED_VERIFIED` | La intención humana sigue siendo externa |
| R5-04 | `schedule` diario, grupo de concurrencia estable, guarda de orden por id de ejecución y re-evaluación de `workflow_run` sin `pull_requests` | `PARTIALLY_REMEDIATED` | La garantía de bloqueo real requiere branch protection |
| R5-05 | Identidad de publicación explícita (`GOVERNANCE_ALLOW_ACTIONS_IDENTITY`), auditoría `governance:origin` y propuesta de `integration_id` | `PARTIALLY_REMEDIATED` | No se creó una GitHub App ni se activó la protección |
| R5-06 | Documentos sincronizados y descripción propuesta de PR #9 en `docs/audits/GOV-01-PR9-DESCRIPTION.md` | `PARTIALLY_REMEDIATED` | La edición del PR #9 no se ejecutó sin autorización |

- **Artefactos generados:** `reports/etapas/ETAPA-03-LOTE-04-ARTEFACTOS.json` fija el SHA-256 y el
  tamaño de las cuatro rutas generadas. `npm run artifact:verify` falla si el manifiesto no coincide
  con la compilación; `npm run check` lo ejecuta después de `build`.
- **Hash del alcance:** el split de `rutas_fuente`/`rutas_generadas` cambia el objeto `alcance`; el
  hash canónico vigente es `628aedde4e9129f86d37bbf8870f3fb746d97c7fb0be5440709f4eea5ee11895`.
  Cualquier decisión con el hash anterior deja de ser válida.
- **Pruebas nuevas:** `tests/unit/governance-r5-integrity.test.ts` cubre SHA/checkout, artefactos,
  manifiesto y procedencia; se añadieron casos R5-02/R5-03/R5-04 a las pruebas de gobernanza.
- **No verificado:** required check real, bloqueo de fusión, origen restringido a una app, caducidad
  programada en producción y autorización post-merge real. No se presentan como resueltos.
