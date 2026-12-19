---
name: atlas-catalog-curator
description: Punto de entrada de descubrimiento para OpenCode hacia la skill canónica atlas-catalog-curator de EVOL Tool Atlas; conserva fuente única, precedencia ADR, workspace único, aislamiento ATLAS_OUT_DIR, checksums atómicos y separación estricta entre lectura, modificación, PR y publicación.
---

# atlas-catalog-curator (OpenCode)

Este archivo es exclusivamente un punto de entrada para descubrimiento de OpenCode. **No duplica ni sustituye el procedimiento canónico**.

1. Resuelve desde la raíz del repositorio en el **único workspace físico autorizado (`ADR-009`)** la skill canónica: `skills/atlas-catalog-curator/SKILL.md`.
2. Aplica su precedencia normativa: autorización expresa + ADRs vigentes (`ADR-009` a `ADR-017`, con `ADR-017` formalizado en `docs/adr/ADR-017-quality-v2-refinement.md`) + `skills/atlas-catalog-curator/SKILL.md` prevalecen sobre cualquier cláusula contradictoria de `docs/atds/METODOLOGIA-ENRIQUECIMIENTO-INCREMENTAL.md` y `docs/atds/POLITICA-PUBLICACION.md`, sin modificarlas ni copiarlas al árbol público `dist/`.
   La definición única de autorizaciones independientes y de precedencia está en `docs/adr/EVOL_ADR_GOVERNANCE.md`.
3. Separa lectura local estricta (sin mutar `.git/refs/remotes/*`), `git fetch`, modificación documental, checksums atómicos por archivo temporal, `ATLAS_OUT_DIR` aislado, actualización de PR y publicación en `4173`, manteniendo prohibición absoluta de ejecutar herramientas catalogadas.

Si este punto de entrada y la skill canónica difieren, prevalece siempre la canónica.
