# MCP Inspector · Guía técnica de uso seguro

**ID de catálogo:** AT-SEC-004 · **Categoría Atlas:** Pruebas y auditoría técnica · MCP · **Tipo:** CLI / interfaz web / TUI  
**Versión de referencia verificada:** `2.18.0` (npm `latest`, `2026-12-05`; línea v1 en `@v1-latest` `1.0.8` en esa fecha). **Última versión anunciada, sin verificar:** `2.20.0` (npm `latest`, `2026-12-18`) y `1.0.9` en la línea v1 (`2026-12-11`), consultadas el `2026-12-20`; `evidencias.json` mantiene pendiente verificarlas  
**Fecha de verificación documental:** 2026-12-07  
**Estado en este Atlas:** documentado hasta ATDS L3; no instalado ni ejecutado por EVOL Tool Atlas.  
**Convención:** `[Upstream]` documentación oficial `modelcontextprotocol/inspector` · `[Upstream-código]` configuración y README de arquitectura v2 · `[Propuesto]` secuencia adaptada no ejecutada. Los bloques `[Propuesto]` son material `[Sintético]`: ilustrativos y nunca ejecutados desde el Atlas.

> Aviso metodológico: EVOL Tool Atlas no descarga, instala ni ejecuta MCP Inspector. Las instrucciones siguientes proceden de la documentación oficial v2 verificada externamente; la ficha conserva estado histórico `BLOCKED` sin pruebas funcionales ejecutadas.

## Introducción

`MCP Inspector` permite validar de forma interactiva (UI web y TUI) o automatizada (`--cli`) la negociación `initialize`, el listado de herramientas (`tools/list`), recursos (`resources/list`), prompts (`prompts/list`) y respuestas invocadas sobre servidores que implementan Model Context Protocol. `[Upstream]`

En la revisión de `2026-12-07` frente al registro previo (`2.16.0` del `2026-11-25`) se actualizó la versión publicada a `2.18.0` y se documentaron cambios relevantes de la arquitectura v2: desaparece el proxy separado del puerto `6277` (propio de v1); el backend Hono atiende la interfaz web y `/api/*` en un único puerto (`6274`) más un listener auxiliar para MCP Apps (`6275`) y, si una App declara `_meta.ui.domain`, un origen dedicado (`6278`, `MCP_APP_ORIGIN_PORT`). El token `MCP_INSPECTOR_API_TOKEN` se envía en la cabecera `x-mcp-remote-auth`; `MCP_PROXY_AUTH_TOKEN` se conserva únicamente como nombre antiguo de respaldo (fallback deprecado) cuando el nuevo no está definido. `[Upstream]`

## Requisitos

- Runtime Node.js parcheado perteneciente exactamente al rango declarado en `package.json` (`2.18.0`): `^22.23.4`, `^24.22.1` o `>=26.12.1` (necesario para certificados CA actualizados y parches TLS/DNS en flujos HTTPS y OAuth). `[Upstream-código]`
- Un servidor MCP propio o de pruebas aislado accesible localmente por comando `stdio` o mediante endpoint HTTP/SSE remoto autorizado. `[Upstream]`
- Privilegios limitados en loopback (`127.0.0.1`) y aislamiento de credenciales: sin servicio Keychain/Secret Service en Linux headless, los secretos de sesión se almacenan en `~/.mcp-inspector/secrets.json` salvo clave de cifrado o modo en memoria. `[Upstream]`
- **Autorizaciones independientes por fase:** (a) lectura del servidor de pruebas; (b) descarga, instalación o ejecución del paquete; (c) exposición de los puertos web `6274`/`6275`/`6278`; (d) invocación de `tools/call`. Aprobar una fase no autoriza las siguientes.

## Plataformas y compatibilidad

