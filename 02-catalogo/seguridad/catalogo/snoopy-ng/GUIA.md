# Snoopy-ng · Guía técnica

Ficha del lote E3-03 de EVOL Tool Atlas. Repositorio `sensepost/snoopy-ng`; README versión **2.0**; último commit **eac73f5** (2015-07-27); sin releases. Licencia CC BY-NC-SA 4.0 (uso no comercial). Fuentes consultadas el 2026-11-28.

> **Herramienta sensible.** Snoopy-ng es un framework de recolección distribuida de datos de red. Esta guía es **documental y defensiva**: no contiene un procedimiento para interceptar comunicaciones de terceros ni para desplegar sensores fuera de un laboratorio autorizado. Su uso solo es legítimo sobre redes propias o con autorización expresa y conforme a la ley aplicable.

Convención de procedencia:

- **[Upstream]** tomado del README o del instalador.
- **[Upstream-código]** derivado de `snoopy.py`, `install.sh` o `LICENSE.txt`.
- **[Propuesto]** procedimiento redactado para el Atlas a partir de las fuentes.
- Nada de esta guía se instaló ni ejecutó en el Atlas.

## Requisitos

- Sistema GNU/Linux con Python 2.7 y privilegios de root [Upstream].
- Adaptador WiFi con soporte de monitor mode para los plugins inalámbricos [Upstream].
- Opcionalmente GPS, módem 3G y adaptador Bluetooth para los plugins correspondientes [Upstream].
- Base de datos local SQLite o un servidor compatible con SQLAlchemy [Upstream].
- Espacio para la base `snoopy.db`, los logs y los datos sincronizados.
- Una red de laboratorio propia o autorizada; ningún dispositivo de terceros.

## Dependencias

`install.sh` instala paquetes del sistema con `apt-get` y módulos de Python con `pip` [Upstream-código]:

- Sistema: `python-setuptools`, `python2.7-dev`, `libpcap0.8-dev`, `ppp`, `tcpdump`, `python-serial`, `sqlite3`, `python-requests`, `iw`, `build-essential`, `python-bluez`, `python-flask`, `python-gps`, `python-dateutil`, `libxml2-dev`, `libxslt-dev`, `mitmproxy` y `aircrack-ng`.
- Python: `SQLAlchemy==0.7.4`, `requests==0.14.2`, `httplib2`, `BeautifulSoup`, `publicsuffix`, `pyinotify`, `netifaces`, `dnslib`, `smspdu`, una versión parcheada de `scapy`, `pylibpcap` y `dpkt`.

El script principal usa `urllib2`, `SQLAlchemy` y una sintaxis propia de Python 2, por lo que no funciona con Python 3 [Upstream-código].

## Instalación

Clonar el repositorio y revisar el instalador antes de ejecutarlo [Propuesto]:

```sh
git clone https://github.com/sensepost/snoopy-ng.git
cd snoopy-ng
sed -n '1,120p' install.sh
```

El README documenta la instalación con `install.sh`, que debe ejecutarse como root y modifica el sistema [Upstream]:

```sh
sudo bash install.sh
```

El instalador crea enlaces en `/usr/bin` para `snoopy` y `snoopy_auth`, copia `sakis3g`, instala dependencias y escribe la ruta de la base en `transforms/db_path.conf` [Upstream-código]. No se debe ejecutar en un equipo de producción ni sin revisar antes los paquetes que instala.

## Plataformas

El README indica que Snoopy se probó en **Kali 1.05** y **Ubuntu 12.04**, y que sistemas similares deberían funcionar [Upstream]. Requiere Linux, Python 2.7 y utilidades de red; no se declara compatibilidad con Windows, macOS ni con distribuciones actuales sin Python 2. Los plugins inalámbricos dependen de adaptadores y controladores concretos [Upstream].

## Verificación

Comprobar que el comando quedó instalado y que Python 2 está disponible [Propuesto]:

```sh
python2 --version
snoopy --help
```

Listar los plugins disponibles sin ejecutar ninguno [Upstream]:

```sh
snoopy --list
```

La opción `-i` o `--list` muestra los plugins y sus parámetros; `-ii` y `-iii` amplían la información [Upstream]. Esta comprobación no inicia la captura ni abre interfaces en modo monitor.

## Configuración

Snoopy-ng se configura con opciones de línea de comandos y con la ruta de la base en `transforms/db_path.conf` [Upstream-código]:

- `-d <nombre>` o `--drone` identifica el nodo sensor [Upstream].
- `-l <lugar>` o `--location` identifica la ubicación [Upstream].
- `-m <plugin[:params]>` o `--plugin` carga uno o varios plugins en orden [Upstream].
- `-b <url>` o `--dbms` define la base de datos en formato SQLAlchemy [Upstream].
- `-s <url>` o `--server` activa la sincronización con un servidor [Upstream].
- `-k <clave>` o `--key` proporciona la clave del nodo para sincronizar [Upstream].
- `-f` o `--flush` vacía la base local después de sincronizar [Upstream].

