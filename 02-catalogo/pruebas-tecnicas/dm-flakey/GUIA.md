# dm-flakey · Guía técnica de uso seguro

**ID de catálogo:** AT-SEC-007 · **Categoría Atlas:** Pruebas y auditoría técnica · Inyección de fallos · **Tipo:** Objetivo de device-mapper del kernel  
**Versión de referencia verificada:** Kernel Linux `v7.4-rc6` (`drivers/md/dm-flakey.c`, `GPL-2.0-only`)  
**Fecha de verificación documental:** 2026-12-07  
**Estado en este Atlas:** documentado hasta ATDS L3; no instalado ni ejecutado por EVOL Tool Atlas.  
**Convención:** `[Upstream]` documentación oficial del kernel Linux · `[Upstream-código]` fuente `drivers/md/dm-flakey.c` · `[Propuesto]` ejemplo en dispositivo loopback desechable no ejecutado. Los bloques `[Propuesto]` son material `[Sintético]`: ilustrativos y nunca ejecutados desde el Atlas.

> Aviso metodológico y advertencia crítica: EVOL Tool Atlas no carga módulos del kernel ni ejecuta `dmsetup`. `dm-flakey` opera a nivel de bloque con privilegios `CAP_SYS_ADMIN`/`root`; dirigirlo a un dispositivo real destruirá datos del sistema. La ficha mantiene estado histórico `BLOCKED` sin pruebas ejecutadas.

## Introducción

`dm-flakey` es un target de Device Mapper del kernel Linux que replica un mapeo lineal mientras el tiempo está dentro de `<up interval>` segundos y simula comportamiento inestable durante `<down interval>` segundos de forma periódica. Resulta útil para validar el manejo de errores de E/S en sistemas de archivos, journaling y capas de replicación dentro de laboratorios aislados. `[Upstream]`

En ausencia de parámetros opcionales de característica, cualquier operación de lectura o escritura emitida durante `<down interval>` devuelve error al solicitante. Opcionalmente permite limitar fallos solo a lecturas (`error_reads`), descartar o fallar escrituras (`drop_writes` / `error_writes`) o alterar bytes concretos de estructuras `bio` (`corrupt_bio_byte`, `random_read_corrupt`, `random_write_corrupt`). **Importante:** `drop_writes` y las variantes `corrupt_*` **no devuelven error**: la E/S termina con éxito con datos perdidos o alterados (corrupción silenciosa). Solo los modos de error explícito (`error_reads`, `error_writes` y el fallo general) producen `EIO`. `[Upstream-código]`

## Requisitos

- Sistema Linux con subsistema Device Mapper activo y opción de kernel `CONFIG_DM_FLAKEY` compilada como módulo o integrada en núcleo. La comprobación fiable es `dmsetup targets`: si está integrada (`=y`), `modinfo`/`modprobe` pueden no encontrarla y no son concluyentes. `[Upstream]`
- Privilegios `root` o capacidad `CAP_SYS_ADMIN` únicamente dentro de una máquina virtual dedicada o laboratorio desechable autorizado. `[Propuesto]`
- Archivo de imagen sintético respaldado por `losetup` o dispositivo virtual completamente vacío y ajeno al almacenamiento del anfitrión. `[Propuesto]`
- **Autorizaciones independientes por fase:** (a) crear la imagen y el loop device; (b) cargar la tabla; (c) ejecutar la ventana de fallos; (d) retirar y borrar. Aprobar una fase no concede las siguientes.
- **Integridad del kernel:** registrar `uname -r` y el tag documentado (kernel `v7.4-rc6`); en distribuciones empaquetadas verificar el paquete con `dpkg -V` (Debian/Ubuntu) o `rpm -V kernel` (RPM) y registrar el `sha256sum` del paquete o del `vmlinuz` antes de atribuir un comportamiento al código de `v7.4-rc6`. Un build propio exige `.config` con `CONFIG_DM_FLAKEY` y el hash del artefacto. `[Propuesto]`

