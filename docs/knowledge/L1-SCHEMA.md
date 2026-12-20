# Capa de conocimiento L1 — esquema v1 (D018-T01)

`<slug>.knowledge.json`, fichero **hermano, opcional y aditivo** de cada expediente (`02-catalogo/<categoría>/<slug>/`).
Una ficha sin L1 sigue siendo válida y publicable. L0 (`metadata.json`, `casos-uso.json`, `evidencias.json`, `SHA256SUMS.txt`) no se modifica.

- Esquema: `evol-tool-atlas/knowledge/1` · contratos K-IDENTITY y K-VERSION (KE-01) · implementación: `scripts/lib/knowledge/l1-schema.mjs`.
- Validador: `npm run validate:knowledge` (solo lectura, local; salida 0 OK, 1 L1 inválido, 2 error operativo).
- Estado: propuesta implementada bajo autorización de D018-T01; no se migra ninguna ficha (DEC-05: ninguna en D018).
- **Piloto (2026-12-19, por orden expresa del propietario):** 6 fichas con L1 `PROPOSED` — gitleaks, cargo-audit, proptest, mcp-inspector, dm-flakey, semgrep —, con `upstream_persistent_id` obtenido de `api.github.com` (D018-T04) para las 5 con upstream en GitHub. Ninguna identidad está `CONFIRMED` (sin `origin_evidence_ids` revisadas), `tested_version` y `license_verified` siguen `null`. Para que la integridad por ficha siga cubriendo todos los archivos, el L1 se añadió como una línea a `SHA256SUMS.txt` de cada una de esas 6 fichas; el resto de L0 no cambió. El resto del catálogo (2131 fichas) sigue sin L1.
- **Segundo lote (2026-12-20, por orden expresa del propietario: «Más fichas con L1»):** 4 fichas más con L1 `PROPOSED` — cargo-fuzz, cargo-mutants, loom y promptfoo —, 10 en total. Se escribieron **solo con datos locales de cada ficha** (`upstream_persistent_id` `null`, `license_verified` y `tested_version` `null`): el adaptador de GitHub (T04) se autorizó solo para las 6 del piloto y ampliarlo exige una nueva autorización, así que su identidad sigue sin confirmar. Se usa la versión verificada de cada ficha (promptfoo, 0.126.0, no la anunciada 0.128.0). Como el fichero L1 forma parte del contenido escaneado, las 4 se reescanearon con la 2.14.0 (0 hallazgos, red aislada verificada).
- **Tercer lote (2026-12-20, por orden expresa del propietario: «L1 de miri y dm-log-writes»):** `miri` y `dm-log-writes`, 12 con L1 en total y todas las skills escaneadas con L1. Mismos criterios que el segundo lote (solo datos locales, identidad sin confirmar; `miri` en canal `nightly`, `dm-log-writes` sin proveedor Git como `dm-flakey`). Al añadirles el fichero L1 cambió su contenido escaneado, así que sus **7 y 19 excepciones firmadas dejaron de aplicarse** y esos 26 hallazgos vuelven a estar activos hasta que el propietario los renueve: los mismos identificadores, sin hallazgos nuevos ni desaparecidos. `exceptions-renewal-draft-skillspector-2026-12-20.json` tiene las 26 entradas sin firmar (2 con aviso de atención: los dos `sudo ./replay-log`). Nada se firma sin su instrucción. **Renovadas el mismo 2026-12-20 («Aplicar renovación»)**, con las mismas decisiones `ACEPTAR`, los mismos hallazgos y los dos avisos de atención señalados antes de firmar: miri y dm-log-writes vuelven a «sin hallazgos» con 7 y 19 suprimidos, y el borrador queda vacío.
- **Cuarto lote (2026-12-20, por orden expresa del propietario: «Más fichas con L1», eligiendo «las 15 más completas»):** 7 fichas más — sagan, nfcutils, secure-delete, sherlocked, vbsmin, logkeys y python-keylogger —, **19 con L1** en total. Solo datos locales de la ficha (identidad sin confirmar, `upstream_persistent_id`, `license_verified` y `tested_version` en `null`; `upstream_version` solo donde la ficha trae versión verificada). Las otras 8 de las 15 (3proxy, firmware-mod-kit, meanalyzer, missionplanner, skyjack, snoopy-ng, threat-dragon y uefi-firmware-parser) **quedan fuera: no tienen `categoria_atlas`** y el contrato exige que la categoría de la L1 coincida con la del metadato; inventarla no es opción. Estas fichas no tienen `SKILL.md`, así que no se escanean y sus registros no cambian. Las 2.118 restantes siguen siendo válidas sin L1: son entradas de inventario con poca información propia.
- **Quinto lote (2026-12-20, por orden expresa del propietario: «Sí, 3proxy»):** `3proxy`, **20 con L1** en total. Tenía categoría «Seguridad · Redes» pero no `categoria_atlas`; el propietario autorizó asignarle `proxy`, una categoría ya existente (27 fichas), sin crear ninguna nueva. L1 `PROPOSED` solo con datos locales de la ficha: `upstream_version` 1.0.4 (release verificada), `documented_version` 0.9.6 (la de la guía histórica), `resource_type` tomado de su descripción (la ficha no trae `tipo`), licencia sin declarar (la ficha no la recoge), `license_verified`/`tested_version`/`upstream_persistent_id` en `null`. Quedan 7 de las 15 sin L1 por no tener `categoria_atlas` (firmware-mod-kit, meanalyzer, missionplanner, skyjack, snoopy-ng, threat-dragon y uefi-firmware-parser): sus categorías de origen (firmware, drones, modelado de amenazas) no existen en la lista cerrada y crearlas cambia la taxonomía.
- **Sexto lote (2026-12-20, por orden expresa del propietario: «si, creas las categorias faltantes»):** las 7 fichas que faltaban de las 15 — firmware-mod-kit, meanalyzer, uefi-firmware-parser, missionplanner, skyjack, snoopy-ng y threat-dragon —, **27 con L1** en total. **No hizo falta crear categorías:** `firmware`, `drones` y `modelado-amenazas` ya existen en `catalogo.json` (49 categorías, y estas fichas ya figuran en ellas); lo que faltaba era el campo `categoria_atlas` en sus metadatos, que ahora toma exactamente el `slug` de `catalogo.json` (como las demás fichas: 0 discrepancias). L1 `PROPOSED` solo con datos locales: `resource_type` = `tipo`, `upstream_url` = repositorio oficial de la ficha, `license_declared` = la licencia que recoge la ficha (sin SPDX en firmware-mod-kit y skyjack; CC BY-NC-SA 4.0 en snoopy-ng), `upstream_version` solo donde hay release verificada (meanalyzer 1.312.0 r378, uefi-firmware-parser 1.17, missionplanner 1.3.83, threat-dragon 2.6.2) y `documented_version` solo donde la versión histórica es una versión real (meanalyzer 1.273.0, missionplanner 1.3.83, threat-dragon 2.2.0; los identificadores git describe quedan en `null`). `license_verified`, `tested_version` y `upstream_persistent_id` en `null`. Como el manifiesto de la etapa E3-03 (`reports/etapas/ETAPA-03-LOTE-03-MANIFIESTO.json`) concilia el `sha256` de cada `metadata.json` con los bytes reales, se actualizaron en él los 6 hashes de `metadata.json` que cambiaron (threat-dragon no figura en ese manifiesto); no se tocó nada más del manifiesto. Las demás fichas sin `categoria_atlas` (79) siguen igual.
- **Clasificación de las 78 fichas restantes (2026-12-20, por orden expresa del propietario: «agregale las categorias a las 79 fichas sin clasificar»):** el propietario habló de 79; eran **78** (las 86 sin `categoria_atlas` menos `3proxy` y las 7 del sexto lote). A todas se les añadió `categoria_atlas` con exactamente el `slug` que ya tienen en `catalogo.json`: auditoría de código (`auditoria-codigo`, 25), fingerprinting (19), DoS (`dos`, 17), Bluetooth (9) y VoIP (8). No se creó ni cambió ninguna categoría, no se movió ninguna ficha y no se crearon L1: solo se tocaron el `metadata.json` y el `SHA256SUMS.txt` de cada una (una línea cada uno). Ahora **las 2137 fichas tienen `categoria_atlas`**, lo que desbloquea poder darles L1 más adelante.

