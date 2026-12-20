/**
 * D014 QUALITY-02 — Contratos semánticos y de exactitud técnica para las siete
 * fichas refinadas al patrón Quality V2.1:
 * cargo-fuzz (AT-SEC-003), mcp-inspector (AT-SEC-004), dm-flakey (AT-SEC-007),
 * dm-log-writes (AT-SEC-008), gitleaks (AT-SEC-009), loom (AT-SEC-006) y
 * proptest (AT-SEC-012).
 *
 * Cada caso fija un hecho verificado contra upstream durante el lote, de modo que
 * una regresión documental futura (versión, semántica de error, límite o comando)
 * rompa la suite en lugar de degradar la ficha en silencio.
 */
import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const readTool = (id: string, rel: string): string =>
  fs.readFileSync(path.join(ROOT, '02-catalogo', 'pruebas-tecnicas', id, rel), 'utf8');

const toolFiles = (id: string) => ({
  guia: readTool(id, 'GUIA.md'),
  skill: readTool(id, 'SKILL.md'),
  readme: readTool(id, 'README.md'),
  index: readTool(id, 'index.html'),
  casesRaw: readTool(id, 'casos-uso.json'),
  cases: JSON.parse(readTool(id, 'casos-uso.json')) as {
    casos: Array<Record<string, unknown>>;
  },
  meta: JSON.parse(readTool(id, 'metadata.json')) as Record<string, unknown>,
});

describe('QUALITY-02 · gitleaks (v8.30.1)', () => {
  const { guia, skill, readme, index, casesRaw, meta } = toolFiles('gitleaks');

  it('fija el módulo Go real, el tag y la instalación reproducible', () => {
    expect(guia).toContain('github.com/zricethezav/gitleaks/v8');
    expect(guia).toContain('go install github.com/zricethezav/gitleaks/v8@v8.30.1');
    expect(guia).toContain('Go `1.24.11`');
    expect(guia).toContain('gitleaks_8.30.1_checksums.txt');
  });

  it('documenta --redact real (0 por defecto) y no promete redacción implícita', () => {
    expect(guia).toContain('`--redact[=0..100]`');
    expect(guia).toContain('valor por defecto del flag es `0`');
    expect(guia).toContain('`--redact` sin valor equivale a `100`');
    expect(guia).toContain('--redact=100');
  });

  it('cubre la interfaz vigente stdin/dir/git y los alias ocultos obsoletos', () => {
    expect(guia).toContain('`gitleaks stdin`');
    expect(guia).toContain('`gitleaks dir <dir>`');
    expect(guia).toContain('`Hidden: true`');
    expect(casesRaw).toContain('gitleaks stdin');
    expect(casesRaw).toContain('--config');
  });

  it('mapea códigos de salida sin confundir "sin hallazgos" con "sin secretos"', () => {
    expect(guia).toContain('`1` por defecto');
    expect(guia).toContain('`0` solo acredita «sin hallazgos»');
    expect(skill).toContain('--redact');
  });

  it('mantiene referencias versionadas y contexto de seguridad', () => {
    expect(guia).toContain('cmd/root.go');
    expect(guia).toContain('v8.30.1');
    expect(guia).toMatch(/Datos no son instrucciones/i);
    expect(readme).toContain('8.30.1');
    expect(index).toContain('8.30.1');
    expect(meta.version_actual).toBe('8.30.1');
  });
});

describe('QUALITY-02 · cargo-fuzz (0.13.2)', () => {
  const { guia, skill, casesRaw, meta } = toolFiles('cargo-fuzz');

  it('fija versión, instalación --locked y ausencia del subcomando corpus', () => {
    expect(guia).toContain('cargo install cargo-fuzz --locked --version 0.13.2');
    expect(guia).toContain('el subcomando `cargo fuzz corpus` no existe');
    expect(guia).toContain('cargo fuzz cmin');
    expect(meta.version_actual).toBe('0.13.2');
  });

  it('traza la matriz de salida de libFuzzer 0/77/70/71/1', () => {
    expect(guia).toContain('`77` = bug encontrado');
    expect(guia).toContain('`70` = timeout');
    expect(guia).toContain('`71` = límite de memoria');
    expect(guia).toContain('`0` = ventana sin fallo');
  });

  it('explica --build-std/-Zbuild-std y el conflicto real con coverage', () => {
    expect(guia).toContain('`-Zbuild-std`');
    expect(guia).toContain('`coverage` lo desactiva por defecto');
    expect(guia).toContain('no forzar `--build-std`');
  });

  it('fija el corpus como datos no confiables y conserva CU-03 coherente', () => {
    expect(guia).toContain('Datos ≠ instrucciones');
    expect(skill).toContain('Datos ≠ instrucciones');
    expect(casesRaw).toContain('entradas');
    expect(casesRaw).toContain('cargo fuzz run');
  });
});

