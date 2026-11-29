# logkeys · Guía técnica

Ficha del lote E3-02 de EVOL Tool Atlas. Release documentada: **0.2.0** (publicada 2019-10-15); hay commits posteriores en `master` (hasta `98aac72`, 2022-12-21) sin release. Fuentes consultadas el 2026-11-26.

> Esta guía documenta una herramienta de registro de pulsaciones con fines **defensivos y de investigación**. Su uso solo es legítimo sobre equipos propios o con autorización expresa, en un entorno aislado. Capturar pulsaciones de terceros sin consentimiento es ilegal en la mayoría de las jurisdicciones.

Convención de procedencia:

- **[Upstream]** tomado del README, el INSTALL o el manual del repositorio `kernc/logkeys`.
- **[Upstream-código]** derivado del código (`src/usage.cc`, `configure.ac`).
- **[Distribución]** tomado del empaquetado de Debian/Ubuntu.
- **[Propuesto]** procedimiento redactado para el Atlas a partir de las fuentes.
- Nada de esta guía se compiló ni ejecutó en el Atlas.

## Identidad del proyecto

- Repositorio vigente: https://github.com/kernc/logkeys (no archivado), descrito como «A GNU/Linux keylogger that works!».
- Doble licencia a elección del usuario: GPL-3.0-or-later o WTFPL-2.0-or-later (COPYING).
- Última release `0.2.0` (2019-10-15); último commit en `master` `98aac72b91bc` (2022-12-21). El valor histórico del inventario `97.98aac72` corresponde a 97 commits con cabeza `98aac72` (`git describe`).

## Requisitos

- Un sistema GNU/Linux con el subsistema de entrada del núcleo (`/dev/input/eventX`).
- Privilegios de root para leer los dispositivos de entrada y para instalar.
- Una configuración regional (locale) UTF-8 para una transcripción correcta de los caracteres.

## Dependencias

Según el INSTALL y `configure.ac` [Upstream]:

- Compilación: `build-essential` (o `base-devel` en Arch), `autoconf`, `automake`.
- El paquete `kbd` (aporta `dumpkeys`), requerido por `configure.ac`.
- En ejecución: `procps`/`procps-ng` (aporta `ps`) y `kbd`.

Instalación de dependencias por distribución [Upstream, INSTALL]:

```bash
# Debian/Ubuntu
sudo apt install build-essential autotools-dev autoconf kbd
# Arch Linux
sudo pacman -S base-devel kbd
```

## Instalación

Compilación desde el repositorio [Upstream, INSTALL]:

```bash
git clone https://github.com/kernc/logkeys.git
cd logkeys
./autogen.sh
cd build
../configure
make
sudo make install
```

El directorio `build/` mantiene limpios los directorios raíz y `src`. `make install` instala el binario, los manuales y los scripts.

Por distribución [Distribución]: Debian empaquetó una versión antigua (0.1.0-1 en squeeze) y Ubuntu/Raspbian distribuyeron ramas 0.1.1a; estas versiones son muy anteriores a la release 0.2.0, por lo que para una versión reciente se recomienda la compilación desde el repositorio.

## Plataformas

- GNU/Linux exclusivamente: depende de `/dev/input/eventX` y de `dumpkeys`/`ps` [Upstream-código].
- No funciona en Windows, macOS ni BSD.
- No hay una lista formal de distribuciones soportadas; el INSTALL da instrucciones para Debian/Ubuntu, openSUSE, Fedora/Red Hat/CentOS y Arch Linux.

## Verificación

Tras instalar, comprobar la versión y la ayuda [Upstream-código, `src/usage.cc`]:

```bash
logkeys --help
man logkeys
```

`--help` imprime el uso y, al final, `logkeys version:` con la versión compilada. Una prueba manual segura sobre el propio equipo [Upstream]:

```bash
touch test.log
sudo logkeys --start --output test.log
tail --follow test.log
```

Al teclear en otra terminal, las pulsaciones deben aparecer en `test.log`; detener con `sudo logkeys --kill`.

## Configuración

logkeys no usa un archivo de configuración; su comportamiento se fija con opciones [Upstream-código]:

- Archivo de registro: `--output FILE` (por defecto `/var/log/logkeys.log`, no legible por otros).
- Mapa de teclado: `--us-keymap` para `en_US`, o `--keymap FILE` para un mapa propio.
- Dispositivo: `--device eventX` cuando la detección automática falla.
- Marcas de tiempo: `--no-timestamps` o `--timestamp-every`.

