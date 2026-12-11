// The English–Myanmar Dictionary review service (docs/english-myanmar-dictionary.md §4, §7). Two routes
// behind one IAM-authenticated Function URL: GET /api/reviews/challenge and POST /api/reviews. All I/O is
// injected, so the tests need no AWS. It never logs: bodies and headers hold a contributor code and text.
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import {
  MAX_BODY_BYTES,
  canonicalBody,
  draftProblem,
  type ReviewFields,
} from '../../../apps/web/src/lib/english-dictionary/review.ts';
import {
  bodyHash,
  verify,
} from '../../../apps/web/src/lib/english-dictionary/pow.ts';

interface UrlEvent {
  rawPath?: string;
  body?: string | null;
  isBase64Encoded?: boolean;
  requestContext?: { http?: { method?: string; path?: string } };
}

export interface Options {
  /** The proof-of-work key (a Parameter Store SecureString). Throws when it cannot be read: the endpoint then fails closed. */
  key: () => Promise<string>;
  /** Sense IDs by release tag. A tag that is not here is unknown. */
  releases: Readonly<Record<string, readonly string[]>>;
  /** Writes one object. */
  put: (key: string, body: string) => Promise<void>;
  now?: () => Date;
  /** Leading zero bits a challenge asks for. Unmeasured: tune on real phones. */
  bits?: number;
  /** How long a challenge stays valid. */
  ttlSeconds?: number;
}

export const DEFAULT_BITS = 16;
export const DEFAULT_TTL_SECONDS = 600;
const MAX_BITS = 24;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SENSE = /^((?:[0-9a-f]{2})+)-(\d{1,4})$/;
const RELEASE = /^v\d+\.\d+\.\d+$/;
const FIELDS = [
  'id',
  'contributor',
  'dict',
  'sense',
  'headword',
  'shown',
  'verdict',
  'text',
] as const;

const response = (statusCode: number, body = '') => ({
  statusCode,
  headers: {
    'cache-control': 'no-store',
    ...(body ? { 'content-type': 'application/json' } : {}),
  },
  body,
});

const mac = (key: string, text: string): string =>
  createHmac('sha256', key).update(text).digest('base64url');

/** A token: salt, issue time (seconds), required bits and an HMAC of those three. The server keeps nothing. */
export function issueToken(
  key: string,
  bits: number,
  now: Date,
  salt = randomBytes(12).toString('base64url'),
): string {
  const head = `${salt}.${Math.floor(now.getTime() / 1000)}.${bits}`;
  return `${head}.${mac(key, head)}`;
}

/** The bits a valid, fresh token asks for, or null. */
export function readToken(
  key: string,
  token: string,
  now: Date,
  ttlSeconds: number,
): number | null {
  const parts = token.split('.');
  if (parts.length !== 4) return null;
  const [salt = '', issued = '', bits = '', given = ''] = parts;
  if (!/^[A-Za-z0-9_-]{16}$/.test(salt) || !/^\d{1,12}$/.test(issued))
    return null;
  if (!/^\d{1,2}$/.test(bits) || Number(bits) > MAX_BITS) return null;
  const expected = Buffer.from(mac(key, `${salt}.${issued}.${bits}`));
  const actual = Buffer.from(given);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual))
    return null;
  const age = now.getTime() / 1000 - Number(issued);
  return age >= -30 && age <= ttlSeconds ? Number(bits) : null;
}

/** The fields this service reads, or null. Unknown fields are dropped; every known one must be a string. */
function readFields(value: unknown): ReviewFields | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    return null;
  const input = value as Record<string, unknown>;
  const out: Record<string, string> = {};
  for (const name of FIELDS) {
    const item = input[name];
    if (item === undefined && name === 'text') continue;
    if (typeof item !== 'string') return null;
    out[name] = item;
  }
  return out as unknown as ReviewFields;
}

