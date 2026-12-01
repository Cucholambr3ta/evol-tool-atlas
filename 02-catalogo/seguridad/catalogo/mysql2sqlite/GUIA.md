# mysql2sqlite · Guía técnica

Ficha del lote E3-04 de EVOL Tool Atlas. Gist original `@esperlu/943776` (2011); repositorio canónico `mysql2sqlite/mysql2sqlite` (2015); fork principal `@dumblob/mysql2sqlite`; licencia **MIT** (declarada 2016-05-11 retrospectivamente). Fuentes consultadas el 2026-11-29.

> Esta guía documenta la conversión de volcado MySQL a SQLite3 con fines de **migración y análisis en laboratorio**. No se debe ejecutar sobre volcado de producción sin respaldo y validación exhaustiva de la salida.

Convención de procedencia:

- **[Upstream]** tomado del gist original, repositorio canónico, forks principales.
- **[Upstream-código]** derivado del script awk `mysql2sqlite.sh`.
- **[Propuesto]** procedimiento redactado para el Atlas a partir de las fuentes.
- Nada de esta guía se instaló ni ejecutó en el Atlas.

## Requisitos

- **Sistema POSIX** con `awk` (gawk, mawk o nawk recomendado) y shell `sh`/`bash` [Upstream].
- **mysqldump** (cliente MySQL/MariaDB) para generar volcado compatible [Upstream].
- **sqlite3** instalado y en `PATH` [Upstream].
- **Volcado MySQL** generado con opciones específicas (ver Primer uso) [Upstream].
- **Espacio en disco** para volcado SQL intermedio y base SQLite resultante [Propuesto].

## Dependencias

- **awk**: gawk (recomendado), mawk, o nawk; script probado con gawk/mawk [Upstream].
- **shell POSIX**: sh, bash, dash, zsh compatible [Upstream].
- **mysqldump**: cliente MySQL/MariaDB 5.5+ para generar volcado compatible [Upstream].
- **sqlite3**: versión 3.7+ para cargar salida (soporte FOREIGN KEY, PRAGMA) [Upstream].
- **coreutils**: cat, echo, printf estándar [Upstream].

## Plataformas

- **Linux**: cualquier distribución con gawk/mawk, mysqldump, sqlite3 [Upstream].
- **macOS**: bash/zsh, gawk (brew install gawk), mysqldump, sqlite3 [Upstream].
- **BSD** (FreeBSD, OpenBSD, NetBSD): awk nativo, mysqldump, sqlite3 [Upstream].
- **Windows**: WSL2, Git Bash, Cygwin, MSYS2 (requiere awk, mysqldump, sqlite3) [Upstream].
- **POSIX compliance**: script escrito en awk/Shell POSIX; portable a cualquier sistema conforme [Upstream].

## Instalación

**Desde gist original (script único)** [Upstream]:

```bash
# Descargar script
curl -L -o mysql2sqlite.sh https://gist.githubusercontent.com/esperlu/943776/raw/mysql2sqlite.sh
chmod +x mysql2sqlite.sh
```

**Desde repositorio canónico (converge forks)** [Upstream]:

```bash
git clone https://github.com/mysql2sqlite/mysql2sqlite.git
cd mysql2sqlite
# Script principal: mysql2sqlite (awk script)
chmod +x mysql2sqlite
# O copiar a PATH
sudo cp mysql2sqlite /usr/local/bin/
```

**Desde fork principal @dumblob** [Upstream]:

```bash
git clone https://github.com/dumblob/mysql2sqlite.git
cd mysql2sqlite
# Incluye unit_tests.sh y patches adicionales
```

**Codeberg (fleckwerk/mysql2sqlite)** [Upstream]:

```bash
git clone https://codeberg.org/fleckwerk/mysql2sqlite.git
```

## Verificación

Verificar que el script es ejecutable y muestra uso [Propuesto]:

```bash
./mysql2sqlite --help 2>&1 | head
# O si es awk script:
awk -f mysql2sqlite --help 2>&1 | head
```

Verificar dependencias [Propuesto]:

```bash
which awk mysqldump sqlite3
# gawk/mawk recomendado
awk --version | head -1
```

Ejecutar pruebas unitarias (repo canónico) [Upstream]:

```bash
cd mysql2sqlite
./unit_tests.sh
# Ejecuta suite de pruebas sobre volcados de ejemplo
```

## Configuración

`mysql2sqlite` no usa archivo de configuración; el comportamiento se controla vía:

1. **Opciones de mysqldump** (obligatorias) [Upstream]:
   ```bash
   mysqldump --compatible=ansi --skip-extended-insert --compact [opciones] dbname
   ```