Si los caracteres salen mal, exportar y corregir el mapa [Upstream]:

```bash
logkeys --export-keymap my_lang.keymap
logkeys --start --keymap my_lang.keymap
```

## Primer uso

Prueba controlada sobre el equipo propio [Upstream]:

1. Crear el archivo de registro con `touch test.log`.
2. Arrancar la captura con `sudo logkeys --start --output test.log` (añadir `-u` si el teclado es US).
3. Seguir el registro en otra terminal con `tail --follow test.log` y teclear para comprobar que las pulsaciones coinciden.
4. Detener el proceso con `sudo logkeys --kill` y revisar el contenido del registro.

## Comandos

Opciones principales [Upstream-código, `src/usage.cc`]:

- `logkeys -s, --start`: inicia la captura de pulsaciones.
- `logkeys -k, --kill`: detiene el proceso en ejecución.
- `logkeys -o, --output=FILE`: archivo de salida (o `-` para la salida estándar).
- `logkeys -d, --device=FILE`: dispositivo de entrada `eventX` a usar.
- `logkeys -m, --keymap=FILE` y `-u, --us-keymap`: mapa de teclado.
- `logkeys --export-keymap=FILE`: exporta el mapa configurado y termina.
- `logkeys --no-func-keys`, `--no-timestamps`, `--timestamp-every`, `--no-daemon`: variantes de registro y ejecución.

Ejemplos documentados: `logkeys -s -m mylang.map -o ~/.secret-keys.log`, `logkeys -s -d event6`, `logkeys -k`.

## Entradas

- Eventos de teclado leídos del dispositivo `/dev/input/eventX`.
- Opcionalmente, un archivo de mapa de teclado (`--keymap`).

## Salidas

- Un archivo de registro con las pulsaciones transcritas (por defecto `/var/log/logkeys.log`).
- Con `--export-keymap`, un archivo de mapa de teclado editable.
- Con `--post-http`, el registro enviado a una URL como `multipart/form-data`.

## Errores y solución de problemas

- `Error opening input event device '/dev/input/event-1'` o registro con solo las marcas de inicio/fin: el dispositivo detectado es incorrecto; determinar el `eventX` correcto leyendo cada `/dev/input/eventX` como root y usar `--device` [Upstream].
- Caracteres erróneos (por ejemplo símbolos extraños): el mapa de teclado no coincide; exportar con `--export-keymap`, corregir y usar `--keymap`.
- Problemas con Shift/AltGr al iniciar en X: el README sugiere trabajar en una terminal virtual (por ejemplo tty) para exportar el mapa.
- Falta de permisos: la lectura de `/dev/input` y la instalación requieren root.

## Advertencias

- Un registrador de pulsaciones captura **credenciales e información privada**: proteger el archivo de registro con los mismos controles que un secreto y borrarlo tras las pruebas.
- Úsese solo sobre equipos propios o con autorización expresa; capturar la entrada de terceros sin consentimiento es ilegal en la mayoría de las jurisdicciones.
- El README advierte literalmente «Abuse the output of this software wisely» y que los scripts `llk`/`llkk` se instalan con bit setuid root; revisar antes de usarlos.
- Realizar las pruebas en un entorno aislado y sin introducir contraseñas reales.

## Referencias

- Repositorio: https://github.com/kernc/logkeys
- Instalación: https://github.com/kernc/logkeys/blob/master/INSTALL
- Documentación: https://github.com/kernc/logkeys/blob/master/docs/Documentation.md
- Licencia: https://github.com/kernc/logkeys/blob/master/COPYING
- Opciones en código: https://github.com/kernc/logkeys/blob/master/src/usage.cc
- Mapas de teclado: https://github.com/kernc/logkeys/blob/master/docs/Keymaps.md
- Paquete Debian (histórico): https://sources.debian.org/src/logkeys/

## Limitaciones

- Solo GNU/Linux sobre el subsistema de entrada del núcleo; sin soporte específico documentado para Wayland ni para otros sistemas operativos.
- Release estable de 2019 con commits posteriores sin release; mantenimiento bajo.
- La exactitud de la transcripción depende del mapa de teclado y del locale; un mapa incorrecto produce salida errónea.
- No se compiló ni ejecutó la herramienta en el Atlas; los procedimientos proceden de la documentación y del código.
