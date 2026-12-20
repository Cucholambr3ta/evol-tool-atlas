/**
 * D018-T05 · Aislamiento de red del escaneo: la evidencia solo da «verificado» si el canario no pudo salir y la traza no muestra intentos.
 */
import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { CANARY_SOURCE, PATH_MARKERS, bwrapArgs, evaluateIsolation, parseNetworkTrace, profileSha256, sha256Text, type Canary } from '../../scripts/lib/knowledge/isolation-evidence.mjs';
import { evaluateTrust, missingAccreditation, type TrustRecord } from '../../scripts/lib/knowledge/trust-registry.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const GOOD_CANARY: Canary = { interfaces: ['lo'], dns: 'FALLA', tcp_ipv4_externo: 'FALLA', tcp_ipv6_externo: 'FALLA', tcp_loopback_anfitrion: 'FALLA', sockets_unix_anfitrion: 'AUSENTES' };
const CLEAN_TRACE = parseNetworkTrace('4     socket(AF_INET6, SOCK_STREAM|SOCK_CLOEXEC, IPPROTO_IP) = 3\n4     bind(3, {sa_family=AF_INET6, sin6_port=htons(0), sin6_flowinfo=htonl(0), inet_pton(AF_INET6, "::1", &sin6_addr), sin6_scope_id=0}, 28) = 0\n');
const ev = (o: Record<string, unknown> = {}) => evaluateIsolation({ profile_sha256: profileSha256(), canary: GOOD_CANARY, trace: CLEAN_TRACE, scan_exit_code: 0, report_sha256: 'r', scanned_report_sha256: 'r', ...o } as Parameters<typeof evaluateIsolation>[0]);

describe('D018-T05 · traza de red del escaneo', () => {
  it('resume solo lo cuantificable: llamadas, familias, conexiones y envíos con dirección', () => {
    expect(CLEAN_TRACE).toEqual({ syscalls: { bind: 1, socket: 1 }, socket_families: ['AF_INET6'], connect_calls: 0, send_calls_with_address: 0, bind_non_loopback: 0 });
    const t = parseNetworkTrace('12  connect(3, {sa_family=AF_INET, sin_port=htons(443), sin_addr=inet_addr("93.184.216.34")}, 16) = -1 ENETUNREACH\n12  sendto(3, "x", 1, 0, {sa_family=AF_INET, sin_port=htons(53), sin_addr=inet_addr("1.1.1.1")}, 16) = -1\n13  socket(AF_UNIX, SOCK_STREAM, 0) = 4\n13  bind(4, {sa_family=AF_INET, sin_port=htons(80), sin_addr=inet_addr("0.0.0.0")}, 16) = 0\n');
    expect(t.connect_calls).toBe(1);
    expect(t.send_calls_with_address).toBe(1);
    expect(t.bind_non_loopback).toBe(1);
    expect(t.socket_families).toEqual(['AF_UNIX']);
    expect(parseNetworkTrace('')).toEqual({ syscalls: {}, socket_families: [], connect_calls: 0, send_calls_with_address: 0, bind_non_loopback: 0 });
  });
});

describe('D018-T05 · veredicto de aislamiento', () => {
  it('true solo con canario cerrado, perfil declarado, traza limpia, salida 0 e informe que coincide', () => {
    expect(ev()).toEqual({ egress_verified: true, reasons: [] });
  });
  it('false si el canario pudo salir por cualquier vía', () => {
    for (const k of ['dns', 'tcp_ipv4_externo', 'tcp_ipv6_externo', 'tcp_loopback_anfitrion']) {
      const v = ev({ canary: { ...GOOD_CANARY, [k]: k === 'dns' ? 'RESUELVE' : 'CONECTA' } });
      expect(v.egress_verified, k).toBe(false);
    }
  });
  it('null (no verificado) si falta evidencia o algo no cuadra, nunca true', () => {
    const cases: [string, Record<string, unknown>, string][] = [
      ['sin canario', { canary: null }, 'SIN_CANARIO'],
      ['sin traza', { trace: null }, 'SIN_TRAZA'],
      ['otras interfaces', { canary: { ...GOOD_CANARY, interfaces: ['lo', 'eth0'] } }, 'INTERFACES_DISTINTAS_DE_LO'],
      ['sin lista de interfaces', { canary: { ...GOOD_CANARY, interfaces: null } }, 'INTERFACES_DISTINTAS_DE_LO'],
      ['sockets del anfitrión visibles', { canary: { ...GOOD_CANARY, sockets_unix_anfitrion: 'PRESENTES' } }, 'SOCKETS_DEL_ANFITRION_VISIBLES'],
      ['perfil distinto', { profile_sha256: sha256Text('otro') }, 'PERFIL_DISTINTO_DEL_DECLARADO'],
      ['intento de conexión', { trace: { ...CLEAN_TRACE, connect_calls: 1 } }, 'INTENTOS_DE_RED_REGISTRADOS'],
      ['escaneo con error', { scan_exit_code: 1 }, 'ESCANEO_CON_ERROR'],
      ['informe cambiado', { report_sha256: 'otro' }, 'INFORME_NO_COINCIDE_CON_LA_EVIDENCIA'],
    ];
    for (const [name, o, reason] of cases) {
      const v = ev(o);
      expect(v.egress_verified, name).toBeNull();
      expect(v.reasons, name).toContain(reason);
    }
  });
  it('el perfil aísla de verdad: unshare-all, sin /run ni /tmp del anfitrión, sin entorno heredado, y su huella es independiente de la máquina', () => {
    const a = bwrapArgs(PATH_MARKERS, ['x']);
    expect(a).toContain('--unshare-all');
    expect(a).toContain('--clearenv');
    expect(a).toContain('--die-with-parent');
    expect(a.join(' ')).toMatch(/--tmpfs \/run/);
    expect(a.join(' ')).toMatch(/--tmpfs \/tmp/);
    expect(a.join(' ')).not.toMatch(/--share-net/);
    expect(a.join(' ')).not.toMatch(/--bind \/ /);
    expect(profileSha256()).toBe(sha256Text(JSON.stringify(bwrapArgs(PATH_MARKERS, ['<comando>']))));
    expect(JSON.stringify(bwrapArgs(PATH_MARKERS, ['<comando>']))).not.toMatch(/\/home\/evol|\/mnt\/evol/);
    expect(CANARY_SOURCE).toMatch(/getaddrinfo/);
  });
});

