# MetaCoretex · Guía técnica

Ficha del lote E3-04 de EVOL Tool Atlas. Proyecto SourceForge `metacoretex`; versión **0.8.0** (2013); fork **MetaCoretex-NG** (2013); licencia **BSD**. Fuentes consultadas el 2026-11-29.

> Este guía documenta un framework de escaneo de vulnerabilidades de bases de datos con fines de **investigación y auditoría en laboratorio aislado**. No se debe ejecutar contra bases de datos ajenas sin autorización expresa. El escaneo puede afectar rendimiento y disponibilidad.

Convención de procedencia:

- **[Upstream]** tomado de SourceForge, MetaCoretex-NG, Bugtraq/LWN.
- **[Upstream-código]** derivado de CVS SourceForge (solo lectura).
- **[Propuesto]** procedimiento redactado para el Atlas a partir de las fuentes.
- Nada de esta guía se instaló ni ejecutó en el Atlas.

## Requisitos

- **JVM** compatible: Java 1.4+ (versión original); Java 8+ (MetaCoretex-NG) [Upstream].
- **Drivers JDBC Type 4** de los motores objetivo (MySQL, Oracle, PostgreSQL, SQL Server, DB2, etc.) en classpath [Upstream].
- **Permisos de red** para conectar a bases de datos objetivo (puerto 3306, 1521, 5432, 1433, etc.) [Upstream].
- **Credenciales de acceso** autorizadas, preferiblemente cuentas de solo lectura / auditoría [Propuesto].
- **Espacio en disco** para reportes XML y knowledge base [Upstream].

## Dependencias

- **JRE/JDK** compatible (Java 1.4+ original; Java 8+ para MetaCoretex-NG) [Upstream].
- **Drivers JDBC Type 4** por motor: MySQL (mysql-connector-java), Oracle (ojdbc), PostgreSQL (postgresql-jdbc), SQL Server (mssql-jdbc), DB2 (db2jcc) [Upstream].
- **tools.jar** (JDK, no JRE) para Probe Generator [Upstream-código].
- **Ant** (opcional, para build desde CVS) [Upstream-código].

## Plataformas

- **Java 1.4+** (versión original): Windows, Linux, macOS, Solaris, AIX, HP-UX [Upstream].
- **Java 8+** (MetaCoretex-NG): Windows, Linux, macOS, BSD, cualquier plataforma con JVM 8+ [Upstream].
- **Arquitecturas**: x86, x86_64, ARM (donde JVM esté disponible) [Upstream].
- **CVS de solo lectura** en SourceForge; sin binarios oficiales recientes [Upstream].

## Instalación

**Versión original (SourceForge CVS, solo lectura)** [Upstream-código]:

```bash
# CVS de solo lectura en SourceForge
cvs -d :pserver:anonymous@metacoretex.cvs.sourceforge.net:/cvsroot/metacoretex login
cvs -z3 -d :pserver:anonymous@metacoretex.cvs.sourceforge.net:/cvsroot/metacoretex co metacoretex
cd metacoretex
# Compilar con javac (requiere sun javac para probe generator)
```

**MetaCoretex-NG (SourceForge, 2013)** [Upstream]:

```bash
# Descargar ZIP desde SourceForge Files
wget https://sourceforge.net/projects/metacoretex/files/latest/download -O metacoretex-ng.zip
unzip metacoretex-ng.zip
cd metacoretex-ng
# Requiere Java 8+ y javac para probe generator
```

**Distribución Linux de pruebas de penetración** (paquete precompilado) [Upstream]:

```bash
pacman -S metacoretex
# Versión 0.8.0; instala JAR y dependencias
```

## Verificación

Verificar que el JAR principal existe y muestra ayuda [Propuesto]:

```bash
java -jar metacoretex.jar -h
# O para MetaCoretex-NG
java -jar metacoretex-ng.jar --help
```

Verificar drivers JDBC disponibles en classpath [Propuesto]:

```bash
# Listar drivers JDBC disponibles
java -cp ".:jdbc-drivers/*" com.metacoretex.Main --list-drivers
```

## Configuración

MetaCoretex usa **archivos de configuración XML** para scans [Upstream]:

- `scan-config.xml` — define target, credenciales, probes a ejecutar, opciones por probe.
- `probes.xml` — registra probes disponibles y sus opciones configurables.
- `report-config.xml` — formato de salida XML, schema, destino.

Ejemplo mínimo `scan-config.xml` [Upstream]:

