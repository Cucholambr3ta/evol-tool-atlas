# ETAPA 3 · Lote E3-05a (Tanda 1) — Informe de enriquecimiento documental

**Repositorio:** https://github.com/Cucholambr3ta/evol-tool-atlas  
**Correspondencia:** **Tanda 1** (piloto documental) ≡ Lote **`E3-05a`** (`3` de `10` herramientas de categoría `49`, `pruebas-tecnicas`)  
**Baseline (`main`):** `223c88fbc2d39adc75bc2f8fd5986b0ad088ffa4` (`protect-main-ci`, Ruleset `28894220`)  
**Rama:** `atlas/etapa-03-lote-05a-pruebas-tecnicas`  
**PR, SHA final y run de CI remoto:** se publican al abrir el PR y en el handoff externo de Tanda 1 (`EVOL_TANDA_1_HANDOFF.md`); este documento no se cita a sí mismo.  
**Fecha de consulta de fuentes:** `2026-12-06`  
**Metodología aplicada:** `docs/atds/METODOLOGIA-ENRIQUECIMIENTO-INCREMENTAL.md`, `docs/atds/POLITICA-PUBLICACION.md` y `skills/atlas-catalog-curator/SKILL.md`

> Solo se documenta e implementa el lote **E3-05a (Tanda 1)**. No se modificaron el catálogo raíz, el planificador (`scripts/atlas-next-batch.mjs`) ni el resto de categorías. No se instalaron ni ejecutaron herramientas catalogadas. La revisión y fusión del PR quedan reservadas al propietario del repositorio.

---

## 1. Alcance y criterio de selección

Por autorización expresa de Alejandro para **Tanda 1**, se difirieron temporalmente `bases-de-datos` (categoría `10`, `E3-04`) y `automocion` (categoría `8`) sin modificar el planificador oficial (`scripts/atlas-next-batch.mjs`), tomando las `3` herramientas autorizadas de la categoría `49` (`pruebas-tecnicas`, `10` herramientas admitidas, `0` excluidas):

| Orden | Categoría (número) | ID (`id_catalogo`) | Ruta | Nivel inicial | Nivel final | Skill (`L3_SKILL`) | Casos (`L3_CASOS`) |
|---|---|---|---|---|---|---|---|
| 1 | `pruebas-tecnicas` (49) | `cargo-audit` (`AT-SEC-005`) | `02-catalogo/pruebas-tecnicas/cargo-audit/` | `L1` | **L3** | **PASS** | **PASS** (3 casos) |
| 2 | `pruebas-tecnicas` (49) | `proptest` (`AT-SEC-012`) | `02-catalogo/pruebas-tecnicas/proptest/` | `L1` | **L3** | **PASS** | **PASS** (3 casos) |
| 3 | `pruebas-tecnicas` (49) | `loom` (`AT-SEC-006`) | `02-catalogo/pruebas-tecnicas/loom/` | `NONE` | **L3** | **PASS** | **PASS** (3 casos) |

Tras este lote, `scripts/atlas-next-batch.mjs` registra `17` herramientas completadas (`4` lotes aprobados: `E3-01`, `E3-02`, `E3-03`, `E3-05a`) y propone automáticamente `E3-05b` (continuación de `pruebas-tecnicas` con `6` de las `7` pendientes) sin alterar código del planificador.

Archivos modificados por ficha: `metadata.json`, `GUIA.md`, `casos-uso.json`, `SKILL.md` y `SHA256SUMS.txt`. Intactos por contrato: `evidencias.json`, `evidencias/cargo-audit-sondas.json`, `index.html` y `README.md`.

---

## 2. Matriz de comparación y fuentes

