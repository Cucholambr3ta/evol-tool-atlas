# Python Keylogger (GiacomoLaw) · Guía técnica

Ficha del lote E3-02 de EVOL Tool Atlas. Release documentada: **3.0.0** (2021-03-18); la versión publicada en PyPI es **2.7.3** (2018-12-20), que coincide con el expediente. Fuentes consultadas el 2026-11-26.

> Esta guía documenta un registrador de pulsaciones educativo con fines **defensivos y de investigación**. Su uso solo es legítimo sobre equipos propios o con autorización expresa, en un entorno aislado. Capturar la entrada de terceros sin consentimiento es ilegal en la mayoría de las jurisdicciones.

Convención de procedencia:

- **[Upstream]** tomado del README del repositorio `GiacomoLaw/Keylogger` (variante Linux).
- **[Upstream-código]** derivado de `linux/keylogger.py` y `linux/requirements.txt`.
- **[Distribución]** tomado de PyPI.
- **[Propuesto]** procedimiento redactado para el Atlas a partir de las fuentes.
- Nada de esta guía se instaló ni ejecutó en el Atlas. Esta guía documenta la variante Linux.

## Identidad del proyecto

- Repositorio vigente: https://github.com/GiacomoLaw/Keylogger (no archivado), con variantes para Windows, Linux y macOS; sitio https://simple-keylogger.github.io/.
- Licencia MIT (LICENSE.txt, Copyright 2017 Giacomo Lawrance).
- Última release `3.0.0` (2021-03-18); último commit en `master` `b04a1255419d` (2025-08-05). El valor histórico del inventario `2.7.3` coincide con la etiqueta 2.7.3, el paquete PyPI `keylogger` 2.7.3.

## Requisitos

- Variante Linux: un sistema con Python 3 y servidor gráfico **X11** (pyxhook usa python-xlib).
- Permisos para capturar eventos de X en la sesión actual.
- No se declara soporte de Wayland.

## Dependencias

Según `linux/requirements.txt` y el empaquetado [Upstream-código, Distribución]:

- `pyxhook==1.0.0` (enganche de teclado para X11), que a su vez requiere `python-xlib`.
- El paquete PyPI `keylogger` declara la dependencia `xlib` (python-xlib), base de pyxhook.

## Instalación

Desde el repositorio, instalando las dependencias de la variante Linux [Upstream]:

```bash
git clone https://github.com/GiacomoLaw/Keylogger.git
cd Keylogger/linux
pip3 install -r requirements.txt
```

Alternativa mínima documentada [Upstream]:

```bash
pip3 install pyxhook
```

Por distribución [Distribución]: la variante Linux se publica en PyPI como el paquete `keylogger` 2.7.3; puede instalarse con `pip3 install keylogger`.

## Plataformas

- El README declara Windows, Linux y macOS mediante variantes separadas [Upstream].
- La variante Linux documentada aquí requiere un entorno gráfico X11 [Upstream-código].
- En PyPI, la variante Linux se distribuye como paquete `keylogger` (sin ruedas específicas de plataforma) [Distribución].
- No hay soporte de Wayland declarado ni verificado.

## Verificación

Comprobar que Python y la dependencia están disponibles [Propuesto]:

```bash
python3 --version
python3 -c "import pyxhook; print('pyxhook disponible')"
```

Si el `import` no falla, el enganche de teclado para X11 está instalado.

## Configuración

El script no usa un archivo de configuración; el nombre del registro se genera a partir de la fecha y la hora en el directorio de trabajo [Upstream-código, `linux/keylogger.py`]. Para fijar la ubicación del registro conviene ejecutar el script desde el directorio deseado [Propuesto]:

```bash
mkdir -p ~/laboratorio-keylog
cd ~/laboratorio-keylog
```

El comportamiento (archivo con marca de tiempo, salto de línea en Intro) está fijado en el código y no se parametriza por línea de comandos en la versión documentada.

## Primer uso

Prueba controlada en el equipo propio [Upstream]:

1. Situarse en el directorio de la variante Linux con `cd Keylogger/linux`.
2. Iniciar el registrador en segundo plano con `nohup python3 keylogger.py &` y anotar el PID que imprime.
3. Teclear una frase sintética de prueba en la sesión gráfica.
4. Detener el proceso con `fg` y `Ctrl+C`, o con `kill PID`, y abrir el archivo `.log` generado con la fecha y la hora.

## Comandos

La variante Linux se controla con comandos del sistema, no con opciones propias [Upstream]:

- `python3 keylogger.py`: inicia la captura en primer plano.
- `nohup python3 keylogger.py &`: inicia la captura en segundo plano y devuelve el PID.
- `fg` seguido de `Ctrl+C`: trae el proceso al primer plano y lo detiene.
- `kill <PID>`: detiene el proceso por su identificador, por ejemplo `kill 12529`.

## Entradas

- Eventos de teclado capturados del servidor X11 mediante pyxhook.

## Salidas

- Un archivo de texto con nombre `DD-MM-AAAA|HH:MM.log` en el directorio de trabajo, con las pulsaciones registradas y un salto de línea por cada Intro [Upstream-código].

## Errores y solución de problemas

- `ModuleNotFoundError: No module named 'pyxhook'`: instalar la dependencia con `pip3 install pyxhook` o `pip3 install -r requirements.txt`.
- No se registra nada o falla el enganche: la sesión no usa X11 (por ejemplo Wayland); pyxhook requiere X11.
- El archivo de registro aparece en un directorio inesperado: se crea en el directorio de trabajo; ejecutar el script desde la carpeta deseada.

## Advertencias

- Un registrador de pulsaciones captura **credenciales e información privada**: proteger y borrar el archivo de registro tras las pruebas.
- El propio README recuerda que el repositorio es «for educational purposes only»; úsese solo sobre equipos propios o con autorización, nunca sobre terceros.
- Realizar las pruebas en un entorno aislado y sin introducir contraseñas reales.
- La versión del repositorio (3.0.0) difiere de la empaquetada (2.7.3); fijar y registrar la versión usada.

## Referencias

- Repositorio: https://github.com/GiacomoLaw/Keylogger
- Guía Linux: https://github.com/GiacomoLaw/Keylogger/blob/master/linux/README.md
- Código Linux: https://github.com/GiacomoLaw/Keylogger/blob/master/linux/keylogger.py
- Paquete PyPI (keylogger): https://pypi.org/project/keylogger/
- Dependencia pyxhook (PyPI): https://pypi.org/project/pyxhook/

## Limitaciones

- Solo la variante Linux está documentada aquí; depende de X11 y no cubre Wayland.
- Proyecto educativo y mínimo: no gestiona mapas de teclado ni modificadores de forma completa.
- Divergencia de versiones entre el repositorio (3.0.0) y la distribución (2.7.3).
- No se instaló ni ejecutó la herramienta en el Atlas; los procedimientos proceden del README y del código.
