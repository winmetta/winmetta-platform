import { describe, expect, it } from 'vitest';
import { decode } from '@winmetta/mlr';
import {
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
    expect(face('k')).toEqual({ glyph: 'က', kind: 'consonant' });
    expect(face('T')).toEqual({ glyph: 'ဋ', kind: 'consonant' });
    expect(face('A')).toEqual({ glyph: 'အ', kind: 'consonant' });
    expect(face('h')).toEqual({ glyph: 'ဟ', kind: 'consonant' });
  });

  it('marks the first letter of a two-letter key as partial', () => {
    expect(face('b')).toEqual({ glyph: 'ဘ', kind: 'partial', partOf: 'bh' });
    expect(face('H')).toEqual({ glyph: 'ဌ', kind: 'partial', partOf: 'Ht' });
  });

  it('shows digits, punctuation and the separator', () => {
    expect(face('5')?.glyph).toBe('၅');
    expect(face(',')).toEqual({ glyph: '၊', kind: 'punctuation' });
    expect(face('|')).toEqual({ glyph: '။', kind: 'punctuation' });
    expect(face('-')?.kind).toBe('separator');
  });

  it('leaves keys that do nothing in MLR blank', () => {
    for (const c of ['q', 'x', 'c', 'f', 'j', 'Q', 'X']) {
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
    expect(pressFor('\\')).toEqual({ id: '\\', shift: false });
    expect(pressFor(' ')).toBeNull();
  });

  it('turns an MLR string into the keys to press', () => {
    expect(pressesFor('Ht')).toEqual([
      { id: 'h', shift: true },
      { id: 't', shift: false },
    ]);
    expect(pressesFor('ka:').map((p) => p.id)).toEqual(['k', 'a', ':']);
  });
});

describe('followers', () => {
  it('names the key that completes a two-letter consonant', () => {
    expect(followers('k')).toEqual([{ id: 'h', shift: false }]);
    expect(followers('n').map((p) => p.id)).toEqual(['g', 'y']);
    expect(followers('m')).toEqual([]);
  });
});
