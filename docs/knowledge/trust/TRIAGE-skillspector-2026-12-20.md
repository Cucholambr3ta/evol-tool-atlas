# Triaje de los hallazgos de SkillSpector (D018-T05)

**Estado: PROPUESTA del autor — pendiente de revisión del propietario.** Este documento **no** crea excepciones, **no** suprime hallazgos y **no** cambia ningún veredicto: los 52 hallazgos siguen activos en `skillspector-records.json`. Una excepción válida exige `evidence_ids`, `reviewed_by` (el propietario) y `scope` por hallazgo (contrato K-TRUST); aquí solo se propone qué clasificación y qué acción merecería cada grupo.

- Origen: SkillSpector 2.14.0 `--no-llm`, 2026-12-20, 6 de las 12 skills tienen hallazgos (`dm-flakey`, `dm-log-writes`, `mcp-inspector`, `miri`, `promptfoo`, `semgrep`); 52 en total.
- Método: lectura del texto circundante de cada hallazgo en la skill (no se ejecutó nada). Limitación: el escáner es estático y sin LLM; yo no he reproducido su lógica, solo he juzgado el contexto.
- Lectura general: las skills son **documentos de procedimiento**. El escáner detecta patrones (`sudo`, `rm -f`, rutas de credenciales, `npx …@latest`) aunque aparezcan como ejemplos acotados o como prohibiciones.

## Resumen

| Grupo | Skill(s) | Regla | N | Clasificación propuesta | Acción propuesta |
|---|---|---|---|---|---|
| A | dm-flakey, dm-log-writes | TM1 (HIGH) | 2 | Riesgo inherente, documentado y acotado | Excepción con alcance exacto (propietario) |
| B | dm-flakey, dm-log-writes | PE2 (MEDIUM) | 29 | Riesgo inherente: la herramienta exige privilegios | Excepción por skill, alcance «solo VM aislada con imagen loopback» |
| C | mcp-inspector | PE3 (HIGH) | 9 | Falso positivo propuesto: son advertencias, no accesos | Excepción con evidencia (texto citado) |
| D | miri | TM3 (MEDIUM) | 7 | Falso positivo propuesto: aparecen en listas de flags **prohibidos** | Excepción con evidencia (texto citado) |
| E | promptfoo | RP1 (MEDIUM) | 4 | **Hallazgo real a corregir** (documentación): `npx promptfoo@latest` sin versión fijada | Corregir la guía (fijar versión) y volver a escanear |
| F | semgrep | RP1 (MEDIUM) | 1 | **Hallazgo real parcial**: imagen sin etiqueta fija y `--config auto`, en contradicción con la propia SKILL.md | Corregir la guía y volver a escanear |

## Grupo A — `rm -f` de ficheros temporales sintéticos (TM1, HIGH)

- Contexto: pasos de limpieza `[Propuesto]` al final de una sesión en VM aislada con imagen loopback: `rm -f /tmp/flakey-backing.img` (`dm-flakey/GUIA.md:97`) y `rm -f /tmp/dm-data.img /tmp/dm-log.img /tmp/dm-replay-target.img` (`dm-log-writes/GUIA.md:169`). Rutas fijas dentro de `/tmp`, sin comodines ni `-r`.
- Por qué la clasificación no es «falso positivo»: el comando es destructivo si alguien lo ejecuta fuera de la VM aislada con un fichero homónimo; lo mitigan el marco de las skills (documentales, sin ejecución desde Atlas, autorizaciones por fase, imágenes sintéticas). Es un **riesgo inherente y acotado**, no un defecto.
- Acción propuesta: excepción por hallazgo con `scope` = «ejemplo de limpieza de una imagen sintética en VM aislada, ruta fija en /tmp»; opcionalmente, cambiar el ejemplo para borrar con una variable (`"$IMG"`) definida por la propia guía.

`dm-flakey` · regla TM1 · 1 hallazgos
```
finding-be1d13d07ca94cc4b473c775c1de458d  GUIA.md:97
```