```xml
<scan>
  <target>
    <jdbc-url>jdbc:mysql://localhost:3306/testdb</jdbc-url>
    <driver>com.mysql.jdbc.Driver</driver>
    <username>auditor</username>
    <password>readonly</password>
  </target>
  <probes>
    <probe class="com.metacoretex.probes.MySQLVersionProbe"/>
    <probe class="com.metacoretex.probes.AnonymousAccessProbe"/>
    <probe class="com.metacoretex.probes.DefaultAccountsProbe"/>
  </probes>
  <output format="xml" file="scan-report.xml"/>
</scan>
```

Los probes pueden definir **opciones configurables** (puerto, timeout, umbrales) declaradas en su clase [Upstream].

## Primer uso

Escaneo básico de versión y acceso anónimo en MySQL local [Propuesto]:

1. **Preparar classpath** con driver MySQL:
   ```bash
   cp mysql-connector-java-8.0.33.jar lib/
   ```

2. **Ejecutar scan** con config mínima:
   ```bash
   java -cp "metacoretex.jar:lib/*" com.metacoretex.Main \
     -config scan-mysql.xml \
     -output report.xml
   ```

3. **Ver reporte XML**:
   ```bash
   xmllint --format scan-report.xml
   ```

Para MetaCoretex-NG (Java 8+) [Upstream]:

1. **Ejecutar scan directo** con parámetros CLI:
   ```bash
   java -jar metacoretex-ng.jar \
     -target jdbc:postgresql://localhost:5432/db \
     -user auditor -pass readonly \
     -probes VersionProbe,AnonymousProbe \
     -output report.xml
   ```

Para MetaCoretex-NG (Java 8+) [Upstream]:

```bash
java -jar metacoretex-ng.jar \
  -target jdbc:postgresql://localhost:5432/db \
  -user auditor -pass readonly \
  -probes VersionProbe,AnonymousProbe \
  -output report.xml
```

## Probes (Módulos de escaneo)

Probes incluidos en distribución base [Upstream]:

| Probe | Función |
|-------|---------|
| `VersionProbe` | Detecta versión y edición del motor |
| `AnonymousAccessProbe` | Prueba acceso sin credenciales |
| `DefaultAccountsProbe` | Prueba cuentas por defecto (root/admin/sa) |
| `WeakPasswordProbe` | Prueba contraseñas débiles conocidas |
| `PrivilegeEscalationProbe` | Detecta escalada de privilegios |
| `XpCmdShellProbe` (MSSQL) | Prueba xp_cmdshell habilitado |
| `OraclePackageProbe` | Escanea paquetes PL/SQL vulnerables |

Probes adicionales en MetaCoretex-NG [Upstream]: `MySQLUserEnum`, `PostgreSQLConfigAudit`, `OracleListenerProbe`.

## Knowledge Base (KB)

Cada target tiene una **KB per-target** que probes comparten [Upstream]:

- Almacena **strings** y **referencias a objetos** (conexiones JDBC, result sets).
- Probe A crea conexión → guarda en KB → Probe B reusa conexión.
- Acceso via `kb.put("key", object)` / `kb.get("key")`.
- Persiste solo en memoria durante el scan.

## Probe Generator (Generador de probes)

Wizard para crear probes simples sin escribir Java a mano [Upstream]:

```bash
java -jar metacoretex.jar -probe-generator
# GUI: selecciona tipo (SQL query, banner grab, etc.)
# Genera .java compila con sun javac → .class cargable dinámicamente
```

Requiere `tools.jar` (JDK, no JRE) para compilación dinámica [Upstream-código].

## Comandos

| Comando / Opción | Función documentada |
|---|---|
| `java -jar metacoretex.jar -h` | Muestra ayuda y uso [Propuesto] |
| `java -jar metacoretex.jar -config <file>` | Ejecuta scan con archivo de configuración XML [Propuesto] |
| `java -jar metacoretex.jar -target <jdbc-url> -user <u> -pass <p>` | Escaneo directo con parámetros CLI (MetaCoretex-NG) [Upstream] |
| `java -jar metacoretex.jar -probe-generator` | Inicia Probe Generator GUI [Upstream] |
| `java -jar metacoretex.jar -list-drivers` | Lista drivers JDBC detectados en classpath [Propuesto] |
| `java -jar metacoretex.jar -list-probes` | Lista probes disponibles [Propuesto] |
| `java -jar metacoretex.jar -output <file>` | Define archivo de salida para reporte XML [Propuesto] |
| `java -cp "metacoretex.jar:lib/*" com.metacoretex.Main` | Invocación manual clase principal [Propuesto] |

## Entradas