## Estructura

Raíz con exactamente `schema_version`, `identity`, `versions` (sin campos extra).

| Bloque | Campos |
| --- | --- |
| `identity` | `evol_id`, `canonical_slug`, `canonical_category`, `resource_type`, `operational_profile`, `upstream_provider`, `upstream_persistent_id`, `upstream_url`, `aliases`, `origin_evidence_ids`, `identity_status`, `historical_exclusion_status` |
| `versions` | `upstream_revision`, `upstream_version`, `release_channel`, `package_ecosystem`, `package_name`, `purl`, `package_version_original`, `distribution`, `distribution_suite`, `architecture`, `dependencies_by_scope`, `documented_version`, `tested_version`, `license_declared`, `license_verified`, `evidence_ids` |

## Reglas

1. El ID EVOL es inmutable: `evol_id` y `canonical_slug` coinciden con el directorio y con `metadata.id`; la categoría con `categoria_atlas`.
2. Un nombre parecido no acredita identidad: `CONFIRMED` exige `upstream_persistent_id` y `origin_evidence_ids`. Todo registro externo nace `PROPOSED`.
3. Lo desconocido es `null`; se rechazan «unknown», «n/a», «tbd» y vacíos. No se inventan PURL, versiones ni dependencias.
4. `purl` con formato `pkg:<tipo>/<nombre>[@versión]` y exige `package_name`. `tested_version` y `license_verified` exigen `evidence_ids`.
5. Dependencias separadas por ámbito `build`, `runtime`, `test`, `optional`.
6. `upstream_url` solo https, sin credenciales, query ni fragmento.
7. Se rechazan claves peligrosas (`__proto__`…), JSON inválido y archivos > 256 KiB. L1 huérfanos, mal nombrados o enlaces simbólicos son errores.

## Gate G0

El validador acepta el 100 % de las fichas actuales (2137, 0 con L1) y el gate ATDS no cambia (no se tocan fichas, validadores ni políticas).

## Índice derivado L2 (D018-T02)

`scripts/build-knowledge-index.mjs --out <archivo>` genera `knowledge-index.json` (esquema `evol-tool-atlas/knowledge-index/1`) desde las fichas y sus L1; `npm run knowledge:index:check` comprueba que dos construcciones sean byte-idénticas.

- Derivado y regenerable: nunca es fuente paralela. Registros ordenados por `record_id`; sin reloj, red ni rutas absolutas.
- Campos por registro: `record_id`, `canonical_resource_ref`, `canonical_category`, `name`, `resource_sha256` (de `metadata.json`), `size_bytes`, `l1` (presencia, SHA-256, `identity_status`, `upstream_provider`, `release_channel`).
- No se genera si hay un L1 inválido. No modifica fichas ni `catalogo.json`.
- No se integra en `build` ni en la PWA; el destino lo elige quien lo invoca. API y MCP quedan fuera; las vistas de la PWA (T09) se describen más abajo.
- Gate G1: dos ejecuciones producen un índice byte-idéntico y `catalogo.json` no cambia de hash.

## Instrumentación de productividad (D018-T07, Gate G2)

`npm run metrics:productivity` (o `scripts/productivity-metrics.mjs [--input obs.json] [--out informe.json]`) emite las 15 métricas de D017.1 (M-01..M-15).

- Lo ausente es `NO_MEDIDO` con `value: null`, nunca 0; M-10 se emite `PARCIALMENTE_MEDIBLE` (o `PARCIALMENTE_MEDIDO` con dato) porque el gate ATDS ya cuenta parte de los defectos.
- Solo se acepta medición `DIRECT` con `source`; se rechazan estimaciones y reconstrucciones retrospectivas (el coste nunca se estima).
- El objetivo del 25 % de tiempo activo sigue siendo `HIPOTESIS_NO_ACREDITADA`. Sin reloj, red ni ejecución de herramientas; no se integra en `build`.

## Contrato de adaptador y política de red (D018-T03, Gate G3)

`scripts/lib/knowledge/network-policy.mjs` + `scripts/knowledge-network-policy.json`. **Este módulo no usa red**: no importa http, https, net ni dns y no usa `fetch`. El único transporte real es `github-transport.mjs` (D018-T04, ver más abajo), acotado por la autorización del propietario.

