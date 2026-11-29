# UEFI Firmware Parser · Guía técnica

Ficha del lote E3-03 de EVOL Tool Atlas. Repositorio `theopolis/uefi-firmware-parser`; release verificada **v1.17** (2026-11-15); último commit `eaaa3e4d5f39` (2026-11-25). Licencia MIT. Fuentes consultadas el 2026-11-28.

> Esta guía documenta el análisis de firmware UEFI con fines de diagnóstico e investigación en **laboratorio aislado**. No se debe flashear una imagen modificada ni ejecutar código extraído del firmware.

Convención de procedencia:

- **[Upstream]** tomado del README o de las notas de release.
- **[Upstream-código]** derivado del repositorio y del script auxiliar.
- **[Propuesto]** procedimiento redactado para el Atlas a partir de las fuentes.
- Nada de esta guía se instaló ni ejecutó en el Atlas.

## Requisitos

- Python 3.10 o superior [Upstream].
- `pip` para instalar desde PyPI o desde un checkout [Upstream].
- Una imagen de firmware UEFI, cápsula, descriptor Intel o actualización Dell PFS obtenida de forma autorizada.
- Espacio para los objetos extraídos y los informes.
- En instalación desde código o en plataformas sin wheel: compilador de C y cabeceras de desarrollo de Python [Upstream].

## Dependencias

El paquete incluye una extensión C para compresión y descompresión Tiano/EFI y LZMA [Upstream]. En Linux, macOS y Windows se distribuyen wheels precompiladas; en otras plataformas `pip` compila la extensión y necesita un compilador de C y las cabeceras de Python (`python3-dev` en Debian/Ubuntu) [Upstream]. El código de compresión incluido conserva las licencias indicadas en cada archivo fuente [Upstream].

## Instalación

Instalación desde PyPI [Upstream]:

```sh
python3 -m pip install --user uefi_firmware
```

Instalación desde un checkout del repositorio [Upstream]:

```sh
git clone https://github.com/theopolis/uefi-firmware-parser
cd uefi-firmware-parser
python3 -m pip install --user .
```

La instalación añade el comando `uefi-firmware-parser` al entorno de Python [Upstream].

## Plataformas

El README declara wheels para Linux, macOS y Windows [Upstream]. En otras plataformas la instalación compila la extensión C desde el código incluido y requiere cadena de compilación [Upstream]. El comando funciona igual en las tres plataformas principales; las rutas de salida y los permisos dependen del sistema.

## Verificación

Mostrar la ayuda del comando instalado [Upstream]:

```sh
uefi-firmware-parser -h
```

Identificar el formato de una muestra sin parsearla por completo [Upstream]:

```sh
uefi-firmware-parser --test firmware.rom
```

La salida `--test` muestra el tipo detectado (`UEFIFirmwareVolume`, `EFICapsule`, `FlashDescriptor`, `IntelME`, `DellPFS`, `DEPEX` o `unknown`) junto al nombre del archivo [Upstream].

## Configuración

No hay archivo de configuración persistente; el comportamiento se controla con opciones de línea de comandos [Upstream]. Las más relevantes son:

- `-o <directorio>` escribe los objetos extraídos en una carpeta concreta [Upstream].
- `-O` crea una carpeta `${FILENAME}_output/` por cada entrada [Upstream].
- `-j` genera la jerarquía en JSON en lugar del árbol de texto [Upstream].
- `-e` extrae todos los archivos, secciones y volúmenes [Upstream].
- `-g <directorio>` genera un FDF por volumen y vuelca los archivos referenciados [Upstream].
- `--superbrute` prueba todos los formatos conocidos en cada desplazamiento; es lento en imágenes grandes [Upstream].
- `-b` busca cabeceras de volumen de firmware dentro de un blob [Upstream].

## Primer uso

Identificar una muestra y volcar su jerarquía en JSON [Propuesto]:

```sh
uefi-firmware-parser --test firmware.rom
uefi-firmware-parser -j -o ./salida firmware.rom
ls -1 ./salida
```

Extraer todos los objetos de una imagen a una carpeta dedicada [Upstream]:

```sh
uefi-firmware-parser -e -O firmware.rom
```

Si `--test` informa `unknown`, el README recomienda probar `-b` o `--superbrute` antes de descartar la muestra [Upstream].