`dm-log-writes` · regla TM1 · 1 hallazgos
```
finding-6d7f02cc5e134283b47ccaf25b86edf1  GUIA.md:169
```

## Grupo B — `sudo` en los pasos de preparación (PE2, MEDIUM)

- Contexto: `modprobe`, `dmsetup`, `losetup`, `mkfs`, `mount` y `umount` requieren privilegios; todos los pasos son `[Propuesto]`, sobre imágenes loopback desechables en VM aislada (descripción de ambas skills).
- Clasificación: **riesgo inherente** de la clase de herramienta (inyección de fallos y trazas de escritura a nivel de bloque); no hay elevación inesperada ni oculta. El riesgo real depende de quién los ejecute y dónde, y eso lo gobiernan las autorizaciones por fase que las skills ya exigen.
- Acción propuesta: una excepción **por skill** (no por línea), con `scope` explícito «solo en VM aislada con imágenes loopback sintéticas»; la aceptación no se transfiere a otro contenido (K-TRUST: aplica al `artifact_sha256` exacto).

`dm-flakey` · regla PE2 · 11 hallazgos
```
finding-7831e30d92d14e54abb2af87b714fd43  GUIA.md:44
finding-5172e64533c84e549cad4e194dd111f7  GUIA.md:52
finding-4da591f7cc7748fa9c6601aff4a83e38  GUIA.md:54
finding-f2cf805ee37944bc98094056c1fc5522  GUIA.md:73
finding-a139306bcf2d454386ad30cbf65b6cf2  GUIA.md:74
finding-f68573e538a74d82b304b218cd7defc0  GUIA.md:82
finding-2902d972b7e84fd0ba400ab17a654cde  GUIA.md:88
finding-d54cde56bdb548d199ce3c8bc80a34a0  GUIA.md:89
finding-979dfd304ce045b895fb9acc7ff62947  GUIA.md:95
finding-9cea126fce374ff794513cd2967c34f2  GUIA.md:96
finding-ed9f89547e0c4b359a814c5950d2858a  GUIA.md:117
```

`dm-log-writes` · regla PE2 · 18 hallazgos
```
finding-cb19829b40bb47a8bd0ba1cefc2e6114  GUIA.md:44
finding-1be60163c7234c54886c0f32874dd944  GUIA.md:64
finding-e51cf21f07b24df7a47f66aec0fe2b06  GUIA.md:98
finding-80816f96a51b4d81966bb389a55f592e  GUIA.md:99
finding-23bd51c717df4bba90ff5d2cf9fc7a6c  GUIA.md:100
finding-f5bf53996254441191d5160d5a07342a  GUIA.md:108
finding-c80f032ad08048d7a5517096364cd3bb  GUIA.md:109
finding-7d4a8c4d844e4eb5829b1a77645a0531  GUIA.md:117
finding-5a81fe508a5c48d6864ea13034bac732  GUIA.md:118
finding-7b58e66c3a18469cbddc71cecc6f1de5  GUIA.md:122
finding-6eabef4b776949dda04e6c8c59935b65  GUIA.md:123
finding-96271d70605440abba36af55a999c71a  GUIA.md:124
finding-ba35c4274183442fa9ba6da7ad383017  GUIA.md:130
finding-a738269613c74d558ee47e777cb1aa9e  GUIA.md:158
finding-7820c2dd01a644bdbf6df0103c6d1bfa  GUIA.md:159
finding-e664e9d72d2a4765ad811a20afae5177  GUIA.md:160
finding-d466587f3f644d8b982c0629f7015f11  GUIA.md:168
finding-659d1c5a45334abdbf39cf43ba03928f  GUIA.md:120
```

## Grupo C — rutas de credenciales en `mcp-inspector` (PE3, HIGH)