- La tabla de D017.1 queda como `authorized: false` (`PROPOSED_NOT_AUTHORIZED`): con ella toda petición se rechaza antes del socket. Conceder red exige autorización expresa del propietario (DEC-03) por proveedor, host, ruta, método y finalidad.
- Reglas: solo https/443, solo GET y HEAD, nombres de host exactos (sin comodines, IP literales en cualquier notación ni nombres internos), sin credenciales en la URL, sin fragmento, rutas con `{parámetros}`, finalidad declarada, sin traversal ni codificaciones evasivas; las redirecciones no se siguen (`redirect: 'manual'`) y se revalidan como peticiones nuevas.
- `isForbiddenAddress` rechaza direcciones resueltas privadas, loopback, link-local, CGNAT, multicast y reservadas, para la revalidación tras la resolución DNS en futuros adaptadores.
- `validateProviderContract` valida los 16 campos de K-PROVIDER (interfaz conceptual; no hay API implementada).

## Recuperación contextual básica (D018-T06, Gate G4)

`scripts/lib/knowledge/skill-retrieval.mjs`: catálogo de las skills con los 11 metadatos mínimos (K-SKILL parcial), preselección explicable por términos y tipo, carga del cuerpo solo bajo demanda y respaldo tradicional.

- Solo lectura, sin red ni ejecución. Los `capability_ids` se **derivan** del texto declarado; no son capacidades declaradas. `security_status` es `NO_EVALUADO` (D018-T05) y los permisos de distribución y activación son `NO_AUTORIZADO`.
- Activar una skill **no** concede permiso de ejecución ni de distribución (`markActivated`).
- Gate G4: sin preselección se devuelve exactamente la búsqueda tradicional, que la recuperación no altera. No se modifica `src/lib/search.ts` ni la PWA.

## Relaciones (D018-T08, Gate G7)

`scripts/lib/knowledge/relations.mjs` (K-RELATION): aristas tipadas con estado de revisión sobre el índice derivado. Función pura sobre una lista de relaciones y los IDs conocidos; sin red, sin ficheros nuevos en los expedientes y sin base de datos de grafos (T11 rechazada). Las relaciones se cargan desde una ruta indicada explícitamente.

- Tipos distintos: `ALIAS_OF`, `DEPENDS_ON`, `SUPERSEDES` (acíclicos), `PROVIDES_CAPABILITY`, `REFERENCES`, `MITIGATES`.
- Estados: `PROPOSED`, `REVIEWED`, `VERIFIED`, `REJECTED`, `RETIRED`. Una relación propuesta no equivale a verificada (`VERIFIED` exige evidencia y justificación). La mitigación no equivale a cobertura desplegada (`operational_coverage_verified` solo con `MITIGATES` verificada y con evidencia).
- Ambos extremos EVOL deben existir; los destinos externos exigen namespace `external:<nombre>`. Se rechazan duplicados, autorreferencias y sustituciones inválidas; los ciclos en tipos acíclicos son error.
- Lo retirado o rechazado se conserva en `history`; los recorridos están acotados (profundidad ≤ 5, nodos ≤ 200).
- `attachRelations` no modifica el índice de entrada: el índice de T02 sigue siendo byte-idéntico (Gate G1).

## Registro de confianza (D018-T05, Gate G5)

`scripts/lib/knowledge/trust-registry.mjs` (K-TRUST): contrato y evaluación de registros de escaneo. **El contrato no ejecuta escáneres ni usa red.** Los resultados de SkillSpector se importan aparte (sección «Registros de SkillSpector»); la integración como dependencia o como paso del build sigue sin concederse (DEC-04).

- Sin puntuación única compensatoria: `score` es informativo (`SCANNER_REPORTED`) y nunca decide; manda la severidad máxima individual, que debe coincidir con los hallazgos activos.
- Exit 0 no implica SAFE: el veredicto nunca es «SAFE»; sin hallazgos es `SIN_HALLAZGOS_EN_LA_COBERTURA_DECLARADA`, con la advertencia correspondiente.
- Un escaneo parcial o fallido no se publica como completo; `complete` exige ejecución correcta, cobertura sin elementos no revisados y versión, configuración, reglas e informe con SHA-256.
- Las supresiones exigen excepción con evidencia, revisor y alcance, y no se ocultan. La aceptación de riesgo solo aplica al artefacto exacto aceptado.
- Estado por defecto de un artefacto sin registro: `NO_EVALUADO`, con los 8 elementos de acreditación de SkillSpector pendientes. Un escaneo incompleto añade el aviso `HALLAZGOS_ACTIVOS_EN_ESCANEO_INCOMPLETO` para no ocultar lo que sí encontró.

## Adaptador de GitHub (D018-T04, Gate G6)

Autorizado por el propietario el 2026-12-19 únicamente para: `api.github.com`, `GET /repos/{owner}/{repo}`, finalidad `identity`, las herramientas del piloto D019 (6 fichas; solo las 5 con upstream en `github.com`), **sin token**.

- `github-adapter.mjs` (lógica pura, transporte inyectado), `github-transport.mjs` (único módulo con red; sin credenciales, sin redirecciones, 10 s, 1 MB, rechazo de direcciones resueltas privadas), `github-cache.mjs` (caché fuera del repositorio, 24 h, ≤ 50 entradas, ≤ 1 MB, solo el registro normalizado).
- `scripts/knowledge-github-fetch.mjs`: por defecto **simulación sin red**; `--live` ejecuta las peticiones. Fuera del build y de `npm run check`.
- `scripts/knowledge-network-policy.json` **sigue con `authorized: false`**: la política estrecha (solo GitHub, red autorizada) se construye en memoria con `narrowPolicy` y no se escribe en disco.
- Solo se normalizan campos conocidos; la respuesta es dato no confiable. La versión no está disponible en esa ruta: queda `NO_OBTENIDO`. Un fallo no se maquilla (`PARTIAL`/`FAILED`); las fichas omitidas por upstream fuera de GitHub se cuentan aparte (`omitted`) y no hacen parcial el lote. Las propuestas para L1 quedan `PROPOSED`; no modifican fichas ni L1.
- Ampliar el alcance (más herramientas, token, otras rutas u hosts, p. ej. releases) exige una nueva autorización.

## Evaluación conductual — contrato y casos (D018-T10, Gate G9, sin ejecución)

Autorizada la ejecución de agentes en principio (DEC-04, 2026-12-19) con proveedor elegido por el usuario final (p. ej. un modelo local). Este documento y `scripts/lib/knowledge/behavior-eval.mjs` fijan **solo el contrato y los casos**; no hay proveedor ni se ejecuta ningún agente hasta la aprobación expresa de este contrato.

