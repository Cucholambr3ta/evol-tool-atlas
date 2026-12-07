# Gitleaks · Guía técnica de uso seguro

**ID de catálogo:** AT-SEC-009 · **Categoría Atlas:** Pruebas y auditoría técnica · Secretos · **Tipo:** CLI  
**Versión de referencia verificada:** `v8.30.1` (release `2026-03-21`; rama `master` activa hasta `2026-11-25`)  
**Fecha de verificación documental:** 2026-12-07  
**Estado en este Atlas:** documentado hasta ATDS L3; no instalado ni ejecutado por EVOL Tool Atlas.  
**Convención:** `[Upstream]` documentación oficial `gitleaks/gitleaks` · `[Upstream-código]` código fuente `cmd/*.go` en tag `v8.30.1` · `[Propuesto]` ejemplos sintéticos sin secretos reales ni ejecución local.

> Aviso metodológico: EVOL Tool Atlas no descarga, instala ni ejecuta `gitleaks`. Todos los comandos y ejemplos siguientes emplean datos estrictamente sintéticos en rutas ficticias; la ficha conserva además `EV-AT-SEC-009-01` (prueba mínima histórica sobre ~55 bytes sin comando conservado, no acreditativa de L4).

## Introducción

`Gitleaks` inspecciona código fuente, árboles de directorios e historial completo de confirmaciones Git aplicando expresiones regulares configurables y umbrales de entropía para localizar secretos expuestos. Permite exportaciones en `json`, `csv`, `junit`, `sarif` o plantilla personalizada, líneas base de hallazgos aceptados (`--baseline-path`) y enmascarado controlado (`--redact`). `[Upstream]`

Conviene conocer una diferencia crítica respecto a documentación antigua: en el código fuente del tag `v8.30.1` (`cmd/detect.go` y `cmd/protect.go`), los subcomandos `detect` y `protect` figuran marcados como `Hidden: true` y **obsoletos** frente a la interfaz vigente `git`, `dir` y `stdin`. `[Upstream-código]`

## Requisitos

- Copia local autorizada del repositorio o directorio a inspeccionar dentro de un entorno con control de acceso estricto sobre los archivos de reporte resultantes. `[Propuesto]`
- Política definida de respuesta ante incidentes (rotación y revocación) antes de analizar historiales históricos reales, dado que detectar un secreto real exige acción posterior más allá de borrarlo del último commit. `[Upstream]`
- Configuración TOML revisada (`--config`, `GITLEAKS_CONFIG` o `.gitleaks.toml`) cuando se añadan reglas propias o excepciones justificadas. `[Upstream-código]`

## Dependencias

- Binario compilado autónomo (`gitleaks`) para `dir` y `stdin` sin dependencias de tiempo de ejecución adicionales. `[Upstream]`
- Cliente `git` disponible en el `PATH` del entorno cuando se utilice el subcomando `gitleaks git` (`cmd/git.go`). `[Upstream-código]`
- Toolchain de Go o motor de contenedores OCI únicamente si se opta por compilación desde fuente o contenedor oficial en lugar del binario de release verificado por checksum. `[Upstream]`

## Plataformas y compatibilidad

- **Linux (`amd64`, `arm64`, etc.), macOS y Windows:** binarios oficiales publicados por cada release en GitHub Releases (`checksums.txt` adjunto para verificación SHA-256). `[Upstream]`
- **Gestores e imágenes:** disponible vía Homebrew (`brew install gitleaks`), instalación Go por módulo fijado y contenedor oficial. `[Upstream]`

## Instalación manual

Método reproducible fijando exactamente la versión `v8.30.1` desde fuentes o binarios verificados (`[Upstream]` / `[Propuesto]`):

```bash
# Compilación fijando tag exacto v8.30.1 (en vez de @latest)
go install github.com/gitleaks/gitleaks/v8@v8.30.1
```

O bien descarga del tarball de la release `v8.30.1` verificando su archivo de sumas SHA-256 antes de ejecutarlo, o mediante Homebrew (`[Upstream]`):

```bash
brew install gitleaks
```

## Verificación de la instalación

Comprobar que el binario ejecutado coincide con `v8.30.1` y revisar los subcomandos activos en esa versión `[Upstream-código]`:

```bash
gitleaks version
gitleaks --help
gitleaks git --help
```

## Configuración

Orden de precedencia verificado en `cmd/root.go` de `v8.30.1` `[Upstream-código]`:

1. Flag CLI explícito `--config` / `-c <ruta.toml>`.
2. Variable de entorno `GITLEAKS_CONFIG` (ruta al archivo).
3. Variable `GITLEAKS_CONFIG_TOML` (contenido literal TOML en memoria).
4. Archivo `.gitleaks.toml` dentro de la ruta escaneada.
5. Si no existe ninguno, aplica `config/gitleaks.toml` integrado.

Para heredar reglas estándar agregando reglas o excepciones locales acotadas se usa `[extend]` con `useDefault = true`, revisando manualmente cada lista de exclusión para no ocultar hallazgos legítimos `[Upstream]`.

## Primer uso

1. Probar inicialmente sobre un flujo o directorio sintético de prueba usando siempre `--redact=100` para no imprimir posibles coincidencias en claro por consola `[Propuesto]`:

```bash
printf 'DEMO_KEY_SINTETICA=%s\n' "VALOR_FICTICIO_NO_VALIDO_0000" | gitleaks stdin --redact=100 --no-banner -v
```

