import { describe, expect, it } from 'vitest';
import { nextChar, pieces, preview, step } from './engine';

describe('engine', () => {
  it('turns the buffer into Burmese', () => {
    expect(preview('kha')).toBe('ခ');
    expect(preview('khaa')).toBe('ခါ');
    expect(preview('mangxgalaapaa')).toBe('မင်္ဂလာပါ');
    expect(preview('')).toBe('');
  });

  it('keeps a consonant that waits for its vowel as pending Latin', () => {
    expect(pieces('k')).toEqual([{ text: 'k', pending: true }]);
    expect(pieces('kh')).toEqual([{ text: 'kh', pending: true }]);
    expect(pieces('kab')).toEqual([
      { text: 'က', pending: false },
      { text: 'b', pending: true },
    ]);
    expect(pieces('bha')).toEqual([{ text: 'ဗ', pending: false }]);
  });

  it('shows what the codec accepts and keeps the rest Latin, whatever the order', () => {
    expect(preview('kaaung')).toBe('ကာung');
    expect(preview('ka:')).toBe('က:');
    expect(preview('xkaa')).toBe('xကာ');
    expect(preview('kan')).toBe('ကန်');
    expect(preview('kana')).toBe('ကန');
  });

  it('accepts only the next key of the target', () => {
    expect(step('kha', '', 'k')).toEqual({ kind: 'next', buffer: 'k' });
    expect(step('kha', 'k', 'a')).toEqual({ kind: 'wrong', expected: 'h' });
    expect(step('kha', 'kh', 'a')).toEqual({ kind: 'done', buffer: 'kha' });
  });

  it('names the next key until the target is typed', () => {
    expect(nextChar('ka', '')).toBe('k');
    expect(nextChar('ka', 'k')).toBe('a');
    expect(nextChar('ka', 'ka')).toBeNull();
  });
});