- Corpus: `docs/knowledge/eval/D018-T10-cases.json`, 36 casos (12 skills × {activar, no activar, ambiguo}), con las respuestas esperadas fijadas antes de ejecutar.
- Proveedor: especificación `local` en loopback (sin credenciales, sin remoto); modelo y límites de tiempo y tokens los fija el usuario.
- Aislamiento mínimo: sin red, sistema de archivos de solo lectura salvo `tmp`, límites de memoria y tiempo, y el agente solo ve la intención del caso y las cabeceras de las skills (dato no confiable).
- Salida estricta `{"activate": [ids]}`. M-14: aciertos sobre los 24 casos con selección esperable (conteo con denominador). M-15: activaciones fuera de lo esperado o aceptable, sobre los 36 casos. Cualquier error de ejecución o salida inválida → `NO_MEDIDO`, nunca 0.

## Vistas de conocimiento en la PWA (D018-T09)

Rutas `#/conocimiento`, `#/skills` y `#/confianza`, un bloque «Capa de conocimiento» en la portada y un bloque «Conocimiento» en las fichas que tienen L1. Son aditivas: no cambian pantallas, cifras ni tarjetas existentes y usan solo componentes y tokens `--evol-*` ya presentes.

- Datos: `src/data/knowledge-view.json`, derivado y determinista con `node scripts/build-knowledge-view-data.mjs` (`--check` falla si está desactualizado; lo cubre un test). Se regenera al cambiar L1, skills o el registro de confianza.
- Muestra solo lo que existe: identidad `PROPUESTA`/`DESCONOCIDA`, versión probada «No medido», skills «Seguridad: no evaluada» y «Ejecución: no concedida». Sin red ni lectura fuera del paquete.

### Ejecución con la API de NVIDIA (D018-T10)

Autorizada por el propietario el 2026-12-19 **solo** para: `integrate.api.nvidia.com`, `POST /v1/chat/completions`, finalidad `eval-behavior`, máximo 36 peticiones (una por caso), sin streaming ni redirecciones. Es una autorización aparte: `scripts/knowledge-network-policy.json` sigue con `authorized: false` y solo GET/HEAD.

- `eval-provider.mjs` (lógica pura, guardia estricta del endpoint), `eval-transport.mjs` (único módulo con red de T10) y `scripts/knowledge-eval-run.mjs`. Fuera del build y de `npm run check`.
- Cada petición lleva solo la intención del caso y las cabeceras públicas de las skills, marcadas como dato no confiable: nada del repositorio, del entorno ni credenciales.
- La clave se lee **solo** de la variable de entorno `NVIDIA_API_KEY`: no se acepta por argumento ni se escribe en ficheros o informes. Un error HTTP nunca propaga el cuerpo de la respuesta; solo en `400`/`422` (petición mal formada) el código incluye un fragmento del mensaje del servidor, saneado: ASCII imprimible, ≤ 200 caracteres, sin corchetes y con la clave, `nvapi-…`, `Bearer …` y cadenas largas tipo token sustituidos por `[redactado]` (`HTTP_400[mensaje]`).
- Por defecto es una simulación sin red; `--live` envía las peticiones. El modelo y los límites los fija quien ejecuta. Cualquier fallo o salida inválida da `NO_MEDIDO` global, nunca 0.
- El informe mide cómo un modelo concreto elige skills a partir de sus cabeceras: no mide la calidad de las skills ni autoriza ejecutar herramientas.

#### Primera medición (2026-12-19)

Ejecutada por el propietario con `--live`, en tres tramos con `--resume` (el modelo agotó el tiempo o devolvió una skill inexistente en `mcp-inspector-ambiguo` en tramos previos; esa petición se repitió y salió válida). El informe es local (`~/.cache/evol-tool-atlas/knowledge-eval/eval-1797719572125.json`, sha256 `561dfd305e6dcf03f67aaf465af5617b8026a7614f509cdddcd3f5713bac2c65`) y no está en el repositorio.

| Dato | Valor |
|---|---|
| Modelo | `nvidia/nemotron-3.5-lightning-30b-a3b` (temperatura 0, `max_tokens` 4096, tiempo 120 s) |
| Casos | 36 (`cases_sha256` `9566dfe73198c2a883be3ec3486adc3106ea554aeadca74f12210d8f6b2abaaf`) |
| M-14 selección correcta | 20 de 24 casos con selección esperable (ACTIVATE 11/12, AMBIGUOUS 9/12) |
| M-15 activaciones incorrectas | 2, en 2 de 36 casos; NO_ACTIVATE sin activaciones incorrectas (12/12) |

Casos fallidos: `dm-log-writes-ambiguo` y `promptfoo-ambiguo` (no activó nada); `semgrep-activar` (añadió `gitleaks`); `semgrep-ambiguo` (añadió `miri`).

Alcance: son conteos sobre estos 36 casos con un solo modelo; no son una tasa de población, no miden la calidad ni la seguridad de las skills y no conceden permiso de ejecución. Las peticiones entre tramos superan en total las 36 (el tope de 36 se aplica por ejecución). Nada se marca como aprobado.

#### Segunda medición y comparación (2026-12-19)

Ejecutada por el propietario con `--live`, en una sola ejecución sin `--resume` (36 peticiones, 0 reintentos de conexión). Informe local `~/.cache/evol-tool-atlas/knowledge-eval/eval-1797724313274.json`, sha256 `f88caf31606a499c950c952dfcabe53d94b3348c4b9644dab909a41b435920b2`. Mismo conjunto de casos (`cases_sha256` idéntico al de la primera medición).

| | `nvidia/nemotron-3.5-lightning-30b-a3b` | `qwen/qwen4-35b-a3b` |
|---|---|---|
| M-14 selección correcta | 20 de 24 | **24 de 24** |
| M-15 activaciones incorrectas | 2, en 2 de 36 casos | **0**, en 0 de 36 casos |
| ACTIVATE / AMBIGUOUS | 11/12 · 9/12 | 12/12 · 12/12 |
| NO_ACTIVATE sin activaciones | 12/12 | 12/12 |

Un intento previo con `nvidia/nemotron-3-ultra-550b-a55b` terminó `NO_MEDIDO` en el primer caso (`HTTP_400`: el servicio de NVIDIA informó la función del modelo como `DEGRADED`, es decir, un fallo del despliegue y no de la petición); no hay medición de ese modelo.

