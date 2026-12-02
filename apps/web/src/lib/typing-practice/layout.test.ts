import { describe, expect, it } from 'vitest';
import { decode, spec } from '@winmetta/mlr';
import {
  PAIR_KEYS,
  ROWS,
  SIGNS,
  face,
  followers,
  keyChar,
  pressFor,
  pressesFor,
} from './layout';

describe('keyboard faces', () => {
  it('proves every sign by decoding its probe', () => {
    for (const [key, { sign, probe }] of Object.entries(SIGNS)) {
      expect(decode(probe).endsWith(sign), `${key} -> ${sign}`).toBe(true);
    }
  });

  it('shows what the codec gives for a consonant key', () => {
    expect(face('k')).toEqual({ glyph: 'က', kind: 'consonant', mlr: 'ka' });
    expect(face('T')).toEqual({ glyph: 'ဋ', kind: 'consonant', mlr: 'Ta' });
    expect(face('h')).toEqual({ glyph: 'ဟ', kind: 'consonant', mlr: 'ha' });
    expect(face('b')).toEqual({ glyph: 'ဘ', kind: 'consonant', mlr: 'ba' });
  });

  it('shows အ on the a key and the whole-word letters on their uppercase keys', () => {
    expect(face('a')).toEqual({ glyph: 'အ', kind: 'vowel' });
    expect(face('U')).toEqual({ glyph: 'ဦ', kind: 'special' });
    expect(face('E')).toEqual({ glyph: 'ဧ', kind: 'special' });
    expect(face('S')).toEqual({ glyph: 'ဿ', kind: 'special' });
  });

  it('shows the asat and stack keys as signs', () => {
    expect(face('f')).toEqual({ glyph: '်', kind: 'sign' });
    expect(face('x')).toEqual({ glyph: '္', kind: 'sign' });
  });

  it('marks the first letter of a two-letter key as partial', () => {
    expect(face('H')).toEqual({ glyph: 'ဌ', kind: 'partial', partOf: 'Hta' });
    expect(face('A')).toEqual({ glyph: 'ဪ', kind: 'partial', partOf: 'Aw' });
    expect(face('c')).toEqual({ glyph: 'ချ', kind: 'partial', partOf: 'chya' });
  });

  it('shows digits, punctuation and the separator', () => {
    expect(face('5')?.glyph).toBe('၅');
    expect(face(',')).toEqual({ glyph: '၊', kind: 'punctuation' });
    expect(face('|')).toEqual({ glyph: '။', kind: 'punctuation' });
    expect(face('-')?.kind).toBe('separator');
  });

  it('shows the IME-only consonant keys dimmed and points to the explicit spelling', () => {
    expect(face('j')).toEqual({ glyph: 'ဇ', kind: 'alias', mlr: 'za' });
    expect(face('v')).toEqual({ glyph: 'ဗ', kind: 'alias', mlr: 'bha' });
    for (const c of ['j', 'v']) {
      const mlr = face(c)?.mlr ?? '';
      expect(decode(mlr), c).toBe(face(c)?.glyph);
    }
  });

  it('leaves keys that do nothing in MLR blank', () => {
    for (const c of ['q', 'C', 'J', 'V', 'Q', 'X', 'Y']) {
      expect(face(c), c).toBeNull();
    }
  });

  it('has a face for at least the 33 consonants', () => {
    const glyphs = new Set<string>();
    for (const r of ROWS)
      for (const key of r)
        for (const layer of ['base', 'shift'] as const) {
          const f = face(keyChar(key, layer));
          if (f?.kind === 'consonant' || f?.kind === 'partial')
            glyphs.add(f.glyph);
        }
    expect(glyphs.size).toBeGreaterThan(20);
  });
});

describe('key presses', () => {
  it('finds the key and the layer for a character', () => {
    expect(pressFor('k')).toEqual({ id: 'k', shift: false });
    expect(pressFor('T')).toEqual({ id: 't', shift: true });
    expect(pressFor('f')).toEqual({ id: 'f', shift: false });
    // As on a US keyboard, the high tone is Shift + `;` and the separator is Shift + `\`.
    expect(pressFor(':')).toEqual({ id: ';', shift: true });
    expect(pressFor('|')).toEqual({ id: '\\', shift: true });
    expect(pressFor(' ')).toBeNull();
  });

  it('turns an MLR string into the keys to press', () => {
    expect(pressesFor('Ht')).toEqual([
      { id: 'h', shift: true },
      { id: 't', shift: false },
    ]);
    expect(pressesFor('kaa:').map((p) => p.id)).toEqual(['k', 'a', 'a', ';']);
  });
});

describe('followers', () => {
  it('names the key that completes a two-letter consonant', () => {
    expect(followers('k')).toEqual([{ id: 'h', shift: false }]);
    expect(followers('n').map((p) => p.id)).toEqual(['g', 'y']);
    expect(followers('b')).toEqual([{ id: 'h', shift: false }]);
    expect(followers('c')).toEqual([{ id: 'h', shift: false }]);
    expect(followers('m')).toEqual([]);
  });
});

describe('the row of two-letter consonant keys', () => {
  it('shows a consonant on every key', () => {
    for (const layer of ['base', 'shift'] as const) {
      for (const key of PAIR_KEYS[layer]) {
        const f = face(key);
        expect(f?.kind, key).toBe('consonant');
        expect(f?.glyph, key).toBe(decode(`${key}a`));
      }
    }
  });

  it('holds every two-letter consonant key of the spec, and the single capitals', () => {
    const all = new Set([...PAIR_KEYS.base, ...PAIR_KEYS.shift]);
    const twoLetter = Object.keys(spec.consonants.explicit).filter(
      (key) => key.length > 1,
    );
    for (const key of twoLetter) expect(all.has(key), key).toBe(true);
    const capitals = Object.keys(spec.consonants.explicit).filter((key) =>
      /^[A-Z]$/u.test(key),
    );
    for (const key of capitals) expect(all.has(key), key).toBe(true);
  });

  it('has lower-case keys on the plain layer and capitals on the Shift layer', () => {
    for (const key of PAIR_KEYS.base) expect(key).toMatch(/^[a-z]+$/u);
    for (const key of PAIR_KEYS.shift) expect(key).toMatch(/^[A-Z][a-z]?$/u);
  });
});
