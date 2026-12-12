import { describe, expect, it, vi } from 'vitest';
import { reverseCdnBackend } from '../cdn';
import { DictionaryError, senseId } from '../contract';
import { MOCK_RELEASE } from '../fixtures';
import { createReverseClient, type ReverseBackend } from './client';
import type { ReverseManifestFile, ReverseSense } from './contract';
import { alternatives, entriesOf, mockReverseBackend } from './mock';

const release = () => Promise.resolve({ release: MOCK_RELEASE, reverse: true });
const client = (scenario: 'ok' | 'error' | 'flaky' = 'ok') =>
  createReverseClient(mockReverseBackend({ scenario, delayMs: 0 }), release);

describe('the reverse client on the sample data', () => {
  it('finds a word by its Burmese meaning', async () => {
    const answer = await client().lookup('ဘဏ်');
    expect(answer.match.kind).toBe('exact');
    expect(answer.match.groups[0]?.headword).toBe('bank');
    expect(answer.mock).toBe(true);
    expect(answer.release).toBe(MOCK_RELEASE);
  });

  it('finds a longer meaning by its beginning', async () => {
    const answer = await client().lookup('ရေ');
    expect(answer.match.groups.map((g) => g.headword)).toContain('water');
    expect(answer.match.related).toContain('ရေလောင်းသည်');
  });

  it('answers none for a word that is too short, without reading a shard', async () => {
    const backend = mockReverseBackend({ delayMs: 0 });
    const shard = vi.spyOn(backend, 'shard');
    const answer = await createReverseClient(backend, release).lookup('ရ');
    expect(answer.match.kind).toBe('none');
    expect(shard).not.toHaveBeenCalled();
  });

  it('refuses over 64 characters before asking for data', async () => {
    const backend: ReverseBackend = { manifest: vi.fn(), shard: vi.fn() };
    await expect(
      createReverseClient(backend, release).lookup('က'.repeat(65)),
    ).rejects.toMatchObject({ kind: 'too-long' });
    expect(backend.manifest).not.toHaveBeenCalled();
  });

  it('reads a shard once', async () => {
    const backend = mockReverseBackend({ delayMs: 0 });
    const shard = vi.spyOn(backend, 'shard');
    const c = createReverseClient(backend, release);
    await c.lookup('ရေ');
    await c.lookup('ရေလောင်း');
    expect(shard).toHaveBeenCalledTimes(1);
  });

  it('ranks matches from every shard and caps concurrent downloads across lookups', async () => {
    const broad = 'ပြ';
    const split: ReverseManifestFile[] = Array.from({ length: 6 }, (_, i) => ({
      prefix: broad + i,
      file: `u1015_103c_003${i}.json`,
      senses: 1,
    }));
    const exact = {
      prefix: broad,
      file: 'u1015_103c_rest.json',
      rest: true,
      senses: 1,
    };
    const other = { prefix: 'xy', file: 'u0078_0079.json', senses: 1 };
    const files = [...split, exact, other];
    const sense = (headword: string, key: string): ReverseSense => ({
      id: senseId(headword, 0),
      headword,
      index: 0,
      pos: 'noun',
      english: headword,
      burmese: key,
      explanation: null,
      note: null,
      status: 'unreviewed',
      m: [[key, key, 0]],
    });
    let active = 0;
    let peak = 0;
    const shard = vi.fn(async (file: ReverseManifestFile) => {
      active++;
      peak = Math.max(peak, active);
      await new Promise((resolve) => setTimeout(resolve, 0));
      active--;
      return {
        v: 1,
        keyVersion: 1,
        release: MOCK_RELEASE,
        prefix: file.prefix,
        senses: [
          sense(file.file === other.file ? 'other' : 'shared', file.prefix),
        ],
      };
    });
    const c = createReverseClient(
      {
        manifest: async () => ({
          v: 1,
          keyVersion: 1,
          release: MOCK_RELEASE,
          minQuery: 2,
          files,
        }),
        shard,
      },
      release,
    );
    const [answer, otherAnswer] = await Promise.all([
      c.lookup(broad),
      c.lookup('xy'),
    ]);
    expect(shard.mock.calls.map(([file]) => file.file)).toEqual(
      files.map((file) => file.file),
    );
    expect(peak).toBe(4);
    expect(answer.match.kind).toBe('exact');
    expect(answer.match.groups.map((group) => group.headword)).toEqual([
      'shared',
    ]);
    expect(answer.match.groups[0]?.hits).toHaveLength(1);
    expect(answer.match.groups[0]?.hits[0]?.sense.m).toHaveLength(7);
    expect(otherAnswer.match.kind).toBe('exact');
  });

  it('turns a failure into an error and asks again next time', async () => {
    const c = client('flaky');
    await expect(c.lookup('ဘဏ်')).rejects.toBeInstanceOf(DictionaryError);
    await expect(c.lookup('ဘဏ်')).resolves.toMatchObject({
      match: { kind: 'exact' },
    });
    await expect(client('error').lookup('ဘဏ်')).rejects.toMatchObject({
      kind: 'error',
    });
  });

  it('distinguishes a retryable probe error from a confirmed missing manifest', async () => {
    const c = client('flaky');
    await expect(c.availability()).resolves.toBe('error');
    await expect(c.availability()).resolves.toBe('available');
    await expect(c.lookup('ဘဏ်')).resolves.toMatchObject({
      match: { kind: 'exact' },
    });
    const missing = createReverseClient(
      mockReverseBackend({ scenario: 'missing', delayMs: 0 }),
      () => Promise.resolve({ release: MOCK_RELEASE, reverse: false }),
    );
    await expect(missing.availability()).resolves.toBe('missing');
  });

  it('refuses reverse files of another release than the English files', async () => {
    const c = createReverseClient(mockReverseBackend({ delayMs: 0 }), () =>
      Promise.resolve({ release: 'v9.9.9', reverse: true }),
    );
    expect(await c.availability()).toBe('error');
    await expect(c.lookup('ဘဏ်')).rejects.toMatchObject({ kind: 'error' });
  });

  it('refuses a shard of another release', async () => {
    const mock = mockReverseBackend({ delayMs: 0 });
    const backend: ReverseBackend = {
      manifest: () => mock.manifest(),
      shard: async (file) => ({
        ...((await mock.shard(file)) as object),
        release: 'v9',
      }),
    };
    await expect(
      createReverseClient(backend, release).lookup('ဘဏ်'),
    ).rejects.toMatchObject({ kind: 'error' });
  });
});

