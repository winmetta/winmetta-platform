#!/usr/bin/env node
// Local stand-in for the dictionary's CDN folder (started by `npm run dev` / `just dev` when
// `just dictionary-build` has made the cache). It serves the shard files in
// .cache/pali-dictionary/<tag>/ read-only, with CORS open, because the dev page and this server
// are on different ports. The page reads them through PUBLIC_PALI_DATA_URL (docs/pali-dictionary.md §6).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { DICTIONARY_PORT } from './dev-options.mjs';

const dir = process.argv[2];
if (!dir) {
  console.error('Usage: dictionary-stub.mjs <shard folder>');
  process.exit(1);
}
const root = path.resolve(dir);
const port = Number(process.env.DICTIONARY_STUB_PORT ?? DICTIONARY_PORT);

createServer(async (req, res) => {
  const headers = { 'Access-Control-Allow-Origin': '*' };
  let requested;
  try {
    requested = path.normalize(
      decodeURIComponent(new URL(req.url, 'http://x').pathname),
    );
  } catch {
    res.writeHead(400, headers).end();
    return;
  }
  const file = path.join(root, requested);
  if (file !== root && !file.startsWith(root + path.sep)) {
    res.writeHead(403, headers).end();
    return;
  }
  try {
    const body = await readFile(file);
    res
      .writeHead(200, { ...headers, 'Content-Type': 'application/json' })
      .end(body);
  } catch {
    res.writeHead(404, headers).end();
  }
}).listen(port, '127.0.0.1', () =>
  console.log(`Dictionary stub listening on http://127.0.0.1:${port}`),
);
