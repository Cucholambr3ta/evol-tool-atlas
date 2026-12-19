/**
 * EVOL Tool Atlas — D018-T04 · Transporte HTTPS real (único módulo con acceso a red).
 * Sin credenciales, sin redirecciones, límite de bytes y de tiempo, y rechazo de direcciones resueltas
 * privadas. Solo se usa desde el CLI con `--live`; el build y los tests nunca lo ejecutan.
 */
import https from 'node:https';
import dns from 'node:dns';
import { isForbiddenAddress } from './network-policy.mjs';

const UA = 'evol-tool-atlas-knowledge/1';

function safeLookup(hostname, options, cb) {
  dns.lookup(hostname, { ...options, all: true }, (err, addrs) => {
    if (err) return cb(err);
    const list = Array.isArray(addrs) ? addrs : [{ address: addrs, family: 4 }];
    const bad = list.find((a) => isForbiddenAddress(a.address));
    if (bad) { const e = new Error('Dirección resuelta no permitida'); e.code = 'ADDRESS_FORBIDDEN'; return cb(e); }
    if (options?.all) return cb(null, list);
    return cb(null, list[0].address, list[0].family);
  });
}

export function createHttpsTransport({ timeoutMs = 10000, maxBytes = 1048576 } = {}) {
  return ({ url, method }) => new Promise((resolve, reject) => {
    if (method !== 'GET') return reject(Object.assign(new Error('Solo GET'), { code: 'METHOD_NOT_ALLOWED' }));
    const req = https.request(url, { method, lookup: safeLookup, timeout: timeoutMs, headers: { Accept: 'application/vnd.github+json', 'User-Agent': UA, 'X-GitHub-Api-Version': '2022-11-28' } }, (res) => {
      const chunks = []; let size = 0;
      res.on('data', (c) => { size += c.length; if (size > maxBytes) { req.destroy(Object.assign(new Error('Respuesta demasiado grande'), { code: 'RESPONSE_TOO_LARGE' })); return; } chunks.push(c); });
      res.on('end', () => resolve({ status: res.statusCode ?? 0, body: Buffer.concat(chunks).toString('utf8') }));
      res.on('error', reject);
    });
    req.on('timeout', () => req.destroy(Object.assign(new Error('Tiempo agotado'), { code: 'TIMEOUT' })));
    req.on('error', reject);
    req.end();
  });
}
