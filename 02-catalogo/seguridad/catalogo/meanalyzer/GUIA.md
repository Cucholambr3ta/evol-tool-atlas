# ME Analyzer · Guía técnica

Ficha del lote E3-03 de EVOL Tool Atlas. Repositorio `platomav/MEAnalyzer`; release verificada **v1.312.0-r378** (2026-09-06); último commit `d27ccdba0aad` (2026-09-06). Licencia BSD-2-Clause-Patent. Fuentes consultadas el 2026-11-28.

> Esta guía documenta el análisis de firmware Intel con fines de investigación y diagnóstico en **laboratorio aislado**. No se debe flashear ni modificar la BIOS del host. El análisis no sustituye una validación de Secure Boot.

Convención de procedencia:

- **[Upstream]** tomado del README o de las notas de release.
- **[Upstream-código]** derivado de `MEA.py`.
- **[Propuesto]** procedimiento redactado para el Atlas a partir de las fuentes.
- Nada de esta guía se instaló ni ejecutó en el Atlas.

## Requisitos

- Python 3.7 o superior [Upstream]. El script compara `sys.version_info` con `(3, 7)` y aborta si la versión es menor [Upstream-código].
- `pip` para instalar los módulos de terceros [Upstream].
- Los cuatro archivos de la distribución: `MEA.py`, `MEA.dat`, `Huffman.dat` y `FileTable.dat` [Upstream].
- Una imagen de firmware Intel obtenida de forma autorizada.
- Espacio para los informes y, si se desempaqueta, para los archivos extraídos.

## Dependencias

Módulos de Python que el README enumera como obligatorios [Upstream]:

- `colorama`
- `crccheck`
- `pltable` (paquete PLTable)

El script usa además módulos de la biblioteca estándar (`lzma`, `json`, `struct`, `ctypes`, `hashlib`, `urllib`, `subprocess`, entre otros) y requiere que las bases de datos estén junto al script [Upstream-código].

## Instalación

Descargar la release oficial desde la pestaña Releases y conservar los cuatro archivos en el mismo directorio [Upstream]:

```sh
mkdir -p ~/lab/meanalyzer && cd ~/lab/meanalyzer
# Descargar MEA.py, MEA.dat, Huffman.dat y FileTable.dat desde la release v1.312.0-r378
pip3 install colorama crccheck pltable
```

Comprobar que los módulos quedaron disponibles [Propuesto]:

```sh
python3 -c "import colorama, crccheck, pltable; print('dependencias OK')"
```

## Plataformas

El README declara compatibilidad con Windows, GNU/Linux y macOS que dispongan de Python 3.7 o superior [Upstream]. El script reconoce `win32`, `linux`, `darwin` y plataformas BSD; para cualquier otra imprime `Unsupported platform` y termina [Upstream-código]. La salida coloreada se adapta a la consola de cada plataforma.

## Verificación

Mostrar la ayuda y confirmar que el script arranca [Upstream-código]:

```sh
python3 MEA.py -?
```

La ayuda lista los parámetros disponibles y termina sin analizar ningún archivo. También se puede comprobar la versión interna del script [Propuesto]:

```sh
python3 -c "import re; print(re.search(r'title = '([^']+)'", open('MEA.py').read()).group(1))"
```

## Configuración

ME Analyzer no usa un archivo de configuración persistente; el comportamiento se ajusta con parámetros de línea de comandos [Upstream]. Los más relevantes son:

- `-out <directorio>` define el directorio de salida de las operaciones [Upstream].
- `-json` y `-html` generan informes legibles por máquina o por navegador [Upstream].
- `-duc` desactiva la comprobación automática de actualizaciones de MEA y de la base de datos [Upstream].
- `-dcm` desactiva la copia automática del archivo de entrada cuando se generan mensajes [Upstream].
- `-skip` y `-exit` omiten la pantalla de bienvenida y la pausa final, respectivamente [Upstream].

Para un laboratorio sin red, conviene añadir `-duc` y trabajar siempre con una copia local de la imagen [Propuesto].

## Primer uso

Analizar una imagen de laboratorio y generar un informe JSON [Propuesto]:

```sh
python3 MEA.py -skip -exit -json -out ./informes firmware.bin
ls -1 ./informes
```