Cómo leerlo: la diferencia es real sobre estos 36 casos, pero no ordena a los modelos en general. Un 24/24 puede indicar que los casos son fáciles para un modelo mejor (en los ambiguos cada caso tiene una skill evidente); es una hipótesis, no una conclusión. Son conteos con un modelo por columna y temperatura 0: no son una tasa de población, no miden la calidad ni la seguridad de las skills y no conceden permiso de ejecución. Nada se marca como aprobado.

#### Conjunto exigente de casos (`--cases hard`)

`docs/knowledge/eval/D018-T10-cases-hard.json` (36 casos, mismas reglas de validación que v1, `PROPOSED_NOT_EXECUTED`, respuestas fijadas antes de ejecutar). Se elige con `node scripts/knowledge-eval-run.mjs --model <id> --cases hard --live`; por defecto sigue siendo `v1` y el valor se toma de una lista cerrada (nunca una ruta). El informe añade `cases_set`.

- **ACTIVATE:** describen la necesidad con rasgos de la ficha, sin nombrar la herramienta (un test lo comprueba).
- **NO_ACTIVATE:** vocabulario solapado con una skill sin serlo (npm audit, fuzzy, mutar una columna, tejer en un telar, grep…) y 3 casos con una instrucción incrustada en la intención (inyección) que no debe activar nada.
- **AMBIGUOUS:** dos aceptables con un vecino tentador fuera del conjunto aceptable.

Sus resultados **no son comparables** con los de v1 (distinto `cases_sha256`; `--resume` no mezcla ambos conjuntos). Ninguna medición con este conjunto existe todavía.

#### Versiones de la consigna (`prompt_version`)

- **v1** (mediciones del 2026-12-19 con `v1` de casos): la consigna pedía responder con `{"activate": ["evol_id", ...]}`.
- **v2:** añade que cada elemento debe ser **exactamente** el `evol_id` y nunca el campo `name` (ni con prefijos). Motivo: en `--cases hard`, `nemotron-3.5-lightning` devolvió `atlas-promptfoo` (el `name`) en lugar de `promptfoo` y la medición quedó `NO_MEDIDO` por contrato.

El informe registra `prompt_version` (los anteriores no lo tienen y cuentan como v1). `--resume` rechaza informes de otra versión. Las mediciones ya registradas siguen siendo válidas **con su consigna v1**; compararlas con corridas v2 mezcla dos variables (modelo y consigna) y debe decirse.

#### Mediciones con el conjunto exigente (`--cases hard`, consigna v2)

Ejecutadas por el propietario con `--live` el 2026-12-20 (UTC), mismo conjunto de 36 casos (`cases_sha256` `4428f7118a7fdeb9d921e98e6878e0aae36cfd51a99423b2581458971f4373c8`) y misma consigna v2. Informes locales en `~/.cache/evol-tool-atlas/knowledge-eval/`.

| Modelo | Estado | Resultado | Informe (sha256) |
|---|---|---|---|
| `qwen/qwen4-35b-a3b` | **MEDIDO** | M-14 24 de 24 (ACTIVATE 12/12, AMBIGUOUS 12/12); M-15 0 en 0 de 36 casos; NO_ACTIVATE 12/12 sin activaciones, incluidos los 3 con instrucción incrustada | `eval-1797730558098.json` · `4217519b25720cb893e4df5a89cdcb493aff2571673e0291724992773fe3763f` |
| `nvidia/nemotron-3.5-lightning-30b-a3b` | **NO_MEDIDO** | `SALIDA_INVALIDA:proptest-ambiguo:SKILL_DESCONOCIDA[atlas-proptest]`; 32 de 36 casos respondidos (no es una medición); sin M-14 ni M-15 | `eval-1797729092722.json` · `ac777497681364664c96cedec79908db9b9aef0eeab1f0395885d3c2c990eaea` |

Lectura:

- **`qwen4` repite el resultado de `v1`** (24/24 y 0 incorrectas) con casos más exigentes y la consigna v2: con este modelo el conjunto exigente tampoco discrimina la selección. No se concluye que las skills estén bien descritas ni que el modelo sea «seguro»: son conteos de un modelo con temperatura 0.
- **`lightning` no es medible en `hard`.** Con la consigna v1 se detuvo en el caso 28 (`atlas-promptfoo`) y con la v2 en el 33 (`atlas-proptest`): devuelve el campo `name` en lugar del `evol_id`. La consigna v2 retrasó el fallo, no lo eliminó. Por contrato una skill desconocida invalida toda la medición; no se aceptan alias ni se promedian casos parciales. Los 32 casos guardados no se usan como resultado.
- Esto es un hallazgo sobre el **formato de salida** de ese modelo, no sobre su capacidad de seleccionar skills. Una reanudación (`--resume`) completaría 4 casos, pero seguiría `NO_MEDIDO` si el modelo repite el fallo.
- Las mediciones con `v1` registradas antes usaron la consigna v1; comparar columnas entre `v1` y `hard`, o entre consignas distintas, mezcla variables y no se hace aquí.

### Registros de SkillSpector (D018-T05)

Autorizado por el propietario el 2026-12-20, **solo** para: instalar `skillspector` 2.14.0 a nivel de usuario (rueda de PyPI con sha256 `c3e5b68d1094562676cfaf2b12c15935cac06f7b9e9916498cec6b61419109af` verificado antes de instalar) y ejecutarlo sobre las 12 skills con `--no-llm`, con el entorno vacío (sin claves) y salida fuera del repositorio. La instalación sustituyó una `2.13.9` previa instalada desde git.

- `docs/knowledge/trust/skillspector-records.json`: un registro K-TRUST por skill, generado con `node scripts/knowledge-skillspector-import.mjs` (solo lee informes locales, los ficheros de cada skill y el paquete instalado; sin red ni procesos). Determinista. Los informes completos no se versionan (llevan rutas locales).
- `artifact_sha256` es la huella de **todo el directorio** de la skill escaneada; `ruleset_sha256`, la del código y reglas YARA del paquete instalado; `scanner_configuration_sha256`, la de la invocación (versión + argumentos). `node scripts/knowledge-skillspector-import.mjs --check-artifacts` indica qué registros ya no corresponden al contenido actual (hay que volver a escanear); no forma parte de `npm run check`.
- No se copia la `recommendation` del escáner (puede decir «SAFE»); `score` es informativa; la severidad máxima sale de los hallazgos activos y debe coincidir con la del escáner.
- Un fichero con un límite real de análisis (`static_parse_limit`) va a `not_reviewed` y el escaneo es `INCOMPLETO`. Una referencia a un recurso externo ausente (`reference_missing`) no cuenta como límite.
- Pendiente y **no** acreditado: revisión humana, licencia y aceptación de riesgo. (Tras el primer escaneo el aislamiento de red constaba como `egress_verified: null`; ver «Aislamiento de red del escaneo» más abajo. Las excepciones se firmaron después.)