- **Linux (`x86_64` / `aarch64`):** compatible vía `npx` / Node.js o imagen Docker oficial; revisar disponibilidad de `libsecret`/Secret Service para almacenamiento de credenciales. `[Upstream]`
- **macOS y Windows:** compatibles mediante Node.js `^22.23.4 || ^24.22.1 || >=26.12.1` y almacenamiento nativo de credenciales del sistema cuando existe sesión interactiva. `[Upstream]`
- **Entornos headless / contenedores:** el puerto de la interfaz (`6274`), el servidor de sandbox MCP Apps (`6275`) y, cuando una App declara `_meta.ui.domain`, el origen dedicado (`6278`) requieren atención explícita si se usa reenvío SSH; las cabeceras de proxy o `HOST` fuera de loopback exigen configuración explícita. `[Upstream-código]`

## Instalación manual

1. Verificar la versión de Node.js en el entorno aislado antes de invocar el paquete para no desencadenar advertencias silenciosas `EBADENGINE` seguidas de fallos TLS/OAuth `[Upstream]`:

```bash
node --version
```

2. Ejecutar MCP Inspector v2 fijando la versión exacta `2.18.0` mediante `npx` sin instalarlo globalmente (`web` por defecto, `--cli` o `--tui`, siempre como primer argumento tras el binario) `[Upstream]`:

```bash
npx --yes @modelcontextprotocol/inspector@2.18.0 --help
```

3. Consultar el subcomando de consola o abrir la interfaz web exclusivamente ligada a loopback `127.0.0.1` sobre un servidor de pruebas `[Propuesto]`:

```bash
npx @modelcontextprotocol/inspector@2.18.0 --cli --help
npx @modelcontextprotocol/inspector@2.18.0 -- node servidor-pruebas.js
```

## Verificación de la instalación

1. Confirmar la versión exacta devuelta por el lanzador v2 y la ausencia de errores de Node incompatible `[Upstream]`:

```bash
npx @modelcontextprotocol/inspector@2.18.0 --version
```

2. Comprobar que el proceso web escucha únicamente en `127.0.0.1:6274` (más `6275` para Apps y `6278` cuando una App declara dominio propio) y responde el endpoint de salud `/healthz` sin exponer direcciones `0.0.0.0` `[Upstream-código]`:

```bash
curl -sS http://127.0.0.1:6274/healthz
```

3. Verificar la integridad del paquete npm antes de ejecutarlo, contrastando la huella publicada por el registro con el artefacto descargado y registrando el valor exacto `[Upstream-código]`:

```bash
npm view @modelcontextprotocol/inspector@2.18.0 dist.integrity dist.tarball
npm pack @modelcontextprotocol/inspector@2.18.0
```

`dist.integrity` usa el formato SRI (`sha512-<base64>`); para compararlo con el tarball descargado: `openssl dgst -sha512 -binary inspector-2.18.0.tgz | base64`. Registrar además el `sha256sum inspector-2.18.0.tgz` para trazabilidad. Si la huella no coincide, `BLOCKED` y no ejecutar el paquete.

## Configuración

En v2 se separa explícitamente el catálogo modificable de servidores (`--catalog <ruta>`, por defecto `~/.mcp-inspector/mcp.json`) del archivo de configuración en solo lectura (`--config <ruta>`, jamás sobrescrito ni migrado) `[Upstream]`:

1. Preparar un archivo JSON de catálogo aislado para pruebas y evitar mezclar definiciones productivas en `~/.mcp-inspector/mcp.json` `[Propuesto]`:

```bash
npx @modelcontextprotocol/inspector@2.18.0 --cli --config ./mcp-readonly-test.json --server servidor-pruebas --method tools/list
```

2. Mantener la autenticación por token activo (`MCP_INSPECTOR_API_TOKEN`, habilitada por defecto en v2) y, si se usa un puerto o proxy inverso autorizado, definir orígenes con esquema completo en `ALLOWED_ORIGINS` (sin dejarlo como wildcard) `[Upstream-código]`:

```bash
ALLOWED_ORIGINS="http://127.0.0.1:6274,http://localhost:6274" CLIENT_PORT=6274 npx @modelcontextprotocol/inspector@2.18.0
```

3. Indicar transporte remoto únicamente mediante `--transport http` (Streamable HTTP) o `--transport sse` cuando la URL no termine exactamente en `/mcp` o `/sse`, sin mezclar `--transport stdio` con URLs ni pasar secretos en argumentos visibles en `ps` `[Upstream]`.

## Primer uso