- **Archivo de configuración XML** (`scan-config.xml`): target JDBC, credenciales, lista de probes, opciones de salida [Upstream].
- **Archivo de probes** (`probes.xml`): registro de probes disponibles y opciones [Upstream].
- **Drivers JDBC**: JARs de drivers Type 4 en classpath (`-cp` o `lib/`) [Upstream].
- **Credenciales**: usuario/contraseña o archivo de propiedades para autenticación [Upstream].
- **Parámetros CLI** (MetaCoretex-NG): `-target`, `-user`, `-pass`, `-probes`, `-output` [Upstream].

## Salidas

- **Reporte XML** (`scan-report.xml`): hallazgos por probe, severidad, evidencia, timestamp [Upstream].
- **Schema XSD** (`report-schema.xsd`): validación de reporte XML [Upstream].
- **Knowledge Base** (memoria): objetos compartidos entre probes (conexiones, result sets) [Upstream].
- **Probe Generator**: código fuente Java `.java` y `.class` compilado para probes personalizados [Upstream].
- **Logs**: salida stdout/stderr con progreso, errores, warnings [Propuesto].

## Reportes

Salida **XML** con schema público [Upstream]:

```xml
<scan-report>
  <target>jdbc:mysql://host:3306/db</target>
  <timestamp>2026-11-29T10:00:00Z</timestamp>
  <findings>
    <finding probe="AnonymousAccessProbe" severity="HIGH">
      <description>Anonymous access granted to database 'test'</description>
      <evidence>GRANT USAGE ON *.* TO ''@'%'</evidence>
    </finding>
  </findings>
</scan-report>
```

Schema XSD disponible en `report-schema.xsd` [Upstream].

## Errores

- **`ClassNotFoundException: com.mysql.jdbc.Driver`** — driver JDBC no en classpath; agregar JAR a `-cp` [Propuesto].
- **`Communications link failure`** — host/puerto incorrecto, firewall, o MySQL no escucha en red [Propuesto].
- **`Access denied for user`** — credenciales inválidas o usuario sin permisos [Propuesto].
- **`No suitable driver found`** — JDBC URL malformada o driver no registrado [Propuesto].
- **`tools.jar not found`** (probe generator) — usar JDK, no JRE; `tools.jar` en `$JAVA_HOME/lib` [Upstream-código].
- **`UnsupportedClassVersionError`** — JAR compilado para Java mayor al JRE instalado [Propuesto].

## Advertencias

- **Legal**: Escanear bases de datos ajenas sin autorización escrita es ilegal en la mayoría de jurisdicciones [Propuesto].
- **Impacto**: Probes de contraseñas/acceso pueden bloquear cuentas, llenar logs, causar DoS [Propuesto].
- **Credenciales**: Usar cuentas de **solo lectura** / auditoría; nunca cuentas admin/root [Propuesto].
- **Red**: Ejecutar desde red aislada / laboratorio; no cruzar segmentos sin autorización [Propuesto].
- **Versión beta**: Proyecto en beta desde 2003; probes pueden tener falsos positivos/negativos [Upstream].
- **Sin mantenimiento**: Última actividad 2013; probes pueden no detectar vulnerabilidades modernas [Upstream].

## Referencias

- SourceForge Project: https://sourceforge.net/projects/metacoretex/
- SourceForge Files: https://sourceforge.net/projects/metacoretex/files/
- CVS Read-only: https://sourceforge.net/p/metacoretex/code/
- MetaCoretex-NG: http://metacoretex-ng.sourceforge.net/
- Documentación NG: http://metacoretex-ng.sourceforge.net/docs.html
- Probes NG: http://metacoretex-ng.sourceforge.net/probes.html
- Bugtraq Announcement (2003): https://lwn.net/Articles/55297/
- Paquete de distribución de pruebas de penetración: https://security-distro.org/database.html

## Limitaciones

- Proyecto en **beta** desde 2003; sin releases formales; sin mantenimiento activo desde 2013.
- **Solo motores relacionales** con drivers JDBC Type 4; sin soporte NoSQL (MongoDB, Redis, etc.).
- **Probes limitados** a los incluidos o desarrollados a medida (requiere Java).
- **Sin autenticación moderna** (Kerberos, LDAP, OAuth, IAM, certificates).
- **Sin soporte TLS/SSL** configurado en probes base (depende de driver JDBC).
- **CVS de solo lectura** en SourceForge; sin migración a Git; historia fragmentada.
- **Java 1.4+** original; MetaCoretex-NG requiere Java 8+; sin soporte módulos JPMS.
- **Probe generator** requiere JDK (tools.jar), no funciona con JRE.
- No se instaló ni ejecutó en el Atlas; guía documental, requiere revisión humana.