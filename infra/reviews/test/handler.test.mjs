import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createHandler,
  issueToken,
  objectKey,
  readToken,
} from '../src/handler.ts';
import {
  bodyHash,
  solve,
} from '../../../apps/web/src/lib/english-dictionary/pow.ts';
import {
  canonicalBody,
  requestBody,
} from '../../../apps/web/src/lib/english-dictionary/review.ts';

const KEY = 'test-key-not-a-secret';
const NOW = new Date('2026-12-10T08:09:10.123Z');
const BAD = '626164-0';
const base = {
  id: '2b39ab16-b7f9-47cb-b2df-c9a0c25a1673',
  contributor: '3d1f0576-d62a-4d08-b55b-9ac3e2fe1939',
  dict: 'v0.1.0',
  sense: BAD,
  headword: 'bad',
  shown: 'ဆိုးသော',
  verdict: 'fix',
  text: 'မကောင်းသော',
};

function setup(over = {}) {
  const puts = [];
  const handler = createHandler({
    key: async () => KEY,
    releases: { 'v0.1.0': [BAD, '62616e6b-0'] },
    put: async (key, body) => void puts.push({ key, body }),
    now: () => NOW,
    bits: 8,
    ...over,
  });
  return { handler, puts };
}
const get = (path) => ({
  requestContext: { http: { method: 'GET', path } },
  rawPath: path,
});
const post = (body, path = '/api/reviews') => ({
  requestContext: { http: { method: 'POST', path } },
  rawPath: path,
  body: typeof body === 'string' ? body : JSON.stringify(body),
});
async function signed(
  fields = base,
  token = issueToken(KEY, 8, NOW, 'AAAAAAAAAAAAAAAA'),
) {
  const nonce = await solve(token, await bodyHash(canonicalBody(fields)), 8);
  return JSON.parse(requestBody(fields, { token, nonce }));
}

test('the challenge is a signed token that asks for the configured bits', async () => {
  const { handler } = setup();
  const r = await handler(get('/api/reviews/challenge'));
  assert.equal(r.statusCode, 200);
  const { token, bits } = JSON.parse(r.body);
  assert.equal(bits, 8);
  assert.equal(readToken(KEY, token, NOW, 600), 8);
  assert.equal(r.headers['cache-control'], 'no-store');
});

test('a valid review is stored once under the dated key with the server time', async () => {
  const { handler, puts } = setup();
  const r = await handler(post(await signed()));
  assert.equal(r.statusCode, 204);
  assert.equal(puts.length, 1);
  assert.equal(
    puts[0].key,
    `reviews/v0.1.0/2026/12/10/080910123-${base.id}.json`,
  );
  const stored = JSON.parse(puts[0].body);
  assert.deepEqual(stored, { ...base, server_time: NOW.toISOString() });
});

test('unknown fields are dropped and the proof of work is not stored', async () => {
  const { handler, puts } = setup();
  const body = { ...(await signed()), ip: '1.2.3.4', extra: 'x' };
  assert.equal((await handler(post(body))).statusCode, 204);
  const stored = JSON.parse(puts[0].body);
  assert.equal(stored.ip, undefined);
  assert.equal(stored.extra, undefined);
  assert.equal(stored.pow, undefined);
});

test('rejects bad shapes with 400 and writes nothing', async () => {
  const bad = [
    { ...base, contributor: 'not-a-uuid' },
    { ...base, id: 'nope' },
    { ...base, verdict: 'great' },
    { ...base, dict: 'v9.9.9' },
    { ...base, sense: '626164-9' },
    { ...base, headword: 'bag' },
    { ...base, text: undefined },
    { ...base, text: 'english text' },
    { ...base, text: base.shown },
    { ...base, text: 'က'.repeat(301) },
    { ...base, verdict: 'good' },
    { ...base, headword: 5 },
    { ...base, shown: 'x'.repeat(201) },
  ];
  for (const fields of bad) {
    const { handler, puts } = setup();
    const r = await handler(post(await signed(fields)));
    assert.equal(r.statusCode, 400, JSON.stringify(fields).slice(0, 80));
    assert.equal(puts.length, 0);
  }
  for (const body of ['not json', '[]', 'null', '{}']) {
    const { handler } = setup();
    assert.equal((await handler(post(body))).statusCode, 400);
  }
});

test('good and fix_unsure carry no text', async () => {
  const { handler, puts } = setup();
  for (const verdict of ['good', 'fix_unsure']) {
    const fields = { ...base, verdict };
    delete fields.text;
    assert.equal((await handler(post(await signed(fields)))).statusCode, 204);
  }
  assert.equal(puts.length, 2);
});