El README describe el flujo interactivo alternativo: arrastrar uno o varios archivos sobre el script o pasarlos como argumentos, y usar `-mass` para recorrer un directorio completo [Upstream].

## Comandos

| Parámetro | Función documentada |
|---|---|
| `-?` | Muestra ayuda y uso [Upstream] |
| `-skip` | Omite la bienvenida y la pantalla de opciones [Upstream] |
| `-exit` | Omite la pausa «Press enter to exit» [Upstream] |
| `-mass` | Escanea todos los archivos de un directorio [Upstream] |
| `-out <dir>` | Define el directorio de salida [Upstream] |
| `-json` / `-html` | Escribe informes JSON o HTML [Upstream] |
| `-dfpt` | Muestra información de FPT, BPDT, OROM y layout tables CSE/GSC [Upstream] |
| `-unp86` | Desempaqueta firmware CSE, GSC e IUP soportado [Upstream] |
| `-pdb` / `-dbn` | Escribe o renombra el archivo de entrada según el nombre único de la base [Upstream] |
| `-duc` / `-dcm` | Desactiva actualizaciones automáticas o copias automáticas [Upstream] |

## Entradas

- Imágenes de firmware de las familias ME 2-15, CSME 11-15, TXE 0-4, CSTXE 3-4, SPS 1-5, GSC 100, PMC, PCHC, PHY y OROM [Upstream].
- Archivos completos, regiones extraídas o actualizaciones, según el tipo detectado [Upstream].
- Directorios completos cuando se usa `-mass` [Upstream].
- Las bases `MEA.dat`, `Huffman.dat` y `FileTable.dat` junto al script [Upstream].

## Salidas

- Informe en consola con familia, versión, release, tipo, fecha, SKU, plataforma, tamaño y estado de salud [Upstream].
- Archivos JSON o HTML si se usan `-json` o `-html` [Upstream].
- Firmware desempaquetado en el directorio de salida si se usa `-unp86` [Upstream].
- Mensajes de nota, advertencia y error con colores según su importancia [Upstream].

## Errores

- **`Error: Python >= 3.7 required`**: el intérprete es demasiado antiguo; usar Python 3.7 o superior [Upstream-código].
- **`Unsupported platform`**: el sistema no está entre los reconocidos por el script [Upstream-código].
- **`ModuleNotFoundError` para colorama, crccheck o pltable**: faltan dependencias; instalarlas con `pip3` [Upstream].
- **Fallo al desempaquetar CSE**: la release v1.312.0 corrige un crash en ese flujo; verificar que se usa esa versión o posterior [Upstream].
- **Base de datos ausente**: el script requiere `MEA.dat` y las bases auxiliares en su directorio [Upstream].

## Advertencias

- No flashear ni modificar la BIOS del host a partir de una imagen analizada; el análisis es de solo lectura [Propuesto].
- Tratar las imágenes de terceros como datos no confiables y analizarlas en una máquina virtual aislada [Propuesto].
- La validación de firmas RSA y checksums que ofrece la herramienta no equivale a una verificación de Secure Boot ni a una auditoría de la cadena de arranque [Upstream].
- La base de datos incluida puede quedar desactualizada; contrastar la versión antes de concluir que un firmware es desconocido [Upstream].
- La comprobación automática de actualizaciones está activa por defecto; en un laboratorio sin red, usar `-duc` [Upstream].

## Referencias

- Repositorio: https://github.com/platomav/MEAnalyzer
- Releases: https://github.com/platomav/MEAnalyzer/releases
- README: https://github.com/platomav/MEAnalyzer/blob/master/README.md
- Script principal: https://github.com/platomav/MEAnalyzer/blob/master/MEA.py
- Changelog: https://github.com/platomav/MEAnalyzer/blob/master/Changelog.txt

## Limitaciones

- Solo se soportan las familias y versiones enumeradas en el README; otras no están contempladas [Upstream].
- No se instaló ni ejecutó en el Atlas; los comandos son documentales y requieren revisión humana.
- El paquete de referencia del expediente (1.273.0) no coincide con la release verificada (1.312.0 r378); la actualización no se ha validado [Propuesto].
- El análisis no certifica la seguridad del firmware ni la ausencia de modificaciones maliciosas.