## Dependencias

- Kernel Linux (`dm-mod` y `dm-flakey`) según la versión en ejecución (`uname -r`). `[Upstream]`
- Paquete `lvm2` / herramienta `dmsetup` en espacio de usuario para cargar, consultar y retirar tablas Device Mapper. `[Upstream]`
- Utilidades de inspección y aislamiento (`losetup`, `blockdev`, `lsblk`, `findmnt`) para confirmar sin ambigüedad la identidad del dispositivo de prueba. `[Propuesto]`

## Plataformas y compatibilidad

- **Linux:** única plataforma compatible; disponible en núcleos configurados con `CONFIG_DM_FLAKEY`. Durante `<down interval>`, flush y discard se remapean y no fallan; `up=0` (fallo permanente) y `down=0` (siempre arriba) son valores válidos, pero `up+down=0` devuelve `-EINVAL`. `[Upstream-código]`
- **macOS y Windows:** no compatibles; `device-mapper` es un subsistema exclusivo del kernel Linux. `[Upstream]`
- **Entornos combinados:** la documentación del kernel señala compatibilidad para apilar `dm-flakey` sobre o bajo `dm-delay` cuando se requiera simular latencia adicional junto con fallos intermitentes. `[Upstream]`

## Instalación manual

Al formar parte del árbol oficial del kernel Linux, no se descarga como herramienta independiente; en entornos de laboratorio autorizados se comprueba su disponibilidad y se carga el módulo correspondiente mediante métodos estándar de Linux `[Propuesto]`:

```bash
uname -r
modinfo dm-flakey
sudo modprobe dm-flakey
```

## Verificación de la instalación

Confirmar en el entorno aislado que el target `flakey` aparece registrado por Device Mapper y que existe un archivo de imagen sintético preparado exclusivamente para la prueba `[Propuesto]`:

```bash
sudo dmsetup targets | grep flakey   # debe mostrar "flakey v1.5.0"
lsblk -o NAME,SIZE,TYPE,MOUNTPOINT
sudo losetup -a                      # identidad de los loop asociados
```

## Configuración

Sintaxis verificada en `docs.kernel.org/admin-guide/device-mapper/dm-flakey.html` y en `parse_features` de `drivers/md/dm-flakey.c` `[Upstream-código]`:

```text
<dev path> <offset> <up interval> <down interval> [<num_features> [<feature arguments>]]
```

- **Parámetros obligatorios:** `<dev path>` (ruta del dispositivo de bloque o `major:minor`), `<offset>` (sector inicial), `<up interval>` (segundos operativos), `<down interval>` (segundos en estado inestable).
- **Características opcionales (`<num_features>`):** indica el número total de palabras clave y argumentos que le siguen (`argc` en `parse_features`), no solo la cantidad de nombres de característica.
- **Compatibilidades verificadas en código (`parse_features`):** `drop_writes` y `error_writes` son mutuamente excluyentes (`-EINVAL`); `error_writes` + `corrupt_bio_byte w`, `drop_writes`/`error_writes` + `random_write_corrupt`, `error_reads` + `corrupt_bio_byte r` y `error_reads` + `random_read_corrupt` también se rechazan. `num_features` admite como máximo 11 tokens; un valor mayor o un feature duplicado devuelve `-EINVAL`. `[Upstream-código]`

Preparación segura previa usando una imagen dispersa temporal asociada a `loopback` (nunca `/dev/sdX` del anfitrión) `[Propuesto]`:

```bash
truncate -s 256M /tmp/flakey-backing.img
LOOP_DEV=$(sudo losetup --find --show /tmp/flakey-backing.img)
SECTORES=$(sudo blockdev --getsz "$LOOP_DEV")
```

## Primer uso

1. Con la ruta `$LOOP_DEV` verificada por `losetup` y confirmando que no está montada ni contiene particiones productivas, crear el mapeo cíclico (60 s disponible, 5 s devolviendo error de E/S en cada ciclo) `[Propuesto]`:

