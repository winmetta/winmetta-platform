import { describe, expect, it, vi } from 'vitest';
import { toHeadwordNorm } from '@winmetta/pali-text';
import { cdnBackend } from './cdn';
import { parseLookupResponse } from './contract';
import { shardFor, shardStem } from './shards';

const dhamma = toHeadwordNorm('ဓမ္မ');
const index = {
  v: 1,
  keyVersion: 1,
  startPrefix: 3,
  split: ['ပဋိ'],
};
const sources = {
  sources: [
    {
      id: 'b',
      title: 'Book B',
      license: 'CC0-1.0',
      rank: 2,
      year: '1999–2001',
    },
    { id: 'a', title: 'Book A', license: 'CC-BY-SA-4.0', rank: 1 },
  ],
  licenses: {
    'CC0-1.0': { name: 'CC0 1.0' },
    'CC-BY-SA-4.0': { name: 'CC BY-SA 4.0', attribution: 'Credit to A' },
  },
};
const shard = {
  v: 1,
  k: 1,
  p: dhamma.slice(0, 3),
  w: [
    [
      dhamma,
      'ဓမ္မ',
      'dhamma',
      [
        { s: 'b', d: 'second', v: '2', g: 7 },
        { s: 'a', d: 'first', q: 'ocr' },
      ],
    ],
    [toHeadwordNorm('ဓမ္မာ'), 'ဓမ္မာ', 'dhammā', [{ s: 'b', d: 'long' }]],
  ],
};

function server(files: Record<string, unknown>) {
  return vi.fn(async (url: string) => {
    const path = url.replace('https://cdn.test/dict', '');
    return path in files
      ? new Response(JSON.stringify(files[path]), { status: 200 })
      : new Response('', { status: 404 });
  });
}
const files = () => ({
  '/index.json': index,
  '/sources.json': sources,
  [`/s/${shardStem(dhamma.slice(0, 3), false)}.json`]: shard,
});

describe('shard names', () => {
  it('uses hex code points and a trailing underscore for an exact-key shard', () => {
    expect(shardStem('ဓမမ', false)).toBe('1013-1019-1019');
    expect(shardStem('ပဋိ', true)).toBe('1015-100b-102d_');
  });

  it('extends a split prefix by one character, and uses the exact shard for the prefix itself', () => {
    expect(shardFor('ပဋိဂ', index).stem).toBe('1015-100b-102d-1002');
    expect(shardFor('ပဋိ', index).stem).toBe('1015-100b-102d_');
    expect(shardFor('ဓမမ', index).stem).toBe('1013-1019-1019');
  });
});

