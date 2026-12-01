# PgDBF · Guía técnica

Ficha del lote E3-04 de EVOL Tool Atlas. Repositorio `kstrauser/pgdbf`; versión **0.6.3+git20180121.4e84775** (Debian/Ubuntu); último commit **4e84775** (2020-06-18); licencia **GPL-3.0-or-later**. Fuentes consultadas el 2026-11-29.

> Esta guía documenta la conversión de tablas XBase/FoxPro (DBF/FPT) a PostgreSQL con fines de **migración y análisis en laboratorio**. No se debe ejecutar sobre datos de producción sin respaldo y validación de integridad.

Convención de procedencia:

- **[Upstream]** tomado de README, manpage, releases GitHub.
- **[Upstream-código]** derivado de `src/pgdbf.c`, `configure.ac`, `Makefile.am`.
- **[Propuesto]** procedimiento redactado para el Atlas a partir de las fuentes.
- Nada de esta guía se instaló ni ejecutó en el Atlas.

## Requisitos

**Compilación** [Upstream]:
- `gcc` / `clang` (C99)
- `autoconf`, `automake`, `libtool`, `m4`
- `make`
- `iconv` (opcional, para conversión encoding entrada→UTF-8)

**Runtime** [Upstream]:
- Solo libc estándar (glibc, musl, etc.)
- `iconv` (si se compila con soporte encoding)
- `psql` (cliente PostgreSQL) para importar salida

## Dependencias

**Compilación** [Upstream]:
- `gcc` / `clang` (C99)
- `autoconf`, `automake`, `libtool`, `m4`
- `make`
- `libiconv-dev` / `iconv` (opcional, para conversión encoding)

**Runtime** [Upstream]:
- Solo libc estándar (glibc, musl, etc.)
- `iconv` (si se compila con soporte encoding)
- `psql` (cliente PostgreSQL) para importar salida

## Plataformas

- **Linux**: glibc, musl; x86_64, ARM64, i386; kernels 2.6+ [Upstream].
- **macOS**: Intel (x86_64) y Apple Silicon (ARM64); Homebrew/MacPorts [Upstream].
- ***BSD**: FreeBSD, OpenBSD, NetBSD; ports/pkg [Upstream].
- **Windows**: Cygwin, MSYS2, WSL2; compilación nativa con MinGW [Upstream].
- **Arquitecturas**: x86 (32-bit), x86_64 (64-bit), ARM, PowerPC (big-endian) [Upstream].
- **Endianness**: little-endian (x86/ARM) y big-endian (PowerPC) [Upstream].

## Instalación

**Desde código fuente (GitHub)** [Upstream]:

```bash
git clone https://github.com/kstrauser/pgdbf.git
cd pgdbf
./configure
make
sudo make install
# Instala pgdbf en /usr/local/bin/pgdbf
```

**Opciones de configure** [Upstream-código]:

```bash
./configure --help
# --prefix=PREFIX         directorio instalación (default /usr/local)
# --with-iconv            habilita conversión encoding (requiere libiconv)
# --enable-debug          símbolos de debug
```

**Gestor de paquetes** [Upstream]:

```bash
# Debian / Ubuntu
sudo apt-get install pgdbf
# Versión 0.6.3+git20180121.4e84775

# macOS (Homebrew)
brew install pgdbf
# Versión stable 0.6.2

# FreeBSD
pkg install pgdbf

# Arch Linux (AUR)
yay -S pgdbf
```

**Desde tarball SourceForge (histórico)** [Upstream]:

```bash
wget https://sourceforge.net/projects/pgdbf/files/latest/download
tar xzf pgdbf-*.tar.gz
cd pgdbf-*
./configure && make && sudo make install
```

## Verificación

Verificar instalación y versión [Propuesto]:

```bash
pgdbf -h
# Muestra uso y opciones; sale código 0
```

Verificar versión compilada [Propuesto]:

```bash
pgdbf -h 2>&1 | head -1
# pgdbf 0.6.3+git20180121.4e84775 (o similar)
```

