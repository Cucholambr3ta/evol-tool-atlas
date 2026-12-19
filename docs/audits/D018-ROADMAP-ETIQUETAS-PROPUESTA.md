# Propuesta — etiquetas de etapas del roadmap D017 y actualización de línea base

Estado: **PROPUESTA no autorizada** · 2026-12-19 · documento externo, no modifica el repositorio ni los ADR.

## 0. Corrección de un hallazgo previo

Afirmé que D017 reserva «D018» para Knowledge Foundation y que ese número quedó obsoleto porque «D018» se usó en la regularización de ADR. **Es inexacto.** D017.1 (posterior a D017) ya adoptó D018 como el plan de Knowledge Foundation (T01..T12, gates G0..G9) y D019 como el piloto. Por tanto la numeración de etapas de D017 sigue vigente en D017.1.

La colisión real es de **etiquetas**:

| Etiqueta | En D017.1 | En la regularización ADR |
| --- | --- | --- |
| D018 | Etapa Knowledge Foundation | Se usó «D018-G0-A/B» como nombre de entrega |
| G0 | Gate de D018-T01 (esquema L1 + validador) | «G0» como gate de la regularización de ADR-009..016 |

## 1. Propuesta de etiquetas (no vinculante)

1. Conservar sin cambios D018 (Knowledge Foundation), D019 (piloto) y D020/P3-A/P3-B/Tanda 3 como en D017/D017.1.
2. Documentar que «D018-G0-A/B» fue la **regularización previa de ADR** (cierre del hallazgo DM-01 en su parte documental) y **no equivale** al gate G0 (T01) de D017.1.
3. Para futuras referencias, usar «D018-ADR-REG» o «regularización ADR (D018-G0-A/B)»; el gate G0 de D017.1 se cita siempre como «D018-T01/G0».
4. No renombrar entregas ya integradas: los ADR citan «D018-G0-B» como procedencia histórica; cambiarlo sería reescribir evidencia.
5. Ningún elemento del roadmap queda autorizado: T01, T02, T03, T07, ADR-018 y D019 siguen sin autorización.

## 2. Actualización de línea base (D017 → hoy)