2. **Variables de entorno awk** (opcional) [Upstream-código]:
   - `FS=",$"` — separador de campos (hardcoded en script)
   - `INT_MAX_HALF` — límite entero para SQLite (auto-detectado)

3. **Opciones de sqlite3** (salida) [Upstream]:
   ```bash
   sqlite3 database.sqlite < dump.sqlite.sql
   # O pipe directo:
   ./mysql2sqlite dump.sql | sqlite3 database.sqlite
   ```

## Primer uso

Conversión básica de base de datos MySQL a SQLite3 [Propuesto]:

```bash
# 1. Generar volcado MySQL compatible
mysqldump --compatible=ansi --skip-extended-insert --compact \
  -u usuario -p basedatos > dump_mysql.sql

# 2. Convertir a SQLite3
./mysql2sqlite dump_mysql.sql > dump_sqlite.sql

# 3. Cargar en SQLite3
sqlite3 basedatos.sqlite < dump_sqlite.sql

# O pipe directo (recomendado para grandes volúmenes):
mysqldump --compatible=ansi --skip-extended-insert --compact -u user -p db | \
  ./mysql2sqlite | sqlite3 basedatos.sqlite
```

Conversión solo esquema (sin datos) [Upstream]:

```bash
mysqldump --no-data --compatible=ansi --skip-extended-insert --compact -u user -p db | \
  ./mysql2sqlite | sqlite3 esquema.sqlite
```

## Qué convierte el script

| Elemento MySQL | Conversión SQLite |
|---|---|
| `CREATE TABLE` | `CREATE TABLE` (tipos mapeados) |
| `AUTO_INCREMENT` | Removido (SQLite usa ROWID implícito) |
| `PRIMARY KEY` | `PRIMARY KEY` (preservado) |
| `KEY` / `INDEX` / `UNIQUE KEY` | Extraídos → `CREATE INDEX` tras INSERTs |
| `FOREIGN KEY` | **No soportado en gist original**; sí en repo canónico |
| `AUTO_INCREMENT` | Removido (warning en repo canónico) |
| `ENUM('a','b')` / `SET('a','b')` | `TEXT` (sin validación de valores) |
| `CHARACTER SET utf8` | Removido |
| `COLLATE utf8_general_ci` | Removido / `COLLATE BINARY` (repo canónico) |
| `DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` | Removido |
| `UNSIGNED` | Removido |
| `COMMENT '...'` | Removido (gist) / Soportado (repo canónico) |
| `INSERT INTO ... VALUES (...),(...),...` | Soportado (multi-row INSERT) |
| `TRIGGER` | Pasado tal cual (puede fallar por sintaxis) |
| `VIEW` | Saltado (repo canónico) / Pasado (gist) |
| `CREATE DATABASE` / `USE` | Ignorados |
| Hex `0xABCDEF...` >16 chars | Truncado a 16 chars + WARNING |

## Salida generada

El script genera en stdout [Upstream-código]:

```sql
PRAGMA synchronous = OFF;
PRAGMA journal_mode = MEMORY;
BEGIN TRANSACTION;

CREATE TABLE "tabla" (
  "id" INTEGER PRIMARY KEY,
  "nombre" TEXT,
  "email" TEXT
);

INSERT INTO "tabla" VALUES (1,'Juan','juan@ejemplo.com');
INSERT INTO "tabla" VALUES (2,'Ana','ana@ejemplo.com');

CREATE INDEX "tabla_idx_email" ON "tabla" ("email");

END TRANSACTION;
```

## Comandos

| Comando / Invocación | Función documentada |
|---|---|
| `./mysql2sqlite dump.sql > out.sql` | Convierte archivo volcado a SQL SQLite [Upstream] |
| `./mysql2sqlite dump.sql | sqlite3 db.sqlite` | Pipe directo a sqlite3 [Upstream] |
| `mysqldump ... | ./mysql2sqlite | sqlite3 db.sqlite` | Pipeline completo MySQL→SQLite [Upstream] |
| `./mysql2sqlite --help` | Muestra uso (si implementado) [Propuesto] |
| `awk -f mysql2sqlite dump.sql` | Invocación awk explícita [Upstream] |
| `./unit_tests.sh` | Ejecuta suite de pruebas (repo canónico) [Upstream] |

## Entradas

