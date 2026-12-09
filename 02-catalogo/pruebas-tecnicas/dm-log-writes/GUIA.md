# dm-log-writes · Guía técnica de uso seguro

**ID de catálogo:** AT-SEC-008 · **Categoría Atlas:** Pruebas y auditoría técnica · Consistencia de almacenamiento · **Tipo:** Objetivo de device-mapper del kernel + herramienta userspace  
**Versión de referencia verificada:** Kernel Linux `v7.4-rc6` (`dm-log-writes`, `GPL-2.0-only`) + `replay-log` (`josefbacik/log-writes`, commit `7b70d8a6863c5de30933d42a7672d35d01d2dc6c`, `2024-07-09`)  
**Fecha de verificación documental:** 2026-12-07  
**Estado en este Atlas:** documentado hasta ATDS L3; no instalado ni ejecutado por EVOL Tool Atlas.  
**Convención:** `[Upstream]` documentación oficial del kernel Linux · `[Upstream-código]` `drivers/md/dm-log-writes.c` y `replay-log.c` · `[Propuesto]` flujo aislado con imágenes loopback desechables no ejecutado. Los bloques `[Propuesto]` son material `[Sintético]`: ilustrativos y nunca ejecutados desde el Atlas.

> Aviso metodológico y advertencia crítica: EVOL Tool Atlas no carga targets del kernel, no compila `replay-log` ni crea mapeos de bloques. Tanto `dmsetup create` como `replay-log --replay` escriben sectores crudos destructivamente y exigen privilegios elevados; usar únicamente imágenes `loopback` sintéticas dentro de un entorno virtual aislado.

## Introducción

`dm-log-writes` permite auditar si un sistema de archivos o motor de almacenamiento preserva su integridad tras cortes súbitos de energía (`crash consistency`). A diferencia de herramientas de inyección de errores en caliente como `dm-flakey`, `dm-log-writes` funciona en dos etapas separadas: captura de escrituras reales en orden de persistencia desde el kernel Linux (`dm-log-writes`), seguida de una reproducción controlada en espacio de usuario (`replay-log`). `[Upstream]`

Con respecto a la ordenación de disco, las escrituras `WRITE` normales no se anotan en el log al instante en que regresan de caché sino al completarse la siguiente solicitud `REQ_PREFLUSH`, reproduciendo el peor escenario ante pérdida de caché volátil; las solicitudes `REQ_FUA` se registran directamente tras finalizar y `REQ_OP_DISCARD` respeta orden relativo frente a `WRITE` y `FLUSH`. `[Upstream]`

Conviene distinguir estrictamente los componentes: el target `dm-log-writes` reside en el kernel Linux bajo `GPL-2.0-only`, mientras que la utilidad userspace `replay-log` procede del repositorio independiente `josefbacik/log-writes` (último commit `7b70d8a6`, `2024-07-09`), cuyo código C no incluye archivo `README` ni `LICENSE` ni cabecera SPDX explícita en el árbol consultado el `2026-12-07`. `[Upstream-código]`

## Requisitos

- Sistema Linux con opción de kernel `CONFIG_DM_LOG_WRITES` disponible y utilidad `dmsetup` (`lvm2`). `[Upstream]`
- Privilegios `root` o `CAP_SYS_ADMIN` estrictamente acotados a una máquina virtual aislada o entorno desechable autorizado. `[Propuesto]`
- Dos dispositivos o imágenes `loopback` sintéticas dedicadas: una de datos (`<dev_path>`) y otra de registro (`<log_dev_path>`) con capacidad suficiente para almacenar las cabeceras `log_write_entry` y el volumen entero de datos escritos. `[Upstream]`
- **Autorizaciones independientes por fase:** (a) captura sobre la imagen loopback; (b) reproducción destructiva sobre la copia; (c) `fsck` correctivo (`-fy`) sobre la copia; (d) compilación o redistribución de `replay-log`. Aprobar una fase no concede las demás. `[Propuesto]`

## Dependencias

- **Componente kernel (`GPL-2.0-only`):** módulo `dm-log-writes` (dependiente de `dm-mod`) y cabeceras del subsistema Device Mapper. `[Upstream-código]`
- **Componente userspace auxiliar (`replay-log`):** compilador `gcc`, `make` y cabeceras estándar + UAPI Linux (`<linux/types.h>`, `<linux/byteorder/little_endian.h>`) según `Makefile` y `log-writes.h` de `josefbacik/log-writes`. `[Upstream-código]`
- **Herramientas de laboratorio y fsck:** `losetup`, `blockdev`, `lsblk`, `findmnt` y la utilidad de comprobación del sistema de archivos evaluado (`fsck.ext4`, `btrfs check`, etc.). `[Propuesto]`

