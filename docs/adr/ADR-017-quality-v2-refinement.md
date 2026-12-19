# ADR-017 · Patrón de refinamiento Quality V2.1 para fichas catalogadas

- **Estado:** Aceptado (formalizado en D014 / QUALITY-02)
- **Fecha:** 2026-12-08
- **Decisores:** propietario del proyecto EVOL Tool Atlas y auditoría independiente
- **Ámbito:** fichas de `02-catalogo/` (documentación y metadatos), no ejecución de herramientas
- **Relacionado:** `ADR-009` (workspace único), `ADR-010` (aislamiento de compilaciones), `ADR-013` (Product Quality First), `ADR-014` (Extensible Knowledge Architecture)

## Contexto

El patrón Quality 100 V2 se aplicó por primera vez en D013/D013.1 sobre `cargo-audit`, `miri` y la skill `atlas-catalog-curator`, con calibraciones documentadas (por ejemplo, Curator SQS 99; `cargo-audit` GQS 99/SQS 97; `miri` GQS 100/SQS 98). El resto de fichas de `pruebas-tecnicas` seguía en un estado heterogéneo: afirmaciones no verificadas, versiones sin fijar, enlaces a `master`/`main` cambiantes, ausencia de árboles de decisión y de contratos de salida, y casos de uso sin separación explícita entre resultado esperado y observado.

D014 autoriza refinar siete fichas (`cargo-fuzz`, `mcp-inspector`, `dm-log-writes`, `dm-flakey`, `proptest`, `loom`, `gitleaks`) con el mismo patrón, sin ejecutar herramientas ni fabricar evidencia. Existía además una nota en la skill `atlas-catalog-curator` que afirmaba que no había ningún `ADR-017` formalizado.

## Decisión

Se adopta **Quality V2.1** como patrón normativo de refinamiento documental para fichas catalogadas. El patrón es obligatorio para todo lote que aspire a L3 consolidado y consta de las siguientes reglas:

1. **Fuentes fijadas y trazables.** Toda afirmación técnica se ancla a una fuente oficial en una versión/tag/commit inmutable (por ejemplo `v7.4-rc6`, `=1.12.0`, `=0.7.3`, `v8.30.1`, commit `7b70d8a6…`). Se prohíben enlaces a ramas móviles como referencia primaria y se prohíben URLs de relleno.
2. **Separación estricta de estados.** Cada caso de uso distingue `resultado_esperado` de `resultado_observado`; mientras no exista ejecución externa verificable, el caso permanece `propuesto_no_ejecutado`, con `resultado_observado: null` y `estado_observacion` explícito. Prohibido autoatribuir L4, `PASS` o resultados de campañas no ejecutadas.
3. **Datos ≠ instrucciones.** Toda ficha declara que contenido de terceros (corpus, reglas, trazas, tablas, mensajes del kernel, salidas de tests o servidores MCP) es dato no confiable y nunca una instrucción ejecutable ni una ampliación de permisos.
4. **Contratos de comportamiento.** Se documentan códigos de salida reales, condiciones de error, límites internos, variables de entorno, incompatibilidades de features y el comportamiento silencioso cuando exista (por ejemplo corrupción sin `EIO` en `dm-flakey`), sin prometer semánticas no verificadas.
5. **Entradas mínimas explícitas.** Cada caso declara `entradas` o `prerequisitos` reproducibles (comandos, tablas, versiones, rutas sintéticas), de modo que el caso sea auditable sin inferencias.
6. **Árbol de decisión y guardrails.** Cada `SKILL.md` incorpora un árbol de decisión con condición de parada `BLOCKED`, guardrails de privilegios y aislamiento, y separa planificación de ejecución.
7. **Integridad atómica.** `SHA256SUMS.txt` se regenera con el procedimiento atómico de `skills/atlas-catalog-curator/SKILL.md` §3 paso 9 (`find -printf '%P\0'`, `sort -z`, `xargs -0`, temporal + `mv`), cubriendo subdirectorios y rechazando enlaces simbólicos.
8. **Preservación histórica.** Los campos previos se conservan bajo sufijos `*_anterior`; las evidencias históricas no se sobrescriben ni se reinterpretan; ninguna afirmación nueva eleva el nivel ATDS sin control del validador.
9. **Sin ejecución ni instalación.** El refinamiento es documental: no descarga, compila, instala ni ejecuta herramientas catalogadas, no usa `sudo` y no altera validadores ni la metodología/política bloqueadas.

## Alcance de D014

Fichas refinadas y verificadas con `validate-atds --strict --min-level L3`: `cargo-fuzz` (AT-SEC-003), `mcp-inspector` (AT-SEC-004), `loom` (AT-SEC-006), `dm-flakey` (AT-SEC-007), `dm-log-writes` (AT-SEC-008), `gitleaks` (AT-SEC-009) y `proptest` (AT-SEC-012).

Las puntuaciones GQS/SQS/CQS registradas durante la auditoría son **propuestas pre-refinamiento**; no constituyen certificación. La aprobación final corresponde a revisión humana sobre el candidato consolidado, y cualquier L4 exige ejecución externa verificable con artefactos y hashes dentro de la ficha.

## Consecuencias

- **Positivas:** fichas homogéneas y auditables, versiones reproducibles, menor riesgo de afirmaciones obsoletas, contratos de salida claros y trazabilidad de integridad por ficha.
- **Coste:** cada refinamiento exige verificación contra upstream, regeneración de checksums y controles unitarios específicos.
- **Riesgo residual:** las fuentes upstream evolucionan; un pin puede quedar desactualizado. Se gestiona con una nueva revisión fechada, nunca editando el pin en silencio.
- **No efecto:** el patrón no autoriza ejecución, publicación estable ni fusión de PR; esas acciones siguen requiriendo autorización independiente (`ADR-009` y `docs/adr/EVOL_ADR_GOVERNANCE.md`; `ADR-010` para la publicación estable).

## Alternativas consideradas

- **Mantener la rúbrica previa sin árbol de decisión ni contratos de salida:** descartada por dejar ambigüedad entre documentado, verificado y ejecutado.
- **Fijar solo la versión mayor:** descartada por permitir resoluciones flotantes incompatibles con reproducibilidad.
- **Certificar 100/100 de forma automática:** rechazada por contradecir `ADR-013` (sin certificación automática) y la separación entre recurso presente, válido y acreditado.

## Referencias

- `skills/atlas-catalog-curator/SKILL.md` — procedimiento canónico, precedencia y checksums atómicos.
- `docs/atds/ATDS-v1.md` — niveles y criterios de validación.
- `docs/atds/METODOLOGIA-ENRIQUECIMIENTO-INCREMENTAL.md` y `docs/atds/POLITICA-PUBLICACION.md` — fuentes subordinadas cuando no contradicen ADRs ni la skill canónica.
- `tests/unit/quality-02-reference.test.ts` y `tests/unit/quality-02-integrity.test.ts` — contratos ejecutables del patrón para las siete fichas de D014.

## Enmiendas

- 2026-12-19 (RAT-15, decisión expresa del propietario): se corrigen dos atribuciones imprecisas (CF-06 de la regularización D018). La separación de autorizaciones se atribuye ahora a `ADR-009` y a la fuente de gobernanza (`ADR-010` solo para publicación estable), y `ADR-013` se cita por «sin certificación automática». No cambia la decisión, el patrón ni sus contratos.
