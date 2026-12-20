/**
 * D018-T05 · Evidencia de aislamiento de red del escaneo (elemento `aislamiento_de_red` de la acreditación).
 * Módulo puro: sin red, sin procesos y sin lectura de ficheros. El runner (`knowledge-skillspector-isolated-scan.mjs`) ejecuta
 * el escaneo dentro de bubblewrap y entrega aquí el perfil, la prueba de control («canario») y la traza de syscalls de red.
 *
 * «Aislamiento verificado» significa solo esto: el PROCESO DE ESCANEO corrió sin ninguna salida posible a la red (espacio de nombres
 * de red propio con solo `lo`, sin los sockets del anfitrión) y no intentó conectarse. No dice nada sobre el comportamiento de la skill.
 */
import { createHash } from 'node:crypto';

/** Marcadores de ruta del perfil; el runner los sustituye por las rutas reales. */
export const PATH_MARKERS = { skill: '<skill>', out: '<out>', tool: '<tool>', python: '<python>', cwd: '<repo>' };

/** Argumentos de bubblewrap del escaneo. `paths` son las rutas reales (o los marcadores, para la huella del perfil). */
export function bwrapArgs(paths, inner) {
  const { skill, out, tool, python, cwd } = paths;
  return [
    '--unshare-all', '--die-with-parent', '--clearenv',
    '--ro-bind', '/usr', '/usr', '--symlink', 'usr/lib', '/lib', '--symlink', 'usr/lib', '/lib64', '--symlink', 'usr/bin', '/bin', '--symlink', 'usr/bin', '/sbin',
    '--ro-bind', '/etc/ld.so.cache', '/etc/ld.so.cache', '--ro-bind', '/etc/passwd', '/etc/passwd', '--ro-bind', '/etc/group', '/etc/group',
    '--proc', '/proc', '--dev', '/dev', '--tmpfs', '/tmp', '--tmpfs', '/run', '--tmpfs', '/home',
    '--ro-bind', tool, tool, '--ro-bind', python, python, '--ro-bind', skill, skill, '--bind', out, '/out',
    '--setenv', 'HOME', '/home/scan', '--setenv', 'PATH', `${tool}/bin:/usr/bin`, '--setenv', 'LANG', 'C.UTF-8',
    '--chdir', cwd,
    ...inner,
  ];
}

export const sha256Text = (s) => createHash('sha256').update(s).digest('hex');

/** Huella del perfil: la plantilla de argumentos con marcadores en lugar de rutas, para que no dependa de la máquina. */
export function profileSha256() {
  return sha256Text(JSON.stringify(bwrapArgs(PATH_MARKERS, ['<comando>'])));
}

/** Programa de control que se ejecuta DENTRO del mismo perfil: intenta salir a la red de todas las formas habituales. */
export const CANARY_SOURCE = `
import json, os, socket
r = {}
try:
    r['interfaces'] = sorted(l.split(':')[0].strip() for l in open('/proc/net/dev').read().split('\\n')[2:] if ':' in l)
except OSError:
    r['interfaces'] = None
def tcp(family, addr):
    s = socket.socket(family, socket.SOCK_STREAM); s.settimeout(2)
    try:
        s.connect(addr); return 'CONECTA'
    except OSError as e:
        return 'FALLA'
    finally:
        s.close()
try:
    socket.getaddrinfo('example.com', 443); r['dns'] = 'RESUELVE'
except OSError:
    r['dns'] = 'FALLA'
r['tcp_ipv4_externo'] = tcp(socket.AF_INET, ('1.1.1.1', 443))
r['tcp_ipv6_externo'] = tcp(socket.AF_INET6, ('2606:4700:4700::1111', 443))
r['tcp_loopback_anfitrion'] = tcp(socket.AF_INET, ('127.0.0.1', 22))
r['sockets_unix_anfitrion'] = 'PRESENTES' if any(os.path.exists(p) for p in ('/run/systemd/resolve/io.systemd.Resolve', '/run/dbus/system_bus_socket', '/var/run/nscd/socket', '/run/user')) else 'AUSENTES'
print(json.dumps(r, sort_keys=True))
`;

