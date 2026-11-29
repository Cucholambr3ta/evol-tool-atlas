# Mission Planner · Guía técnica

Ficha del lote E3-03 de EVOL Tool Atlas. Repositorio `ArduPilot/MissionPlanner`; release estable **1.3.83** (2025-09-10); compilación Linux de desarrollo `linux-latest` (2026-09-29); último commit `1a3612200303` (2026-11-25). Licencia GPL-3.0. Fuentes consultadas el 2026-11-28.

> Esta guía documenta el uso de Mission Planner con fines de **laboratorio y simulación**. No se debe operar una aeronave real, armar motores ni conectar un vehículo sin autorización, supervisión y un procedimiento de seguridad. El Atlas no ejecutó la aplicación.

Convención de procedencia:

- **[Upstream]** tomado del README, del README de Linux o de la documentación de ArduPilot.
- **[Propuesto]** procedimiento redactado para el Atlas a partir de las fuentes.
- Nada de esta guía se instaló ni ejecutó en el Atlas.

## Requisitos

- **Windows:** instalador MSI oficial; no se documenta una versión mínima de Windows en el README [Upstream].
- **GNU/Linux x86_64:** Mono 6.8 o superior, `libgdiplus`, fuentes, ensamblados `libmono-system-*`, `libgl1` con un driver OpenGL (GLX) y una sesión X11 o XWayland [Upstream].
- **Android:** APK publicado en Play Store [Upstream].
- Permisos para acceder al puerto serie; en Linux, pertenencia al grupo `dialout` [Upstream].
- Para compilar desde código: .NET 10 SDK, `mono-devel` y `rsync` [Upstream].
- Un vehículo simulado (SITL) o un banco de laboratorio; nunca una aeronave real para las pruebas del Atlas.

## Acceso o Instalación

**Windows** [Upstream]:

1. Descargar `MissionPlanner-1.3.83.msi` desde la release estable.
2. Ejecutar el instalador y aceptar las dependencias que solicite.
3. Abrir Mission Planner desde el menú de inicio y comprobar que aparece la ventana principal.

**GNU/Linux x86_64** [Upstream]:

1. Descargar `MissionPlanner-linux-x86_64.tar.gz` y su archivo `.sha256` desde la release `linux-latest`.
2. Verificar el checksum con `sha256sum -c MissionPlanner-linux-x86_64.tar.gz.sha256`.
3. Extraer el archivo con `tar -xzf MissionPlanner-linux-x86_64.tar.gz`.
4. Ejecutar `./MissionPlanner-linux-x86_64/run.sh` desde una sesión X11 o XWayland.

Instalación de dependencias en Ubuntu 22.04/24.04 o Debian [Upstream]:

```sh
sudo apt update
sudo apt install mono-runtime ca-certificates-mono libgdiplus fonts-dejavu-core \
  libmono-system-windows-forms4.0-cil libmono-system-web-extensions4.0-cil \
  libmono-system-management4.0-cil libmono-system-servicemodel4.0a-cil \
  libmono-system-data-entity4.0-cil libmono-system-net-http4.0-cil \
  libgl1 libgl1-mesa-dri
```

## Plataformas

- **Windows:** plataforma principal; el README recomienda Visual Studio 2022 para compilar [Upstream].
- **GNU/Linux:** archivo x86_64 con Mono; no todas las funciones están disponibles [Upstream].
- **Android:** APK en Play Store [Upstream].
- **macOS e iOS:** soporte experimental; el README recomienda usar la versión de Windows mediante Boot Camp o Parallels [Upstream].
- No se declara compatibilidad nativa con otras arquitecturas ni con contenedores sin entorno gráfico.

## Verificación

Comprobar el checksum del archivo Linux y arrancar la aplicación [Upstream]:

```sh
sha256sum -c MissionPlanner-linux-x86_64.tar.gz.sha256
./MissionPlanner-linux-x86_64/run.sh
```

El README de Linux documenta una prueba automática de arranque que carga FlightData y comprueba controles sin conectar un vehículo [Upstream]:

```sh
DISPLAY=:101 ./Linux/run.sh --self-test
```

Para depurar un fallo de arranque en Linux, el README sugiere `MONO_LOG_LEVEL=debug ./run.sh` [Upstream].

## Configuración

- **Mapas y elevación:** elegir proveedor de mapas y caché offline en la interfaz; en Linux los datos se guardan en `~/.local/share/Mission Planner/` [Upstream].
- **Privacidad:** desactivar estadísticas anónimas en `Config > Planner > OptOut Anon Stats` [Upstream].
- **Servicios externos:** el README enumera los servicios consultados (firmware, mapas, metadatos, SRTM) y cómo desactivar algunos desde `missionplanner.exe.config` [Upstream].
- **Puerto serie:** seleccionar el puerto y el baudrate en la ventana de conexión; en Linux, confirmar que el usuario pertenece a `dialout` [Upstream].
- **Simulación:** usar SITL y una conexión UDP local para las prácticas del Atlas [Propuesto].