| Campo D017 | Valor en D017 | Valor verificado el 2026-12-19 |
| --- | --- | --- |
| mergedMainFullSha | null (prefijo 6ad07bf4) | 6ad07bf4bc102a80593f7ddd260f6a8312d5c9aa (merge del PR #15) |
| main actual | — | dde76802cba0c8ed5c7704886550358150344e95 (PR #17) |
| PR #15 | MERGED_REPORTED | integrado (verificado en Git) |
| ADR-009 a ADR-016 | «descritos como propuestas» / sin documento | integrados en `main` (PR #16, PR #17), formalizados 2026-12-11, integrados 2026-12-19 |
| ADR-017 | identificador provisional editorial | Quality V2.1, intacto, SHA-256 8c5daf87555bf28fa8027345bcb347c7573c52cae02b716c463585a8f725a4b5 |
| Gobernanza | no existía | `docs/adr/EVOL_ADR_GOVERNANCE.md` |
| Resto (D016: 8934 ficheros, 2137 herramientas, 109 checks, tests) | comunicado por el agente | **No reverificado**: se conserva como comunicado |

## 3. Erratas de contexto en las investigaciones (no se modifican los originales)

| Referencia en RES/D017 | Estado actual |
| --- | --- |
| «ADR-016 y VAL-01 siguen siendo propuestas» (RES-003..009, 015) | ADR-016 aprobado en D011 y formalizado como procedimiento (RAT-13); VAL-01 como software NO está implementado |
| «ADR-017» provisional (editorial Diátaxis, RES-007) | ADR-017 es Quality V2.1 (D014) |
| «ADR-009 a ADR-015: contexto previo» | Integrados como ADR regularizados; ADR-012 es transitoria cumplida y agotada |
| D017 §contradicciones: «ADR-016 y ADR-017 descritos como propuestas» | Resuelta |

## 4. Brechas detectadas que NO se resuelven aquí

Requieren decisión expresa, versionada y trazable del propietario para tocar ADR:
- Build de publicación sin consulta a internet; investigación y publicación como operaciones distintas (ADR-010 no lo fija).
- Independencia de métricas GQS/SQS/CQS/BQS (ADR-013 solo dice «propuestas, no certificación»); puede estar cubierta por ADR-017/Quality V2.1 (no contrastado).

## 5. Identidad de la carpeta `investigacion de mejoras/` (SHA-256)

Carpeta sin seguimiento Git; huellas del momento de este análisis. El generador D017 coincide con el de `D017-research-fusion/`.

```
094ade9255c9446043c8350e023ec135d32f8ee02061c4a542fd50f753fefbf5  EVOL_D017_RESEARCH_FUSION_GENERATOR.mjs
23105c692a73a43861c63f818f503844816433819c0cdb54b49a3dd6dbff2a2c  EVOL_RES_001_GITHUB_API.mjs
ee6def8fa98f9ba830d911a052d9050692f5853670eaaf5abbc19be3e322d3e5  EVOL_RES_002_KALI_TOOLS.mjs
f242043825981a2df66ba88729c33a8adbfba73a2b5d670c9b4cce276eefc4f3  EVOL_RES_003_BLACKARCH.mjs
3df4ca98d965f91207aa3d8cf44fbf655156e8087b71074d5a1e44488eb18a08  EVOL_RES_004_PARROT_TOOLS.mjs
41c50441d7ace5238935262fb6616c2386148d1ab707ffa9b9921133e27fdcaf  EVOL_RES_005_RAWSEC.mjs
b9ff15e7c74cf1440f95b7c00c652a54f3745d20ae00507d9d589295d5a79496  EVOL_RES_006_SECURITY_TOOLKIT.mjs
73dfe6880313b2cbbb9d751921c2e7b0ac8e14f85f7a925374f0faf8630b3d30  EVOL_RES_007_DIATAXIS.mjs
805fa0269d8d32be9acee878bc17056137e7b918cc5756af04466790886677c3  EVOL_RES_008_AGENT_SKILLS.mjs
1a9962668209ae8a0c021713ebd9e30ac21468334fb84744a67e78dfef3cc078  EVOL_RES_009_SKILLS_SH.mjs
597f4f6148300404ebc7b6e4b5ed4a7e87410b9a0092b771ae17d2c7e8a6f21c  EVOL_RES_010_HUGGINGFACE_SKILLS.mjs
fc6a06081f176ea8550c0701cd1c8729ba072afc564907ff3035a0996900a5d0  EVOL_RES_011_OPENSSF_SCORECARD.mjs
0aa5494c7580120c90a1068680d660c375d49f783705d11b545b34cd18bd6d94  EVOL_RES_012_NVIDIA_SKILLSPECTOR.mjs
46992cd438063a4fe1b9958ff86e447697eef25e38f4a063f7e384c8d8dae7c5  EVOL_RES_013_OSV.mjs
452d384ec45125064dca7b7323c2e5db2d0c338848aeb1dae1c35cd02d7ffcfe  EVOL_RES_014_MITRE_ATTACK.mjs
0cc25a52ecc2acaf17a05ec22a46a0bb240eba0ae4ae3cf832f61497ae916c28  EVOL_RES_015_OWASP_WSTG.mjs
1e34fd48a51c47780b395385c492a047beeae9ebbbca986b0526d77296a51747  EVOL_RES_016_DEVDOCS.mjs
```

## 6. Decisiones que corresponden al propietario

1. Aceptar o ajustar las etiquetas de la sección 1.
2. Si registrar esta propuesta en el repositorio (requiere autorización de modificación y rama propias).
3. Si abrir una decisión formal sobre las brechas de la sección 4.