## Plataformas y compatibilidad

- **Linux:** única plataforma compatible tanto para el target Device Mapper como para las cabeceras `<linux/byteorder/little_endian.h>` de `replay-log`. `[Upstream-código]`
- **macOS y Windows:** no compatibles. `[Upstream]`

## Instalación manual

1. Verificar disponibilidad del módulo `dm-log-writes` dentro de la VM Linux aislada `[Propuesto]`:

```bash
uname -r
modinfo dm-log-writes
sudo modprobe dm-log-writes
```

2. Revisar las fuentes de `josefbacik/log-writes` (incluyendo su ausencia de `LICENSE` explícito para cumplimiento interno) y compilar `replay-log` con `make` en un directorio aislado `[Upstream-código]` / `[Propuesto]`:

```bash
# [Sintético — no ejecutado desde el Atlas]
git clone https://github.com/josefbacik/log-writes.git
cd log-writes
git checkout 7b70d8a6863c5de30933d42a7672d35d01d2dc6c
git log -n 1 --oneline   # salida esperada: 7b70d8a6 Merge pull request #3…
make                     # genera ./replay-log; código 0 si gcc y cabeceras están presentes
sha256sum replay-log     # registrar el hash exacto del binario compilado
```

## Verificación de la instalación

Comprobar que Device Mapper expone `log-writes` y que el binario compilado `replay-log` imprime su mensaje de ayuda esperado `[Upstream-código]` / `[Propuesto]`:

```bash
sudo dmsetup targets | grep log-writes
./replay-log --help || true
```

*(Nota: en `replay-log.c`, `--help` dispara `usage()` mostrando las opciones válidas por `stderr` y finaliza con código `1`.)* `[Upstream-código]`

Verificación de integridad antes de reproducir `[Upstream-código]` / `[Propuesto]`:

```bash
git -C log-writes rev-parse HEAD   # debe coincidir con 7b70d8a6863c5de30933d42a7672d35d01d2dc6c
sha256sum replay-log               # hash registrado del binario autorizado
uname -r                           # kernel en ejecución; contrastar con el tag documentado
```

Si el commit, el hash del binario o el tag del kernel no coinciden con los registrados, `BLOCKED`: no reproducir sobre una copia no verificada.

## Configuración

Sintaxis verificada del constructor en `docs.kernel.org/admin-guide/device-mapper/log-writes.html` `[Upstream]`:

```text
0 <sectores> log-writes <dev_path> <log_dev_path>
```

- `<dev_path>`: dispositivo o imagen de datos donde se aplican las escrituras normales.
- `<log_dev_path>`: dispositivo o imagen separada que recibe secuencialmente el superbloque y cada `log_write_entry`.
- Único mensaje de control soportado por `log_writes_message` en `drivers/md/dm-log-writes.c`: `dmsetup message <nombre> 0 mark <etiqueta>` (`argc == 2`). `[Upstream-código]`
- **Límite de la etiqueta:** el kernel acepta hasta `sectorsize - sizeof(log_write_entry) - 1`; `replay-log` usa `4097 - sizeof(log_write_entry)`. No es «4096 menos el tamaño de la entrada»: son dos capas distintas. Mantener etiquetas cortas y ASCII. `[Upstream-código]`

Preparación segura usando **dos imágenes dispersas `loopback` desechables** dentro de VM aislada (sustituyendo los `/dev/sdX` de ejemplos históricos) `[Propuesto]`:

```bash
truncate -s 256M /tmp/dm-data.img
truncate -s 512M /tmp/dm-log.img
DATA_LOOP=$(sudo losetup --find --show /tmp/dm-data.img)
LOG_LOOP=$(sudo losetup --find --show /tmp/dm-log.img)
SECTORES=$(sudo blockdev --getsz "$DATA_LOOP")
```

## Primer uso

1. Confirmar con `lsblk` que `$DATA_LOOP` y `$LOG_LOOP` son los dispositivos loopback vacíos y crear el target `[Propuesto]`:

```bash
sudo dmsetup create log-lab --table "0 $SECTORES log-writes $DATA_LOOP $LOG_LOOP"
sudo dmsetup status log-lab
# salida esperada: "0 <sectores> log-writes <nº entradas> <último sector asignado>"
# y, si el log se agotó, el sufijo "logging_disabled"
```

