import type { ContractId } from './lib/html-contract.mjs';

export declare const PILOT_DATE: string;
export declare function renderPilot(rootDir?: string): Array<{ file: string; contract: ContractId; html: string }>;
export declare function updatedManifest(rootDir: string, file: string, html: string): { path: string; content: string } | null;
export declare function verifyManifest(manifestPath: string): string[];
