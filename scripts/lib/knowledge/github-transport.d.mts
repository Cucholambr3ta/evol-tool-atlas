import type { Transport } from './github-adapter.mjs';
export function createHttpsTransport(o?: { timeoutMs?: number; maxBytes?: number }): Transport;
