import { describe, expect, it, vi } from 'vitest';
import { bodyHash, verify } from './pow';
import { buildReview, canonicalBody } from './review';
import { MAX_BITS, sendReview } from './reviews-client';

const fields = buildReview({
  id: '11111111-1111-4111-8111-111111111111',
  contributor: '22222222-2222-4222-8222-222222222222',
  dict: 'v0.1.0',
  sense: '626164-0',
  headword: 'bad',
  shown: 'ဆိုးသော',
  verdict: 'fix',
  text: 'ညံ့သော',
});

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status });

/** A service that checks the proof like the real one will. */
function service(bits = 8, post = 200) {
  const seen: { url: string; init?: RequestInit }[] = [];
  const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
    seen.push({ url, init });
    if (url.endsWith('/challenge')) return json({ token: 'tok', bits });
    return new Response(null, { status: post });
  });
  return { fetcher: fetcher as unknown as typeof fetch, seen };
}

describe('sendReview', () => {
  it('asks for a challenge, solves it over this review, and posts', async () => {
    const { fetcher, seen } = service(8);
    expect(await sendReview(fields, { fetcher })).toEqual({ ok: true });
    expect(seen.map((s) => s.url)).toEqual([
      '/api/reviews/challenge',
      '/api/reviews',
    ]);
    const post = seen[1]!;
    expect(post.init?.method).toBe('POST');
    const body = String(post.init?.body);
    const sent = JSON.parse(body) as { pow: { token: string; nonce: number } };
    expect(sent.pow.token).toBe('tok');
    // The proof is over the hash of the fields, in the fixed order, without `pow`.
    expect(
      await verify(
        'tok',
        await bodyHash(canonicalBody(fields)),
        sent.pow.nonce,
        8,
      ),
    ).toBe(true);
    expect(
      (post.init?.headers as Record<string, string>)['x-amz-content-sha256'],
    ).toBe(await bodyHash(body));
  });

  it('is paused when the service says 429, at either step', async () => {
    const challenge = vi.fn(async () =>
      json({}, 429),
    ) as unknown as typeof fetch;
    expect(await sendReview(fields, { fetcher: challenge })).toEqual({
      ok: false,
      kind: 'paused',
    });
    expect(
      await sendReview(fields, { fetcher: service(0, 429).fetcher }),
    ).toEqual({ ok: false, kind: 'paused' });
  });

  it('tells a rejected review from a failed network', async () => {
    expect(
      await sendReview(fields, { fetcher: service(0, 400).fetcher }),
    ).toEqual({
      ok: false,
      kind: 'rejected',
    });
    expect(
      await sendReview(fields, { fetcher: service(0, 503).fetcher }),
    ).toEqual({
      ok: false,
      kind: 'network',
    });
    const down = vi.fn(async (url: string) => {
      if (url.endsWith('/challenge')) return json({ token: 't', bits: 0 });
      throw new TypeError('offline');
    }) as unknown as typeof fetch;
    expect(await sendReview(fields, { fetcher: down })).toEqual({
      ok: false,
      kind: 'network',
    });
  });

  it('reports a challenge that fails, is malformed or asks for too much', async () => {
    const bad = (response: () => Response | Promise<Response>) =>
      sendReview(fields, {
        fetcher: vi.fn(response) as unknown as typeof fetch,
      });
    expect(await bad(() => json({}, 500))).toEqual({
      ok: false,
      kind: 'challenge',
    });
    expect(await bad(() => json({ token: 1 }))).toEqual({
      ok: false,
      kind: 'challenge',
    });
    expect(await bad(() => json({ token: 't', bits: MAX_BITS + 1 }))).toEqual({
      ok: false,
      kind: 'challenge',
    });
    expect(
      await bad(() => {
        throw new TypeError('offline');
      }),
    ).toEqual({ ok: false, kind: 'challenge' });
  });
});
