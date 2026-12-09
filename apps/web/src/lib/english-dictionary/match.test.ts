import { describe, expect, it } from 'vitest';
import {
  PAGE_SIZE,
  parseLetterFile,
  parseManifest,
  senseId,
  type Manifest,
  type Sense,
} from './contract';
import { senses as sample } from './fixtures';
import {
  clampPage,
  filesForLetter,
  filesForWord,
  groupByHeadword,
  letterOf,
  lettersWithSenses,
  match,
  normalize,
  pageCount,
  pageOf,
  parseLetter,
  sensesOfLetter,
} from './match';

const sense = (headword: string, index = 0): Sense => ({
  id: senseId(headword, index),
  headword,
  index,
  pos: 'noun',
  english: `sense ${index} of ${headword}`,
  burmese: 'စမ်း',
  explanation: null,
  note: null,
  status: 'unreviewed',
});

describe('the sample data', () => {
  it('follows the sense id rule of the data repository', () => {
    for (const s of sample) expect(s.id).toBe(senseId(s.headword, s.index));
    expect(senseId('bad', 0)).toBe('626164-0');
  });
});

describe('normalize and letterOf', () => {
  it('compares in NFC, lower case, single spaces', () => {
    expect(normalize('  Ice   Cream ')).toBe('ice cream');
    expect(normalize('Café')).toBe('café');
  });
  it('picks the first letter, or other', () => {
    expect(letterOf('Bad')).toBe('b');
    expect(letterOf('  zoo')).toBe('z');
    expect(letterOf('3d')).toBe('other');
    expect(letterOf('éclair')).toBe('other');
    expect(letterOf('')).toBe('other');
  });
  it('reads a letter from an address', () => {
    expect(parseLetter('S')).toBe('s');
    expect(parseLetter('other')).toBe('other');
    expect(parseLetter('ab')).toBeNull();
    expect(parseLetter(null)).toBeNull();
  });
});

describe('match', () => {
  const data = [
    sense('bad', 0),
    sense('bad', 1),
    sense('badge'),
    sense('badminton'),
    sense('Baddie'),
    sense('bag'),
  ];
  it('finds the exact headword ignoring case, with its senses in order', () => {
    const m = match([...data].reverse(), 'BAD');
    expect(m.kind).toBe('exact');
    expect(m.groups).toHaveLength(1);
    expect(m.groups[0]?.senses.map((s) => s.index)).toEqual([0, 1]);
  });
  it('offers other headwords that start with the text, shortest first', () => {
    expect(match(data, 'bad').related).toEqual([
      'badge',
      'Baddie',
      'badminton',
    ]);
  });
  it('shows the closest prefix headwords when nothing matches exactly', () => {
    const m = match(data, 'badm');
    expect(m.kind).toBe('prefix');
    expect(m.groups.map((g) => g.headword)).toEqual(['badminton']);
    const wide = match(data, 'ba');
    expect(wide.kind).toBe('prefix');
    expect(wide.groups.map((g) => g.headword)).toEqual(['bad', 'bag', 'badge']);
    expect(wide.related).toEqual(['Baddie', 'badminton']);
  });
  it('says none for a word that is not there, or an empty box', () => {
    expect(match(data, 'zebra').kind).toBe('none');
    expect(match(data, '   ').kind).toBe('none');
  });
  it('does not find inflected forms', () => {
    expect(match([sense('run')], 'running').kind).toBe('none');
  });
  it('groups ignoring case', () => {
    expect(groupByHeadword([sense('I'), sense('i', 1)])).toHaveLength(1);
  });
});

describe('files and paging', () => {
  const manifest: Manifest = parseManifest({
    v: 1,
    release: 'v0.1.0',
    files: [
      { letter: 'a', file: 'a.json', senses: 120 },
      { letter: 's', prefix: 'sa', file: 's-sa.json', senses: 10 },
      { letter: 's', prefix: 'sc', file: 's-sc.json', senses: 60 },
      { letter: 'other', file: 'other.json', senses: 0 },
    ],
  });
  it('picks the file of a word, and the part of a split letter', () => {
    expect(filesForWord(manifest, 'Apple').map((f) => f.file)).toEqual([
      'a.json',
    ]);
    expect(filesForWord(manifest, 'scan').map((f) => f.file)).toEqual([
      's-sc.json',
    ]);
    expect(filesForWord(manifest, 's').map((f) => f.file)).toEqual([
      's-sa.json',
      's-sc.json',
    ]);
    expect(filesForWord(manifest, 'zoo')).toEqual([]);
  });
  it('counts a letter from the manifest', () => {
    expect(filesForLetter(manifest, 's')).toHaveLength(2);
    expect(sensesOfLetter(manifest, 's')).toBe(70);
    expect([...lettersWithSenses(manifest)]).toEqual(['a', 's']);
  });
  it('pages 50 senses at a time, at least one page', () => {
    expect(PAGE_SIZE).toBe(50);
    expect(pageCount(0)).toBe(1);
    expect(pageCount(50)).toBe(1);
    expect(pageCount(51)).toBe(2);
    expect(pageCount(120)).toBe(3);
  });
  it('cuts a page and keeps the number in range', () => {
    const all = Array.from({ length: 120 }, (_, i) => sense(`w${i}`));
    expect(pageOf(all, 1)).toHaveLength(50);
    expect(pageOf(all, 3).map((s) => s.headword)).toEqual(
      all.slice(100).map((s) => s.headword),
    );
    expect(pageOf(all, 99)).toHaveLength(20);
    expect(pageOf(all, -4)).toHaveLength(50);
    expect(clampPage(Number.NaN, 3)).toBe(1);
    expect(clampPage(2.9, 3)).toBe(2);
  });
});

describe('reading the data', () => {
  it('refuses a manifest or letter file it does not know', () => {
    expect(() => parseManifest({ v: 2 })).toThrow();
    expect(() => parseManifest({ v: 1, release: 'x', files: [] })).toThrow();
    expect(() =>
      parseLetterFile({
        v: 1,
        release: 'x',
        letter: 'b',
        senses: [{ id: 'x' }],
      }),
    ).toThrow();
  });
  it('accepts a sense with no translation', () => {
    const file = parseLetterFile({
      v: 1,
      release: 'x',
      letter: 'b',
      senses: [{ ...sense('bad'), burmese: null }],
    });
    expect(file.senses[0]?.burmese).toBeNull();
  });
});