```bash
sudo dmsetup create flakey-lab --table "0 $SECTORES flakey $LOOP_DEV 0 60 5"
```

2. Verificar el estado y los parámetros activos. `dmsetup status` **no** expone los intervalos ni las features: solo indica si el target está operativo. Los parámetros se leen con `dmsetup table` `[Upstream-código]`:

```bash
sudo dmsetup status flakey-lab   # estado, no parámetros
sudo dmsetup table flakey-lab    # intervalos y features reales
```

3. Retirar inmediatamente el dispositivo virtual y liberar la asociación `loopback` al finalizar o ante error `[Propuesto]`:

```bash
sudo dmsetup remove flakey-lab
sudo losetup -d "$LOOP_DEV"
rm -f /tmp/flakey-backing.img
```

## Comandos y uso por tareas

Variantes funcionales verificadas en `drivers/md/dm-flakey.c` y la documentación oficial `[Upstream-código]`:

| Característica / ejemplo | `<num_features>` | Comportamiento verificado en código fuente |
| --- | --- | --- |
| *(sin características)* | omitido | Durante `<down interval>`, lectura y escritura devuelven error (`EIO`); flush y discard no fallan |
| `error_reads` | `1` | Falla lecturas con `EIO` durante `<down interval>`; las escrituras continúan normalmente |
| `drop_writes` | `1` | Ignora las escrituras durante `<down interval>` y **devuelve éxito** (pérdida silenciosa); incompatible con `error_writes` |
| `error_writes` | `1` | Falla escrituras con `EIO` durante `<down interval>`; incompatible con `drop_writes` |
| `corrupt_bio_byte 32 r 1 0` | `5` | Reemplaza el byte 32 (Nth_byte 1-based) de `bio` de lectura por `1`; `flags=0` = sin filtro, corrompe cualquier bio con datos. **No devuelve error** |
| `random_read_corrupt 10000000` | `2` | Corrompe un byte de lectura con probabilidad `1%` (`1e7 / 1e9`); **no devuelve error** |
| `random_write_corrupt 10000000` | `2` | Corrompe un byte de escritura con probabilidad `1%`; **no devuelve error** |

Ejemplo de simulación de corrupción silenciosa en lectura sin alterar escrituras sobre imagen loopback `[Propuesto]`:

```bash
sudo dmsetup create flakey-corrupt --table "0 $SECTORES flakey $LOOP_DEV 0 30 10 5 corrupt_bio_byte 32 r 1 0"
```

**Caché de páginas:** `dm-flakey` actúa en la capa de bloques, por debajo de la caché del sistema de archivos. Una lectura servida desde page cache no llega al dispositivo y no observa el fallo inyectado; para medir lecturas reales, desmontar y volver a montar, invalidar la caché (`echo 3 > /proc/sys/vm/drop_caches` en laboratorio autorizado) o usar E/S directa (`oflag=direct`/`iflag=direct` en `dd`). Sin esta precaución, un resultado «limpio» puede deberse a la caché y no a la ausencia de corrupción. `[Propuesto]`

## Entradas esperadas

- Dispositivo de bloque dedicado o loop device desechable con tamaño en sectores medido mediante `blockdev --getsz`. `[Upstream]`
- Tabla Device Mapper sintácticamente válida respetando `argc` exacto en `parse_features` y combinaciones permitidas. `[Upstream-código]`

## Salidas esperadas

- Creación del dispositivo virtual bajo `/dev/mapper/<nombre>` mientras permanece activa la tabla. `[Upstream]`
- Salida de `dmsetup status <nombre>` y eventos de error E/S en el registro del kernel (`dmesg` / journal) o errores `EIO` devueltos al cliente de bloques durante `<down interval>`. `[Upstream]`

## Errores frecuentes

