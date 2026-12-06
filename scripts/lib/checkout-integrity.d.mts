export class CheckoutIntegrityError extends Error {
  code: string;
  constructor(message: string, options?: { code?: string });
}

export function resolveReleaseSha(env?: Record<string, string | undefined>): {
  ok: boolean;
  releaseSha?: string;
  source?: string;
  code?: string;
  reason?: string;
};

export function readCheckoutHead(root: string): string | null;

export function verifyCheckoutSha(args: {
  root: string;
  releaseSha: string;
}): {
  ok: boolean;
  code?: string;
  head: string | null;
  expected?: string;
};
