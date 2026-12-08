---
name: atlas-catalog-curator
description: Punto de entrada de descubrimiento para OpenCode hacia la skill canónica atlas-catalog-curator de EVOL Tool Atlas; conserva fuente única, workspace único, aislamiento ATLAS_OUT_DIR y separación estricta entre lectura, modificación, PR y publicación.
---

# atlas-catalog-curator (OpenCode)

Este archivo es exclusivamente un punto de entrada para descubrimiento de OpenCode. **No duplica ni sustituye el procedimiento canónico**.

1. Resuelve desde la raíz del repositorio en el **único workspace físico autorizado** la skill canónica: `skills/atlas-catalog-curator/SKILL.md`.
2. Consulta sus referencias normativas en raíz de repo (`docs/atds/METODOLOGIA-ENRIQUECIMIENTO-INCREMENTAL.md` y `docs/atds/ATDS-v1.md`), sin copiarlas al árbol público `dist/` ni crear worktrees adicionales.
3. Sigue las autorizaciones por fase (§1 y §6): solo lectura en pasos 1–2; cualquier modificación, `ATLAS_OUT_DIR` aislado, actualización de PR o publicación en `4173` requiere permiso expreso independiente, prohibiendo ejecutar herramientas catalogadas y exigir aprobación humana para fusionar.

Si este punto de entrada y la skill canónica difieren, prevalece siempre la canónica.
