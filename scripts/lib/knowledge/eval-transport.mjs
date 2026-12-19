/**
 * EVOL Tool Atlas — D018-T10 · Transporte HTTPS del proveedor de evaluación (único módulo con red de T10).
 * Solo POST al endpoint autorizado, sin redirecciones, límite de tiempo y de bytes, y rechazo de direcciones
 * resueltas no públicas. La clave llega en `headers.Authorization`; este módulo no la registra ni la guarda.
 * Solo se usa desde el CLI con `--live`; el build y los tests nunca lo ejecutan.
 */
import https from 'node:https';
import dns from 'node:dns';
import { isForbiddenAddress } from './network-policy.mjs';
import { checkEvalRequest, EVAL_HOST } from './eval-provider.mjs';

function safeLookup(hostname, options, cb) {
  dns.lookup(hostname, { ...options, all: true }, (e, addrs) => {
    if (e) return cb(e);
    const list = Array.isArray(addrs) ? addrs : [{ address: addrs, family: 4 }];
    if (list.some((a) => isForbiddenAddress(a.address))) return cb(Object.assign(new Error('ADDRESS_FORBIDDEN'), { code: 'ADDRESS_FORBIDDEN' }));
    if (options?.all) return cb(null, list);
    return cb(null, list[0].address, list[0].family);
  });
}

export function createEvalTransport({ maxBytes = 1048576 } = {}) {
  return ({ url, method, purpose, body, headers, timeoutMs }) => new Promise((resolve, reject) => {
    const g = checkEvalRequest({ url, method, purpose });
    if (!g.allowed) return reject(Object.assign(new Error(g.reason), { code: g.reason }));
    let connected = false; // true cuando el TLS quedó establecido: a partir de ahí el servidor puede haber visto la petición
    const req = https.request({
      host: EVAL_HOST, port: 443, path: new URL(url).pathname, method: 'POST', lookup: safeLookup, timeout: timeoutMs,
      headers: { ...headers, 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': 'evol-tool-atlas-knowledge/1', 'Content-Length': Buffer.byteLength(body) },
    }, (res) => {
      const chunks = []; let size = 0;
      res.on('data', (c) => { size += c.length; if (size > maxBytes) { req.destroy(Object.assign(new Error('RESPONSE_TOO_LARGE'), { code: 'RESPONSE_TOO_LARGE' })); return; } chunks.push(c); });
      res.on('end', () => resolve({ status: res.statusCode ?? 0, body: Buffer.concat(chunks).toString('utf8') })); // 3xx no se sigue: llega como status
      res.on('error', reject);
    });
    // Conservador: solo se considera «no conectado» mientras el TCP sigue conectando; en cualquier otro caso no se reintenta.
    req.on('socket', (sock) => { if (sock.connecting) sock.once('secureConnect', () => { connected = true; }); else connected = true; });
    req.on('timeout', () => req.destroy(Object.assign(new Error('TIMEOUT'), { code: 'TIMEOUT' })));
    req.on('error', (e) => {
      const code = e.code ?? 'NETWORK_ERROR';
      // Solo fallos de conexión anteriores al TLS (nada se envió) son reintentables sin reenviar datos.
      const notConnected = !connected && ['ETIMEDOUT', 'ECONNREFUSED', 'EHOSTUNREACH', 'ENETUNREACH', 'EAI_AGAIN'].includes(code);
      reject(Object.assign(new Error(code), { code, notConnected }));
    });
    req.write(body);
    req.end();
  });
}