Probar con archivo DBF de ejemplo (si disponible) [Propuesto]:

```bash
# Descargar DBF de prueba (ej. desde repo test/)
wget https://github.com/kstrauser/pgdbf/raw/master/test/test.dbf
pgdbf -h test.dbf | head -20
# Debe mostrar CREATE TABLE y primeras filas COPY
```

## Configuración

`pgdbf` se configura exclusivamente vía **opciones de línea de comandos** [Upstream]. No usa archivo de configuración.

Opciones principales [Upstream] [Upstream-código]:

| Opción | Descripción |
|---|---|
| `-c` | Genera `CREATE TABLE` (default) |
| `-C` | Suprime `CREATE TABLE` |
| `-d` | Genera `DROP TABLE IF EXISTS` antes de CREATE (default) |
| `-D` | Suprime `DROP TABLE` |
| `-e` | Usa `DROP TABLE IF EXISTS` (PostgreSQL 8.2+) (default) |
| `-E` | No usa `IF EXISTS` (compatibilidad PG <8.2) |
| `-h` | Muestra ayuda y sale |
| `-m <archivo>` | Archivo memo (.fpt/.dbt) asociado |
| `-n` | Campos NUMERIC → tipo NUMERIC (default) |
| `-N` | Campos NUMERIC → tipo TEXT (datos sucios) |
| `-p` | Muestra barra de progreso |
| `-P` | No muestra progreso (default) |
| `-q` | Comilla identificadores (CREATE TABLE "tabla") |
| `-s <encoding>` | Encoding entrada (iconv) → UTF-8 |
| `-t` | Envuelve en transacción `BEGIN`/`COMMIT` (default) |
| `-T` | Sin transacción (no recomendado) |
| `-u` | `TRUNCATE TABLE` antes de COPY |
| `-U` | Sin TRUNCATE (default) |
| `-i <campo1,campo2>` | Ignora campos listados (v0.6.3+) |
| `<archivo.dbf>` | Archivo DBF de entrada (requerido) |
| `[indexcolumn...]` | Columnas para CREATE INDEX al final |

## Comandos

| Comando / Invocación | Función documentada |
|---|---|
| `pgdbf -h` | Muestra ayuda y opciones; sale código 0 |
| `pgdbf -m memo.fpt tabla.dbf` | Convierte DBF con memo a SQL PostgreSQL [Upstream] |
| `pgdbf -p -q -s CP1252 -m memo.fpt tabla.dbf` | Conversión con progreso, comillas, encoding CP1252 [Upstream] |
| `pgdbf -C -D tabla.dbf` | Solo esquema: CREATE TABLE + CREATE INDEX [Upstream] |
| `pgdbf -u -m memo.fpt tabla.dbf` | Recarga incremental: TRUNCATE + COPY [Upstream] |
| `pgdbf -i campo1,campo2 -m memo.fpt tabla.dbf` | Ignora campos problemáticos (v0.6.3+) [Upstream] |
| `pgdbf -s CP1252 tabla.dbf` | Conversión con conversión encoding CP1252→UTF-8 [Upstream] |
| `pgdbf -N tabla.dbf` | Fuerza campos NUMERIC a TEXT para datos sucios [Upstream] |
| `pgdbf -q tabla.dbf` | Comilla identificadores en SQL generado [Upstream] |
| `pgdbf -T tabla.dbf` | Sin transacción BEGIN/COMMIT [Upstream] |

## Primer uso

Conversión básica de tabla FoxPro con memo a PostgreSQL [Propuesto]:

```bash
# 1. Archivos: tabla.dbf + tabla.fpt (memo)
# 2. Convertir y cargar en PostgreSQL
pgdbf -m tabla.fpt tabla.dbf | psql -h localhost -U usuario -d basedatos

# Con progreso y comillas en identificadores
pgdbf -p -q -m tabla.fpt tabla.dbf | psql -U usuario -d basedatos
```