| Herramienta | Nivel inicial → final | Tipo / Guía | Fuentes primarias verificadas (`2026-12-06`) | Contradicciones detectadas y corregidas |
|---|---|---|---|---|
| `cargo-audit` (`AT-SEC-005`) | `L1` → **L3** | `CLI / subcomando de Cargo` → plantilla `cli` (14 secciones) | `rustsec/rustsec`, `rustsec.org`, `rustsec/advisory-db`, crates.io (`0.23.0`), release `cargo-audit/v0.23.0`, `cargo-audit/src/commands/mod.rs` | (1) La guía previa documentaba `--output audit.json`, flag inexistente en `AuditCommand` (la salida JSON va a `stdout`). (2) Rama `main` declara `0.24.0` (MSRV `1.95`) frente a `0.23.0` publicado (MSRV `1.88`). (3) API GitHub reporta `NOASSERTION` frente a `Apache-2.0 OR MIT` en `Cargo.toml` (`advisory-db` usa `CC0-1.0`). |
| `proptest` (`AT-SEC-012`) | `L1` → **L3** | `Biblioteca / SDK de pruebas` → plantilla `api/sdk` (13 secciones) | `proptest-rs/proptest`, `proptest/Cargo.toml`, `config.rs`, crates.io (`1.12.0`), Proptest Book, docs.rs | (1) GitHub Releases solo alcanza `0.9.6` (`2020-04-11`), pero crates.io publica `1.12.0` (`2026-10-10`). (2) API GitHub detecta `Apache-2.0`, mientras `Cargo.toml` y crates.io declaran `MIT OR Apache-2.0`. (3) CI upstream solo ejecuta en `ubuntu-24.04`. |
| `loom` (`AT-SEC-006`) | `NONE` → **L3** | `Biblioteca de pruebas de concurrencia` → plantilla `api/sdk` (13 secciones) | `tokio-rs/loom`, `Cargo.toml`, `src/model.rs`, `src/rt/mod.rs`, GitHub Releases (`v0.7.3`), crates.io (`0.7.3`), docs.rs | (1) `L1_DESCRIPTION_GENERIC` heredado por redacción `"Herramienta de..."`, corregido. (2) Soporte `"Linux, macOS y Windows"` previo acotado: el CI oficial solo corre en `ubuntu-latest` y depende de `generator 0.8.1`. (3) Documentados límites de `MAX_THREADS = 5`, `MAX_ATOMIC_HISTORY = 7`, `SeqCst` tratado como `AcqRel` y ausencia de exploración de `load buffering`. |

---

## 3. Detalle por herramienta

### 3.1 `cargo-audit` (`AT-SEC-005`)

- **Nivel inicial / final:** `L1` → **`L3`** (`L3_SKILL: PASS`, `L3_CASOS: PASS`, `0` incidencias L1–L3). No alcanza `L4`: el registro histórico `EV-AT-SEC-005-01` en `evidencias.json` permanece intacto sin acreditación `L4` bajo contratos post-E3-01 (`tipo: prueba_positiva_y_negativa`, falta `criterio_aceptacion`/`resultado_observado` y artefacto binario sin ruta dentro de la ficha).
- **Cambios clave:** separación de `0.23.0` (release/crates.io) y `0.24.0` (`main`); incorporación de advertencia upstream de seguridad contra ejecución automática de Cargo (`cargo update --workspace`) en proyectos sin `Cargo.lock`; corrección de `--json > audit.json` en lugar de `--output`; neutralización editorial de campos previos movidos a `*_anterior`; renovación integral de `GUIA.md`, 3 casos de uso (`CU-AT-SEC-005-01..03`, `propuesto_no_ejecutado`) y `SKILL.md` (`atlas-cargo-audit`).
- **Pendientes `DOC`:** `DOC-10` (sin acreditación `L4`), `DOC-12` (validación offline sin comprobación automática de enlaces por el validador).

### 3.2 `proptest` (`AT-SEC-012`)

- **Nivel inicial / final:** `L1` → **`L3`** (`L3_SKILL: PASS`, `L3_CASOS: PASS`, `0` incidencias L1–L3). Conserva `EV-AT-SEC-012-BLOCKED-01` intacto en `evidencias.json`.
- **Cambios clave:** conversión a guía `api/sdk` completa de 13 secciones (+ `Introducción`) eliminando contenido repetido detectado anteriormente en `GUIA.md`; documentación de `Config::default()`, todas las variables `PROPTEST_*` verificadas en `config.rs`, features `default` y `no_std`, MSRV `1.88`, y actualización de 3 casos (`CU-AT-SEC-012-01..03`) y `SKILL.md` (`atlas-proptest`).
- **Pendientes `DOC`:** `DOC-10` (sin ejecución `L4`, registro `BLOCKED` preservado), `DOC-12`.

