# Firmware Mod Kit · Guía técnica

Ficha del lote E3-03 de EVOL Tool Atlas. Repositorio `rampageX/firmware-mod-kit`; último commit **c72f45d** (2026-02-17); versión declarada **0.99**; sin releases formales. Sin licencia SPDX declarada (EULA en README). Fuentes consultadas el 2026-11-28.

> Esta guía documenta la extracción y reconstrucción de firmware con fines de **investigación y análisis en laboratorio aislado**. No se debe flashear el resultado en hardware real sin un procedimiento de recuperación verificado (JTAG/serie).

Convención de procedencia:

- **[Upstream]** tomado del README o del código.
- **[Upstream-código]** derivado de los scripts `extract-firmware.sh`, `build-firmware.sh`, `src/Makefile` o `common.inc`.
- **[Propuesto]** procedimiento redactado para el Atlas a partir de las fuentes.
- Nada de esta guía se compiló, instaló ni ejecutó en el Atlas.

## Requisitos

- Sistema GNU/Linux (el README indica «solo Linux»; con modificaciones menores podría funcionar en POSIX) [Upstream].
- Herramientas de desarrollo: `gcc`, `make`, `autoconf`, `zlib1g-dev`, `liblzma-dev` [Upstream].
- Python: `python3-magic` (Ubuntu 20.04+) o `python-magic` (Ubuntu 18.04 y anteriores) [Upstream].
- Binwalk 2.1.1 (incluido en `src/binwalk-2.1.1/`, requiere Python 2 para `sudo python2 setup.py install`) [Upstream-código].
- Imagen de firmware obtenida de forma autorizada y con copia de seguridad.
- Privilegios de `root`/`sudo` para montaje loop y extracción de sistemas de archivos [Upstream-código].
- Directorio de trabajo **sin** un subdirectorio `fmk` previo (los scripts abortan si existe) [Upstream-código].

## Dependencias

- **Compilador y herramientas de construcción**: `gcc`, `make`, `autoconf` [Upstream].
- **Bibliotecas de desarrollo**: `zlib1g-dev` (compresión), `liblzma-dev` (LZMA/XZ) [Upstream].
- **Módulo Python**: `python3-magic` o `python-magic` para detección de tipo de archivo [Upstream].
- **Binwalk 2.1.1**: incluido en `src/binwalk-2.1.1/`; se instala globalmente con `sudo python2 setup.py install` [Upstream-código].
- Utilidades de sistema de archivos (instaladas por `make` en `src/`): `unsquashfs`, `uncramfs`, `uncpio`, `cpio`, etc. [Upstream-código].

## Plataformas

- **GNU/Linux**: plataforma principal; el README declara «Linux platform only» [Upstream].
- **Otras plataformas POSIX**: el README indica que con «pequeñas modificaciones» podría funcionar, pero no se verifica ni documenta [Upstream].
- **Windows/macOS**: no soportados oficialmente; el script usa utilidades de Linux (`mount`, `losetup`, `unsquashfs`, etc.) [Upstream-código].

## Instalación

Clonar el repositorio y compilar las utilidades en `src/` [Upstream]:

```sh
git clone https://github.com/rampageX/firmware-mod-kit.git
cd firmware-mod-kit/src
make
```

Instalar binwalk incluido (requiere Python 2) [Upstream]:

```sh
cd ../src/binwalk-2.1.1
sudo python2 setup.py install
```

Volver al directorio raíz del kit [Propuesto]:

```sh
cd ../..
```

En Ubuntu 20.04+ instalar dependencias previas [Upstream]:

```sh
sudo apt-get install git build-essential zlib1g-dev liblzma-dev python3-magic autoconf python-is-python3
```

## Verificación

Comprobar que los scripts principales existen y muestran la ayuda [Propuesto]:

```sh
./extract-firmware.sh -h
./build-firmware.sh -h
```

`extract-firmware.sh -h` muestra el uso y **sale con código 1** (comportamiento documentado, no error) [Upstream-código].

Listar utilidades compiladas en `src/` [Upstream-código]:

```sh
ls -1 src/ | grep -E 'uncpio|uncramfs|unsquashfs|cpio|cramfs|squashfs'
```

## Configuración

No hay archivo de configuración persistente. Los scripts usan variables en `common.inc` y `shared-ng.inc` [Upstream-código]:

- `DIR="fmk"` — directorio de trabajo fijo (hardcoded).
- `BINWALK` — ruta al binario de binwalk compilado.
- `VERSION` — leída de `firmware_mod_kit_version.txt` (0.99).

