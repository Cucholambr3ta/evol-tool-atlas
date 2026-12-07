---
name: atlas-dm-flakey
description: Procedimiento documental específico y de alta criticidad para planificar y revisar pruebas de inyección de fallos de E/S con dm-flakey (AT-SEC-007, Linux 7.4.0-rc6) únicamente sobre imágenes loopback desechables en VM aislada.
---

# dm-flakey — skill documental de inyección de fallos device-mapper (AT-SEC-007)

## Cuándo usar

- Cuando un agente o ingeniero de sistemas necesite diseñar, auditar o documentar pruebas controladas de tolerancia a fallos de E/S o corrupción de bloques (`error_reads`, `drop_writes`, `error_writes`, `corrupt_bio_byte`, `random_*_corrupt`) sobre Linux.
- Cuando se requiera validar la sintaxis de tabla de Device Mapper y el aislamiento mediante imágenes `loopback` desechables en una máquina virtual dedicada.
- **Cuándo NO utilizarla:** absolutamente prohibido sobre discos físicos reales, volúmenes montados del sistema anfitrión, sistemas macOS/Windows, entornos productivos o máquinas donde el ejecutor no posea autorización explícita sobre kernel y almacenamiento.

## Entradas mínimas

- Identificación escrita del entorno virtual o laboratorio Linux aislado (nunca el host principal), versión objetivo del kernel (`uname -r`) y confirmación de disponibilidad de `CONFIG_DM_FLAKEY` y `dmsetup`.
- Confirmación de imagen temporal sintética creada con `truncate`/`losetup` (ruta verificada `/dev/loop*`) libre de datos reales, junto con intervalos `<up>` y `<down>` y features elegidas.
- Script o protocolo de limpieza con `trap` que garantice desmontaje y retirada del mapper aun en caso de interrupción.

## Procedimiento

1. Confirmar autorización escrita y verificar de forma explícita que la sesión se ejecuta dentro de una VM o laboratorio Linux desechable; bloquear de inmediato ante cualquier referencia a particiones del anfitrión (`/dev/sd*`, `/dev/nvme*` reales).
2. Verificar presencia del módulo del kernel y utilidades mediante consulta de solo lectura (`uname -r`, `modinfo dm-flakey`) y confirmar identidad de la imagen loopback con `lsblk` y `findmnt` antes de crear ningún mapeo.
3. Revisar sintaxis de la tabla `<dev path> <offset> <up> <down> [<num_features> [<args>]]` verificando que el contador `<num_features>` incluya argumentos hijos (por ejemplo `5 corrupt_bio_byte 32 r 1 0`) y que no se combinen `drop_writes` con `error_writes` ni con `corrupt_bio_byte ... w`.
4. Definir y revisar la ejecución acotada sobre `/dev/mapper/<nombre>` acompañado obligatoriamente de registros `dmsetup status`, `dmsetup table` y captura de errores del kernel durante la ventana inestable.
5. Garantizar secuencia incondicional de desmontaje y liberación al término de la prueba (`umount`, `dmsetup remove`, `losetup -d`, borrado de la imagen temporal) sin dejar dispositivos mapeados huérfanos.
6. Documentar tabla literal, versión de kernel, logs y verificación de limpieza en un registro externo con hash SHA-256 o mantener estado `BLOCKED` si solo se completó diseño documental.

## Salidas esperadas

- Plan técnico o informe trazable de prueba conteniendo tabla Device Mapper exacta, versión del kernel, registros de error observados durante `<down interval>` y prueba de retirada íntegra de `/dev/mapper/` y `loop`.
- **Interpretación de resultados:** los errores `EIO` o rechazos de suma de verificación producidos durante `<down interval>` permiten comprobar si el sistema de archivos se protege de forma segura; ausencia de fallo ante `drop_writes`/`corrupt_bio_byte` revela vulnerabilidad ante fallos silenciosos de almacenamiento.

## Errores y limitaciones conocidas

- El parámetro `<num_features>` cuenta tokens en `parse_features` (`drivers/md/dm-flakey.c`): un conteo erróneo o combinar `drop_writes` con `error_writes` provoca rechazo del kernel con `-EINVAL`.
- `dmsetup remove` falla si un proceso o punto de montaje mantiene abierto el dispositivo virtual; forzar retiradas sin desmontar puede bloquear E/S del núcleo.
- Exclusivo del kernel Linux; no emula latencia física real salvo al apilarse explícitamente con `dm-delay`.

## Guardrails obligatorios

- **Esta skill es exclusivamente documental y NO autoriza ejecutar `modprobe`, `dmsetup` ni comandos con `sudo`/`root` desde EVOL Tool Atlas ni su PWA.**
- **Prohibición absoluta de almacenamiento real:** prohibido proponer o emitir comandos que apunten a discos físicos, volúmenes LVM productivos o particiones del sistema anfitrión; exigir siempre imagen temporal sintética asociada por `losetup`.
- **Restricción estricta de privilegios elevados:** nunca solicitar ejecución como `root` o `CAP_SYS_ADMIN` sin aprobación explícita del propietario dentro de VM aislada y sin protocolo `trap` de limpieza previa.
- **Condiciones de parada (`BLOCKED`):** detener inmediatamente si el sistema destino no es Linux aislado, falta `CONFIG_DM_FLAKEY`, el dispositivo propuesto pertenece al anfitrión o contiene datos reales, o falta mecanismo verificado de limpieza automática.

## Evidencia y trazabilidad

- Mantener los escenarios propuestos como `estado: "propuesto_no_ejecutado"` y conservar sin alteración `EV-AT-SEC-007-BLOCKED-01` en `evidencias.json`.
- Si una ejecución real ocurre externamente en laboratorio aislado, documentarla con esquema `evol-tool-atlas/evidencias/1` registrando kernel, tabla exacta, comandos completos de limpieza y hash SHA-256 de registros redactados.

## Referencias

- [Documentación oficial del kernel Linux (`dm-flakey.html`)](https://docs.kernel.org/admin-guide/device-mapper/dm-flakey.html)
- [Código fuente oficial (`drivers/md/dm-flakey.c` en kernel.org)](https://git.kernel.org/pub/scm/linux/kernel/git/torvalds/linux.git/tree/drivers/md/dm-flakey.c)
- [Fuente verificada `dm-flakey.c` (`torvalds/linux`)](https://raw.githubusercontent.com/torvalds/linux/master/drivers/md/dm-flakey.c)
- [Documentación oficial Device Mapper](https://docs.kernel.org/admin-guide/device-mapper/index.html)