### 3.3 `loom` (`AT-SEC-006`)

- **Nivel inicial / final:** `NONE` → **`L3`** (`L3_SKILL: PASS`, `L3_CASOS: PASS`, `0` incidencias L1–L3). Conserva `EV-AT-SEC-006-BLOCKED-01` intacto en `evidencias.json`.
- **Cambios clave:** reemplazo de la descripción genérica heredada (`L1_DESCRIPTION_GENERIC`) manteniendo `descripcion_anterior`; neutralización editorial de referencias heredadas a `EVOL Memory Engine` hacia `*_anterior`; acotamiento técnico del runtime (`MAX_THREADS = 5`, `MAX_ATOMIC_HISTORY = 7`), variables `LOOM_*` de `src/model.rs`, limitaciones C11 (`SeqCst` como `AcqRel`, sin `load buffering`), compatibilidad real de CI (`ubuntu-latest` + `generator 0.8.1`), guía `api/sdk` completa, 3 casos (`CU-AT-SEC-006-01..03`) y `SKILL.md` (`atlas-loom`).
- **Pendientes `DOC`:** `DOC-10` (sin ejecución `L4`, registro `BLOCKED` preservado), `DOC-12`.

---

## 4. Controles, no regresión y distribución ATDS

- **Política del lote:** `scripts/atds-lote-e3-05a-policy.json` fijando las tres herramientas a `L3`. No modifica `scripts/atds-strict-policy.json` ni `scripts/atds-lote-e3-0{1,2,3}-policy.json`.
- **Gate ATDS (`scripts/atds-gate.mjs`):** pasa de `33` a **`36` controles** añadiendo `Lote E3-05a (Tanda 1)`: política `E3-05a` (`exit 0`), copia intacta de `cargo-audit` a `L3` (`exit 0`) y copia degradada sin `GUIA.md` a `L3` (`exit 1`).
- **Tests unitarios del lote (`tests/unit/etapa-03-lote-05a.test.ts`):** verifica alcance, política, `L3_SKILL: PASS`, `L3_CASOS: PASS`, controles negativos de `SKILL.md` y `GUIA.md`, neutralidad editorial `PLAT-01/03`, integridad SHA-256 recursiva, descubrimiento PWA/offline y conciliación `CORR-01/02` del manifiesto.
- **Actualización mínima de instantáneas vivas:** `tests/unit/post-e3-01-atds-pwa.test.ts`, `tests/unit/post-e3-01-next-batch.test.ts` y `tests/unit/post-e3-01-skill.test.ts` actualizadas para reflejar la progresión del catálogo (`NONE: 2113, L1: 7, L3: 17`, `4` lotes aprobados y siguiente sublote `E3-05b`).

| Distribución ATDS global | NONE | L1 | L2 | L3 | L4 | Total |
|---|---|---|---|---|---|---|
| Base (`223c88fb`) | 2.114 | 9 | 0 | 14 | 0 | **2.137** |
| Después de `E3-05a` | 2.113 | 7 | 0 | 17 | 0 | **2.137** |

---

## 5. Integridad del catálogo y fuera de alcance

- `catalogo.json` (`bf279af87d037e4e904712c3047aac2bfd42e511d530940d335f54cae3410483`) y `SHA256SUMS.txt` raíz intactos: `49` categorías, `2.137` herramientas admitidas, `741` exclusiones.
- Fuera de alcance: `bases-de-datos` (`E3-04` diferido), `automocion` (diferida), las `7` herramientas restantes de `pruebas-tecnicas` (`cargo-fuzz`, `mcp-inspector`, `dm-flakey`, `dm-log-writes`, `gitleaks`, `miri`, `cargo-mutants`), `GOV-01`, cambios de arquitectura PWA o validadores y ejecución real de herramientas Rust.