- **Archivo volcado MySQL** (stdin o archivo): salida de `mysqldump --compatible=ansi --skip-extended-insert --compact` [Upstream].
- **Opciones mysqldump**: `--compatible=ansi --skip-extended-insert --compact` (obligatorias) [Upstream].
- **Parámetros awk**: archivo de entrada (obligatorio); stdin `-` no soportado [Upstream-código].
- **Variables de entorno**: `FS=",$"` (separador campos), `INT_MAX_HALF` (auto-detectado) [Upstream-código].

## Salidas

- **SQL SQLite3** (stdout): sentencias PRAGMA, BEGIN/END TRANSACTION, CREATE TABLE, INSERT, CREATE INDEX, END TRANSACTION [Upstream-código].
- **PRAGMA**: `synchronous=OFF`, `journal_mode=MEMORY` para carga rápida [Upstream-código].
- **Transacción**: `BEGIN TRANSACTION` / `END TRANSACTION` envolviendo la totalidad [Upstream-código].
- **Tablas**: `CREATE TABLE` con tipos mapeados (INTEGER, TEXT, etc.) [Upstream-código].
- **Datos**: `INSERT INTO` con escaping de comillas, escapes, hex [Upstream-código].
- **Índices**: `CREATE INDEX` para cada KEY/INDEX/UNIQUE KEY extraído [Upstream-código].
- **Warnings stderr**: hex >16 chars truncados, case sensitivity issues, FOREIGN KEY no soportado [Upstream-código].

## Errores y warnings comunes

| Mensaje | Causa | Acción |
|---|---|---|
| `WARN Hex number trimmed` | Hex >16 chars (límite SQLite) | Revisar datos BLOB/hex; truncado a 16 chars |
| `WARN Potential case sensitivity issues` | Tabla con `IF NOT EXISTS` o `TEMPORARY` | Revisar nombres; SQLite case-insensitive por defecto |
| `empty input file` | Volcado vacío o mysqldump falló | Verificar mysqldump y credenciales |
| `no_END` | Argumentos incorrectos (stdin `-` no soportado) | Usar archivo, no `-` |
| `Syntax error near...` en sqlite3 | Trigger/Vista con sintaxis MySQL | Revisar y adaptar manualmente |
| `FOREIGN KEY constraint failed` | Datos violan integridad referencial | Validar datos origen; FK no recreadas en gist |

## Advertencias

- **Pérdida de integridad referencial**: FOREIGN KEY no se recrean (gist) / parciales (repo canónico) [Upstream-código].
- **Pérdida de precisión**: ENUM/SET→TEXT sin validar valores; UNSIGNED removido; hex >16 chars truncado [Upstream-código].
- **Triggers/Vistas**: Pueden fallar por sintaxis MySQL-specific (DEFINER, SQL SECURITY) [Upstream-código].
- **Encoding**: Script asume UTF-8; datos latin1/otros pueden corromperse [Propuesto].
- **Validación obligatoria**: Siempre revisar SQL generado antes de cargar en producción [Propuesto].
- **Backup obligatorio**: Nunca ejecutar sobre volcado de producción sin respaldo [Propuesto].
- **Gist original deprecado**: Usar repositorio canónico `mysql2sqlite/mysql2sqlite` [Upstream].

## Referencias

- Gist original: https://gist.github.com/esperlu/943776
- Repositorio canónico: https://github.com/mysql2sqlite/mysql2sqlite
- README canónico: https://github.com/mysql2sqlite/mysql2sqlite/blob/master/README.md
- Fork principal @dumblob: https://github.com/dumblob/mysql2sqlite
- Fork Codeberg: https://codeberg.org/fleckwerk/mysql2sqlite
- Licencia MIT: https://github.com/mysql2sqlite/mysql2sqlite/blob/master/LICENSE
- Fork Python (techouse): https://github.com/techouse/mysql-to-sqlite3
- Conversor online (brunocassol): https://github.com/brunocassol/mysql2sqlite

## Limitaciones

- **Sin FOREIGN KEY** en gist original (sí en repo canónico con patches).
- **Sin validación de tipos**: ENUM/SET→TEXT sin comprobar valores permitidos.
- **Sin migración de datos binarios/BLOB** >16 chars hex truncados.
- **Triggers/Vistas** pueden generar SQL inválido para SQLite.
- **Sin validación de datos**: No detecta valores inválidos para tipos convertidos.
- **Case sensitivity**: SQLite case-insensitive por defecto; MySQL case-sensitive en Linux.
- **Sin soporte para**: PARTITION, TABLESPACE, ENGINE, tablespaces, tablespaces.
- **Requiere revisión manual** de salida antes de uso en producción.
- **No se instaló ni ejecutó en el Atlas**; guía documental, requiere revisión humana.