Conversión solo esquema (sin datos) [Upstream]:

```bash
pgdbf -C -D tabla.dbf | psql -U usuario -d basedatos
# Solo CREATE TABLE y CREATE INDEX
```

Conversión con encoding específico (ej. CP1252 → UTF-8) [Upstream]:

```bash
pgdbf -s CP1252 -m tabla.fpt tabla.dbf | psql -U usuario -d basedatos
```

Generar solo SQL a archivo (sin psql) [Propuesto]:

```bash
pgdbf -m tabla.fpt tabla.dbf > salida.sql
# Revisar salida.sql antes de ejecutar
psql -U usuario -d basedatos -f salida.sql
```

## Mapeo de tipos DBF → PostgreSQL

Según `src/pgdbf.c` [Upstream-código]:

| Tipo DBF (campo) | Descripción | Tipo PostgreSQL |
|---|---|---|
| `C` | Character | `VARCHAR(n)` |
| `N` | Numeric | `NUMERIC(p,s)` (`-n`) / `TEXT` (`-N`) |
| `F` | Float | `DOUBLE PRECISION` |
| `D` | Date | `DATE` |
| `T` | DateTime | `TIMESTAMP` |
| `L` | Logical | `BOOLEAN` |
| `M` | Memo | `TEXT` |
| `B` | Binary/Double | `DOUBLE PRECISION` (FoxPro) |
| `G` | General (OLE) | `TEXT` (salida vacía) |
| `@` | Timestamp | `TIMESTAMP` |
| `+` | AutoIncrement | `INTEGER` (autoindex 0x31/0x32) |
| `I` | Integer | `INTEGER` |
| `Y` | Currency | `NUMERIC` |
| `V` | Varchar | `VARCHAR` (ancho variable) |
| `0x31` / `0x32` | AutoIncrement flags | `INTEGER` (autoindex) |

**Notas de mapeo** [Upstream-código]:
- Tipo `B`: dBASE V binary vs FoxPro double → **usa FoxPro double**
- Tipo `G` (General/OLE): salida vacía (`TEXT` vacío); OLE no soportado
- Tipo `B` en dBASE V = binary object; en FoxPro = double → **usa interpretación FoxPro**
- Campo `+` (0x31/0x32) → `INTEGER` autoincrement (v0.6.3+)
- `-n` (default): `NUMERIC(p,s)` preservando precisión/escala
- `-N`: fuerza `TEXT` para datos numéricos sucios

## Memo Files (FPT/DBT)

FoxPro usa archivo `.fpt` (memo) separado [Upstream]:

```bash
# Tabla con memo: tabla.dbf + tabla.fpt
pgdbf -m tabla.fpt tabla.dbf | psql -U user -d db

# dBASE usa .dbt (memo)
pgdbf -m tabla.dbt tabla.dbf | psql -U user -d db
```

**Rendimiento con memo** [Upstream]:
- Memo files fragmentados → penalización severa de rendimiento
- **Recomendado**: colocar DBF+FPT en **RAM disk** o filesystem con cache agresivo (ZFS)
- Ejemplo: 160MB + memo fragmentado → 3 min en UFS2; 1.2 seg en RAM disk
- 280MB DBF + 660MB FPT → 1.3M rows en ~11 seg (120k rows/seg)

## Encoding y iconv

Conversión de encoding entrada → UTF-8 (requiere `iconv` en build) [Upstream]:

```bash
# CP1252 (Windows Western European) → UTF-8
pgdbf -s CP1252 tabla.dbf | psql ...

# ISO-8859-1 → UTF-8
pgdbf -s ISO-8859-1 tabla.dbf | psql ...

# CP437 (DOS) → UTF-8
pgdbf -s CP437 tabla.dbf | psql ...

# Lista encodings soportados
iconv --list | grep -i cp1252
```

Si `iconv` no disponible en build → bytes crudos (sin conversión) [Upstream-código].

## Transacciones y concurrencia

