# SkyJack · Guía técnica

Ficha del lote E3-03 de EVOL Tool Atlas. Repositorio `samyk/skyjack`; último commit **24e3878** (2017-11-21); sin releases ni licencia declarada. Proyecto original de 2013, con una actualización de 2015 para drones 3D Robotics. Fuentes consultadas el 2026-11-28.

> **Herramienta sensible.** SkyJack describe técnicas de interferencia y toma de control de drones Parrot AR.Drone. Esta guía es **documental y defensiva**: no contiene un procedimiento operativo de intrusión, no explica cómo interrumpir comunicaciones de terceros y no debe ejecutarse sobre equipos ajenos. Su uso solo es legítimo sobre drones propios o con autorización expresa, en un laboratorio aislado y conforme a la ley aplicable.

Convención de procedencia:

- **[Upstream]** tomado del README o del sitio del autor.
- **[Upstream-código]** derivado de `skyjack.pl` y de `drone_control/`.
- **[Propuesto]** comprobación redactada para el Atlas a partir de las fuentes.
- Nada de esta guía se instaló ni ejecutó en el Atlas.

## Requisitos

- Sistema GNU/Linux con Perl y privilegios de root o `sudo` [Upstream].
- Un adaptador inalámbrico con soporte de monitor mode e inyección, y un segundo adaptador para la conexión [Upstream].
- Un Parrot AR.Drone 1 o 2 de laboratorio, propiedad del investigador o con autorización expresa [Upstream].
- `aircrack-ng`, `node.js` y `node-ar-drone` instalados [Upstream].
- Aislamiento de radiofrecuencia y ausencia de drones o redes de terceros en el entorno de prueba.

## Dependencias

- **Perl**, para ejecutar `skyjack.pl` [Upstream-código].
- **aircrack-ng**: `airmon-ng`, `aireplay-ng` y `airodump-ng` [Upstream-código].
- **node.js** y **node-ar-drone**, usados por `drone_control/drone_pwn.js` [Upstream].
- **dhclient**, **iwconfig** e **ifconfig**, invocados por el script [Upstream-código].
- Dos adaptadores inalámbricos y, opcionalmente, una Raspberry Pi para el montaje descrito por el autor [Upstream].

## Instalación

Clonar el repositorio y revisar su contenido sin ejecutar el script [Propuesto]:

```sh
git clone https://github.com/samyk/skyjack.git
cd skyjack
ls -1 skyjack.pl drone_control
```

Instalar las dependencias del sistema y el módulo de control [Upstream]:

```sh
sudo apt-get install perl aircrack-ng nodejs npm
npm install ar-drone
```

El README no publica un instalador ni un paquete; la instalación se limita a clonar el repositorio y preparar las dependencias [Upstream]. No se debe instalar en un equipo de producción ni en una máquina con adaptadores conectados a redes ajenas.

## Plataformas

El README describe Linux, una Raspberry Pi y adaptadores Alfa/Edimax [Upstream]. No se declara compatibilidad con Windows ni macOS. El script depende de utilidades de red de Linux y de `sudo`, por lo que su portabilidad no está documentada [Upstream-código].

## Verificación

Comprobar la sintaxis del script Perl y la disponibilidad de las herramientas, sin ejecutar la lógica de red [Propuesto]:

```sh
perl -c skyjack.pl
node --version
aircrack-ng --help >/dev/null && echo "aircrack-ng disponible"
```

`perl -c` solo compila y comprueba la sintaxis; no pone interfaces en modo monitor ni envía tráfico [Propuesto]. Si `perl -c` informa un error, revisar la versión de Perl y las rutas del script.

## Configuración

El script toma tres argumentos posicionales [Upstream-código]:

1. Interfaz de monitor e inyección (por defecto `wlan1`).
2. Interfaz gestionada para conectarse al drone (por defecto `wlan0`).
3. Ruta del control JavaScript (por defecto `drone_control/drone_pwn.js`).

La lista de prefijos OUI de drones está codificada en `skyjack.pl` [Upstream-código]. No hay archivo de configuración externo. Para una revisión documental, basta con leer esas constantes y la lista de comandos invocados; no es necesario modificar el script ni ejecutarlo.

## Primer uso

Inspeccionar el script y el control JavaScript sin ejecutar la lógica de red [Propuesto]:

