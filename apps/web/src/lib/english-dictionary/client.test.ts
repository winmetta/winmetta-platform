import { describe, expect, it, vi } from 'vitest';
import { cdnBackend, clearDictionaryCache, CACHE_NAME } from './cdn';
import { createClient, scenarioFromSearch, type Backend } from './client';
import { DictionaryError } from './contract';
import { mockBackend } from './mock';

const client = (scenario: 'ok' | 'error' | 'flaky' = 'ok') =>
  createClient(mockBackend({ scenario, delayMs: 0 }));

describe('the client on the sample data', () => {
  it('looks a word up', async () => {
    const answer = await client().lookup('Bad');
    expect(answer.match.kind).toBe('exact');
    expect(answer.match.groups[0]?.senses).toHaveLength(2);
    expect(answer.mock).toBe(true);
    expect(answer.release).toBe('v0.0.0-sample');
  });

  it('browses a letter, and a letter with nothing is an empty page', async () => {
    const b = await client().browse('b', 1);
    expect(b.total).toBe(4);
    expect(b.pages).toBe(1);
    expect(b.senses.map((s) => s.id)).toEqual([
      '626164-0',
      '626164-1',
      '62616e6b-0',
      '62616e6b-1',
    ]);
    const q = await client().browse('q', 1);
    expect(q.total).toBe(0);
    expect(q.senses).toEqual([]);
  });

  it('refuses a query over 64 characters before asking for data', async () => {
    const backend: Backend = { manifest: vi.fn(), letter: vi.fn() };
    await expect(
      createClient(backend).lookup('a'.repeat(65)),
    ).rejects.toMatchObject({ kind: 'too-long' });
    expect(backend.manifest).not.toHaveBeenCalled();
  });

  it('fetches a letter file once', async () => {
    const backend = mockBackend({ delayMs: 0 });
    const letter = vi.spyOn(backend, 'letter');
    const c = createClient(backend);
    await c.lookup('bad');
    await c.lookup('bank');
    await c.browse('b', 1);
    expect(letter).toHaveBeenCalledTimes(1);
  });

  it('turns a failure into an error, and asks again next time', async () => {
    const c = client('flaky');
    await expect(c.lookup('bad')).rejects.toBeInstanceOf(DictionaryError);
    await expect(c.lookup('bad')).resolves.toMatchObject({
      match: { kind: 'exact' },
    });
    await expect(client('error').lookup('bad')).rejects.toMatchObject({
      kind: 'error',
    });
  });

  it('treats an unexpected answer as an error, not "no result"', async () => {
    const backend: Backend = {
      manifest: async () => ({ v: 9 }),
      letter: async () => ({}),
    };
    await expect(createClient(backend).lookup('bad')).rejects.toMatchObject({
      kind: 'error',
    });
  });
});

describe('?mock=', () => {
  it('is read only where a build allows it', () => {
    expect(scenarioFromSearch('?mock=error', true)).toBe('error');
    expect(scenarioFromSearch('?mock=error', false)).toBe('ok');
    expect(scenarioFromSearch('?mock=nope', true)).toBe('ok');
  });
});

describe('the CDN backend', () => {
  const json = (data: unknown) => new Response(JSON.stringify(data));
  it('names a letter file, never the word, and keeps it in the cache', async () => {
    const store = new Map<string, Response>();
    const storage = {
      open: async () => ({
        match: async (url: string) => store.get(url)?.clone(),
        put: async (url: string, response: Response) =>
          void store.set(url, response),
      }),
      delete: vi.fn(async () => true),
    };
    const fetcher = vi.fn(async () => json({ v: 1 }));
    const backend = cdnBackend(
      'https://cdn.example/dict-data/english-myanmar/v0.1.0/',
      fetcher as unknown as typeof fetch,
      storage,
    );
    await backend.letter({ letter: 'b', file: 'b.json', senses: 1 });
    await backend.letter({ letter: 'b', file: 'b.json', senses: 1 });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledWith(
      'https://cdn.example/dict-data/english-myanmar/v0.1.0/b.json',
    );
    await clearDictionaryCache(storage);
    expect(storage.delete).toHaveBeenCalledWith(CACHE_NAME);
  });
  it('treats a failed request as an error', async () => {
    const backend = cdnBackend(
      'https://cdn.example/x',
      (async () => new Response('', { status: 404 })) as typeof fetch,
      null,
    );
    await expect(backend.manifest()).rejects.toThrow();
  });
  it('has nothing to clear without Cache Storage', async () => {
    expect(await clearDictionaryCache(null)).toBe(true);
  });
});