## Comandos

| Opción | Función documentada |
|---|---|
| `-h`, `--help` | Muestra ayuda y uso [Upstream] |
| `--test` | Detecta el formato sin parsear por completo [Upstream] |
| `-j`, `--json` | Salida JSON de la jerarquía [Upstream] |
| `-e`, `--extract` | Extrae todos los objetos [Upstream] |
| `-o <dir>` | Directorio de salida [Upstream] |
| `-O`, `--outputfolder` | Carpeta `${FILENAME}_output/` por entrada [Upstream] |
| `-g <dir>` | Genera FDF y vuelca volúmenes [Upstream] |
| `-b`, `--brute` | Busca cabeceras FV en un blob [Upstream] |
| `--superbrute` | Prueba todos los formatos en cada desplazamiento [Upstream] |
| `--depex` | Interpreta la entrada como blob DEPEX [Upstream] |
| `-q`, `--quiet` | No muestra información [Upstream] |
| `--color {always,never,auto}` | Controla el color de la salida [Upstream] |

## Entradas

- Volúmenes, cápsulas, file systems, archivos y secciones UEFI [Upstream].
- Cápsulas AMI Aptio firmadas y no firmadas [Upstream].
- Descriptores flash Intel PCH y regiones [Upstream].
- Módulos y manifiestos de partición Intel ME/TXE [Upstream].
- Actualizaciones Dell PFS (HDR) [Upstream].
- Blobs DEPEX [Upstream].
- Archivos completos o blobs a los que se aplica `-b` o `--superbrute` [Upstream].

## Salidas

- Árbol de objetos en la consola, o JSON con `-j` [Upstream].
- Archivos, secciones y volúmenes extraídos en el directorio indicado [Upstream].
- Un FDF por volumen con `-g`, con los archivos referenciados [Upstream].
- Mensajes de error y de formato desconocido cuando la muestra no se reconoce [Upstream].

## Errores

- **`unknown` en `--test`**: la cabecera no está al inicio; probar `-b` o `--superbrute` [Upstream].
- **Fallo al compilar la extensión C**: faltan compilador o cabeceras de Python; instalar `python3-dev` y las herramientas de compilación [Upstream].
- **`ModuleNotFoundError: uefi_firmware`**: el paquete no está en el entorno de Python usado por el comando [Propuesto].
- **Imagen envuelta en un instalador**: extraer o descomprimir el ejecutable del fabricante antes de analizarlo [Upstream].
- **Firma inválida tras inyectar**: `scripts/fv_injector.py` no vuelve a firmar; una imagen firmada deja de verificar [Upstream].

## Advertencias

- No flashear imágenes modificadas ni usar el parser para alterar el firmware de un equipo en producción [Propuesto].
- Tratar los objetos extraídos como datos no confiables; no ejecutarlos fuera de una máquina virtual aislada [Propuesto].
- `--superbrute` puede consumir mucho tiempo y memoria en imágenes grandes [Upstream].
- La inyección por GUID solo reemplaza objetos existentes; no añade ni elimina secciones, y no actualiza firmas [Upstream].
- El análisis no certifica la integridad de la cadena de arranque ni sustituye una verificación de Secure Boot [Propuesto].

## Referencias

- Repositorio: https://github.com/theopolis/uefi-firmware-parser
- Releases: https://github.com/theopolis/uefi-firmware-parser/releases
- README: https://github.com/theopolis/uefi-firmware-parser/blob/main/README.md
- PyPI: https://pypi.org/project/uefi_firmware/
- Licencia: https://github.com/theopolis/uefi-firmware-parser/blob/main/LICENSE

## Limitaciones

- No todas las actualizaciones de todos los productos se parsean; algunas requieren extraer primero un instalador del fabricante [Upstream].
- La inyección de secciones no añade ni elimina objetos y no vuelve a firmar la imagen [Upstream].
- No se instaló ni ejecutó en el Atlas; los comandos son documentales y requieren revisión humana.
- El identificador del expediente (215.c4b8c64) no equivale a la versión PyPI 1.17; la actualización no se ha validado.
- El parser verifica estructura, no la seguridad del firmware ni la ausencia de modificaciones maliciosas.