const LOOPBACK = /^(127\.|::1$)/;

/** Resume la traza de `strace -f -e trace=%network`. No interpreta rutas locales: solo cuenta y clasifica. */
export function parseNetworkTrace(text) {
  const calls = {};
  const families = new Set();
  let connects = 0, sends = 0, binds_non_loopback = 0;
  for (const line of String(text).split('\n')) {
    const m = /^\s*(?:\d+\s+)?([a-z_0-9]+)\((.*)$/.exec(line);
    if (!m) continue;
    const [, name, rest] = m;
    calls[name] = (calls[name] ?? 0) + 1;
    if (name === 'socket' || name === 'socketpair') { const f = /^(AF_[A-Z0-9_]+)/.exec(rest); if (f) families.add(f[1]); }
    if (name === 'connect') connects += 1;
    if (name === 'sendto' && /sa_family=/.test(rest)) sends += 1;
    if (name === 'sendmmsg') sends += 1;
    if (name === 'sendmsg' && /msg_name=\{/.test(rest)) sends += 1;
    if (name === 'bind') {
      const a = /inet_(?:addr|pton)\((?:AF_INET6,\s*)?"([^"]*)"/.exec(rest);
      if (/sa_family=AF_INET6?/.test(rest) && !(a && LOOPBACK.test(a[1]))) binds_non_loopback += 1;
    }
  }
  return { syscalls: Object.fromEntries(Object.entries(calls).sort()), socket_families: [...families].sort(), connect_calls: connects, send_calls_with_address: sends, bind_non_loopback: binds_non_loopback };
}

/**
 * Decide `egress_verified` de un escaneo a partir de su evidencia.
 *  true  → aislamiento demostrado por el canario y sin ningún intento de red del escáner;
 *  false → el canario pudo salir (el aislamiento no funcionó);
 *  null  → falta evidencia, o hay intentos de red que una persona debe mirar.
 */
export function evaluateIsolation({ profile_sha256, canary, trace, scan_exit_code, report_sha256, scanned_report_sha256 }) {
  const reasons = [];
  if (canary && (canary.dns === 'RESUELVE' || canary.tcp_ipv4_externo === 'CONECTA' || canary.tcp_ipv6_externo === 'CONECTA' || canary.tcp_loopback_anfitrion === 'CONECTA')) {
    return { egress_verified: false, reasons: ['EL_CANARIO_PUDO_SALIR'] };
  }
  if (profile_sha256 !== profileSha256()) reasons.push('PERFIL_DISTINTO_DEL_DECLARADO');
  if (!canary) reasons.push('SIN_CANARIO');
  else {
    if (!Array.isArray(canary.interfaces) || canary.interfaces.length !== 1 || canary.interfaces[0] !== 'lo') reasons.push('INTERFACES_DISTINTAS_DE_LO');
    if (canary.dns !== 'FALLA') reasons.push('DNS_NO_BLOQUEADO');
    if (canary.tcp_ipv4_externo !== 'FALLA' || canary.tcp_ipv6_externo !== 'FALLA' || canary.tcp_loopback_anfitrion !== 'FALLA') reasons.push('TCP_NO_BLOQUEADO');
    if (canary.sockets_unix_anfitrion !== 'AUSENTES') reasons.push('SOCKETS_DEL_ANFITRION_VISIBLES');
  }
  if (!trace) reasons.push('SIN_TRAZA');
  else if (trace.connect_calls > 0 || trace.send_calls_with_address > 0 || trace.bind_non_loopback > 0) reasons.push('INTENTOS_DE_RED_REGISTRADOS');
  if (scan_exit_code !== 0) reasons.push('ESCANEO_CON_ERROR');
  if (typeof report_sha256 !== 'string' || report_sha256 !== scanned_report_sha256) reasons.push('INFORME_NO_COINCIDE_CON_LA_EVIDENCIA');
  return { egress_verified: reasons.length === 0 ? true : null, reasons };
}