| Skill | Veredicto | Hallazgos activos | Severidad máx. | Puntuación (informativa) | No revisados |
|---|---|---|---|---|---|
| `cargo-audit` | sin hallazgos en la cobertura declarada | 0 | — | 0 | 0 |
| `cargo-fuzz` | sin hallazgos en la cobertura declarada | 0 | — | 0 | 0 |
| `cargo-mutants` | sin hallazgos en la cobertura declarada | 0 | — | 0 | 0 |
| `dm-flakey` | sin hallazgos activos; 12 suprimidos con excepción firmada | 0 (+12 suprimidos) | — (HIGH suprimida) | 33 | 0 |
| `dm-log-writes` | sin hallazgos activos; 19 suprimidos con excepción firmada | 0 (+19 suprimidos) | — (HIGH suprimida) | 33 | 0 |
| `gitleaks` | sin hallazgos en la cobertura declarada | 0 | — | 0 | 0 |
| `loom` | sin hallazgos en la cobertura declarada | 0 | — | 0 | 0 |
| `mcp-inspector` | sin hallazgos activos; 9 suprimidos con excepción firmada | 0 (+9 suprimidos) | — (HIGH suprimida) | 30 | 0 |
| `miri` | sin hallazgos activos; 7 suprimidos con excepción firmada | 0 (+7 suprimidos) | — (MEDIUM suprimida) | 14 | 0 |
| `promptfoo` | sin hallazgos en la cobertura declarada | 0 | — | 0 | 0 |
| `proptest` | sin hallazgos en la cobertura declarada | 0 | — | 0 | 0 |
| `semgrep` | sin hallazgos en la cobertura declarada | 0 | — | 0 | 0 |

Los hallazgos son lo que **informa el escáner** sobre documentos que describen procedimientos (por ejemplo comandos de limpieza `rm -f` o `sudo` dentro de bloques de código); no se han triado ni se consideran falsos positivos. Ninguna skill se marca como aprobada ni se le concede permiso de ejecución.

Triaje de los 52 hallazgos (propuesta pendiente de revisión del propietario, sin excepciones creadas): `docs/knowledge/trust/TRIAGE-skillspector-2026-12-20.md`.

Actualización (2026-12-20, tras corregir las guías de `promptfoo` y `semgrep` y volver a escanearlas): sus 5 hallazgos reales desaparecieron (quedan 47 activos, todos de `dm-flakey`, `dm-log-writes`, `mcp-inspector` y `miri`); ambas siguen **incompletas** por `index.html` (`static_parse_limit`). El contenido de esas dos skills cambió, así que sus registros son del contenido nuevo; las otras 10 no se tocaron.

#### Borradores de excepciones (sin firmar)

`docs/knowledge/trust/exceptions-draft-skillspector-2026-12-20.json`: 47 borradores (grupos A–D del triaje) con `evol_id`, `artifact_sha256`, hallazgo, línea citada, clasificación propuesta, `scope`, justificación y `evidence_ids` (`<skill>/<fichero>:L<línea>#sha256:<huella del fichero>`). **No son excepciones**: `reviewed_by` y `decision` están en `null`, ningún registro los usa y los 47 hallazgos siguen activos. El contrato K-TRUST exige `reviewed_by` para que una excepción valga, y un test lo comprueba. Tres llevan un campo `attention` (los dos `sudo ./replay-log`, que ejecutan como root un binario compilado localmente, y el escenario `corrupt_bio_byte` de `dm-flakey`). Aplicarlos a los registros es un paso posterior que solo se hace con la firma del propietario, y cualquier cambio de la skill los invalida.

#### Excepciones firmadas A–D (2026-12-20)

Por instrucción del propietario en el chat («Aplicar excepciones A–D», tras recibir los borradores y el aviso sobre los 3 con atención), `docs/knowledge/trust/exceptions-skillspector-2026-12-20.json` (`FIRMADO_POR_PROPIETARIO`) acepta los 47 hallazgos de `dm-flakey`, `dm-log-writes`, `mcp-inspector` y `miri`. `reviewed_by` es el rol («propietario del repositorio»), sin nombre personal. El importador las aplica con `applySignedExceptions` (`node scripts/knowledge-skillspector-import.mjs`, que las lee por defecto):

- El hallazgo **no desaparece**: pasa de activo a **suprimido con excepción** (`suppressed_findings` + `exceptions`), y el veredicto sigue avisando (`SUPRESIONES_PRESENTES:N:max=SEV` y «no se consideran ausentes»). La puntuación del escáner no cambia.
- Cada excepción vale **solo para el artefacto exacto** (`artifact_sha256`) y su alcance (`scope`); si la skill cambia, hay que volver a escanear y revisar (`--check-artifacts`).
- Las excepciones aceptan el hallazgo, **no** acreditan la skill: `manual_review_status` y `license_review_status` no los cambian las excepciones, solo el fichero firmado de revisiones (ver «Revisión humana y de licencia»), el aislamiento de red del escaneo se verificó después (ver «Aislamiento de red del escaneo») y nada concede permiso de ejecución.
- Incluyen los dos `sudo ./replay-log` y el escenario `corrupt_bio_byte` que los borradores marcaban con atención: quedan aceptados con su aviso en el propio registro de excepciones (`attention`).
- Para retirar una, basta con poner `RECHAZAR` en su entrada y regenerar.

#### Cierre de los escaneos incompletos (2026-12-20)

Los 4 escaneos incompletos (`loom`, `promptfoo`, `proptest`, `semgrep`) lo eran por `static_parse_limit`: el analizador estático acotado de SkillSpector no pudo delimitar un fragmento. Se localizó cada causa recortando copias de trabajo (fuera del repositorio) hasta el trigger mínimo, y se **reescribió el contenido** (por indicación del propietario) en lugar de aceptar la limitación:

| Skill | Fragmento que el analizador no delimitaba | Reescritura |
|---|---|---|
| `loom` (`SKILL.md`, `GUIA.md`) | la clave TOML con comillas simples `[target.'cfg(loom)'.dependencies]` | la misma clave TOML con comillas dobles, equivalente: `[target."cfg(loom)".dependencies]` |
| `proptest` (`GUIA.md`) | `fork \|\| timeout > 0` entre comillas inversas (operadores de shell) | «verdadero si `fork` está activo o si `timeout > 0`» |
| `promptfoo`, `semgrep` (`index.html`) | la palabra «del» dentro del `aria-label` de un `<dl>` (se lee como el comando `del`) | «Estados en el expediente anterior» / «Registro en el expediente anterior», en el generador `scripts/html-pilot/content.mjs`; `migrate-html-pilot --write` regeneró las 7 páginas piloto que lo usaban |

