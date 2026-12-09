// Sends one review (docs/english-myanmar-dictionary.md §4 and §7.3): ask for a challenge, solve it over
// this review's body, post. The real endpoint does not exist yet (stage 5); the dev stub
// (scripts/reviews-stub.mjs) and the tests answer the same two routes. Nothing here reaches the tracker.
import { bodyHash, solve } from './pow';
import {
  MAX_BODY_BYTES,
  bodySize,
  canonicalBody,
  requestBody,
  type ReviewFields,
} from './review';

export type ReviewErrorKind = 'paused' | 'rejected' | 'network' | 'challenge';
export type ReviewResult = { ok: true } | { ok: false; kind: ReviewErrorKind };

/** The most leading zero bits the page will work for: a service that asks for more is refused. */
export const MAX_BITS = 24;

export interface SendOptions {
  /** The route prefix, `/api/reviews` on the site's own origin. */
  base?: string;
  fetcher?: typeof fetch;
  signal?: AbortSignal;
}

const challengeShape = (
  data: unknown,
): data is { token: string; bits: number } =>
  typeof data === 'object' &&
  data !== null &&
  typeof (data as { token?: unknown }).token === 'string' &&
  Number.isInteger((data as { bits?: unknown }).bits) &&
  (data as { bits: number }).bits >= 0 &&
  (data as { bits: number }).bits <= MAX_BITS;

export async function sendReview(
  fields: ReviewFields,
  {
    base = '/api/reviews',
    fetcher = (...args) => fetch(...args),
    signal,
  }: SendOptions = {},
): Promise<ReviewResult> {
  let challenge: { token: string; bits: number };
  try {
    const response = await fetcher(`${base}/challenge`, { signal });
    if (response.status === 429) return { ok: false, kind: 'paused' };
    if (!response.ok) return { ok: false, kind: 'challenge' };
    const data: unknown = await response.json();
    if (!challengeShape(data)) return { ok: false, kind: 'challenge' };
    challenge = data;
  } catch {
    return { ok: false, kind: 'challenge' };
  }
  let nonce: number;
  try {
    nonce = await solve(
      challenge.token,
      await bodyHash(canonicalBody(fields)),
      challenge.bits,
      { signal },
    );
  } catch {
    return { ok: false, kind: 'challenge' };
  }
  const body = requestBody(fields, { token: challenge.token, nonce });
  if (bodySize(body) > MAX_BODY_BYTES) return { ok: false, kind: 'rejected' };
  try {
    const response = await fetcher(base, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        // The site's CloudFront origin access control signs the body hash (docs/feedback.md).
        'x-amz-content-sha256': await bodyHash(body),
      },
      body,
      signal,
    });
    if (response.ok) return { ok: true };
    if (response.status === 429) return { ok: false, kind: 'paused' };
    return {
      ok: false,
      kind:
        response.status >= 400 && response.status < 500
          ? 'rejected'
          : 'network',
    };
  } catch {
    return { ok: false, kind: 'network' };
  }
}