Para un laboratorio sin plugins inalámbricos, se puede usar el plugin `example`, que genera números aleatorios y no toca la red [Upstream].

## Primer uso

Práctica segura con el plugin `example`, sin captura de red [Propuesto]:

```sh
snoopy -v -m example:x=1 -d laboratorio -l laboratorio
```

Detener el proceso con `Ctrl+C` y revisar la base local [Propuesto]:

```sh
sqlite3 snoopy.db ".tables"
```

El README documenta el mismo flujo con `--plugin example:x=1,v=True` y explica que los plugins se inician en el orden indicado [Upstream]. El Atlas no ejecuta plugins WiFi, Bluetooth o GSM contra redes reales.

## Comandos

| Opción | Función documentada |
|---|---|
| `snoopy --help` | Muestra todas las opciones de ejecución [Upstream] |
| `snoopy --list` | Lista plugins y parámetros; `-ii`/`-iii` amplían [Upstream] |
| `-m`, `--plugin` | Carga un plugin con parámetros `clave=valor` [Upstream] |
| `-d`, `--drone` | Nombre del nodo sensor [Upstream] |
| `-l`, `--location` | Ubicación del nodo [Upstream] |
| `-b`, `--dbms` | Base de datos en formato SQLAlchemy [Upstream] |
| `-s`, `--server` | Servidor de sincronización [Upstream] |
| `-k`, `--key` | Clave del nodo para sincronizar [Upstream] |
| `-f`, `--flush` | Vacía la base local tras sincronizar [Upstream] |
| `snoopy_auth --create <nodo>` | Crea una cuenta de sincronización en el servidor [Upstream] |

## Entradas

- Datos generados por los plugins cargados: WiFi, Bluetooth, GSM, GPS, sysinfo, heartbeat, cookie thief o example [Upstream].
- Parámetros de cada plugin en formato `clave=valor` [Upstream].
- Nombre y ubicación del nodo, clave de sincronización y URL del servidor [Upstream].
- Base de datos local o remota configurada con `--dbms` [Upstream].
- Adaptadores y sensores compatibles con los plugins elegidos [Upstream].

## Salidas

- Base local `snoopy.db` en SQLite por defecto [Upstream].
- Tablas creadas para todos los plugins, aunque no se carguen [Upstream-código].
- Registro `snoopy.log` y mensajes en consola [Upstream-código].
- Datos sincronizados con un servidor mediante el plugin `server` [Upstream].
- Transformaciones y entidades para Maltego en el directorio `transforms/` [Upstream].

## Errores

- **`python2: command not found`**: el sistema no tiene Python 2; el proyecto no funciona con Python 3 [Upstream-código].
- **Fallo de `apt-get` en `install.sh`**: la distribución no tiene los paquetes esperados o no hay red [Upstream-código].
- **Conflicto de versiones de SQLAlchemy o requests**: el instalador fija versiones antiguas; no actualizarlas sin revisar el código [Upstream-código].
- **Plugin sin adaptador compatible**: el plugin WiFi o Bluetooth no encuentra el dispositivo o el controlador [Upstream].
- **Error de base de datos**: revisar la URL de `--dbms` y los permisos del archivo SQLite [Upstream].
- **Licencia no aceptada**: en la primera ejecución el script pide aceptar la licencia y crea `.acceptedlicense` [Upstream-código].

## Advertencias

- No interceptar comunicaciones de terceros ni recopilar datos personales; usar solo redes propias o con autorización expresa [Propuesto].
- La licencia CC BY-NC-SA 4.0 prohíbe el uso comercial; para uso comercial se requiere una licencia separada de SensePost [Upstream].
- Python 2.7 y varias dependencias están sin soporte; el proyecto es histórico y no debe desplegarse en producción [Propuesto].
- Los plugins inalámbricos pueden interferir con redes y dispositivos; mantener el laboratorio aislado y coordinado [Propuesto].
- Tratar la base de datos y los logs como datos sensibles; cifrarlos o eliminarlos al terminar [Propuesto].

## Referencias

- Repositorio: https://github.com/sensepost/snoopy-ng
- README: https://github.com/sensepost/snoopy-ng/blob/master/README.md
- Licencia: https://github.com/sensepost/snoopy-ng/blob/master/LICENSE.txt
- Instalador: https://github.com/sensepost/snoopy-ng/blob/master/install.sh

## Limitaciones

- Proyecto histórico sin releases ni mantenimiento desde 2015; la compatibilidad actual no está verificada [Upstream].
- Depende de Python 2.7 y de versiones antiguas de scapy, SQLAlchemy y requests [Upstream-código].
- No se instaló ni ejecutó en el Atlas; los comandos son documentales y requieren revisión humana [Propuesto].
- El Atlas no valida la legalidad ni la seguridad de un despliegue real; no se incluye un procedimiento de interceptación.