Por defecto, salida envuelta en `BEGIN`/`COMMIT` [Upstream]:

```sql
BEGIN;
SET statement_timeout=60000;
DROP TABLE IF EXISTS tabla;
CREATE TABLE tabla (...);
\COPY tabla FROM STDIN
...
\.
COMMIT;
CREATE INDEX idx ON tabla(col);
```

- **Transacción** asegura atomicidad: otros clientes ven datos viejos hasta COMMIT [Upstream].
- `-T` elimina transacción (no recomendado: tabla visible vacía durante COPY) [Upstream].
- `-u` añade `TRUNCATE TABLE` antes de COPY (útil para recarga) [Upstream].
- `-t`/` -T` controlan wrapper transacción [Upstream].

## Entradas

- **Archivo DBF** (requerido): tabla.dbf (XBase/FoxPro/dBASE) [Upstream].
- **Archivo memo** (opcional, `-m`): tabla.fpt (FoxPro) o tabla.dbt (dBASE) [Upstream].
- **Opciones de línea de comandos**: encoding (`-s`), memo (`-m`), campos a ignorar (`-i`), columnas índice [Upstream].
- **Encoding entrada** (`-s`): CP1252, ISO-8859-1, CP437, etc. (requiere iconv) [Upstream].
- **Columnas índice** (posicionales): nombres de columnas para CREATE INDEX al final [Upstream].

## Salidas

- **SQL PostgreSQL completo** (stdout): secuencia de sentencias lista para `psql`:
  - `BEGIN;` inicia transacción (default, configurable con `-t`/`-T`)
  - `SET statement_timeout=60000;` timeout para operaciones largas
  - `DROP TABLE IF EXISTS tabla;` (default, configurable con `-d`/`-D`, `-e`/`-E`)
  - `CREATE TABLE "tabla" (...);` con tipos mapeados (ver Mapeo de tipos) [Upstream]
  - `\COPY "tabla" FROM STDIN` seguido de filas en formato texto tabulado [Upstream]
  - `\.` termina el bloque COPY
  - `COMMIT;` cierra transacción
  - `CREATE INDEX "tabla_idx_col" ON "tabla" ("col");` para columnas índice [Upstream]

- **Transacción** (default): `BEGIN` / `COMMIT` envolviendo la totalidad; `-T` desactiva; `-t` fuerza [Upstream].
- **CREATE TABLE**: tipos mapeados según tabla de mapeo (VARCHAR, NUMERIC, DATE, TIMESTAMP, BOOLEAN, TEXT, DOUBLE PRECISION, INTEGER) [Upstream].
- **DROP TABLE**: `DROP TABLE IF EXISTS` (default, `-d`); `-D` suprime; `-e`/`E` controla `IF EXISTS` [Upstream].
- **COPY**: formato texto tabulado PostgreSQL (`\COPY ... FROM STDIN`); datos escapados según formato COPY [Upstream].
- **CREATE INDEX**: en columnas índice especificadas posicionalmente o PK detectada [Upstream].
- **Progreso** (`-p`): barra de progreso en stderr con porcentaje y ETA [Upstream].
- **Errores/warnings** (stderr): memo file errors, encoding errors, type warnings, COPY errors [Upstream].
- **Progreso stderr**: barra de progreso con porcentaje, filas procesadas, ETA estimado [Upstream].

## Ejemplos completos

**Migración completa tabla con memo a PostgreSQL remoto** [Propuesto]:

```bash
pgdbf -p -q -s CP1252 -m clientes.fpt clientes.dbf | \
  psql -h pg-servidor -U migracion -d produccion
```

**Migración solo esquema + índices** [Upstream]:

```bash
pgdbf -C -D clientes.dbf > esquema.sql
psql -U user -d db -f esquema.sql
```

**Recarga incremental (TRUNCATE + COPY)** [Upstream]:

```bash
pgdbf -u -m datos.fpt datos.dbf | psql -U user -d staging
```

