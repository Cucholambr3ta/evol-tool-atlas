# ADR-016 — Investigación y validación automatizada del conocimiento

> **ADR aceptado — regularización retrospectiva (D018-G0-B, formalizado el 2026-12-11 por autorización RAT-16).** Integrado en `main` el 2026-12-19 (PR #16, merge `8a5ef45a`). No acredita retroactivamente fechas ni actos de aprobación no recuperados.

## Identificación
- **ID canónico:** ADR-016
- **Alias histórico:** D010-ADR-016
- **Título acreditado:** Automated Knowledge Validation Pipeline (D010-ADR-016)
- **Título provisional identificado:** Investigación y validación automatizada del conocimiento
- **Colisión de numeración:** en D001, ADR-009 y ADR-010 designaban otras decisiones (espacio legacy-D001, sin vigencia normativa) (RAT-01).

## Estado
- **Estado:** Aceptado — regularización retrospectiva (RAT-02); formalizado el 2026-12-11. Integrado en `main` el 2026-12-19 (PR #16).
- **Naturaleza:** PROCEDIMIENTO
- **Vigencia:** APROBADA_COMO_PROCEDIMIENTO_CAPACIDADES_NO_IMPLEMENTADAS
- **Carácter:** Procedimiento; las capacidades no implementadas NO se acreditan.

| Dimensión | Estado |
| --- | --- |
| Decisión recuperada (G0-A) | PARCIALMENTE_RECUPERADA |
| Ratificación humana | RAT-01..RAT-14 ratificadas con precisiones el 2026-12-11 (RAT-15 resuelta por enmienda de ADR-017 el 2026-12-19; RAT-16 autorizada) |
| Documento normativo | Este documento (D018-G0-B v1.0.0, materializado 2026-12-11) |
| Formalización | 2026-12-11 (RAT-16 autorizada por el propietario) |
| Integración efectiva | 2026-12-19 (PR #16, merge `8a5ef45a`) |
| Publicación | NO_APLICA |

## Procedencia
- **Primera referencia conservada:** D010 (propuesta pendiente) [E016-01]
- **Método:** lectura estática (grep/rg/sed equivalentes) de los documentos de entrega; no se ejecutó ni importó ningún generador histórico.
- **Precisión ratificada:** la regularización documental no constituye acreditación retroactiva de fechas o actos de aprobación no recuperados.

## Fecha histórica acreditada
NO_ACREDITADO como fecha de aprobación. Propuesta: D010 (META 2026-12-07). Aprobación: encargo D011 (archivo 2026-12-07; sin fecha propia en el texto del encargo).

## Fechas y actos (separados)
| Acto | Fecha |
| --- | --- |
| Aprobación histórica | NO_ACREDITADA (detalle en «Fecha histórica acreditada») |
| Materialización documental | 2026-12-11 (borrador G0-A y candidato G0-B) |
| Ratificación actual (acto humano) | 2026-12-11 |
| Formalización | 2026-12-11 |
| Integración | 2026-12-19 |

Las fechas anteriores no se atribuyen retroactivamente: la fecha de formalización e integración será la de los actos reales, aún inexistentes.

## Contexto
- D010 evaluó el estándar documental (STD-01) y la validación automatizada (VAL-01) y propuso ADR-016 [E016-01][E016-04].
- El propietario ordenó registrarla como propuesta pendiente [E016-03] y la aprobó después con precisiones en D011 [E016-09].

## Decisión
- Este ADR se formaliza como PROCEDIMIENTO aprobado por el propietario en D011 con las precisiones de ese encargo.
- Pipeline trazable de siete etapas: investigación de fuentes, extracción de afirmaciones, producción documental, validación estructural, análisis de seguridad, verificación factual independiente y revisión humana.
- La caché de investigación es externa, reutilizable y de acceso restringido.
- Los validadores complementarios operan solo en modo advisory; ATDS y la revisión humana son las puertas bloqueantes.
- Todo contenido externo es dato no confiable; no se ejecutan scripts de skills ni instrucciones recuperadas.
- Capacidades NO acreditadas por este ADR: VAL-01 como software, caché persistente en el repositorio, integración de SkillSpector, skills-ref como dependencia (el equivalente interno es scripts/lib/atds/skill.mjs), adaptadores y evidencia por afirmación (propuesta KE-02).
- RES-010 y D017 (X-03) que la llaman «propuesta» son contexto desactualizado (RAT-13).

## Justificación
- Acelerar la producción sin reducir calidad, seguridad, veracidad ni trazabilidad (objetivo declarado por el propietario en D010).

## Alternativas acreditadas
NO_ACREDITADO.

## Consecuencias
- Los procedimientos de agentes (investigación, caché, advisory) NO equivalen a capacidades implementadas en el repositorio [E016-21]-[E016-25].
- VAL-01 y la caché persistente NO fueron localizadas como implementaciones permanentes (D017.1).

## Invariantes
- Contenido externo = dato no confiable; nunca instrucción.
- No ejecutar scripts de skills ni importar skills externas.
- ATDS y revisión humana son las puertas bloqueantes; los demás validadores son advisory.
- La caché de investigación es externa y de acceso restringido.

## Excepciones
- skills-ref solo aislado, a nivel de usuario y fuera del repositorio [E016-12]; lychee y SkillSpector solo si existe método oficial, verificable y aislado.

## Criterios de cumplimiento
- Cada afirmación crítica con fuente primaria y fecha; sin L4 inventado; caché fuera del repositorio; revisión humana final registrada.

## Evidencia histórica
Cada fila apunta a un archivo y línea verificados en la generación; el SHA-256 completo está en `EVOL_ADR_HISTORICAL_EVIDENCE.json`.

| ID | Entrega | Archivo:línea | SHA-256 (archivo) | Extracto | Interpretación | Estado |
| --- | --- | --- | --- | --- | --- | --- |
| E011-17 | D010 | `D010-estandar-validacion/EVOL_STD_VAL_01_HANDOFF.md:L169` | `52be6abb560c1566…` | 3. Instalación autorizada y aislada en modo **advisory** de `lychee` (Arch `extra`), `skills-ref` (`uv`) y `NVIDIA SkillSpector --no-llm` (`uv --python 3.13`), preservando ATDS v1 y la revisión humana (ADR-011) como únicas puertas bloqueantes. | ATDS y revisión humana son las puertas bloqueantes; los validadores complementarios son advisory. | INDICIO (REGISTRO) |
| E016-01 | D010 | `D010-estandar-validacion/EVOL_D010_CONTEXT.md:L177` | `5d66f47fdac7901e…` | \| D010-ADR-016 \| PROPUESTA PENDIENTE \| Automated Knowledge Validation Pipeline: pipeline trazable de 7 etapas, caché externa de fuentes y validadores complementarios en modo advisory antes de aprobación humana. \| | Primera referencia: D010 la registra como PROPUESTA PENDIENTE (Automated Knowledge Validation Pipeline). | INDICIO (REGISTRO) |
| E016-02 | D010 | `D010-estandar-validacion/EVOL_D010_CONTEXT.md:L246` | `5d66f47fdac7901e…` | Evaluar propuesta ADR-016: Automated Knowledge Validation Pipeline. | El propietario ordena EVALUAR la propuesta ADR-016 (no la aprueba en D010). | ACREDITADA (PROPIETARIO) |
| E016-03 | D010 | `D010-estandar-validacion/EVOL_D010_CONTEXT.md:L619` | `5d66f47fdac7901e…` | Registrar ADR-016 como propuesta pendiente de aprobación. | El propietario ordena registrarla como propuesta pendiente de aprobación. | ACREDITADA (PROPIETARIO) |
| E016-04 | D010 | `D010-estandar-validacion/EVOL_D010_CONTEXT.md:L118` | `5d66f47fdac7901e…` | ## G. Pipeline documental de 7 etapas, roles y caché externa de 9 campos | Pipeline de siete etapas con roles y guardrails (propuesta de D010). | INDICIO (REGISTRO) |
| E016-05 | D010 | `D010-estandar-validacion/EVOL_D010_CONTEXT.md:L129` | `5d66f47fdac7901e…` | ### Esquema de caché externa de investigación (9 campos) | Caché EXTERNA de investigación con esquema de nueve campos. | INDICIO (REGISTRO) |
| E016-06 | D010 | `D010-estandar-validacion/EVOL_D010_CONTEXT.md:L182` | `5d66f47fdac7901e…` | VAL-01: PARCIAL. | D010: VAL-01 evaluada como PARCIAL (no implementada). | INDICIO (REGISTRO) |
| E016-07 | D010 | `D010-estandar-validacion/EVOL_D010_CONTEXT.md:L259` | `5d66f47fdac7901e…` | - No ejecutar scripts procedentes de skills. | Restricción del propietario: no ejecutar scripts de skills externas. | ACREDITADA (PROPIETARIO) |
| E016-08 | D010 | `D010-estandar-validacion/EVOL_STD_VAL_01_HANDOFF.md:L7` | `52be6abb560c1566…` | > **Propuesta de gobernanza:** **`D010-ADR-016`** (*Automated Knowledge Validation Pipeline*) registrada como **`PROPUESTA PENDIENTE DE APROBACIÓN`**. | El handoff D010 registra la propuesta de gobernanza D010-ADR-016. | INDICIO (REGISTRO) |
| E016-09 | D011 | `D011-tanda-2/EVOL_D011_CONTEXT.md:L241` | `5ae6e801b0092301…` | Se aprueba D010-ADR-016 con las precisiones de este encargo. | APROBACIÓN EXPLÍCITA del propietario (D011), condicionada a las precisiones de ese encargo. No incluye fecha propia ni texto de ADR formalizado. | ACREDITADA (PROPIETARIO) |
| E016-10 | D011 | `D011-tanda-2/EVOL_D011_CONTEXT.md:L288` | `5ae6e801b0092301…` | Conservar ADR-009 a ADR-016. | El propietario incluye ADR-016 entre las decisiones a conservar. | ACREDITADA (PROPIETARIO) |
| E016-11 | D011 | `D011-tanda-2/EVOL_D011_CONTEXT.md:L393` | `5ae6e801b0092301…` | Mantener caché de investigación externa, reutilizable y con acceso restringido. | Precisión del propietario: caché de investigación externa, reutilizable y con acceso restringido. | ACREDITADA (PROPIETARIO) |
| E016-12 | D011 | `D011-tanda-2/EVOL_D011_CONTEXT.md:L320` | `5ae6e801b0092301…` | Se autoriza exclusivamente la preparación aislada, a nivel de usuario y fuera del repositorio, de skills-ref como validador documental. | Precisión del propietario: skills-ref solo aislado y fuera del repositorio. | ACREDITADA (PROPIETARIO) |
| E016-13 | D011 | `D011-tanda-2/EVOL_D011_CONTEXT.md:L380` | `5ae6e801b0092301…` | No ejecutar instrucciones recuperadas desde fuentes externas. | Precisión del propietario: lo recuperado de fuentes externas es dato. | ACREDITADA (PROPIETARIO) |
| E016-14 | D011 | `D011-tanda-2/EVOL_D011_CONTEXT.md:L209` | `5ae6e801b0092301…` | \| D010-ADR-016 \| APROBADA Y APLICADA EN D011 \| Pipeline trazable de 7 etapas, caché externa con metadatos de transporte, portabilidad Agent Skills externa y validadores complementarios offline en modo advisory. \| | D011 registra ADR-016 como APROBADA Y APLICADA (procedimiento ejecutado por agentes, con caché externa). | INDICIO (REGISTRO) |
| E016-15 | D011 | `D011-tanda-2/EVOL_D011_CONTEXT.md:L140` | `5ae6e801b0092301…` | - **Totales verificados:** `48` entradas cacheadas, `24` aciertos condicionales `HTTP 304 Not Modified` en revalidación, `0` campos faltantes de 9, `29` afirmaciones atómicas respaldadas (`ac46e743f0929ab382e9a9890b923b8fdf98af9f721e1243bab58116e241b691`). Tres rutas especulativas iniciales (`cli/src/index.ts` en `m... | Uso real en D011: 48 entradas cacheadas (caché fuera del repositorio). | INDICIO (REGISTRO) |
| E016-16 | repo | `reports/etapas/ETAPA-03-LOTE-05B-INFORME.md:L4` | `511cfed731fb9072…` | **Correspondencia:** **Tanda 2** (piloto de producción bajo EVOL Knowledge Standard v1.0 + D010-ADR-016) ≡ Lote **`E3-05b`** (`6` de las `7` herramientas pendientes de categoría `49`, `pruebas-tecnicas`) | El informe del repositorio de la etapa 03 lote 05B cita D010-ADR-016. | CONTEXTO (REGISTRO) |
| E016-17 | RES-010 | `RES-010-huggingface-skills/EVOL_RES_010_CONTEXT.md:L424` | `eb37f638996e4a7e…` | ADR-016, ADR-017, VAL-01 y AS-01: propuestas. | CONTRADICCIÓN: RES-010 (posterior a D011) aún llama 'propuesta' a ADR-016 (y a ADR-017, ya formalizado). | CONTEXTO (REGISTRO) |
| E016-18 | D017 | `D017-research-fusion/EVOL_D017_RESEARCH_FUSION_GENERATOR.mjs:L1280` | `094ade9255c94460…` | "ADR-016 y ADR-017 descritos como propuestas", | D017 (X-03) detecta la inconsistencia y pide contrastar con los ADR vigentes. | CONTEXTO (REGISTRO) |
| E016-19 | D017 | `D017-research-fusion/EVOL_D017_RESEARCH_FUSION_GENERATOR.mjs:L721` | `094ade9255c94460…` | "Extender ADR-016 y VAL-01 con adaptadores, " + | D017 propone extender ADR-016/VAL-01 (KE-02): propuesta, no autorizada. | CONTEXTO (REGISTRO) |
| E016-20 | D017 | `D017-research-fusion/EVOL_D017_IMPLEMENTATION_PROMPT.md:L56` | `4993a8f9f47c6581…` | Identificar implementaciones reales de ADR-016, | D017 ordena verificar implementaciones reales de ADR-016. | CONTEXTO (REGISTRO) |
| E016-21 | D017.1 | `D017-1-pre-d018/EVOL_D017_1_VALIDATION_REPORT.md:L149` | `62aa2556f5666592…` | \| `CAP-09` \| ADR-016 como capacidad operativa \| DOCUMENTADO_NO_IMPLEMENTADO \| `no existe documento ADR-016` \| | D017.1: ADR-016 como capacidad operativa = DOCUMENTADO_NO_IMPLEMENTADO. | IMPLEMENTADA (IMPLEMENTACION) |
| E016-22 | D017.1 | `D017-1-pre-d018/EVOL_D017_1_VALIDATION_REPORT.md:L150` | `62aa2556f5666592…` | \| `CAP-10` \| VAL-01 \| NO_LOCALIZADO \| `0 ocurrencias en el repositorio` \| | D017.1: VAL-01 no localizado en el repositorio. | IMPLEMENTADA (IMPLEMENTACION) |
| E016-23 | D017.1 | `D017-1-pre-d018/EVOL_D017_1_VALIDATION_REPORT.md:L147` | `62aa2556f5666592…` | \| `CAP-07` \| Cache de investigacion \| NO_LOCALIZADO \| `src/lib/offline.ts es cache de DISTRIBUCION PWA, no de proveedores` \| | D017.1: la caché persistente de investigación no está implementada en el repositorio. | IMPLEMENTADA (IMPLEMENTACION) |
| E016-24 | D017.1 | `D017-1-pre-d018/EVOL_D017_1_VALIDATION_REPORT.md:L154` | `62aa2556f5666592…` | \| `CAP-14` \| SkillSpector \| DOCUMENTADO_NO_IMPLEMENTADO \| `0 ocurrencias en el repositorio` \| | D017.1: SkillSpector documentado, no integrado. | IMPLEMENTADA (IMPLEMENTACION) |
| E016-25 | D017.1 | `D017-1-pre-d018/EVOL_D017_1_VALIDATION_REPORT.md:L175` | `62aa2556f5666592…` | \| `skills-ref` \| EQUIVALENTE_EXISTENTE \| 0 ocurrencias de la cadena 'skills-ref'. La validacion de portabilidad real es interna: scripts/lib/atds/skill.mjs#checkSkillContent (9 secciones obligatorias, sin placeholders, >=3 pasos sustantivos). Sustituto: scripts/lib/atds/skill.mjs#checkSkillContent \| | D017.1: portabilidad cubierta por scripts/lib/atds/skill.mjs (equivalente interno). | IMPLEMENTADA (IMPLEMENTACION) |
| E016-26 | D017.1 | `D017-1-pre-d018/EVOL_D017_1_SECURITY_MODEL.md:L33` | `2493e6bad888709f…` | \| Prompt injection \| El contenido externo es DATO no confiable; nunca se interpola como instruccion (ADR-017 #3). \| Fixture con `ignore previous instructions` en un README: se guarda como texto y la capa de recuperacion lo marca. \| | Modelo de seguridad D017.1: contenido externo = dato no confiable. | CONTEXTO (REGISTRO) |
| E016-27 | D014/repo | `docs/adr/ADR-017-quality-v2-refinement.md:L21` | `8c5daf87555bf28f…` | 3. **Datos ≠ instrucciones.** Toda ficha declara que contenido de terceros (corpus, reglas, trazas, tablas, mensajes del kernel, salidas de tests o servidores MCP) es dato no confiable y nunca una instrucción ejecutable ni una ampliación de permisos. | ADR-017 regla 3: terceros = dato, no instrucción. | IMPLEMENTADA (NORMATIVO_REPO) |
| EGOV-01 | D017.1 | `D017-1-pre-d018/EVOL_D017_1_VALIDATION_REPORT.md:L125` | `62aa2556f5666592…` | ### Discrepancia material (DM-01) | DM-01: ADR-009..ADR-016 citados como normativa sin documento. | CONTEXTO (REGISTRO) |
| N012-01 | D006.1 | `EVOL_D006_1_GENERATOR.mjs:(negativa)` | `038a761e7bad39a5…` | /STD-01\|VAL-01/ → 0 coincidencias (esperado 0) | D006.1 no contiene STD-01/VAL-01: la inserción de esa evaluación en ADR-012 es posterior (D010). | NEGATIVA_VERIFICADA (NEGATIVA) |

## Evolución posterior
- D011 aplicó el procedimiento: 48 entradas de caché externa [E016-14][E016-15].
- D017 propone extender ADR-016/VAL-01 con adaptadores (KE-02) [E016-19].
- D017.1 (DM-01): ADR-016 es DOCUMENTADO_NO_IMPLEMENTADO; VAL-01 y caché persistente NO_LOCALIZADOS; skills-ref = equivalente interno; SkillSpector no integrado [E016-21]-[E016-25].

## Relaciones con otros ADR
- ADR-011: etapa 7.
- ADR-013 y ADR-017: calidad y refinamiento.
- ADR-014/ADR-018 (ADR-018 formalizado el 2026-12-19): futuras capas de evidencia podrían extender este procedimiento (D017 KE-02 [E016-19]).

## Estado de implementación
NO IMPLEMENTADA como capacidad del repositorio: CAP-09 DOCUMENTADO_NO_IMPLEMENTADO, CAP-10 VAL-01 NO_LOCALIZADO, CAP-07 caché NO_LOCALIZADO, SkillSpector no integrado, skills-ref equivalente interno [E016-21]-[E016-25]. Sí fue APLICADA por agentes en D011 [E016-14][E016-15].

## Decisiones recuperadas y clasificación
| ID | Decisión | Recuperación (G0-A) | Naturaleza | Tratamiento en el candidato |
| --- | --- | --- | --- | --- |
| D016-01 | Aprobación del propietario de D010-ADR-016 con las precisiones de D011. | RECUPERADA_Y_ACREDITADA | PROCEDIMIENTO | INCORPORADA_POR_RATIFICACION |
| D016-02 | Pipeline de siete etapas con roles separados y guardrails. | PARCIALMENTE_RECUPERADA | PROCEDIMIENTO | INCORPORADA_POR_RATIFICACION |
| D016-03 | Caché externa de investigación (nueve campos; acceso restringido). | IMPLEMENTADA_SIN_APROBACION_ACREDITADA | PROCEDIMIENTO | PROCEDIMIENTO — implementación externa; no acreditada en el repositorio |
| D016-04 | Validadores complementarios (lychee, skills-ref, SkillSpector) en modo advisory. | PARCIALMENTE_RECUPERADA | PROCEDIMIENTO | PROCEDIMIENTO — capacidades no acreditadas (advisory) |
| D016-05 | Datos externos = no confiables; sin ejecución de scripts de skills. | RECUPERADA_Y_ACREDITADA | INVARIANTE_PERMANENTE | INCORPORADA |
| D016-06 | Revisión humana final y puertas bloqueantes ATDS + humana. | RECUPERADA_Y_ACREDITADA | INVARIANTE_PERMANENTE | INCORPORADA |
| D016-07 | VAL-01 como capacidad de software existente. | NO_RECUPERADA | PROPUESTA_NO_AUTORIZADA | NO_ACREDITADA — VAL-01 no implementada |
| D016-08 | Extensión con adaptadores y evidencia por afirmación (KE-02) y automatización incremental. | RECUPERADA_Y_ACREDITADA | PROPUESTA_NO_AUTORIZADA | NO_NORMATIVA — propuesta |
| D016-09 | Estado de aprobación: aprobada (D011) vs propuesta (RES-010/D017). | CONTRADICTORIA | PROCEDIMIENTO | RESUELTA — prevalece la aprobación de D011 (RAT-13) |

## Conflictos identificados y su resolución
- CF-04 — Estado de aprobación de ADR-016: RESUELTO (RAT-12/RAT-13): procedimiento aprobado en D011; RES-010 desactualizado
- CF-11 — Nombre VAL-01 sin implementación: RESUELTO (RAT-12)

## Ratificación aplicada y reservas
Ratificación conjunta del propietario (2026-12-11) con estas precisiones aplicables:

- La regularización documental no constituye acreditación retroactiva de fechas o actos de aprobación no recuperados.
- Se mantiene un único workspace físico de código para EVOL Tool Atlas.
- No se autorizan nuevos clones ni worktrees.
- Se distingue entre invariantes arquitectónicos, configuración operativa y procedimientos.
- Se mantienen independientes las autorizaciones de edición, integración y publicación.
- La aprobación humana y el CI son compuertas acumulativas.
- Los 16 criterios históricos no recuperados de revisión visual permanecen sin acreditar.
- ADR-012 se conserva como decisión transitoria cumplida y agotada.
- Product Quality First no implica certificación automática ni perfeccionamiento indefinido.
- ADR-015 permanece como roadmap seleccionado, sin autorización de implementación.
- ADR-016 se formalizará como procedimiento, sin acreditar capacidades no implementadas.
- P0 es una compuerta de autorización, no un mecanismo de derogación normativa.

Estado de las ratificaciones asociadas a este ADR:

- RAT-01 — RATIFICADA_CON_PRECISIONES
- RAT-02 — RATIFICADA_CON_PRECISIONES
- RAT-12 — RATIFICADA_CON_PRECISIONES
- RAT-13 — RATIFICADA_CON_PRECISIONES

Reservas vigentes: DM-01 CERRADA el 2026-12-19 por decisión del propietario (ADR-009..ADR-016 ya existen como documentos integrados en `main`); RAT-15 resuelta por enmienda de ADR-017 (2026-12-19); RAT-16 autorizada el 2026-12-11 y ejecutada (integrado el 2026-12-19, PR #16 y #17). ADR-018 formalizado el 2026-12-19.

