// The proof of work (docs/english-myanmar-dictionary.md §7.3): the browser finds a nonce such that
// SHA-256(token | SHA-256(body) | nonce) has `bits` leading zero bits. `|` is a plain separator, the body
// hash is written as 64 lowercase hex characters, the nonce as decimal digits, everything as UTF-8.
// Because the body hash includes the contributor code and the review id, one solved token fits one review.
// The difficulty is unmeasured; tune it on real phones.

const encoder = new TextEncoder();

export const toHex = (bytes: Uint8Array): string =>
  [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');

export async function sha256(data: string | Uint8Array): Promise<Uint8Array> {
  const bytes = typeof data === 'string' ? encoder.encode(data) : data;
  return new Uint8Array(
    await crypto.subtle.digest('SHA-256', bytes as BufferSource),
  );
}

/** The hash of the request body, as the puzzle uses it. */
export async function bodyHash(body: string): Promise<string> {
  return toHex(await sha256(body));
}

/** Leading zero bits of a byte string. */
export function leadingZeroBits(bytes: Uint8Array): number {
  let bits = 0;
  for (const byte of bytes) {
    if (byte === 0) {
      bits += 8;
      continue;
    }
    return bits + Math.clz32(byte) - 24;
  }
  return bits;
}

/** The digest the puzzle looks at. */
export const puzzleDigest = (
  token: string,
  bodyHashHex: string,
  nonce: number,
): Promise<Uint8Array> => sha256(`${token}|${bodyHashHex}|${nonce}`);

/** Checks a solution, as the service does. */
export async function verify(
  token: string,
  bodyHashHex: string,
  nonce: number,
  bits: number,
): Promise<boolean> {
  return leadingZeroBits(await puzzleDigest(token, bodyHashHex, nonce)) >= bits;
}

export class PowError extends Error {
  readonly reason: 'aborted' | 'limit';
  // No parameter property: scripts/reviews-stub.mjs loads this file with Node's type stripping.
  constructor(reason: 'aborted' | 'limit') {
    super(`proof of work stopped: ${reason}`);
    this.reason = reason;
  }
}

export interface SolveOptions {
  /** Gives up after this many tries (default 2^26: far beyond any sensible difficulty). */
  maxTries?: number;
  signal?: AbortSignal;
}

/** The first nonce, counting from 0, that solves the puzzle. */
export async function solve(
  token: string,
  bodyHashHex: string,
  bits: number,
  { maxTries = 2 ** 26, signal }: SolveOptions = {},
): Promise<number> {
  for (let nonce = 0; nonce < maxTries; nonce++) {
    if (signal?.aborted) throw new PowError('aborted');
    if (await verify(token, bodyHashHex, nonce, bits)) return nonce;
  }
  throw new PowError('limit');
}
