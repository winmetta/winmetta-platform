import { describe, expect, it } from 'vitest';
import { nextChar, pieces, preview, step } from './engine';

describe('engine', () => {
  it('turns the buffer into Burmese', () => {
    expect(preview('kha')).toBe('ခါ');
    expect(preview('mng+glapa')).toBe('မင်္ဂလာပါ');
    expect(preview('')).toBe('');
  });

  it('keeps a letter that waits for its partner as pending Latin', () => {
    expect(pieces('kb')).toEqual([
      { text: 'က', pending: false },
      { text: 'b', pending: true },
    ]);
    expect(pieces('bh')).toEqual([{ text: 'ဘ', pending: false }]);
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