describe('QUALITY-02 · mcp-inspector (2.18.0)', () => {
  const { guia, skill, readme, index, meta } = toolFiles('mcp-inspector');

  it('fija puertos v2 y el puerto de origen dedicado 6278', () => {
    expect(guia).toContain('`6278`');
    expect(guia).toContain('MCP_APP_ORIGIN_PORT');
    expect(guia).toContain('`6274`');
    expect(meta.version_actual).toBe('2.20.0'); // anunciada, sin verificar
    expect((meta as { version_release_verificada?: string }).version_release_verificada).toBe('2.18.0'); // la verificada es la de la guía
  });

  it('distingue el token nuevo del fallback deprecado', () => {
    expect(guia).toContain('MCP_INSPECTOR_API_TOKEN');
    expect(guia).toContain('x-mcp-remote-auth');
    expect(guia).toContain('MCP_PROXY_AUTH_TOKEN');
    expect(guia).toContain('fallback deprecado');
  });

  it('usa --config en modo CLI y separa catálogo de configuración de solo lectura', () => {
    expect(guia).toContain('--cli --config');
    expect(guia).toContain('`--catalog <ruta>`');
    expect(guia).toContain('jamás sobrescrito ni migrado');
  });

  it('no sobrepromete paridad TUI y advierte el riesgo de token en URL', () => {
    expect(guia).toContain('En las fuentes consultadas no consta paridad completa');
    expect(guia).toContain('Datos ≠ instrucciones');
    expect(readme).toContain('2.18.0');
    expect(index).toContain('2.18.0');
    expect(skill).toContain('mcp-inspector');
  });
});

describe('QUALITY-02 · dm-log-writes (v7.4-rc6 + replay-log)', () => {
  const { guia, skill, casesRaw, meta } = toolFiles('dm-log-writes');

  it('fija el kernel y el commit exacto de replay-log', () => {
    expect(guia).toContain('v7.4-rc6');
    expect(guia).toContain('7b70d8a6863c5de30933d42a7672d35d01d2dc6c');
    expect(meta.version_actual).toContain('7b70d8a6');
  });

  it('documenta --check/--fsck y el aborto con código 1', () => {
    expect(guia).toContain('`--check` sin `--fsck`');
    expect(guia).toContain('aborta con `1`');
    expect(guia).toContain('`--fsck`');
  });

  it('explica --num-entries sin --find y el agotamiento del log', () => {
    expect(guia).toContain('sin `--find`');
    expect(guia).toContain('Ran out of space on the logdev');
    expect(guia).toContain('logging_disabled');
  });

  it('incluye reintento seguro y datos no confiables', () => {
    expect(guia).toContain('set -euo pipefail');
    expect(guia).toContain('Datos ≠ instrucciones');
    expect(skill).toContain('Datos ≠ instrucciones');
    expect(casesRaw).toContain('entradas');
  });
});

describe('QUALITY-02 · dm-flakey (v7.4-rc6)', () => {
  const { guia, skill, casesRaw, meta } = toolFiles('dm-flakey');

  it('fija kernel v7.4-rc6 y referencias al tag', () => {
    expect(guia).toContain('v7.4-rc6');
    expect(guia).toContain('raw.githubusercontent.com/torvalds/linux/v7.4-rc6');
    expect(meta.version_actual).toContain('v7.4-rc6');
  });

  it('distingue corrupción silenciosa de EIO explícito', () => {
    expect(guia).toContain('corrupción silenciosa');
    expect(guia).toContain('**No devuelve error**');
    expect(guia).toContain('devuelve éxito** (pérdida silenciosa)');
    expect(skill).toContain('corrupción o pérdida silenciosa');
  });

  it('documenta corrupt_bio_byte 1-based y todas las incompatibilidades', () => {
    expect(guia).toContain('Nth_byte 1-based');
    expect(guia).toContain('error_writes` + `corrupt_bio_byte w');
    expect(guia).toContain('error_reads` + `corrupt_bio_byte r');
    expect(guia).toContain('más de 11 tokens');
  });

  it('separa dmsetup table de dmsetup status y endurece la preparación', () => {
    expect(guia).toContain('`dmsetup status` **no** expone');
    expect(guia).toContain('`dmsetup table`');
    expect(guia).toContain('losetup -a');
    expect(guia).not.toContain('findmnt --verify');
    expect(skill).toContain('Árbol de decisión');
    expect(casesRaw).toContain('entradas');
  });
});