/** The rules of §4 that need no data: shapes, lengths, the verdict and text rules. */
function fieldsProblem(fields: ReviewFields): boolean {
  return (
    !UUID.test(fields.id) ||
    !RELEASE.test(fields.dict) ||
    !SENSE.test(fields.sense) ||
    draftProblem(fields) !== null
  );
}

function knownSense(
  releases: Options['releases'],
  fields: ReviewFields,
): boolean {
  const ids = Object.hasOwn(releases, fields.dict)
    ? releases[fields.dict]
    : undefined;
  const match = SENSE.exec(fields.sense);
  if (!ids || !match || !ids.includes(fields.sense)) return false;
  // The sense ID spells its headword, so a mismatched headword cannot belong to it.
  return (
    Buffer.from(match[1] ?? '', 'hex').toString('utf8') === fields.headword
  );
}

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

/** `reviews/<release>/<yyyy>/<mm>/<dd>/<hhmmssSSS>-<id>.json`, from the server's UTC clock. */
export function objectKey(fields: ReviewFields, now: Date): string {
  const time = `${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}${pad(now.getUTCMilliseconds(), 3)}`;
  return `reviews/${fields.dict}/${now.getUTCFullYear()}/${pad(now.getUTCMonth() + 1)}/${pad(now.getUTCDate())}/${time}-${fields.id}.json`;
}

function bodyText(event: UrlEvent): string | null {
  const raw = event.body ?? '';
  // Bound before decoding too, so an oversized base64 input cannot allocate arbitrarily.
  const limit = MAX_BODY_BYTES;
  if (Buffer.byteLength(raw) > (event.isBase64Encoded ? limit * 1.4 : limit))
    return null;
  const text = event.isBase64Encoded
    ? Buffer.from(raw, 'base64').toString('utf8')
    : raw;
  return Buffer.byteLength(text) > limit ? null : text;
}

/** No logging: nothing here may write a request, a header, a contributor code or an error to the log. */
export function createHandler(options: Options) {
  const bits = options.bits ?? DEFAULT_BITS;
  const ttl = options.ttlSeconds ?? DEFAULT_TTL_SECONDS;
  const clock = options.now ?? (() => new Date());

  async function challenge() {
    const key = await options.key();
    return response(
      200,
      JSON.stringify({ token: issueToken(key, bits, clock()), bits }),
    );
  }

  async function submit(event: UrlEvent) {
    const text = bodyText(event);
    if (text === null) return response(413);
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return response(400);
    }
    const fields = readFields(parsed);
    if (!fields) return response(400);
    const pow = (parsed as { pow?: unknown }).pow as
      { token?: unknown; nonce?: unknown } | undefined;
    if (
      typeof pow !== 'object' ||
      pow === null ||
      typeof pow.token !== 'string' ||
      !Number.isSafeInteger(pow.nonce) ||
      (pow.nonce as number) < 0
    )
      return response(400);
    if (fieldsProblem(fields) || !knownSense(options.releases, fields))
      return response(400);
    const now = clock();
    const key = await options.key();
    const required = readToken(key, pow.token, now, ttl);
    if (required === null) return response(403);
    // The canonical body leaves `pow` out, so one solved token fits only this review.
    const hash = await bodyHash(canonicalBody(fields));
    if (!(await verify(pow.token, hash, pow.nonce as number, required)))
      return response(403);
    await options.put(
      objectKey(fields, now),
      JSON.stringify({ ...fields, server_time: now.toISOString() }),
    );
    return response(204);
  }

  return async (event: UrlEvent) => {
    const method = event.requestContext?.http?.method;
    const path = (
      event.rawPath ??
      event.requestContext?.http?.path ??
      ''
    ).replace(/\/+$/, '');
    try {
      if (method === 'GET' && path === '/api/reviews/challenge')
        return await challenge();
      if (method === 'POST' && path === '/api/reviews')
        return await submit(event);
      return response(method === 'GET' || method === 'POST' ? 404 : 405);
    } catch {
      // The key could not be read or the object could not be written: nothing was stored.
      return response(503);
    }
  };
}