describe('D018-T05 · evidencia registrada', () => {
  const trustDir = path.join(ROOT, 'docs', 'knowledge', 'trust');
  const summary = JSON.parse(fs.readFileSync(path.join(trustDir, 'isolation-skillspector-2026-12-20.json'), 'utf8')) as { schema_version: string; meaning: string; isolation: { profile_sha256: string }; canary: { program_sha256: string; result: Canary }; limits: string[]; scans: { evol_id: string; egress_verified: boolean | null; reasons: string[]; trace: { connect_calls: number; send_calls_with_address: number } }[] };
  const records = JSON.parse(fs.readFileSync(path.join(trustDir, 'skillspector-records.json'), 'utf8')) as { records: { evol_id: string; record: TrustRecord }[] };
  it('el resumen coincide con el perfil y el canario del código, y las 12 skills salen verificadas sin intentos de red', () => {
    expect(summary.schema_version).toBe('evol-tool-atlas/isolation-evidence-summary/1');
    expect(summary.isolation.profile_sha256).toBe(profileSha256());
    expect(summary.canary.program_sha256).toBe(sha256Text(CANARY_SOURCE));
    expect(summary.canary.result).toEqual(GOOD_CANARY);
    expect(summary.scans).toHaveLength(12);
    for (const s of summary.scans) {
      expect(s.egress_verified, s.evol_id).toBe(true);
      expect(s.reasons, s.evol_id).toEqual([]);
      expect(s.trace.connect_calls, s.evol_id).toBe(0);
      expect(s.trace.send_calls_with_address, s.evol_id).toBe(0);
    }
    expect(summary.limits.length).toBeGreaterThanOrEqual(3);
    expect(summary.meaning).toMatch(/PROCESO DE ESCANEO/);
    expect(summary.meaning).toMatch(/nada sobre el comportamiento de la skill/);
  });
  it('los registros solo marcan egress_verified=true donde la evidencia lo dice, y el veredicto sigue sin decir seguro', () => {
    for (const { evol_id: id, record: r } of records.records) {
      const s = summary.scans.find((x) => x.evol_id === id)!;
      expect(r.egress_verified, id).toBe(s.egress_verified);
      expect(missingAccreditation(r), id).not.toContain('aislamiento_de_red');
      const verdict = evaluateTrust(r);
      if (verdict.verdict === 'SIN_HALLAZGOS_EN_LA_COBERTURA_DECLARADA') expect(verdict.caveat ?? '', id).toMatch(/No equivale a SAFE/);
      else expect(verdict.verdict, id).toBe('CON_HALLAZGOS_ACTIVOS');
    }
  });
  it('el runner existe, usa argumentos en lista (sin shell) y no instala nada; el importador no ejecuta procesos', () => {
    const runner = fs.readFileSync(path.join(ROOT, 'scripts', 'knowledge-skillspector-isolated-scan.mjs'), 'utf8');
    expect(runner).toMatch(/spawnSync\('bwrap'/);
    expect(runner).not.toMatch(/shell:\s*true|execSync|pip install|uv tool install/);
    const importer = fs.readFileSync(path.join(ROOT, 'scripts', 'knowledge-skillspector-import.mjs'), 'utf8') + fs.readFileSync(path.join(ROOT, 'scripts', 'lib', 'knowledge', 'isolation-evidence.mjs'), 'utf8');
    expect(importer).not.toMatch(/child_process|node:net|node:http|fetch\(/);
  });
});
