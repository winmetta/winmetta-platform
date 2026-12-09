#!/usr/bin/env node
// Local stand-in for the English–Myanmar Dictionary review endpoint (started by `npm run dev` / `just dev`).
// The real endpoint does not exist yet (docs/english-myanmar-dictionary.md §11 stage 5). This answers the
// same two routes so the review UI can be tried offline: GET /api/reviews/challenge returns a token and a
// difficulty, POST /api/reviews checks the proof of work with the page's own verifier and prints the review
// it would have stored. Nothing is stored or sent anywhere. The token is not signed: this is not the
// service's design, only a stand-in. The dev server proxies /api/reviews here when REVIEWS_STUB_URL is set
// (apps/web/astro.config.mjs).
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import {
  bodyHash,
  verify,
} from '../apps/web/src/lib/english-dictionary/pow.ts';

const port = Number(process.env.REVIEWS_STUB_PORT ?? 4325);
// Small enough to solve in a blink; the real difficulty is tuned on phones.
const BITS = 10;
const MAX_BODY = 8 * 1024;
const issued = new Map();
// REVIEWS_STUB_MODE=paused answers 429 to everything, to see the paused state.
const paused = process.env.REVIEWS_STUB_MODE === 'paused';

const send = (res, status, body) =>
  res
    .writeHead(status, { 'content-type': 'application/json' })
    .end(body === undefined ? undefined : JSON.stringify(body));

createServer(async (req, res) => {
  const path = req.url?.split('?')[0] ?? '';
  if (paused) return send(res, 429, { error: 'paused' });
  if (req.method === 'GET' && path === '/api/reviews/challenge') {
    const token = randomBytes(12).toString('base64url');
    issued.set(token, Date.now());
    return send(res, 200, { token, bits: BITS });
  }
  if (req.method === 'POST' && path === '/api/reviews') {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > MAX_BODY) return send(res, 413, { error: 'too large' });
      chunks.push(chunk);
    }
    try {
      const { pow, ...fields } = JSON.parse(
        Buffer.concat(chunks).toString('utf8'),
      );
      if (!pow || !issued.delete(pow.token))
        return send(res, 400, { error: 'token' });
      // The proof is over the fields in the fixed order the page uses, without `pow`.
      const ordered = {};
      for (const key of [
        'id',
        'contributor',
        'dict',
        'sense',
        'headword',
        'shown',
        'verdict',
        'text',
      ])
        if (fields[key] !== undefined) ordered[key] = fields[key];
      const hash = await bodyHash(JSON.stringify(ordered));
      if (!(await verify(pow.token, hash, pow.nonce, BITS)))
        return send(res, 400, { error: 'proof' });
      console.log(
        `\n--- review (stub, not stored) ---\n${JSON.stringify(ordered, null, 2)}\n`,
      );
      return send(res, 200, { ok: true });
    } catch {
      return send(res, 400, { error: 'body' });
    }
  }
  send(res, 404, { error: 'not found' });
}).listen(port, '127.0.0.1', () =>
  console.log(`Reviews stub listening on http://127.0.0.1:${port}`),
);
