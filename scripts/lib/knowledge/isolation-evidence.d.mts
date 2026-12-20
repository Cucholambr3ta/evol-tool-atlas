export const PATH_MARKERS: { skill: string; out: string; tool: string; python: string; cwd: string };
export function bwrapArgs(paths: { skill: string; out: string; tool: string; python: string; cwd: string }, inner: string[]): string[];
export function sha256Text(s: string): string;
export function profileSha256(): string;
export const CANARY_SOURCE: string;
export type NetworkTrace = { syscalls: Record<string, number>; socket_families: string[]; connect_calls: number; send_calls_with_address: number; bind_non_loopback: number };
export function parseNetworkTrace(text: string): NetworkTrace;
export type Canary = { interfaces: string[] | null; dns: string; tcp_ipv4_externo: string; tcp_ipv6_externo: string; tcp_loopback_anfitrion: string; sockets_unix_anfitrion: string };
export function evaluateIsolation(e: { profile_sha256: string; canary: Canary | null; trace: NetworkTrace | null; scan_exit_code: number; report_sha256: string; scanned_report_sha256: string }): { egress_verified: boolean | null; reasons: string[] };