describe('the sample entries follow the build', () => {
  it('splits alternatives, drops a trailing note and adds word starts', () => {
    expect(alternatives('ကျောင်း / ကျောင်းသား (ရိုးရိုး)')).toEqual([
      'ကျောင်း',
      'ကျောင်းသား',
    ]);
    expect(alternatives('ပထမ၊ ဒုတိယ')).toEqual(['ပထမ', 'ဒုတိယ']);
    expect(entriesOf('ပြင်သစ် ကက်သလစ်ဘုန်းကြီး').map((e) => e[2])).toEqual([0, 1]);
    expect(entriesOf('ပြေးသည်')).toEqual([['ပြေးသည်', 'ပြေး', 0]]);
  });
});

describe('the reverse CDN backend', () => {
  const ok = (body: unknown) =>
    Promise.resolve(new Response(JSON.stringify(body)));
  const memory = () => {
    const store = new Map<string, Response>();
    return {
      store,
      storage: {
        open: () =>
          Promise.resolve({
            match: (url: string) => Promise.resolve(store.get(url)?.clone()),
            put: (url: string, response: Response) => {
              store.set(url, response);
              return Promise.resolve();
            },
          }),
        delete: () => Promise.resolve(true),
      },
    };
  };

  it('reads reverse/ in the release folder and names only a shard', async () => {
    const fetcher = vi.fn((url: RequestInfo | URL) => ok({ url: String(url) }));
    const { storage } = memory();
    const backend = reverseCdnBackend(
      'https://x.test/dict/v1/',
      fetcher,
      storage,
    );
    await backend.manifest();
    await backend.shard({ prefix: 'က', file: 'u1000.json', senses: 1 });
    expect(fetcher.mock.calls.map((c) => String(c[0]))).toEqual([
      'https://x.test/dict/v1/reverse/manifest.json',
      'https://x.test/dict/v1/reverse/u1000.json',
    ]);
  });

  it('keeps a shard in the shared cache and does not keep a bad answer', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(new Response('no', { status: 404 }))
      .mockImplementation(() => ok({ a: 1 }));
    const { storage, store } = memory();
    const backend = reverseCdnBackend('https://x.test/d', fetcher, storage);
    const shard = { prefix: 'က', file: 'u1000.json', senses: 1 };
    await expect(backend.shard(shard)).rejects.toThrow('404');
    expect(store.size).toBe(0);
    await backend.shard(shard);
    await backend.shard(shard);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(store.size).toBe(1);
  });

  it.each([403, 404, 410])(
    'keeps an HTTP %s for a published reverse manifest retryable',
    async (status) => {
      const fetcher = vi.fn().mockResolvedValue(new Response(null, { status }));
      const backend = reverseCdnBackend('https://x.test/d', fetcher, null);
      const c = createReverseClient(backend, release);
      await expect(c.availability()).resolves.toBe('error');
    },
  );

  it('does not probe reverse files when the English release declares none', async () => {
    const manifest = vi.fn();
    const c = createReverseClient({ manifest, shard: vi.fn() }, () =>
      Promise.resolve({ release: MOCK_RELEASE, reverse: false }),
    );
    await expect(c.availability()).resolves.toBe('missing');
    expect(manifest).not.toHaveBeenCalled();
  });

  it('probes a legacy release without a reverse declaration', async () => {
    const backend = mockReverseBackend({ delayMs: 0 });
    const manifest = vi.spyOn(backend, 'manifest');
    const c = createReverseClient(backend, () =>
      Promise.resolve({ release: MOCK_RELEASE }),
    );
    await expect(c.availability()).resolves.toBe('available');
    expect(manifest).toHaveBeenCalledOnce();
  });

  it('keeps an unmarked release retryable if its reverse manifest is missing', async () => {
    const manifest = vi.fn().mockResolvedValue(undefined);
    const c = createReverseClient({ manifest, shard: vi.fn() }, () =>
      Promise.resolve({ release: MOCK_RELEASE }),
    );
    await expect(c.availability()).resolves.toBe('error');
    expect(manifest).toHaveBeenCalledOnce();
  });

  it.each([403, 404, 503, 200])(
    'can recover from an HTTP %s with an invalid manifest',
    async (status) => {
      const mock = mockReverseBackend({ delayMs: 0 });
      const fetcher = vi
        .fn()
        .mockResolvedValueOnce(new Response('null', { status }))
        .mockImplementation(async () => ok(await mock.manifest()));
      const { storage, store } = memory();
      const c = createReverseClient(
        reverseCdnBackend('https://x.test/d', fetcher, storage),
        release,
      );
      await expect(c.availability()).resolves.toBe('error');
      await expect(c.availability()).resolves.toBe('available');
      expect(fetcher).toHaveBeenCalledTimes(2);
      expect(store.size).toBe(0);
    },
  );
});