## Primer uso

Práctica segura con SITL, sin hardware real [Propuesto]:

1. Arrancar un SITL de ArduPilot en la máquina de laboratorio.
2. Abrir Mission Planner y seleccionar la conexión UDP del SITL.
3. Pulsar el botón de conectar y comprobar que la ventana de Flight Data muestra actitud y telemetría simuladas.
4. Revisar la pestaña de mensajes y confirmar que no hay errores de conexión.
5. No armar motores ni cargar una misión real; limitarse a observar la interfaz.

## Interfaz y Flujo

La ventana principal agrupa las vistas de uso habitual [Upstream]:

- **Flight Data:** actitud, HUD, telemetría y mensajes en tiempo real.
- **Flight Plan:** editor de waypoints y misión sobre el mapa.
- **Initial Setup:** calibraciones y configuración inicial del vehículo.
- **Config/Tuning:** parámetros avanzados y ajuste.
- **Simulation:** opciones de simulación SITL.
- **Menús superiores:** conexión, selección de modelo, idioma, temas y ayuda.

El flujo típico es conectar el vehículo o SITL, revisar Flight Data, planificar en Flight Plan y validar parámetros en Config/Tuning [Upstream]. En el Atlas solo se contempla el flujo con SITL.

## Entradas

- Telemetría por puerto serie, UDP o radio telemetría [Upstream].
- Archivos de misión y waypoints en formatos compatibles con ArduPilot [Upstream].
- Archivos de parámetros y registros de datos (`*.log`, `*.bin`) [Upstream].
- Mapas, datos de elevación SRTM y metadatos descargados de servicios externos [Upstream].
- Coordenadas y datos introducidos por el usuario en el editor de misión [Upstream].

## Salidas

- Misiones y waypoints guardados o exportados [Upstream].
- Registros de vuelo y telemetría para análisis posterior [Upstream].
- Archivos de parámetros y capturas de configuración [Upstream].
- Informes y gráficos del analizador de registros [Upstream].
- Caché de mapas y elevación en el directorio de datos del usuario [Upstream].

## Errores

- **`mono` no encontrado o versión antigua:** instalar Mono 6.8 o superior y las dependencias del README de Linux [Upstream].
- **Fallo de OpenGL/GLX al abrir el HUD:** revisar el driver OpenGL y usar una sesión X11 o XWayland [Upstream].
- **No aparece la ventana:** confirmar que hay un servidor X y que `DISPLAY` apunta a él [Upstream].
- **No se puede abrir el puerto serie:** verificar el dispositivo y la pertenencia al grupo `dialout` [Upstream].
- **Faltan fuentes o `libgdiplus`:** instalar `fonts-dejavu-core` y `libgdiplus` [Upstream].
- **Fallo de checksum del archivo Linux:** volver a descargar el archivo y su `.sha256` [Propuesto].

## Advertencias

- No operar aeronaves reales, armar motores ni ejecutar misiones desde el Atlas [Propuesto].
- Usar SITL o un banco de laboratorio y mantener una supervisión humana [Propuesto].
- La aplicación consulta servicios externos; revisar la privacidad y la política de datos antes de usarla [Upstream].
- La compilación Linux es un artefacto de desarrollo y no equivale a la release estable de Windows [Upstream].
- La licencia GPL-3.0 impone obligaciones si se redistribuye una versión modificada [Upstream].

## Referencias

- Repositorio: https://github.com/ArduPilot/MissionPlanner
- Releases: https://github.com/ArduPilot/MissionPlanner/releases
- Documentación: https://ardupilot.org/planner/
- README de Linux: https://github.com/ArduPilot/MissionPlanner/blob/master/Linux/README.md
- Licencia: https://github.com/ArduPilot/MissionPlanner/blob/master/COPYING.txt

## Limitaciones

- No todas las funciones están disponibles en GNU/Linux; el README lo advierte explícitamente [Upstream].
- macOS e iOS son experimentales y no se recomiendan para usuarios sin experiencia [Upstream].
- No se instaló ni ejecutó en el Atlas; los pasos son documentales y requieren revisión humana.
- La aplicación depende de servicios externos para mapas, firmware y elevación; su disponibilidad y sus términos pueden cambiar.
- El Atlas no valida la seguridad operacional de una misión ni la idoneidad de un vehículo real.