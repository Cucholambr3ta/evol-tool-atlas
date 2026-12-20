# ADR-018 · Knowledge Layer v1: identidad, evidencia e índice derivado

- **Estado:** Aceptado (formalizado el 2026-12-19 por autorización expresa del propietario; origen: D017.1 DEC-01)
- **Fecha:** 2026-12-19
- **Decisores:** propietario del proyecto EVOL Tool Atlas
- **Ámbito:** capa de conocimiento aditiva sobre `02-catalogo/` (identidad, versiones, índice derivado y política de red); no ejecución de herramientas catalogadas
- **Relacionado:** `ADR-009` (workspace único), `ADR-010` (aislamiento), `ADR-014` (arquitectura extensible), `ADR-015` (roadmap), `ADR-016` (investigación y validación), `ADR-017` (Quality V2.1)

## Contexto

D017 fusionó 16 investigaciones en propuestas y contratos; D017.1 las validó contra la implementación real y propuso un plan D018 (T01..T12, gates G0..G9). ADR-014 fija los principios de una arquitectura extensible sin imponer un diseño; ADR-015 conserva el roadmap como no vinculante. Faltaba una decisión que fije la forma de la capa de conocimiento sin tocar las fichas canónicas.

## Decisión

1. **Tres capas.** L0 = expediente canónico (`metadata.json`, `casos-uso.json`, `evidencias.json`, `SHA256SUMS.txt`), **intacto**. L1 = `<slug>.knowledge.json`, hermano, **opcional y aditivo**. L2 = índice **derivado y regenerable** (`knowledge-index.json`), nunca fuente paralela.
2. **Identidad.** El ID EVOL es inmutable. La coincidencia de nombre no acredita identidad; todo registro externo nace `PROPOSED` y `CONFIRMED` exige clave persistente del proveedor y evidencia. Lo desconocido es `null`.
3. **Proveedores externos aportan evidencia, no autoridad.** El contenido externo es dato no confiable (ADR-016). Ningún proveedor concede permisos.
4. **Red cerrada por defecto.** Toda consulta externa requiere autorización expresa del propietario por proveedor, host, ruta, método y finalidad. El build nunca hace red. Sin autorización, la política rechaza antes del socket.
5. **Métricas honestas.** Lo no medido se emite `NO_MEDIDO`, nunca 0; sin estimaciones ni reconstrucción retrospectiva.
6. **Migración selectiva: ninguna.** La capa L1 es opcional; no se modifica ninguna ficha existente para habilitarla (DEC-05).
7. **Gobernanza.** La formalización de este ADR no autoriza por sí misma ninguna tarea: cada etapa del plan D018 requiere autorización expresa e individual conforme a `docs/adr/EVOL_ADR_GOVERNANCE.md`.

## Justificación

Aislar los cambios en ficheros nuevos conserva la validez de las fichas (el gate ATDS no cambia), permite adopción gradual y mantiene el índice reproducible (byte-idéntico entre ejecuciones).

## Alternativas consideradas

- **Modificar las fichas canónicas para incorporar la identidad:** descartada por riesgo de regresión sobre miles de fichas (ADR-014).
- **Base de datos de grafos o vectorial externa:** rechazada o diferida (D018-T11/T12); JSON e índices locales son la primera alternativa.
- **Adaptadores con red habilitada por defecto:** descartada; viola la política de red cerrada y la separación entre investigación y publicación.

## Consecuencias

- Nuevos artefactos aditivos (esquema L1, índice L2, política de red, métricas) sin impacto en `dist/` ni en la PWA.
- Las capacidades aún no implementadas no se acreditan por este ADR.

## Estado de implementación (a 2026-12-19, actualizado tras PR #34)

| Tarea | Contenido | Estado |
| --- | --- | --- |
| D018-T01 | Esquema L1 (K-IDENTITY, K-VERSION) y validador | Implementada (PR #22) |
| D018-T02 | Índice derivado L2 determinista | Implementada (PR #23) |
| D018-T07 | Instrumentación de productividad (`NO_MEDIDO`) | Implementada (PR #24) |
| D018-T03 | Contrato de adaptador K-PROVIDER y política de red (sin transporte; `authorized: false`) | Implementada (PR #25) |
| D018-T06 | Recuperación contextual básica de skills (solo lectura) | Implementada (PR #27) |
| D018-T08 | Relaciones entre fichas (`PROPUESTA` por defecto; ninguna cargada) | Implementada (PR #28) |
| D018-T05 | Registro de confianza (contrato) | Contrato (PR #29). **Escaneo con SkillSpector 2.14.0 `--no-llm` de las 12 skills (2026-12-20), registrado: 8 sin hallazgos en la cobertura declarada y 4 con 47 hallazgos suprimidos por excepción firmada del propietario (2026-12-20); los 12 escaneos completos tras reescribir los 4 fragmentos que el analizador no delimitaba**; aislamiento de red del escaneo verificado en las 12 (bubblewrap + canario + traza, 2026-12-20); revisión humana y de licencia sin hacer: dossier y plantilla sin firmar preparados (2026-12-20), nada marcado como revisado |
| D018-T04 | Adaptador de identidad GitHub (solo `api.github.com`, `GET /repos/{owner}/{repo}`, sin token; autorizado por el propietario) | Implementada (PR #30, #32); una ejecución real del piloto |
| D018-T10 | Evaluación conductual: contrato y 36 casos | Contrato y casos implementados (PR #31), ejecutor con NVIDIA (PR #37–#40). **Dos mediciones (2026-12-19, mismos 36 casos): `nemotron-3.5-lightning` M-14 20/24, M-15 2 en 2/36; `qwen4-35b-a3b` M-14 24/24, M-15 0 en 0/36**; conjunto `hard` (PR #44) con consigna v2: `qwen4` M-14 24/24, M-15 0 en 0/36; `nemotron-3.5-lightning` NO_MEDIDO por devolver `name` en vez de `evol_id`; ver `L1-SCHEMA.md` |
| D018-T09 | Vistas de conocimiento en la PWA (Conocimiento, Skills, Confianza; aditivas) | Implementada (PR #34); datos derivados en build. La vista de Confianza, la lista de Skills y la ficha muestran desde 2026-12-20 el resultado real de los escaneos de SkillSpector (T05), sin usar nunca «seguro» |
| L1 piloto | 6 fichas con L1 `PROPOSED` (gitleaks, cargo-audit, proptest, mcp-inspector, dm-flakey, semgrep) | En main (PR #33, entró con #34) |
| K-SKILL (parcial), K-TRUST, K-RELATION, K-CASE | Contratos | Implementados (ver `L1-SCHEMA.md`) |
| K-EVIDENCE | Contrato | NO implementado |
| API y MCP | Interfaces de solo lectura | NO autorizadas (diferidas) |

## Invariantes

- Las fichas canónicas L0 no se modifican para habilitar la capa de conocimiento.
- El índice L2 es derivado y regenerable; no hay fuente paralela.
- Sin red sin autorización expresa; solo GET/HEAD, hosts exactos, https.
- Lo no medido es `NO_MEDIDO`, nunca 0.
- No se declara una capacidad implementada sin evidencia ejecutable.

## Referencias

- `docs/knowledge/L1-SCHEMA.md` — contratos y reglas implementados.
- `scripts/lib/knowledge/` — esquema L1, índice L2, política de red y métricas.
- `docs/adr/EVOL_ADR_GOVERNANCE.md` — autorizaciones independientes y precedencia.
- D017 y D017.1 (evidencia externa de procedencia, sin modificar).