test('rejects a missing or malformed proof of work', async () => {
  const { handler, puts } = setup();
  const ok = await signed();
  for (const pow of [
    undefined,
    null,
    {},
    { token: 'x', nonce: 1 },
    { token: ok.pow.token, nonce: -1 },
    { token: ok.pow.token, nonce: '5' },
  ]) {
    const r = await handler(post({ ...ok, pow }));
    assert.ok([400, 403].includes(r.statusCode));
  }
  assert.equal(puts.length, 0);
});

test('rejects a token with a wrong signature, a stale time or a lowered difficulty', async () => {
  const { handler, puts } = setup();
  const forged = issueToken('another-key', 8, NOW, 'AAAAAAAAAAAAAAAA');
  assert.equal(
    (await handler(post(await signed(base, forged)))).statusCode,
    403,
  );
  const stale = issueToken(
    KEY,
    8,
    new Date(NOW.getTime() - 601_000),
    'AAAAAAAAAAAAAAAA',
  );
  assert.equal(
    (await handler(post(await signed(base, stale)))).statusCode,
    403,
  );
  const [salt, issued, , mac] = issueToken(
    KEY,
    8,
    NOW,
    'AAAAAAAAAAAAAAAA',
  ).split('.');
  const lowered = `${salt}.${issued}.0.${mac}`;
  assert.equal(
    (await handler(post(await signed(base, lowered)))).statusCode,
    403,
  );
  assert.equal(puts.length, 0);
});

test('a solved token does not fit another review', async () => {
  const { handler, puts } = setup();
  const first = await signed();
  const other = { ...first, id: '11111111-1111-4111-8111-111111111111' };
  const r = await handler(post(other));
  assert.equal(r.statusCode, 403);
  assert.equal(puts.length, 0);
});

test('a wrong nonce fails the work check', async () => {
  const { handler, puts } = setup({ bits: 20 });
  const token = issueToken(KEY, 20, NOW, 'AAAAAAAAAAAAAAAA');
  const fields = base;
  const r = await handler(post({ ...fields, pow: { token, nonce: 1 } }));
  assert.equal(r.statusCode, 403);
  assert.equal(puts.length, 0);
});

test('fails closed when the key cannot be read, and writes nothing', async () => {
  const { handler, puts } = setup({
    key: async () => {
      throw new Error('no key');
    },
  });
  assert.equal((await handler(get('/api/reviews/challenge'))).statusCode, 503);
  assert.equal((await handler(post(await signed()))).statusCode, 503);
  assert.equal(puts.length, 0);
});

test('a failed write is a 503', async () => {
  const { handler } = setup({
    put: async () => {
      throw new Error('denied');
    },
  });
  assert.equal((await handler(post(await signed()))).statusCode, 503);
});

test('an oversized body is refused before it is parsed', async () => {
  const { handler, puts } = setup();
  const r = await handler(
    post(JSON.stringify({ ...base, pad: 'x'.repeat(9000) })),
  );
  assert.equal(r.statusCode, 413);
  const b64 = await handler({
    ...post(''),
    isBase64Encoded: true,
    body: 'A'.repeat(20000),
  });
  assert.equal(b64.statusCode, 413);
  assert.equal(puts.length, 0);
});

test('other methods and paths are refused', async () => {
  const { handler } = setup();
  assert.equal(
    (
      await handler({
        requestContext: { http: { method: 'DELETE' } },
        rawPath: '/api/reviews',
      })
    ).statusCode,
    405,
  );
  assert.equal((await handler(get('/api/reviews'))).statusCode, 404);
  assert.equal((await handler(post({}, '/api/other'))).statusCode, 404);
});

test('nothing is ever logged', async () => {
  const lines = [];
  const saved = {
    log: console.log,
    error: console.error,
    warn: console.warn,
    info: console.info,
  };
  for (const name of Object.keys(saved))
    console[name] = (...a) => lines.push(a);
  try {
    const { handler } = setup({
      key: async () => {
        throw new Error('secret');
      },
    });
    await handler(post(await signed()));
    const ok = setup();
    await ok.handler(post(await signed()));
  } finally {
    Object.assign(console, saved);
  }
  assert.deepEqual(lines, []);
});

test('the object key uses UTC and zero padding', () => {
  assert.equal(
    objectKey(base, new Date('2027-01-02T03:04:05.006Z')),
    `reviews/v0.1.0/2027/01/02/030405006-${base.id}.json`,
  );
});
