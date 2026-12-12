import { describe, expect, it } from 'vitest';
import { senseId, type Sense } from '../contract';
import {
  parseReverseFile,
  parseReverseManifest,
  type ReverseManifest,
  type ReverseSense,
} from './contract';
import { matchKey, stemOf } from './match-key';
import { filesForKey, matchReverse, queryProblem, tierOf } from './match';

/** A sense whose gloss is `gloss`, with the entries the data repository would give it (one alternative). */
function sense(headword: string, gloss: string, index = 0): ReverseSense {
  const key = matchKey(gloss);
  const base: Sense = {
    id: senseId(headword, index),
    headword,
    index,
    pos: 'noun',
    english: `sense ${index} of ${headword}`,
    burmese: gloss,
    explanation: null,
    note: null,
    status: 'unreviewed',
  };
  const words = gloss.split(' ');
  const m: ReverseSense['m'] = [[key, stemOf(key), 0]];
  for (let at = 1; at < words.length; at++) {
    const rest = matchKey(words.slice(at).join(' '));
    m.push([rest, rest, 1]);
  }
  return { ...base, m };
}

const manifest = (files: ReverseManifest['files']): ReverseManifest => ({
  v: 1,
  keyVersion: 1,
  release: 'v9',
  mock: false,
  minQuery: 2,
  files,
});

describe('queryProblem', () => {
  it('asks for at least two code points and at most 64', () => {
    expect(queryProblem('  ')).toBe('empty');
    expect(queryProblem('က')).toBe('short');
    expect(queryProblem('ကျ')).toBeNull();
    expect(queryProblem('က'.repeat(65))).toBe('long');
  });
});

describe('filesForKey', () => {
  const files = manifest([
    { prefix: 'ကျ', file: 'u1000_103b.json', senses: 3 },
    { prefix: 'ကြ', file: 'u1000_103c.json', senses: 3 },
    { prefix: 'ပ', file: 'u1015.json', senses: 9 },
    { prefix: 'ပ', rest: true, file: 'u1015_rest.json', senses: 1 },
  ]);
  it('takes the containing shard for a key longer than an unsplit prefix', () => {
    expect(filesForKey(files, 'ကျောင်း').map((f) => f.file)).toEqual([
      'u1000_103b.json',
    ]);
    expect(filesForKey(files, 'ပြေး').map((f) => f.file)).toEqual([
      'u1015.json',
    ]);
  });
  it('takes every shard under a shorter key and skips unrelated shards', () => {
    expect(filesForKey(files, 'က').map((f) => f.file)).toEqual([
      'u1000_103b.json',
      'u1000_103c.json',
    ]);
    expect(filesForKey(files, 'ဘီ')).toEqual([]);
  });

  it('includes a separate shard for an exact stem when the query has an ending', () => {
    const stem = 'ပြ';
    const split = manifest([
      { prefix: stem, file: 'stem_rest.json', rest: true, senses: 1 },
      { prefix: stem + 'က', file: 'unrelated.json', senses: 1 },
      { prefix: stem + 'သည်', file: 'with_ending.json', senses: 1 },
      { prefix: stem + 'သော', file: 'other_ending.json', senses: 1 },
    ]);
    expect(filesForKey(split, stem + 'သည်').map((f) => f.file)).toEqual([
      'stem_rest.json',
      'with_ending.json',
      'other_ending.json',
    ]);
  });
});

describe('matchReverse', () => {
  const data = [
    sense('school', 'ကျောင်း'),
    sense('schoolchild', 'ကျောင်းသား'),
    sense('student', 'ကျောင်းသား'),
    sense('run', 'ပြေးသည်'),
    sense('go to school', 'ကျောင်းသွားသည်'),
    sense('french priest', 'ပြင်သစ် ကက်သလစ်ဘုန်းကြီး'),
    sense('catholic', 'ကက်သလစ်ဘုန်းကြီး'),
  ];

  const at = (i: number): ReverseSense => data[i] as ReverseSense;

  it('ranks exact, then stem, then prefix, then word start', () => {
    expect(tierOf(at(0), matchKey('ကျောင်း'), stemOf(matchKey('ကျောင်း')))).toBe(
      1,
    );
    const run = matchReverse(data, 'ပြေး');
    expect(run.kind).toBe('stem');
    expect(run.groups.map((g) => g.headword)).toEqual(['run']);
    const typedLonger = matchReverse([sense('run', 'ပြေး')], 'ပြေးသည်');
    expect(typedLonger.kind).toBe('stem');
    const word = matchReverse(data, 'ကက်သလစ်');
    expect(word.groups.map((g) => [g.headword, g.tier])).toEqual([
      ['catholic', 3],
      ['french priest', 4],
    ]);
  });

  it('groups by headword, best tier first, single words before phrases', () => {
    const found = matchReverse(data, 'ကျောင်း');
    expect(found.kind).toBe('exact');
    expect(found.groups.map((g) => g.headword)).toEqual([
      'school',
      'schoolchild',
      'student',
      'go to school',
    ]);
    expect(found.groups[0]?.tier).toBe(1);
  });

  it('keeps only the matching senses of a headword, in sense order', () => {
    const two = [
      sense('bank', 'ကမ်းစပ်', 1),
      sense('bank', 'ဘဏ်', 0),
      sense('bank', 'ကမ်းခြေ', 2),
    ];
    const found = matchReverse(two, 'ကမ်း');
    expect(found.groups).toHaveLength(1);
    expect(found.groups[0]?.hits.map((h) => h.sense.index)).toEqual([1, 2]);
  });

  it('offers other meanings that start with the typed text, shortest first, not the typed word', () => {
    const found = matchReverse(data, 'ကျောင်း');
    expect(found.related).toEqual(['ကျောင်းသား', 'ကျောင်းသွားသည်']);
  });

  it('answers none for nothing, too little or a repeated sense', () => {
    expect(matchReverse(data, 'ဘီ')).toEqual({
      kind: 'none',
      groups: [],
      related: [],
    });
    expect(matchReverse(data, 'က').kind).toBe('none');
    const twice = matchReverse([at(0), at(0)], 'ကျောင်း');
    expect(twice.groups[0]?.hits).toHaveLength(1);
  });

  it('is not fooled by spelling variants the key folds', () => {
    const law = [sense('law', 'ဥပဒေ')];
    expect(matchReverse(law, 'ဉပဒေ').kind).toBe('exact');
    expect(matchReverse([sense('a', 'ကျောင်း များ')], 'ကျောင်းများ').kind).toBe(
      'exact',
    );
  });
});

describe('the contract', () => {
  const record = { ...sense('school', 'ကျောင်း') };
  it('reads a manifest and a shard and refuses anything else', () => {
    const m = parseReverseManifest(
      manifest([{ prefix: 'ကျ', file: 'u1000_103b.json', senses: 1 }]),
    );
    expect(m.files).toHaveLength(1);
    expect(() => parseReverseManifest({ ...m, keyVersion: 2 })).toThrow();
    expect(() =>
      parseReverseManifest({
        ...m,
        files: [{ prefix: 'ကျ', file: '../x.json', senses: 1 }],
      }),
    ).toThrow();
    const shard = parseReverseFile({
      v: 1,
      keyVersion: 1,
      release: 'v9',
      prefix: 'ကျ',
      senses: [record],
    });
    expect(shard.senses[0]?.m[0]?.[2]).toBe(0);
    expect(() =>
      parseReverseFile({
        v: 1,
        keyVersion: 1,
        release: 'v9',
        prefix: 'ကျ',
        senses: [{ ...record, m: [] }],
      }),
    ).toThrow();
  });
});