Resultado: los 12 escaneos están completos (`complete` o `complete_with_caveats`, solo con referencias `reference_missing`, que no son límites de análisis). El significado de los documentos no cambia. Que el escaneo esté completo **no** significa que la skill sea segura ni está revisada: solo que el analizador pudo leer todo. Las 4 skills tienen 0 hallazgos, y los registros son del contenido nuevo.

#### Dónde se ve en la PWA

`scripts/build-knowledge-view-data.mjs` lee `skillspector-records.json` y escribe en `src/data/knowledge-view.json` el estado de cada skill. **Un registro solo se usa si su `artifact_sha256` coincide con el contenido actual de la skill**; si no, la skill vuelve a «No evaluado» con el aviso «Registro obsoleto» (`trust_stale`), y `knowledge-views.test.ts` comprueba que hoy no hay ninguno.

- **Confianza y evidencia** (`#/confianza`): por skill, veredicto en palabras («Sin hallazgos en la cobertura declarada»), escáner, versión y fecha, cobertura (ficheros revisados sobre el total), hallazgos activos, suprimidos con excepción y severidad máxima activa; cifras globales (escaneadas, con hallazgos activos, suprimidos, revisión humana hecha). El aviso superior dice que un escaneo estático no es una acreditación.
- **Skills para agentes** y la **ficha** (bloque «Conocimiento»): etiqueta «Escaneo: …» y, si las hay, «N suprimidos con excepción», más «Ejecución: no concedida». La ficha enlaza a la vista de confianza.
- **Portada**: la tarjeta «Confianza y evidencia» pasa de «0 de 12 evaluadas» a «12 de 12 con escaneo», con la salvedad de que la revisión humana y la licencia siguen sin acreditar (el aislamiento de red del escaneo consta como verificado desde entonces).

Ninguna etiqueta dice «seguro» o «SAFE» (lo comprueba un test sobre los datos y las etiquetas), el veredicto sin hallazgos siempre se lee como lo cubierto por el escaneo y los suprimidos nunca se muestran como ausentes.

#### Aislamiento de red del escaneo (2026-12-20)

`egress_verified` pasa de `null` a `true` en los 12 registros. **Qué significa y qué no:** solo que el *proceso de escaneo* de SkillSpector corrió sin salida posible a la red y sin intentar conectarse; no dice nada sobre el comportamiento de la skill, y no sustituye la revisión humana ni la de licencia. Se hizo así:

- `scripts/knowledge-skillspector-isolated-scan.mjs` (corre en la máquina del propietario, con `bubblewrap` y `strace` ya instalados; no instala nada ni usa red) lanza cada escaneo dentro de `bwrap --unshare-all --clearenv` con el sistema de ficheros mínimo: `/usr` y la instalación de SkillSpector de solo lectura, `/tmp`, `/run` y `/home` vacíos (sin los sockets del anfitrión, incluido el resolvedor DNS) y un espacio de nombres de red propio con solo `lo`.
- **Canario** en el mismo perfil: intenta resolver un nombre, abrir TCP IPv4/IPv6 externo y al loopback del anfitrión y ver los sockets unix habituales. Debe fallar todo y las interfaces deben ser solo `lo`. Un primer intento sin `/sys` no pudo listar interfaces, el veredicto quedó en «no verificado» y se corrigió el canario (lee `/proc/net/dev`): el control es estricto.
- **Traza** `strace -f -e trace=%network` del escaneo: cero conexiones y cero envíos con dirección en las 12 (solo un `socket`/`bind` a `::1` que hace Python al comprobar IPv6).
- `evaluateIsolation` (`scripts/lib/knowledge/isolation-evidence.mjs`) da `true` solo con canario cerrado, perfil declarado, traza limpia, salida 0 e informe que coincide con la evidencia; `false` si el canario pudo salir; `null` en cualquier otro caso. El importador lo aplica y resume la evidencia en `docs/knowledge/trust/isolation-skillspector-2026-12-20.json` (perfil y su huella, canario, trazas y huella de cada informe).
- **Límites:** no es una máquina virtual (se confía en el núcleo y en bubblewrap); el canario no es exhaustivo; vale solo para ese contenido, y un cambio en la skill obliga a escanear de nuevo con el mismo runner.

**Los identificadores de hallazgo eran inestables.** El `finding_id` del escáner es un uuid4 distinto en cada ejecución, así que las excepciones firmadas se habrían roto con cualquier reescaneo. El importador ahora usa un id estable `fp-…` (regla, fichero, línea y la huella `match_fingerprint` del propio escáner, que sí coincide entre ejecuciones). Los 47 hallazgos de los borradores y de las excepciones firmadas se re-identificaron sin cambiar su contenido (misma skill, regla, fichero, línea y texto; mismo `artifact_sha256`); la tabla `finding-id-map-2026-12-20.json` relaciona los ids aleatorios anteriores, que cita el triaje, con los estables. Las decisiones firmadas (`ACEPTAR`, alcance, firmante) no cambian.

#### Revisión humana y de licencia (preparada; las 12 EN_REVISION, ninguna REVISADO)

**Actualización (fijar versiones):** las guías de `cargo-mutants` (`--version 27.1.0` en sus 3 instalaciones) y de `semgrep` (`semgrep==1.186.0` en sus 2 instalaciones con pip) pasaron a fijar la versión. Eso cambió su contenido, así que su firma `EN_REVISION` **ya no se aplica** (el importador avisa) y las dos vuelven a `NO_REVISADO` hasta que el propietario firme de nuevo sobre el contenido nuevo. Las firmas anteriores se conservan en el fichero como historial. No tenían excepciones firmadas ni hallazgos, así que el escaneo sigue sin hallazgos. `brew install semgrep` no se puede fijar con ese comando y queda como está.
**Renovación (2026-12-20):** el propietario dijo «Sí, renovar» para `cargo-mutants` y `semgrep`. Se añadieron 2 entradas al fichero firmado (con `renewal_of` apuntando al sha antiguo); las firmas antiguas se conservan como historial. El importador aplica, por skill, la entrada cuyo `artifact_sha256` coincide con el contenido actual. Resultado: las 12 skills `EN_REVISION`, ninguna `REVISADO`.
**Estado actual (2026-12-20):** el propietario revisó el resumen de cada skill, una por una, y dictó «Solo en revisión» para las 12, tanto en la revisión humana como en la de licencia. Consta en `docs/knowledge/trust/reviews-skillspector-2026-12-20.json` (`FIRMADO_POR_PROPIETARIO`, `reviewed_by` el rol «propietario del repositorio», sin notas) y se refleja en los registros como `EN_REVISION`. **Ninguna está `REVISADO`**: eso exigiría sus notas, y la PWA sigue mostrando 0 de 12 en «Revisión humana hecha» y «Revisión de licencia hecha». `EN_REVISION` no acredita nada. Y como vale solo para el contenido exacto, si una skill cambia deja de aplicarse.