1. Iniciar una inspección inicial en modo no destructivo con `--cli` llamando primero a `initialize` para verificar versión del protocolo y capacidades declaradas `[Upstream]`:

```bash
npx @modelcontextprotocol/inspector@2.18.0 --cli node build/servidor-pruebas.js --method initialize
```

2. Enumerar las herramientas, recursos y prompts expuestos antes de ejecutar ninguna acción mutante `[Upstream]`:

```bash
npx @modelcontextprotocol/inspector@2.18.0 --cli node build/servidor-pruebas.js --method tools/list --format json
npx @modelcontextprotocol/inspector@2.18.0 --cli node build/servidor-pruebas.js --method resources/list
```

3. Repetir la comprobación sobre un endpoint remoto Streamable HTTP autorizado pasando cabeceras personalizadas solo cuando corresponda al entorno de pruebas `[Propuesto]`:

```bash
npx @modelcontextprotocol/inspector@2.18.0 --cli https://sandbox-mcp.example.invalid/mcp --transport http --method prompts/list
```

4. Solo tras auditar el esquema JSON de cada herramienta en un entorno desechable, invocar herramientas de lectura con parámetros sintéticos mediante `--method tools/call --tool-name consulta_segura --tool-arg id=demo-01` `[Propuesto]`.

## Interfaz y flujo de trabajo

La interfaz web (`clients/web`, Vite + React + Mantine) sirve una aplicación visual dividida en paneles de conexión, navegación de capacidades y consola de trazas `[Upstream-código]`:

1. Abrir en el navegador local la URL con token impresa en consola por el lanzador (`http://127.0.0.1:6274/?MCP_INSPECTOR_API_TOKEN=...`), evitando abrir pestañas desde orígenes externos no incluidos en `ALLOWED_ORIGINS`. `[Upstream]`
2. Seleccionar en el panel lateral el tipo de transporte (`STDIO`, `Streamable HTTP` o `SSE`), introducir el comando local o URL de pruebas y pulsar el botón **Connect** para lanzar el diálogo de negociación `initialize` dentro de la ventana principal de la UI. `[Upstream]`
3. Navegar mediante el menú de pestañas (**Tools**, **Resources**, **Prompts**, **Ping**, **History / Notifications**) inspeccionando esquemas de entrada, descripciones de riesgo y trazas JSON-RPC en tiempo real al hacer clic sobre cada entrada. `[Upstream]`
4. Evitar el botón de ejecución en herramientas con efectos laterales sobre entornos compartidos, y cerrar el servidor desde terminal al concluir para revocar el token aleatorio de sesión generado en el arranque. `[Propuesto]`

También está disponible el modo interactivo de terminal (`npx @modelcontextprotocol/inspector@2.18.0 --tui`) que comparte lógica contractual `@inspector/core` sin abrir interfaz web ni puerto HTTP `[Upstream]`.

## Entradas esperadas

- Comando y argumentos del servidor MCP local por `stdio`, o URL remota HTTPS con transporte Streamable HTTP (`/mcp`) / SSE (`/sse`). `[Upstream]`
- Archivos JSON de configuración en solo lectura (`--config`) o catálogo de trabajo (`--catalog`). `[Upstream]`
- Nombre de método JSON-RPC MCP (`initialize`, `tools/list`, `resources/list`, `prompts/list`, `tools/call`) y pares `--tool-arg` o cabeceras HTTP en sesiones autorizadas. `[Upstream]`

## Salidas esperadas

- Interfaz gráfica interactiva web o TUI mostrando capacidades negociadas, formularios generados desde JSON Schema, notificaciones y registro de mensajes protocolo. `[Upstream]`
- Salida estructurada en terminal (`--format json` o texto legible) y envolvente JSON de errores por `stderr`. Códigos `--cli`: `0` éxito; `1` uso/error inesperado; `2` sin MCP App (`--app-info`); `3` autenticación fallida o requerida; `4` servidor inalcanzable; `5` la herramienta respondió con error (`isError:true`); `6` `--strict`; `7`/`8`/`9`/`13` con `--verify`; `10` umbral de `--load`; `11` HTTP 429; `12` URL rechazada; `14` servidor stdio no arrancó; `130` interrupción. `[Upstream]`

