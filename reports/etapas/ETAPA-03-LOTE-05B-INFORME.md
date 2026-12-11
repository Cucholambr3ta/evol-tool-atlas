# ETAPA 3 · Lote E3-05b (Tanda 2) — Informe de producción documental

**Repositorio:** https://github.com/Cucholambr3ta/evol-tool-atlas  
**Correspondencia:** **Tanda 2** (piloto de producción bajo EVOL Knowledge Standard v1.0 + D010-ADR-016) ≡ Lote **`E3-05b`** (`6` de las `7` herramientas pendientes de categoría `49`, `pruebas-tecnicas`)  
**Baseline (`main`):** `0a3b2c219529f4d7dce2e084a1458d229690d34e` (`protect-main-ci`, Ruleset `28894220`)  
**Rama:** `docs/e3-05b-tanda-2`  
**PR, SHA candidato y run de CI remoto:** se publican al abrir el PR y en el handoff externo de Tanda 2 (`EVOL_TANDA_2_HANDOFF.md`); este documento no se cita a sí mismo.  
**Fecha de consulta de fuentes:** `2026-12-07`  
**Metodología aplicada:** `docs/atds/METODOLOGIA-ENRIQUECIMIENTO-INCREMENTAL.md`, `docs/atds/POLITICA-PUBLICACION.md`, `skills/atlas-catalog-curator/SKILL.md` y estándar D010/D011 (Diátaxis dentro de esquema ATDS + caché externa + Agent Skills Portability).

> Solo se documenta e implementa el lote **E3-05b (Tanda 2)** sobre las 6 herramientas autorizadas. No se instalaron ni ejecutaron herramientas catalogadas, no se modificaron validadores ATDS ni `PLACEHOLDER_RE`, no se modificó la PWA estable (`dist/` / puerto `4173`) ni `catalogo.json`. La revisión visual y fusión del PR quedan reservadas al propietario del repositorio.

---

## 1. Alcance y resultados individuales

| Orden | Categoría (número) | ID (`id_catalogo`) | Ruta | Nivel inicial | Nivel final | Skill (`L3_SKILL`) | Casos (`L3_CASOS`) |
|---|---|---|---|---|---|---|---|
| 1 | `pruebas-tecnicas` (49) | `cargo-fuzz` (`AT-SEC-003`) | `02-catalogo/pruebas-tecnicas/cargo-fuzz/` | `L1` | **L3** | **PASS** | **PASS** (3 casos) |
| 2 | `pruebas-tecnicas` (49) | `mcp-inspector` (`AT-SEC-004`) | `02-catalogo/pruebas-tecnicas/mcp-inspector/` | `L1` | **L3** | **PASS** | **PASS** (3 casos) |
| 3 | `pruebas-tecnicas` (49) | `dm-flakey` (`AT-SEC-007`) | `02-catalogo/pruebas-tecnicas/dm-flakey/` | `L1` | **L3** | **PASS** | **PASS** (3 casos) |
| 4 | `pruebas-tecnicas` (49) | `dm-log-writes` (`AT-SEC-008`) | `02-catalogo/pruebas-tecnicas/dm-log-writes/` | `L1` | **L3** | **PASS** | **PASS** (3 casos) |
| 5 | `pruebas-tecnicas` (49) | `gitleaks` (`AT-SEC-009`) | `02-catalogo/pruebas-tecnicas/gitleaks/` | `L1` | **L3** | **PASS** | **PASS** (3 casos) |
| 6 | `pruebas-tecnicas` (49) | `miri` (`AT-SEC-010`) | `02-catalogo/pruebas-tecnicas/miri/` | `L1` | **L3** | **PASS** | **PASS** (3 casos) |

