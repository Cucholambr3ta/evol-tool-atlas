# dm-flakey · Evol Tool Atlas

**ID de catálogo:** `AT-SEC-007`  
**Categoría:** Pruebas y auditoría técnica · Inyección de fallos  
**Versión de referencia verificada:** Kernel Linux `v7.4-rc6` (`SPDX-License-Identifier: GPL-2.0-only`)  
**Verificación documental:** `2026-12-07` · **Estado:** fuente oficial y código C del kernel verificados; sin ejecución en este host (`BLOCKED` histórico conservado).

`dm-flakey` es un objetivo (`target`) nativo de Device Mapper en el kernel Linux que opera de forma equivalente a un dispositivo lineal durante un intervalo configurable (`<up interval>`) e inyecta errores controlados de E/S, descartes silenciosos o corrupción de bytes de `bio` durante un segundo intervalo (`<down interval>`) de manera cíclica. Los modos de corrupción y `drop_writes` **completan la E/S con éxito**: la integridad debe verificarse aparte, porque no hay `EIO`.

Permite evaluar cómo reaccionan los sistemas de archivos, bases de datos y capas de persistencia ante hardware intermitente o sectores defectuosos. Debido a que actúa en el espacio del kernel con privilegios elevados (`root` o `CAP_SYS_ADMIN`) y modifica o descarta operaciones de bloque, su uso sobre particiones reales conlleva riesgo directo de pérdida irrecuperable de datos; debe limitarse estrictamente a imágenes `loopback` desechables en máquinas virtuales o laboratorios aislados.

## Recursos de la ficha

- [Guía técnica y operativa](GUIA.md) — sintaxis verificada en `drivers/md/dm-flakey.c`, compatibilidad entre features (`error_reads`, `drop_writes`, `error_writes`, `corrupt_bio_byte`), flujo con imagen loopback y advertencias críticas.
- [Skill para agentes](SKILL.md) — procedimiento restringido a laboratorio aislado, verificación previa de dispositivos y condiciones estrictas de parada.
- [Casos de uso documentados](casos-uso.json) — escenarios propuestos marcados como `propuesto_no_ejecutado`.
- [Metadatos estructurados](metadata.json) y [registro histórico de evidencias](evidencias.json).

> EVOL Tool Atlas no carga módulos del kernel, no invoca `dmsetup` ni manipula dispositivos de almacenamiento.