describe('cdnBackend', () => {
  it('answers an exact word with entries in dictionary rank order and attribution', async () => {
    const fetcher = server(files());
    const lookup = cdnBackend('https://cdn.test/dict/', fetcher);
    const response = parseLookupResponse(await lookup({ q: 'ဓမ္မ' }));
    expect(response.via).toBe('cdn');
    expect(response.mock).toBe(false);
    expect(response.matchKind).toBe('exact');
    const entries = response.groups[0]!.entries;
    expect(entries.map((e) => e.sourceId)).toEqual(['a', 'b']);
    expect(entries[0]).toMatchObject({
      quality: 'ocr',
      licenseId: 'CC-BY-SA-4.0',
    });
    expect(entries[1]).toMatchObject({
      quality: 'proofed',
      volumeCode: '2',
      printedPage: 7,
      licenseId: 'CC0-1.0',
    });
    expect(response.sources.map((s) => s.sourceId)).toEqual(['a', 'b']);
    expect(response.sources[0]!.attribution).toBe('Credit to A');
    expect(response.sources[1]!.year).toBe(1999);
    expect(response.related).toEqual(['ဓမ္မာ']);
  });

  it('carries an English gloss (x) as english, and nothing for entries without one', async () => {
    const withGloss = {
      ...shard,
      w: [
        [
          dhamma,
          'ဓမ္မ',
          'dhamma',
          [
            { s: 'a', d: 'ဓမ္မ (ပ)', x: 'the truth', g: 388 },
            { s: 'b', d: 'plain' },
          ],
        ],
      ],
    };
    const lookup = cdnBackend(
      'https://cdn.test/dict',
      server({
        ...files(),
        [`/s/${shardStem(dhamma.slice(0, 3), false)}.json`]: withGloss,
      }),
    );
    const entries = parseLookupResponse(await lookup({ q: 'ဓမ္မ' })).groups[0]!
      .entries;
    expect(entries[0]).toMatchObject({
      definitionText: 'ဓမ္မ (ပ)',
      english: 'the truth',
      printedPage: 388,
    });
    expect(entries[1]!.english).toBeUndefined();
  });

  it('matches a loose spelling', async () => {
    const lookup = cdnBackend('https://cdn.test/dict', server(files()));
    expect(
      ((await lookup({ q: 'ဓမမ' })) as { matchKind: string }).matchKind,
    ).toBe('loose');
    expect(
      ((await lookup({ q: 'ဓမ္မ' })) as { matchKind: string }).matchKind,
    ).toBe('exact');
  });

  it('suggests longer words for a prefix when nothing matches exactly', async () => {
    const withLong = {
      ...shard,
      w: [
        ...shard.w,
        [toHeadwordNorm('ဓမ္မာနု'), 'ဓမ္မာနု', 'dhammānu', [{ s: 'b', d: 'x' }]],
      ],
    };
    const lookup = cdnBackend(
      'https://cdn.test/dict',
      server({
        ...files(),
        [`/s/${shardStem(dhamma.slice(0, 3), false)}.json`]: withLong,
      }),
    );
    const response = parseLookupResponse(await lookup({ q: 'ဓမ္မာန' }));
    expect(response.matchKind).toBe('prefix');
    expect(response.groups.map((g) => g.headword)).toEqual(['ဓမ္မာနု']);
  });

  it('restricts to the chosen dictionaries', async () => {
    const lookup = cdnBackend('https://cdn.test/dict', server(files()));
    const response = parseLookupResponse(
      await lookup({ q: 'ဓမ္မ', sources: ['b'] }),
    );
    expect(response.groups[0]!.entries.map((e) => e.sourceId)).toEqual(['b']);
    expect(response.sources.map((s) => s.sourceId)).toEqual(['b']);
  });

  it('applies the dictionary filter before choosing the match kind', async () => {
    const mixed = {
      ...shard,
      w: [
        [toHeadwordNorm('ဓမ္မ'), 'ဓမ္မ', 'dhamma', [{ s: 'a', d: 'only in a' }]],
        [toHeadwordNorm('ဓမမ'), 'ဓမမ', 'dhama', [{ s: 'b', d: 'only in b' }]],
      ],
    };
    const lookup = cdnBackend(
      'https://cdn.test/dict',
      server({
        ...files(),
        [`/s/${shardStem(dhamma.slice(0, 3), false)}.json`]: mixed,
      }),
    );
    const response = parseLookupResponse(
      await lookup({ q: 'ဓမ္မ', sources: ['b'] }),
    );
    expect(response.matchKind).toBe('loose');
    expect(response.groups.map((g) => g.headword)).toEqual(['ဓမမ']);
  });

  it('treats a missing shard as no entry, not an error', async () => {
    const lookup = cdnBackend('https://cdn.test/dict', server(files()));
    const response = parseLookupResponse(await lookup({ q: 'သတ္တ' }));
    expect(response.matchKind).toBe('none');
    expect(response.groups).toEqual([]);
  });

  it('reads the index and sources once and each shard once', async () => {
    const fetcher = server(files());
    const lookup = cdnBackend('https://cdn.test/dict', fetcher);
    await lookup({ q: 'ဓမ္မ' });
    await lookup({ q: 'ဓမ္မာ' });
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it('requests only the shard prefix, never the typed word', async () => {
    const fetcher = server(files());
    await cdnBackend('https://cdn.test/dict', fetcher)({ q: 'ဓမ္မာ' });
    for (const [url] of fetcher.mock.calls)
      expect(decodeURIComponent(url)).not.toContain('ဓ');
  });

  it('reports the shard key version so the router can refuse a mismatch', async () => {
    const lookup = cdnBackend(
      'https://cdn.test/dict',
      server({
        ...files(),
        [`/s/${shardStem(dhamma.slice(0, 3), false)}.json`]: { ...shard, k: 2 },
      }),
    );
    expect(
      ((await lookup({ q: 'ဓမ္မ' })) as { keyVersion: number }).keyVersion,
    ).toBe(2);
  });

  it('fails on a server error or an unexpected file, and tries again next time', async () => {
    let broken = true;
    const base = files();
    const fetcher = vi.fn(async (url: string) =>
      broken ? new Response('', { status: 500 }) : server(base)(url),
    );
    const lookup = cdnBackend('https://cdn.test/dict', fetcher);
    await expect(lookup({ q: 'ဓမ္မ' })).rejects.toMatchObject({
      kind: 'error',
    });
    broken = false;
    expect(
      ((await lookup({ q: 'ဓမ္မ' })) as { matchKind: string }).matchKind,
    ).toBe('exact');
    const bad = cdnBackend(
      'https://cdn.test/dict',
      server({ ...base, '/index.json': { v: 2 } }),
    );
    await expect(bad({ q: 'ဓမ္မ' })).rejects.toMatchObject({ kind: 'error' });
  });
});