Para trabajar con varias imágenes en paralelo, renombrar el directorio `fmk` entre extracciones [Upstream].

## Primer uso

Extraer una imagen de firmware de laboratorio [Propuesto]:

```sh
./extract-firmware.sh firmware.bin
ls -la fmk/
```

El script crea `fmk/image_parts/` (header.img, rootfs.img, footer.img), `fmk/logs/` (binwalk.log, config.log, extract.log) y `fmk/rootfs/` (sistema de archivos extraído) [Upstream-código].

Reconstruir la imagen (opcionalmente sin padding) [Upstream]:

```sh
./build-firmware.sh -nopad
ls -la fmk/new-firmware.bin
```

## Comandos

| Script / Opción | Función documentada |
|---|---|
| `./extract-firmware.sh <imagen> [dir]` | Extrae cabecera, FS y pie; crea `fmk/` [Upstream] |
| `./extract-firmware.sh -h` | Muestra uso y sale (código 1) [Upstream-código] |
| `./build-firmware.sh [-nopad] [-min]` | Reconstruye desde `fmk/`; `-nopad` no rellena al tamaño original; `-min` usa bloque 1 MB [Upstream] |
| `./ddwrt-gui-extract.sh` | Extrae GUI web de DD-WRT en `fmk/` [Upstream] |
| `./ddwrt-gui-rebuild.sh` | Reconstruye GUI web de DD-WRT [Upstream] |
| `./check_for_upgrade.sh` | Comprueba versión remota vs local [Upstream] |
| `make` (en `src/`) | Compila utilidades y binwalk [Upstream-código] |

## Entradas

- Imagen de firmware completa (binario) con formatos TRX, uImage y sistemas de archivos SquashFS, CramFS, JFFS2 [Upstream].
- El script aborta si no detecta un sistema de archivos soportado [Upstream-código].

## Salidas

- Directorio `fmk/` con `image_parts/`, `logs/`, `rootfs/` y `new-firmware.bin` tras reconstrucción [Upstream-código].
- Logs detallados en `fmk/logs/` (binwalk, configuración, extracción) [Upstream-código].

## Errores

- **`Directory fmk already exists! Quitting...`**: ya existe un directorio `fmk`; renombrarlo o borrarlo antes de volver a ejecutar [Upstream-código].
- **`File does not exist!`**: la imagen indicada no existe o la ruta es incorrecta [Upstream-código].
- **`No supported filesystem found`**: binwalk no detectó SquashFS/CramFS/JFFS2 en la imagen [Upstream-código].
- **`Tools build failed! Check pre-requisites. Quitting...`**: fallo en `make` dentro de `src/`; revisar dependencias de compilación [Upstream-código].
- **`python2: command not found`** al instalar binwalk: instalar `python2` o `python-is-python2` [Upstream-código].

## Advertencias

- **Riesgo de brick**: flashear una imagen modificada puede dejar el dispositivo inutilizable; el README lo advierte explícitamente [Upstream].
- **Python 2**: binwalk 2.1.1 incluido requiere Python 2 para su instalación; Python 2 no tiene soporte de seguridad [Upstream-código].
- **Root requerido**: la extracción monta sistemas de archivos en loop y usa utilidades que necesitan privilegios [Upstream-código].
- **Directorio fmk fijo**: no permite extracciones paralelas sin renombrar el directorio entre ejecuciones [Upstream-código].
- **No flashear en producción**: esta guía es documental; cualquier prueba en hardware real requiere autorización, aislamiento y procedimiento de recuperación JTAG/serie verificado [Propuesto].

## Referencias

- Repositorio: https://github.com/rampageX/firmware-mod-kit
- README: https://github.com/rampageX/firmware-mod-kit/blob/master/README.md
- extract-firmware.sh: https://github.com/rampageX/firmware-mod-kit/blob/master/extract-firmware.sh
- build-firmware.sh: https://github.com/rampageX/firmware-mod-kit/blob/master/build-firmware.sh
- src/Makefile: https://github.com/rampageX/firmware-mod-kit/blob/master/src/Makefile
- firmware_mod_kit_version.txt: https://github.com/rampageX/firmware-mod-kit/blob/master/firmware_mod_kit_version.txt

## Limitaciones

- Sin releases formales ni versión semántica; versión declarada 0.99.
- Sin archivo de licencia; EULA en README exonera a los autores.
- Solo Linux; binwalk 2.1.1 usa Python 2.
- Directorio de trabajo `fmk/` hardcoded.
- No se compiló ni ejecutó en el Atlas; los comandos son documentales y requieren revisión humana.