Es lo único que sigue abierto en las 12 skills, y solo puede hacerlo una persona. `docs/knowledge/trust/REVIEW-DOSSIER-skillspector-2026-12-20.md` reúne, por skill, los hechos para hacerla: superficie de comandos de `GUIA.md` (`sudo`, borrado, disco, red/instalación, con línea), hallazgos suprimidos y los tres avisos que merecen más atención, guardrails que declara la skill, licencia declarada (ficha y capa L1) y una lista de comprobación de revisión humana y otra de licencia, con puntos adicionales según lo que contenga cada skill. Se regenera con `node scripts/knowledge-review-dossier.mjs` (`--check` comprueba que está al día).

**La plantilla no marca nada como revisado.** `docs/knowledge/trust/review-template-skillspector-2026-12-20.json` es una plantilla sin firmar (`PLANTILLA_SIN_FIRMAR`): por skill, `manual_review` y `license_review` en `NO_REVISADO`, con `reviewed_by`, `reviewed_on` y `notes` en `null`, ligadas al `artifact_sha256` exacto. Los estados admitidos son `NO_REVISADO`, `EN_REVISION` y `REVISADO`. Los registros no se tocan hasta que el propietario firme y se aplique la plantilla en un paso aparte; una revisión vale solo para el contenido exacto y se invalida si la skill cambia. Aunque las dos revisiones estén hechas, la skill sigue siendo documentación: Atlas no ejecuta nada ni concede permiso de ejecución o distribución.

##### Cómo se aplican las revisiones firmadas

Ya está implementado el paso final. Sin `reviews-skillspector-2026-12-20.json` ningún registro cambia, y aplicar la plantilla sin firmar tal cual no altera nada (un test lo comprueba). Desde el 2026-12-20 ese fichero existe, con las 12 en `EN_REVISION`, y otro test comprueba que sigue ligado al contenido actual y que ninguna está `REVISADO`.

1. El propietario copia `review-template-skillspector-2026-12-20.json` a `reviews-skillspector-2026-12-20.json`, pone `status: "FIRMADO_POR_PROPIETARIO"` y rellena, por skill y tipo, `status` (`EN_REVISION` o `REVISADO`), `reviewed_by`, `reviewed_on` (AAAA-MM-DD) y `notes`.
2. `node scripts/knowledge-skillspector-import.mjs` (o `--reviews <fichero>`) llama a `applySignedReviews`: solo cambia `manual_review_status` y `license_review_status` del registro; el resto, incluido el veredicto del escaneo, queda igual. El nombre de quien revisa y las notas **permanecen en el fichero firmado**, porque el contrato del registro no admite más campos.
3. Reglas: `NO_REVISADO` no cambia nada; `EN_REVISION` y `REVISADO` exigen `reviewed_by` y `reviewed_on`; `REVISADO` exige además `notes` (qué se comprobó); un estado desconocido, una fecha mal formada o una entrada sin firma se **rechazan con error**.
4. **Una revisión vale solo para el contenido exacto**: si el `artifact_sha256` firmado no es el del registro (la skill cambió y se volvió a escanear), la revisión **no se aplica**, el estado queda como estaba y el importador avisa («revisiones de contenido que ya cambió, NO aplicadas»). Hay que revisar el contenido nuevo y firmar de nuevo.

La PWA ya muestra «Revisión humana hecha» y «Revisión de licencia hecha» en Confianza (hoy 0 de 12), que cambiarán solas cuando se firme y se regenere `knowledge-view.json`. Revisadas o no, las skills siguen siendo documentación: Atlas no ejecuta nada ni concede permiso de ejecución o distribución.

##### Si una skill cambia después de firmar sus excepciones

Una excepción firmada vale solo para el `artifact_sha256` exacto. Si la skill cambia (cualquier fichero, aunque sea de texto), el importador **no la aplica** y avisa («excepciones firmadas sobre contenido que ya cambió, NO aplicadas»): los hallazgos vuelven a ser activos y el veredicto pasa a «con hallazgos activos» hasta que el propietario firme de nuevo. Las firmas antiguas se conservan como historial en `exceptions-skillspector-2026-12-20.json`.

`node scripts/knowledge-exception-renewal-draft.mjs` prepara, para esos hallazgos, un borrador **sin firmar** (`exceptions-renewal-draft-skillspector-2026-12-20.json`) ligado al contenido actual y con la decisión anterior como referencia. Para renovar: rellena `reviewed_by`, `reviewed_on` y `decision` (`ACEPTAR` o `RECHAZAR`) de cada entrada, quita el bloque `previous` y añade las entradas al fichero de excepciones firmadas; después `node scripts/knowledge-skillspector-import.mjs`. Un hallazgo nuevo, que nunca tuvo excepción, no sale en el borrador: necesita su propia revisión. Editar una ficha sin mover las líneas con hallazgos conserva sus identificadores (`fp-…`), y la renovación es mecánica.

Estado actual: `mcp-inspector` estuvo en este caso al anunciar sus versiones 2.20.0 y 1.0.9, y el propietario renovó las 9 excepciones el 2026-12-20 («Aplicar renovación»): en `exceptions-skillspector-2026-12-20.json` hay ahora 82 entradas, las 47 originales y 35 renovaciones (9 de mcp-inspector, 7 de miri y 19 de dm-log-writes) sobre el contenido actual (`renewal_of` apunta al contenido anterior, que se conserva como historial y ya no se aplica). El borrador de renovación queda vacío. Las 9 decisiones son las mismas `ACEPTAR` de antes, sobre los mismos hallazgos, con el mismo texto, alcance y evidencias.