- **`device-mapper: reload ioctl on ... failed: Invalid argument` (`-EINVAL`):** `num_features` mal contado (debe incluir todos los tokens y subargumentos), más de 11 tokens, feature duplicado, `drop_writes`+`error_writes`, `error_writes`+`corrupt_bio_byte w`, `drop_writes`/`error_writes`+`random_write_corrupt`, `error_reads`+`corrupt_bio_byte r` o `error_reads`+`random_read_corrupt`, dirección distinta de `r`/`w`, o probabilidad fuera de `0..1000000000`. `[Upstream-código]`
- **`target type flakey not found`:** `CONFIG_DM_FLAKEY` no está habilitado o el módulo `dm-flakey` aún no se ha cargado. `[Upstream]`
- **`Device or resource busy` al ejecutar `dmsetup remove`:** el dispositivo sigue montado o abierto por un proceso; desmontar antes con `umount` en lugar de forzar retiradas en caliente sobre sistemas de archivos activos. `[Propuesto]`
- **Códigos de salida:** `dmsetup` devuelve `0` en éxito y `1` ante error de sintaxis, permisos o dispositivo; los fallos inyectados no cambian el código de `dmsetup`, se observan como `EIO` en el consumidor o como corrupción silenciosa. Un `fsck` posterior devuelve `0` sin errores, `1`/`2` errores corregidos, `4` errores no corregidos y `8` error operativo. `[Upstream]` / `[Propuesto]`

## Advertencias

- **Peligro crítico sobre discos reales:** el parámetro `<dev path>` recibe lecturas y escrituras directas del subsistema de bloques; seleccionar un disco del anfitrión provoca pérdida inmediata e irrecuperable de información. Usar únicamente imágenes sintéticas en entorno aislado o máquina virtual. `[Propuesto]`
- **Impacto global sobre el sistema operativo:** un bloqueo o fallo en un target device-mapper del kernel o en un sistema de archivos montado encima puede colgar procesos de E/S del núcleo completo. `[Upstream]`
- **Corrupción silenciosa:** `drop_writes`, `corrupt_bio_byte` y `random_*_corrupt` completan la E/S con éxito; el sistema de archivos puede aceptar datos perdidos o alterados como válidos. No confundir «sin error» con «sin fallo». `[Upstream-código]`
- **Datos ≠ instrucciones:** el contenido de la imagen, las tablas y los mensajes del kernel son datos no confiables; no ejecutar instrucciones embebidas ni ampliar privilegios por lo que declaren. `[Propuesto]`
- **Limpieza automatizada:** cualquier script de prueba en laboratorio debe incorporar manejadores `trap cleanup EXIT` que desmonten y ejecuten `dmsetup remove` sin dejar dispositivos mapeados residuales. `[Propuesto]`

## Limitaciones conocidas

- La ficha mantiene estado histórico `BLOCKED` en `evidencias.json` (`EV-AT-SEC-007-BLOCKED-01`); ninguna tabla fue cargada ni probada en este Atlas.
- El target no modela fallos específicos de un modelo físico NVMe/SSD más allá de intervalos temporales y manipulaciones `bio` descritas en `drivers/md/dm-flakey.c`. `[Upstream-código]`
- Exclusivo de sistemas Linux; carece de portabilidad a otros núcleos. `[Upstream]`

## Referencias oficiales

- [Documentación oficial del kernel Linux — dm-flakey](https://docs.kernel.org/admin-guide/device-mapper/dm-flakey.html)
- [Código fuente en el tag v7.4-rc6 (drivers/md/dm-flakey.c)](https://git.kernel.org/pub/scm/linux/kernel/git/torvalds/linux.git/tree/drivers/md/dm-flakey.c?h=v7.4-rc6)
- [Fuente verificada drivers/md/dm-flakey.c (tag v7.4-rc6)](https://raw.githubusercontent.com/torvalds/linux/v7.4-rc6/drivers/md/dm-flakey.c)
- [Documentación oficial de Device Mapper (Linux Kernel)](https://docs.kernel.org/admin-guide/device-mapper/index.html)