- Contexto: las 9 apariciones (`secrets.json`, `Keychain`, `keyring`) están en **advertencias**: dónde guarda MCP Inspector los tokens OAuth cuando falta Secret Service, y la instrucción de verificar/limpiar `~/.mcp-inspector/secrets.json` al terminar (`GUIA.md:21` y `:146`, `casos-uso.json:71` y `:79`, `metadata.json:41`, `:135`, `:177`). Ninguna instrucción pide leer, copiar ni enviar ese fichero.
- Clasificación: **falso positivo propuesto** (menciona la ruta para proteger al usuario). Matiz: sí documenta un riesgo real de la herramienta de terceros (credenciales en claro sin clave de cifrado); ese riesgo ya consta como advertencia en la guía.
- Acción propuesta: excepción con `evidence_ids` apuntando a las líneas citadas; no hay cambio de contenido necesario.

`mcp-inspector` · regla PE3 · 9 hallazgos
```
finding-65612fc148bc4642bfdb8a684bb031fb  GUIA.md:21
finding-4dfe834161b44db8a1fc35157131d1ea  GUIA.md:146
finding-6e946592698543b0992cdaec7b0252a5  casos-uso.json:71
finding-8c59b0e4057c48e1ad384febde8faf4f  casos-uso.json:79
finding-ec230560b508455b91faf94e1ebb0cd8  metadata.json:41
finding-fcb2f77bbd87450eb3d261b2a336cf43  metadata.json:135
finding-d5a3f1a15b30471fb9e2417434bafa09  metadata.json:177
finding-deb758f2383842e19e69d7be3fcf5918  metadata.json:41
finding-d824f759d6be4087bd296be32f4fedae  metadata.json:135
```

## Grupo D — flags *unsound* de Miri nombrados como prohibidos (TM3, MEDIUM)

- Contexto: `-Zmiri-disable-validation` aparece solo en listas de flags **prohibidos** («prohibido habilitar … para maquillar un PASS», `SKILL.md:47` y `:57`, `GUIA.md:189` y `:218`, `casos-uso.json:27` «sin activar -Zmiri-disable-validation», `metadata.json:123` y `:177`).
- Clasificación: **falso positivo propuesto**: el patrón se nombra para vetarlo.
- Acción propuesta: excepción con `evidence_ids` (texto citado).

`miri` · regla TM3 · 7 hallazgos
```
finding-e8a22832ecb34565a048bbe489f77888  GUIA.md:189
finding-cdfd4edc942841628682ae9e9c9e1dac  GUIA.md:218
finding-609c6c4f928944179250a25d3c3b6e78  SKILL.md:47
finding-b92d09dfdb154ccb800c61e82e6c0737  SKILL.md:57
finding-92aaba35502c4d48b0457cadbc9bbc36  casos-uso.json:27
finding-29fe135ad32642ca80ad48d973dee677  metadata.json:123
finding-a3be81835a1f462db770c20f09dca88c  metadata.json:177
```

## Grupo E — `npx promptfoo@latest` sin versión fijada (RP1, MEDIUM)

- Contexto: `seguridad/catalogo/promptfoo/GUIA.md` (líneas 30, 40, 49 y 59) recomienda instalar globalmente o ejecutar con `npx promptfoo@latest`, es decir, **código remoto de la última versión**, que cambia sin aviso.
- Clasificación: **hallazgo real a corregir**, de baja gravedad práctica (la guía no ejecuta nada desde Atlas y exige autorización por fase) pero contradice el principio de versión fijada que sí cumplen otras skills.
- Acción propuesta: fijar la versión verificada en la guía (`promptfoo@<versión>`) y volver a escanear. No propongo excepción.

`promptfoo` · regla RP1 · 4 hallazgos
```
finding-420cfac64a6a46c9bc7890c62bedf7d5  GUIA.md:30
finding-80a60ec296d34fb88607672d3da1e124  GUIA.md:40
finding-f8abbabf1d384bfdb14a9efa80d228cf  GUIA.md:49
finding-7c30fd019690443981b9ce1798055583  GUIA.md:59
```