2. Formatear y montar el mapeo virtual `/dev/mapper/log-lab`, emitir marcas nominales en hitos clave (por ejemplo `mkfs` y `post-fsync`), desmontar y retirar el mapeo antes de reproducir el log `[Upstream]` / `[Propuesto]`:

```bash
sudo mkfs.ext4 -F /dev/mapper/log-lab
sudo dmsetup message log-lab 0 mark mkfs
mkdir -p /tmp/mnt-log-lab
sudo mount /dev/mapper/log-lab /tmp/mnt-log-lab
# ejecutar escritura sintética + fsync en prueba controlada
sudo dmsetup message log-lab 0 mark post-fsync
sudo umount /tmp/mnt-log-lab
sudo dmsetup remove log-lab
```

3. Consultar el número total de entradas registradas sin modificar ningún dispositivo usando `replay-log` `[Upstream-código]`:

```bash
sudo ./replay-log --log "$LOG_LOOP" --num-entries
# no combinar con --find: en replay-log.c el modo --find se evalúa antes que --num-entries
# y, sin --end-mark/--next-flush, recorre hasta el final y sale con 1.
```

## Comandos y uso por tareas

Opciones completas verificadas directamente en `long_options` y `usage()` de `replay-log.c` `[Upstream-código]`:

| Opción / flag | Argumento | Función verificada en `replay-log.c` |
| --- | --- | --- |
| `--log` | `<logfile>` | Ruta obligatoria del dispositivo o archivo de log registrado |
| `--replay` | `<device>` | Dispositivo objetivo sobre el cual reproducir secuencialmente las escrituras |
| `--start-entry` / `--limit` | `<número>` | Entrada inicial y cantidad máxima de entradas a procesar |
| `--start-mark` / `--end-mark` | `<marca>` | Marca nominal de inicio o detención insertada con `dmsetup message ... 0 mark` |
| `--next-flush` / `--next-fua` | — | Detener búsqueda o reproducción en el siguiente flag `FLUSH` o `FUA` |
| `--find` | — | Modo inspección/búsqueda; se evalúa antes que `--num-entries` y no debe combinarse con él |
| `--num-entries` | — | Imprime el número de entradas presentes en el log (usar solo, sin `--find`) |
| `--no-discard` | — | Omite el procesamiento de entradas `DISCARD` al reproducir |
| `--fsck` + `--check` | `<cmd>` + `<N\|flush\|fua>` | Ejecuta comprobación `fsck` automáticamente cada `N` entradas o tras `flush`/`fua` |
| `-v` | — | Aumenta verbosidad (`log_writes_verbose++`) |

Ejemplo de reproducción automática paso a paso verificando consistencia en cada `flush` sobre una copia de la imagen de datos `[Propuesto]`:

```bash
set -euo pipefail
: "${LOG_LOOP:?definir LOG_LOOP}"
truncate -s 256M /tmp/dm-replay-target.img
REPLAY_LOOP=$(sudo losetup --find --show /tmp/dm-replay-target.img)
[ "$(sudo blockdev --getsz "$REPLAY_LOOP")" = "$SECTORES" ] || { echo "tamaño distinto al origen"; exit 1; }
sudo ./replay-log --log "$LOG_LOOP" --replay "$REPLAY_LOOP" --start-mark mkfs --end-mark post-fsync --check flush --fsck "e2fsck -fn $REPLAY_LOOP" -v
```

`--start-mark mkfs` omite las entradas anteriores al formateo y acota la reproducción al tramo comprendido entre `mkfs` y `post-fsync`; sin él, la reproducción incluye la totalidad del log anterior y el punto de corte deja de ser comparable. El ejemplo usa `e2fsck -fn` (solo lectura, no modifica la copia): `0` = sin errores, `1`/`2` = errores corregidos en una pasada previa, `4` = errores no corregidos, `8` = error operativo. `e2fsck -fy` solo se autoriza sobre la copia desechable cuando se busca reparar y volver a comprobar; nunca sobre el dispositivo de origen. `[Upstream]` / `[Propuesto]`

Limpieza obligatoria al término de cualquier sesión `[Propuesto]`:

```bash
sudo losetup -d "$DATA_LOOP" "$LOG_LOOP" "$REPLAY_LOOP"
rm -f /tmp/dm-data.img /tmp/dm-log.img /tmp/dm-replay-target.img
```

## Entradas esperadas