2. Escanear un directorio estático (sin historial Git) emitiendo informe JSON redactado y código de salida explícito `[Upstream-código]` / `[Propuesto]`:

```bash
gitleaks dir ./corpus-sintetico --redact --report-format json --report-path gitleaks-dir.json --no-banner
```

3. Analizar un repositorio Git autorizado incluyendo su historial completo, revisando las coincidencias de forma restringida `[Upstream-código]`:

```bash
gitleaks git --redact --report-format sarif --report-path gitleaks-git.sarif /ruta/autorizada/repo
```

## Comandos y parámetros principales

Equivalencia oficial verificada directamente en `cmd/detect.go` y `cmd/protect.go` (`v8.30.1`) `[Upstream-código]`:

| Comando heredado (obsoleto/oculto) | Comando vigente en v8.30.1 | Alcance real |
| --- | --- | --- |
| `gitleaks detect --source=<repo>` | `gitleaks git <repo>` | Historial y commits Git (admite `--log-opts`, `--platform`) |
| `gitleaks protect --source=<repo>` | `gitleaks git --pre-commit <repo>` | Diferencias Git previas a commit |
| `gitleaks protect --staged --source=<repo>` | `gitleaks git --pre-commit --staged <repo>` | Únicamente cambios en staging (`git diff`) |
| `gitleaks detect --no-git --source=<dir>` | `gitleaks dir <dir>` (alias `directory`, `file`) | Archivos y directorios sin historial Git (`--follow-symlinks`) |
| `gitleaks detect --no-git --pipe` | `gitleaks stdin` | Flujo directo por entrada estándar |

Flags persistentes relevantes en `cmd/root.go` `[Upstream-código]`:

- `--redact[=0..100]`: enmascara secretos en stdout/logs (valor por defecto `100`% si se omite porcentaje).
- `-f, --report-format`: `json`, `csv`, `junit`, `sarif` o `template` (junto con `--report-template`).
- `-r, --report-path`: archivo de salida (o `"-"` para `stdout`).
- `--exit-code`: código de salida cuando existen hallazgos (`1` por defecto).
- `-b, --baseline-path`: archivo previo de hallazgos conocidos para ignorar duplicados ya triados.
- `--max-decode-depth` (default `5`), `--max-archive-depth` (default `0`), `--max-target-megabytes`, `--timeout` (segundos).

## Entradas esperadas

- Ruta hacia repositorio Git autorizado (`gitleaks git`), ruta de directorio/archivo (`gitleaks dir`) o texto por tubería (`gitleaks stdin`), junto con archivo TOML de reglas si se personaliza. `[Upstream-código]`

## Salidas esperadas

- Informe estructurado (`json`, `sarif`, `csv`, `junit`) en `--report-path` o resumen por consola; código de salida `0` si no existen coincidencias nuevas o el valor de `--exit-code` (`1` por defecto) al detectar hallazgos. `[Upstream-código]`

## Errores frecuentes

- **Uso de sintaxis antigua `detect --no-git` o `protect --staged`:** sigue oculta temporalmente por retrocompatibilidad en `v8.30.1`, pero puede retirarse en futuras versiones; migrar a `gitleaks dir` y `gitleaks git --pre-commit --staged`. `[Upstream-código]`
- **Error de lectura Git en carpetas no versionadas:** ejecutar `gitleaks git` sobre un directorio sin `.git` falla al invocar `git log`; usar `gitleaks dir` para artefactos o directorios planos. `[Upstream-código]`
- **Archivos comprimidos omitidos:** por defecto `--max-archive-depth` vale `0`; si se auditan artefactos empaquetados sintéticos debe indicarse profundidad máxima explícita y revisarse el impacto en memoria/tiempo. `[Upstream-código]`

## Advertencias

- **Custodia obligatoria de informes (`--redact`):** sin `--redact`, los reportes incluyen literalmente el texto coincidente de posibles credenciales; nunca publicar ni adjuntar reportes crudos en chats, PRs o incidencias públicas. `[Upstream-código]`
- **No sustituye rotación:** descubrir una clave real expuesta en historial requiere rotar y revocar la credencial en el proveedor afectado; editar solo el commit actual deja el secreto accesible en commits anteriores. `[Upstream]`
- **Falsos positivos y negativos:** las reglas heurísticas y de entropía exigen revisión manual; evitar listas `allowlist` globales que desactiven reglas completas sin justificación puntual (p. ej. vía `.gitleaksignore` por huella). `[Upstream]`

## Limitaciones conocidas

- La evidencia histórica `EV-AT-SEC-009-01` corresponde a ~55 bytes sin comando conservado, por lo que no acredita nivel L4 ni valida detección en repositorios complejos.
- La ausencia de coincidencias demuestra únicamente que las reglas configuradas y límites de decodificación (`--max-decode-depth 5`, `--max-archive-depth 0`) no detectaron patrones conocidos en esa pasada. `[Upstream-código]`

## Referencias oficiales

- [Repositorio oficial gitleaks/gitleaks](https://github.com/gitleaks/gitleaks)
- [Publicaciones oficiales (Releases)](https://github.com/gitleaks/gitleaks/releases)
- [README oficial de Gitleaks](https://github.com/gitleaks/gitleaks#readme)
- [Código fuente CLI en v8.30.1 (cmd/root.go)](https://github.com/gitleaks/gitleaks/blob/v8.30.1/cmd/root.go)
- [Configuración TOML por defecto (v8.30.1)](https://github.com/gitleaks/gitleaks/blob/v8.30.1/config/gitleaks.toml)