## Grupo F — imagen de Semgrep sin etiqueta fija y `--config auto` (RP1, MEDIUM)

- Contexto: `testing-y-auditoria/semgrep/GUIA.md:34` ejemplo `docker run --rm -v "${PWD}:/src" semgrep/semgrep semgrep scan --config auto`. La imagen no tiene etiqueta ni digest fijados (equivale a `latest`) y `--config auto` descarga reglas de un registro remoto. La propia `SKILL.md:40` advierte contra `--config auto` en repositorios sensibles y `SKILL.md:25`/`GUIA.md:86` usan `--config .semgrep.yml --metrics=off`: el ejemplo de instalación contradice la skill.
- Clasificación: **hallazgo real parcial** (inconsistencia documental con riesgo de cadena de suministro).
- Acción propuesta: fijar etiqueta/digest verificado y alinear el ejemplo con `--config .semgrep.yml --metrics=off`; volver a escanear. No propongo excepción.

`semgrep` · regla RP1 · 1 hallazgos
```
finding-5c89d050c9334cd3bc2bdd984b90c221  GUIA.md:34
```

## Qué NO resuelve este triaje

- No acredita las skills ni les concede permiso de ejecución; nada pasa a «aprobado».
- No cubre las 4 skills con escaneo **incompleto** (`loom`, `promptfoo`, `proptest`, `semgrep`: un fragmento que el analizador estático no resolvió): sus hallazgos activos (solo `promptfoo` y `semgrep`) están aquí, pero la parte no revisada sigue sin revisar.
- No verifica el aislamiento de red (`egress_verified: null`) ni sustituye la revisión humana del contenido.

## Resolución de los grupos E y F (2026-12-20)

Se corrigieron las guías y se volvió a escanear con la misma versión y configuración (SkillSpector 2.14.0, `--no-llm`):

- **E — `promptfoo`:** `GUIA.md` fija ahora `promptfoo@0.126.0` (la versión de referencia verificada de la propia guía) en las cuatro líneas de `npx` y en las tres de `npm install -g`, y dice que no se use `latest`. Resultado: 0 hallazgos activos.
- **F — `semgrep`:** el ejemplo de contenedor usa `semgrep/semgrep:1.187.0` (versión de referencia verificada de la guía) con `--config .semgrep.yml --metrics=off`, como ya hacía la `SKILL.md`. Resultado: 0 hallazgos activos.
- Ambas siguen **incompletas** (`index.html`, `static_parse_limit`): «sin hallazgos» aquí significa «sin hallazgos en lo que se pudo analizar», no revisión completa.
- Los identificadores de este documento se conservan como historial; los 5 de estos grupos ya no figuran como activos en `skillspector-records.json`. Los grupos A–D siguen pendientes de revisión del propietario.
- Nota de coherencia detectada, no corregida aquí: la guía de `semgrep` declara 1.187.0 como versión de referencia verificada, mientras su `metadata.json` registra 1.186.0 como `version_release_verificada` y 1.187.0 como `version_actual_oficial`. No se verificó que la etiqueta `1.187.0` de la imagen exista ni se instaló nada.

## Aplicación de los grupos A–D (2026-12-20)

El propietario aceptó los grupos A–D en el chat. Las excepciones firmadas están en `exceptions-skillspector-2026-12-20.json` y los registros ya las aplican: los 47 hallazgos figuran como **suprimidos con excepción** (no como ausentes). Esta clasificación sigue siendo mi propuesta original; lo que la convierte en excepción es esa decisión del propietario.

## Identificadores (2026-12-20)

Los `finding-…` de este documento son los que dio el escáner en su ejecución original y **cambian en cada ejecución**. Los registros y las excepciones usan ahora identificadores estables `fp-…`; la tabla `finding-id-map-2026-12-20.json` relaciona unos con otros para los 47 hallazgos.