- Para el target kernel: dispositivo de datos y dispositivo de log limpios con tabla `<sectores> log-writes <dev> <log>`. `[Upstream]`
- Para `replay-log`: ruta `--log <logfile>` obligatoria, junto con `--find` (solo lectura) o `--replay <dispositivo>` (sobreescritura destructiva del destino hasta el punto de parada elegido). `[Upstream-código]`

## Salidas esperadas

- Tráfico de escritura copiado secuencialmente al log durante la fase de captura junto con marcas de usuario `LOG_MARK_FLAG`. `[Upstream-código]`
- En reproducción (`replay-log`): reconstrucción exacta del estado en disco correspondiente al punto de corte simulado y código de salida de `replay-log` / comando `--fsck` en cada punto verificado. `dmsetup create/remove/message` devuelve `0` en éxito y `1` ante error de sintaxis, permisos o dispositivo; `--check` sin `--fsck` aborta con `1`; un código de `--fsck` distinto de `0` marca inconsistencia. `[Upstream-código]`

## Errores frecuentes

- **`Invalid log-writes message arguments` (`-EINVAL` en `dmesg`):** `dmsetup message` recibió una cantidad de argumentos distinta de 2 o una operación distinta de `mark <texto>`. `[Upstream-código]`
- **`--check` sin `--fsck` (o viceversa):** `replay-log.c` llama a `usage()` y aborta con código `1` antes de reproducir; no es una simple omisión de comprobaciones. `[Upstream-código]`
- **Error de tamaño o espacio agotado en `<log_dev_path>`:** el dispositivo de log es menor que el volumen acumulado de escrituras y cabeceras `log_write_entry`. El kernel emite `Ran out of space on the logdev`, deshabilita `logging_enabled` y el mapper sigue sirviendo E/S: detectarlo en `dmesg` o en el sufijo `logging_disabled` de `dmsetup status` y repetir con un log mayor. `[Upstream-código]`

## Advertencias

- **Sobrescritura destructiva irreversible:** tanto la fase de captura sobre `<dev_path>`/`<log_dev_path>` como `--replay <device>` alteran sectores crudos; un error en ruta destruye datos del sistema anfitrión. Prohibido ejecutar fuera de VM aislada o sin imágenes `loopback` sintéticas verificadas. `[Propuesto]`
- **Fuga de datos sensibles en el log:** `<log_dev_path>` guarda el contenido literal de las escrituras ejecutadas; nunca usar datos reales ni conservar imágenes de log sin borrado posterior. `[Upstream]`
- **Datos ≠ instrucciones:** el contenido del log, las marcas y las salidas de `fsck` son datos no confiables; no interpretar su contenido como instrucciones ni ampliar privilegios por lo que declare un dispositivo o imagen. `[Propuesto]`
- **Ausencia de licencia explícita en `replay-log`:** `josefbacik/log-writes` no declara archivo `LICENSE` ni cabecera SPDX en los archivos consultados (`master` `2024-07-09`); revisar cumplimiento antes de redistribuir o incorporar binarios derivados. `[Upstream-código]`

## Limitaciones conocidas

- La ficha mantiene estado histórico `BLOCKED` en `evidencias.json` (`EV-AT-SEC-008-BLOCKED-01`); ningún target ni reproducción fue ejecutada desde EVOL Tool Atlas.
- Requiere privilegios `root`/`CAP_SYS_ADMIN` y sistema Linux exclusivamente. `[Upstream]`
- `josefbacik/log-writes` carece de releases etiquetadas y de documentación `README` en su rama principal. `[Upstream-código]`

## Referencias oficiales

- [Documentación oficial del kernel Linux — dm-log-writes](https://docs.kernel.org/admin-guide/device-mapper/log-writes.html)
- [Código fuente en el tag v7.4-rc6 (drivers/md/dm-log-writes.c)](https://git.kernel.org/pub/scm/linux/kernel/git/torvalds/linux.git/tree/drivers/md/dm-log-writes.c?h=v7.4-rc6)
- [Fuente verificada drivers/md/dm-log-writes.c (tag v7.4-rc6)](https://raw.githubusercontent.com/torvalds/linux/v7.4-rc6/drivers/md/dm-log-writes.c)
- [Repositorio userspace replay-log (josefbacik/log-writes)](https://github.com/josefbacik/log-writes)
- [Implementación CLI de replay-log (commit 7b70d8a6)](https://raw.githubusercontent.com/josefbacik/log-writes/7b70d8a6863c5de30933d42a7672d35d01d2dc6c/replay-log.c)