**Ignorar campos problemáticos** (v0.6.3+) [Upstream]:

```bash
pgdbf -i campo_ole,campo_binario -m memo.fpt tabla.dbf | psql ...
```

**Salida a archivo para revisión** [Propuesto]:

```bash
pgdbf -p -m memo.fpt tabla.dbf > migracion.sql
# Revisar migracion.sql
psql -U user -d db -f migracion.sql
```

## Errores comunes

| Error | Causa | Solución |
|---|---|---|
| `Cannot open memo file` | Falta `.fpt`/`.dbt` o ruta incorrecta | Verificar `-m` y existencia archivo |
| `Invalid memo file` | FPT corrupto o versión incompatible | Verificar integridad; probar `-i` para ignorar campo memo |
| `iconv_open failed` | Encoding no soportado o iconv faltante | Verificar `-s`; instalar libiconv; recompilar |
| `DROP TABLE failed` | Tabla no existe o sin permisos | Usar `-E` (no IF EXISTS) o verificar permisos |
| `COPY failed: invalid input` | Datos inválidos para tipo (ej. NUMERIC con texto) | Usar `-N` (NUMERIC→TEXT) o limpiar datos origen |
| `Memo file too fragmented` | Rendimiento extremadamente lento | Mover DBF+FPT a RAM disk; usar ZFS |
| `Type B interpreted as double` | Tipo B ambiguo (FoxPro double) | Comportamiento documentado; revisar si esperado |

## Advertencias

- **Pérdida de datos**: Tipo `G` (General/OLE) → salida vacía; tipo `B` ambiguo usa FoxPro double [Upstream-código].
- **DROP TABLE por defecto**: Borra tabla destino existente; usar `-D` para evitar [Upstream].
- **Encoding**: Sin `iconv` compilado, bytes crudos pueden corromper UTF-8 [Upstream-código].
- **Memo fragmentados**: Degradan rendimiento severamente; usar RAM disk [Upstream].
- **Integridad referencial**: No valida FOREIGN KEY, CHECK, UNIQUE [Propuesto].
- **Tipos no mapeados**: Binary (dBASE V), OLE objects → pérdida [Upstream-código].
- **DROP TABLE por defecto**: Puede borrar datos de producción accidentalmente [Upstream].
- **No valida constraints**: CHECK, UNIQUE, NOT NULL (básico), triggers [Propuesto].
- **No se instaló ni ejecutó en el Atlas**; guía documental, requiere revisión humana.

## Referencias

- Repositorio: https://github.com/kstrauser/pgdbf
- Releases: https://github.com/kstrauser/pgdbf/releases
- README: https://github.com/kstrauser/pgdbf/blob/master/README.md
- Release Notes: https://github.com/kstrauser/pgdbf/blob/master/README.md#release-notes
- Manpage Debian: https://manpages.debian.org/unstable/pgdbf/pgdbf.1.en.html
- Homebrew: https://formulae.brew.sh/formula/pgdbf
- SourceForge (histórico): https://sourceforge.net/projects/pgdbf/
- Autor: Kirk Strauser <kirk@strauser.com>

## Limitaciones

- **Tipo B ambiguo**: dBASE V binary vs FoxPro double → usa FoxPro.
- **Tipo G (General/OLE)**: salida vacía; objetos OLE no soportados.
- **Sin FOREIGN KEY, CHECK, UNIQUE, triggers**: Solo CREATE TABLE/INDEX básicos.
- **Encoding**: Requiere iconv compilado; sin él, bytes crudos.
- **Memo fragmentados**: Degradan rendimiento; RAM disk recomendado.
- **DROP TABLE por defecto**: Riesgo de borrar datos destino.
- **Tipo B ambiguo**: dBASE V binary vs FoxPro double.
- **GENERAL/OLE**: Sin soporte; salida vacía.
- **No valida integridad referencial ni constraints complejas**.
- **No se instaló ni ejecutó en el Atlas**; guía documental, requiere revisión humana.