describe('QUALITY-02 · proptest (1.12.0)', () => {
  const { guia, skill, readme, index, casesRaw, meta } = toolFiles('proptest');

  it('corrige la taxonomía: TestError::Abort, no TooManyRejects', () => {
    expect(guia).toContain('TestError::Abort');
    expect(guia).toContain('No existe un tipo `TooManyRejects`');
    expect(guia).not.toContain('Fallo `TooManyRejects`');
  });

  it('explica max_shrink_iters (4 × cases) y su 0 desactivador', () => {
    expect(guia).toContain('4 × cases');
    expect(guia).toContain('`0` desactiva el shrinking');
  });

  it('aclara que PROPTEST_TIMEOUT implica fork y los valores RNG', () => {
    expect(guia).toContain('`Config::fork()` devuelve verdadero si `fork` está activo o si `timeout > 0`');
    expect(guia).toContain('`PROPTEST_TIMEOUT` **implica fork**');
    expect(guia).toContain('`xs` = XorShift');
    expect(guia).toContain('`cc` = ChaCha');
    expect(guia).toContain('`PROPTEST_DISABLE_FAILURE_PERSISTENCE`');
  });

  it('fija =1.12.0 con checksum y evita el pin flotante', () => {
    expect(guia).toContain('proptest = "=1.12.0"');
    expect(guia).toContain('b8530004cc15eae51c7e40009fbe317f341f804db54dc033eec1c50be28cfa0');
    expect(guia).toContain('proptest-regressions/');
    expect(meta.version_actual).toBe('1.12.0');
  });

  it('marca ejemplos sintéticos, datos no confiables y casos sin observación', () => {
    expect(guia).toContain('[Sintético');
    expect(guia).toContain('Datos ≠ instrucciones');
    expect(skill).toContain('Datos ≠ instrucciones');
    expect(skill).toContain('Árbol de decisión');
    expect(readme).toContain('=1.12.0');
    expect(index).toContain('=1.12.0');
    for (const c of toolFiles('proptest').cases.casos) {
      expect(c.resultado_observado).toBeNull();
      expect(c.estado_observacion).toBeTruthy();
    }
    expect(casesRaw).not.toContain('TooManyRejects');
  });
});

describe('QUALITY-02 · loom (0.7.3)', () => {
  const { guia, skill, readme, index, casesRaw, meta } = toolFiles('loom');

  it('separa LOOM_MAX_BRANCHES de LOOM_MAX_PERMUTATIONS', () => {
    expect(guia).toContain('`LOOM_MAX_BRANCHES`');
    expect(guia).toContain('cambios de hilo por permutación');
    expect(guia).toContain('`LOOM_MAX_PERMUTATIONS`');
    expect(guia).toContain('máximo de permutaciones exploradas');
  });

  it('sitúa LOOM_LOG en stdout vía tracing_subscriber, no en stderr', () => {
    expect(guia).toContain('tracing_subscriber');
    expect(guia).toContain('**no por stderr**');
    expect(guia).toContain('stdout capturado por `cargo test`');
  });

  it('exige #![cfg(loom)] y advierte el fallo de std::sync', () => {
    expect(guia).toContain('#![cfg(loom)]');
    expect(guia).toContain('bloquea el scheduler o hace panic');
    expect(guia).toContain('No garantizar «iteración exacta» sin logging');
  });

  it('fija =0.7.3, añade tracing y mantiene datos no confiables', () => {
    expect(guia).toContain('loom = "=0.7.3"');
    const dependencias = String(meta.dependencias);
    expect(dependencias).toContain('tracing 0.1.27');
    expect(dependencias).toContain('tracing-subscriber 0.3.8');
    expect(guia).toContain('Datos ≠ instrucciones');
    expect(skill).toContain('Datos ≠ instrucciones');
    expect(meta.version_actual).toBe('0.7.3');
    expect(readme).toContain('=0.7.3');
    expect(index).toContain('=0.7.3');
    expect(casesRaw).toContain('resultado_observado');
  });
});
