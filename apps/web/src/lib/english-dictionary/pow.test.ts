import { describe, expect, it } from 'vitest';
import {
  PowError,
  bodyHash,
  leadingZeroBits,
  puzzleDigest,
  sha256,
  solve,
  toHex,
  verify,
} from './pow';

// Vectors computed independently with Python's hashlib (not with this code).
const TOKEN = 'dG9rZW4tZm9yLXRlc3Rz'; // gitleaks:allow (a test vector, not a credential)
const BODY = '{"id":"a"}';
const BODY_HASH =
  '8489a5deb454a360345c7868bca8672de92b446caf3d3b014af6a56e3d549d30';

describe('hashing', () => {
  it('hashes text as UTF-8', async () => {
    expect(toHex(await sha256(''))).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    );
    expect(toHex(await sha256('ဆိုး'))).toBe(
      'b26e3d63b540550725f7d141cddaee149445d04bbeb7ba23c3695915806343ad',
    );
  });
  it('writes the body hash as 64 lowercase hex characters', async () => {
    expect(await bodyHash(BODY)).toBe(BODY_HASH);
  });
});

describe('leadingZeroBits', () => {
  it('counts bits across bytes', () => {
    expect(leadingZeroBits(new Uint8Array([0xff]))).toBe(0);
    expect(leadingZeroBits(new Uint8Array([0x80]))).toBe(0);
    expect(leadingZeroBits(new Uint8Array([0x40]))).toBe(1);
    expect(leadingZeroBits(new Uint8Array([0x00, 0x1f]))).toBe(11);
    expect(leadingZeroBits(new Uint8Array([0, 0, 0]))).toBe(24);
    expect(leadingZeroBits(new Uint8Array([]))).toBe(0);
  });
});

describe('the puzzle', () => {
  it('hashes token, body hash and nonce joined by |', async () => {
    expect(toHex(await puzzleDigest(TOKEN, BODY_HASH, 3))).toBe(
      '06f315c2a3f5d5def371afb37783b5f53c31b0f82643bd8428dc1402f5e1939e',
    );
    expect(toHex(await puzzleDigest(TOKEN, BODY_HASH, 342))).toBe(
      '0074e631e8f7bd64441857d75c6441ffb9aa984b5f78321c3b648a82f23c2ef7',
    );
  });

  it.each([
    [0, 0],
    [4, 3],
    [8, 342],
    [12, 7223],
  ])('solves %i bits with the first nonce %i', async (bits, nonce) => {
    expect(await solve(TOKEN, BODY_HASH, bits)).toBe(nonce);
    expect(await verify(TOKEN, BODY_HASH, nonce, bits)).toBe(true);
  });

  it('rejects a nonce that does not solve it', async () => {
    expect(await verify(TOKEN, BODY_HASH, 341, 8)).toBe(false);
  });

  it('does not accept a solution on a different body or token', async () => {
    const other = await bodyHash('{"id":"b"}');
    expect(await verify(TOKEN, other, 7223, 12)).toBe(false);
    expect(await verify(`${TOKEN}x`, BODY_HASH, 7223, 12)).toBe(false);
  });

  it('gives up at the limit and stops when aborted', async () => {
    await expect(solve(TOKEN, BODY_HASH, 12, { maxTries: 10 })).rejects.toThrow(
      PowError,
    );
    const controller = new AbortController();
    controller.abort();
    await expect(
      solve(TOKEN, BODY_HASH, 12, { signal: controller.signal }),
    ).rejects.toMatchObject({ reason: 'aborted' });
  });
});