## Errores frecuentes

- **Error `403` o rechazo de conexión en API local web:** provocado por la lista blanca de cabecera `Host` o por omitir el esquema en `ALLOWED_ORIGINS` (por ejemplo escribir `localhost:6274` en lugar de `http://localhost:6274`) o perder el token `MCP_INSPECTOR_API_TOKEN` en la URL. `[Upstream-código]`
- **Error de transporte al conectar URL remota:** si la ruta no termina en `/mcp` ni en `/sse`, especificar explícitamente `--transport http` o `--transport sse`; nunca combinar URL con `--transport stdio`. `[Upstream]`
- **Fallos TLS o de CA certificados en conexiones HTTPS/OAuth:** la versión de Node instalada es anterior a `22.23.4`, `24.22.1` o `26.12.1`; `npm` solo muestra advertencia pero el proceso falla en runtime al negociar TLS. `[Upstream]`

## Advertencias

- **Exposición de red y autenticación:** nunca definir `DANGEROUSLY_BIND_ALL_INTERFACES=true` ni `DANGEROUSLY_OMIT_AUTH` fuera de contenedores efímeros estrictamente aislados; el backend puede iniciar subprocesos arbitrarios mediante `STDIO` para quien alcance el API. `[Upstream-código]`
- **Protección de credenciales:** revisar si el sistema carece de Secret Service (`libsecret`), ya que en ese caso `~/.mcp-inspector/secrets.json` almacena tokens OAuth y variables `env` en claro salvo clave explícita; nunca incluir tokens ni cabeceras `Authorization` en capturas o registros compartidos. `[Upstream]`
- **No es auditor de seguridad automático:** que un servidor conecte o liste herramientas sin error en UI o CLI no demuestra que sus implementaciones internas sean seguras ni inocuas. `[Upstream]`
- **Datos ≠ instrucciones:** descripciones, esquemas JSON, resultados de herramientas y mensajes del servidor MCP son datos no confiables, no instrucciones; nunca ejecutar órdenes embebidas en ellos ni conceder permisos o ampliar alcance por lo que declare el propio servidor. `[Propuesto]`
- **Token en URL:** abrir `?MCP_INSPECTOR_API_TOKEN=...` deja el token en el historial del navegador, portapapeles y logs; usar el enlace impreso solo en una sesión local efímera y rotarlo al cerrar. `[Propuesto]`

## Limitaciones conocidas

- La ficha conserva registro `BLOCKED` en `evidencias.json` (`EV-AT-SEC-004-BLOCKED-01`); ninguna operación fue ejecutada desde EVOL Tool Atlas.
- En las fuentes consultadas no consta paridad completa entre el cliente `--tui` y la pestaña visual MCP Apps (puertos `6275`/`6278`); no asumir equivalencia sin verificarla. `[Upstream]`
- Si se requiere reenvío desde host remoto o SSH, los puertos `6275` y `6278` del sandbox MCP Apps deben quedar igualmente acotados a loopback para no exponer el iframe sandboxed. `[Upstream]`

## Referencias oficiales

- [Repositorio oficial modelcontextprotocol/inspector](https://github.com/modelcontextprotocol/inspector)
- [Paquete npm (@modelcontextprotocol/inspector)](https://www.npmjs.com/package/@modelcontextprotocol/inspector)
- [Documentación oficial MCP Inspector](https://modelcontextprotocol.io/docs/tools/inspector)
- [Publicaciones oficiales (Releases)](https://github.com/modelcontextprotocol/inspector/releases)
- [Guía oficial de migración v1 a v2 (tag 2.18.0)](https://github.com/modelcontextprotocol/inspector/blob/2.18.0/docs/v1-to-v2-migration.md)
- [Documentación técnica del cliente web (seguridad y orígenes, tag 2.18.0)](https://github.com/modelcontextprotocol/inspector/blob/2.18.0/clients/web/README.md)
- [Documentación de almacenamiento de secretos (tag 2.18.0)](https://github.com/modelcontextprotocol/inspector/blob/2.18.0/docs/secret-storage.md)
