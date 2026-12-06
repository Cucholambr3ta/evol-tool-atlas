export interface GeneratedArtifactFile {
  path: string;
  sha256?: string;
  size?: number;
  missing?: boolean;
}

export class GeneratedArtifactError extends Error {
  code: string;
  constructor(message: string, options?: { code?: string });
}

export function hashGeneratedArtifacts(args: {
  root: string;
  paths: string[];
}): {
  ok: boolean;
  code?: string;
  reason?: string;
  files?: GeneratedArtifactFile[];
};

export function buildArtifactManifest(args: {
  files: GeneratedArtifactFile[];
  scopeSha256: string;
}): {
  version: 1;
  alcance_sha256: string;
  paths: Array<{ path: string; sha256?: string; size?: number }>;
};