Tras este lote (en esta rama), `scripts/atlas-next-batch.mjs` registra `23` herramientas completadas (`9` de `10` en `pruebas-tecnicas`) y propone `E3-05c` con la herramienta restante de `pruebas-tecnicas` (`cargo-mutants`). Los archivos históricos `evidencias.json`, `evidencias/` (en `cargo-fuzz` y `gitleaks`) y los HTML heredados de `dm-flakey`, `dm-log-writes`, `gitleaks` y `miri` permanecen intactos; en `cargo-fuzz/index.html` y `mcp-inspector/index.html` (piloto PR #6) únicamente se sincronizó su badge oficial ATDS a `L3` mediante `scripts/migrate-html-pilot.mjs`.

---

## 2. Hallazgos factuales primarios verificados (`2026-12-07`)

- **`cargo-fuzz` (`0.13.2`, `MIT OR Apache-2.0`):** `enum Command` en `src/main.rs` confirma únicamente `init`, `add`, `build (b)`, `check (c)`, `fmt`, `list (ls)`, `run (r)`, `cmin`, `tmin`, `coverage (cov)`. La orden `cargo fuzz corpus` de la guía previa (`2026-11-25`) no existe; los corpus personalizados se pasan como argumentos `[CORPUS]...` a `cargo fuzz run`.
- **`mcp-inspector` (`2.18.0`, `Apache-2.0` en transición desde `MIT`):** actualizado respecto a `2.16.0` histórico; arquitectura v2 elimina el proxy en puerto `6277`, sirve Hono + SPA en `6274` + sandbox MCP Apps en `6275`, sustituye `MCP_PROXY_AUTH_TOKEN` por `MCP_INSPECTOR_API_TOKEN` (`x-mcp-remote-auth`), separa `--config` (solo lectura) de `--catalog` (`~/.mcp-inspector/mcp.json`) y documenta almacenamiento en `~/.mcp-inspector/secrets.json` en sesiones Linux sin Secret Service.
- **`dm-flakey` (`Kernel Linux 7.4.0-rc6`, `GPL-2.0-only`):** verificación en `drivers/md/dm-flakey.c` (`parse_features`) de incompatibilidad mutua entre `drop_writes` y `error_writes` (`-EINVAL`), eliminación del falso positivo en `GUIA.md`/`SKILL.md` frente a `PLACEHOLDER_RE` sin tocar validadores y neutralización editorial `PLAT-01/03`.
- **`dm-log-writes` (`Kernel Linux 7.4.0-rc6` + `josefbacik/log-writes`):** separación explícita entre target del kernel (`GPL-2.0-only`, único mensaje `mark <data>`) y utilidad userspace `replay-log` (`josefbacik/log-writes`, último push `2024-07-09`, sin archivo `README` ni `LICENSE` / SPDX explícito en fuente).
- **`gitleaks` (`v8.30.1`, `MIT`):** verificación en `cmd/{detect,protect,git,directory,stdin,root}.go` de que `detect` y `protect` figuran ocultos y obsoletos frente a `git` (`--pre-commit`, `--staged`), `dir` (`directory`/`file`) y `stdin`; énfasis obligatorio en `--redact` y corpus sintéticos.
- **`miri` (`nightly`, commit `0b704928bf09` del `2026-12-06`, `MIT OR Apache-2.0`):** actualización de referencia manteniendo `*_anterior`, flags `MIRIFLAGS` exactos (`-Zmiri-tree-borrows`, `-Zmiri-strict-provenance`, `-Zmiri-many-seeds`, etc.), advertencia de que el aislamiento no es sandbox de seguridad (`build.rs`/proc-macros nativos) y prohibición criptográfica del RNG simulado.

---

## 3. Controles y distribución ATDS (en rama `docs/e3-05b-tanda-2`, pendiente de fusión)

- **Política del lote:** `scripts/atds-lote-e3-05b-policy.json` (`6/6` a `L3`).
- **Gate ATDS (`scripts/atds-gate.mjs`):** `36` → **`39` controles** añadiendo `Lote E3-05b (Tanda 2)`.
- **Tests unitarios:** `tests/unit/etapa-03-lote-05b.test.ts` y actualización mínima de los 5 archivos de instantánea/UX afectados (`post-e3-01-atds-pwa.test.ts`, `post-e3-01-next-batch.test.ts`, `post-e3-01-skill.test.ts`, `ux-01-presentation.test.ts`, `tests/e2e/ux-01.spec.ts`).

| Distribución ATDS global | NONE | L1 | L2 | L3 | L4 | Total |
|---|---|---|---|---|---|---|
| Base (`0a3b2c21`) | 2.113 | 7 | 0 | 17 | 0 | **2.137** |
| En rama `docs/e3-05b-tanda-2` | 2.113 | 1 | 0 | 23 | 0 | **2.137** |
