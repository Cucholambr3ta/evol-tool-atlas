# dm-log-writes · Evol Tool Atlas

**ID de catálogo:** `AT-SEC-008`  
**Categoría:** Pruebas y auditoría técnica · Consistencia de almacenamiento  
**Versión de referencia verificada:** Kernel Linux `v7.4-rc6` (`drivers/md/dm-log-writes.c`, `GPL-2.0-only`) + utilidad auxiliar `replay-log` (`josefbacik/log-writes`, commit `7b70d8a6`, `2024-07-09`)  
**Verificación documental:** `2026-12-07` · **Estado:** fuente y código C verificados; sin ejecución en este host (`BLOCKED` histórico conservado).

`dm-log-writes` combina dos piezas claramente diferenciadas:

1. **Objetivo de kernel Device Mapper (`drivers/md/dm-log-writes.c`, `GPL-2.0-only`):** intercepta la E/S destinada a un dispositivo de datos (`<dev_path>`) y registra las escrituras y descartes en un segundo dispositivo de log (`<log_dev_path>`) siguiendo el orden real de finalización respecto a `REQ_PREFLUSH` y `REQ_FUA`, permitiendo insertar marcas nombradas (`dmsetup message ... 0 mark <etiqueta>`).
2. **Herramienta userspace externa `replay-log` (`josefbacik/log-writes`):** programa en C que lee el dispositivo de log y lo reproduce paso a paso sobre una copia del dispositivo de datos hasta marcas o flushes concretos (`--replay`, `--end-mark`, `--next-flush`, `--fsck`, `--check`) para descubrir fallos de consistencia ante cortes de energía.

No incluye archivo `LICENSE` explícito en `josefbacik/log-writes` y realiza escritura destructiva de bloques crudos; por ello su evaluación debe restringirse a máquinas virtuales o laboratorios aislados utilizando dos imágenes `loopback` sintéticas desechables.

## Recursos de la ficha

- [Guía técnica y operativa](GUIA.md) — diferenciación kernel vs userspace, constructor `log-writes`, ordenación `REQ_PREFLUSH`/`REQ_FUA`, flags reales de `replay-log.c` y protocolo seguro sobre imágenes `loopback`.
- [Skill para agentes](SKILL.md) — procedimiento acotado con guardrails de bloques crudos, privacidad del log y criterios de parada.
- [Casos de uso documentados](casos-uso.json) — escenarios propuestos marcados como `propuesto_no_ejecutado`.
- [Metadatos estructurados](metadata.json) y [registro histórico de evidencias](evidencias.json).

> EVOL Tool Atlas no carga módulos del kernel, no compila `replay-log` ni manipula dispositivos de bloques.