```sh
sed -n '1,80p' skyjack.pl
node --check drone_control/drone_pwn.js
grep -n "airmon\|aireplay\|airodump\|nodejs" skyjack.pl
```

Estas comprobaciones permiten documentar dependencias, argumentos y flujo general. El Atlas **no** proporciona un procedimiento para ejecutar el script contra un drone real ni para reproducir la deautenticación.

## Comandos

| Elemento | Descripción documentada |
|---|---|
| `perl skyjack.pl <iface_mon> <iface_managed> [control.js]` | Firma de invocación que el script acepta; el Atlas no la ejecuta [Upstream-código] |
| `perl -c skyjack.pl` | Comprueba la sintaxis sin ejecutar [Propuesto] |
| `node --check drone_control/drone_pwn.js` | Comprueba la sintaxis del control JavaScript [Propuesto] |
| `aircrack-ng --help` | Confirma que la suite está instalada [Propuesto] |
| `npm install ar-drone` | Instala el módulo de control usado por el proyecto [Upstream] |

La firma de invocación se documenta solo para identificar los argumentos que el código espera. No se describe cómo seleccionar un objetivo, cómo deautenticar a su propietario ni cómo tomar el control; esas acciones quedan fuera del alcance del Atlas.

## Entradas

- Dos interfaces inalámbricas: una para monitor/inyección y otra para la conexión [Upstream-código].
- La ruta del control JavaScript que se ejecutará con node [Upstream-código].
- Un Parrot AR.Drone de laboratorio, encendido y dentro del alcance autorizado [Upstream].
- Adaptadores y controladores compatibles con monitor mode e inyección [Upstream].

## Salidas

- Mensajes de progreso en la consola del script [Upstream-código].
- Archivos CSV temporales en `/tmp/dronestrike*` con redes y clientes observados [Upstream-código].
- La salida del control node-ar-drone, que no se ejecuta en el Atlas [Upstream-código].
- Posibles efectos sobre la red inalámbrica del drone de laboratorio, que deben contenerse en el entorno de prueba [Propuesto].

## Errores

- **`Can't run airodump`**: `airodump-ng` no está instalado o no está en `PATH` [Upstream-código].
- **Interfaz no válida o sin monitor mode**: el adaptador o su controlador no soportan el modo necesario [Upstream].
- **`nodejs` no encontrado**: falta node.js o el binario tiene otro nombre en la distribución [Upstream-código].
- **Módulo `ar-drone` ausente**: `npm install ar-drone` no se ejecutó o falló [Upstream].
- **Permisos insuficientes**: el script invoca `sudo` y requiere privilegios elevados [Upstream-código].
- **Sin drone en el entorno**: no se detectan redes Parrot y el script no encuentra objetivos [Upstream-código].

## Advertencias

- La interferencia y la toma de control de un drone ajeno pueden ser ilegales y peligrosas; no ejecutar fuera de un laboratorio autorizado [Propuesto].
- El proyecto es histórico (2013-2017) y no tiene mantenimiento ni licencia declarada; su reuso jurídico es indeterminado [Upstream].
- No se proporcionan procedimientos de intrusión, vuelo, seguimiento ni evasión; la guía solo documenta identidad, dependencias y comprobaciones seguras [Propuesto].
- No conectar adaptadores a redes de terceros ni operar cerca de personas, aeropuertos o infraestructura crítica [Propuesto].
- Los archivos CSV temporales pueden contener identificadores de red; tratarlos como datos sensibles y eliminarlos al terminar [Propuesto].

## Referencias

- Repositorio: https://github.com/samyk/skyjack
- README: https://github.com/samyk/skyjack/blob/master/README.md
- Script principal: https://github.com/samyk/skyjack/blob/master/skyjack.pl
- Sitio del autor: https://samy.pl/skyjack/

## Limitaciones

- Proyecto sin releases, sin licencia y sin mantenimiento desde 2017; la compatibilidad actual no está verificada [Upstream].
- Depende de Parrot AR.Drone 1/2 y de un entorno Linux con dos adaptadores; no se declara soporte para otros drones [Upstream].
- No se instaló ni ejecutó en el Atlas; las comprobaciones son documentales y requieren revisión humana [Propuesto].
- El Atlas no valida la seguridad, legalidad ni eficacia de una operación real; no se incluye un procedimiento operativo.