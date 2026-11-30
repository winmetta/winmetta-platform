import { describe, expect, it } from 'vitest';
import { HISTORY_LIMIT, addToHistory, parseHistory } from './history';

describe('addToHistory', () => {
  it('puts the newest word first and drops an earlier copy', () => {
    expect(addToHistory(['ဓမ္မ', 'ဗုဒ္ဓ'], 'ဗုဒ္ဓ')).toEqual(['ဗုဒ္ဓ', 'ဓမ္မ']);
  });

  it('ignores a blank word', () => {
    expect(addToHistory(['ဓမ္မ'], '  ')).toEqual(['ဓမ္မ']);
  });

  it('keeps only the newest words up to the limit', () => {
    const many = Array.from({ length: HISTORY_LIMIT }, (_, i) => `w${i}`);
    const next = addToHistory(many, 'new');
    expect(next).toHaveLength(HISTORY_LIMIT);
    expect(next[0]).toBe('new');
    expect(next).not.toContain(`w${HISTORY_LIMIT - 1}`);
  });
});

describe('parseHistory', () => {
  it('reads a saved list', () => {
    expect(parseHistory('["ဓမ္မ"," ဗုဒ္ဓ ",""]')).toEqual(['ဓမ္မ', 'ဗုဒ္ဓ']);
  });

  it('treats missing, broken or wrongly shaped data as empty', () => {
    expect(parseHistory(null)).toEqual([]);
    expect(parseHistory('not json')).toEqual([]);
    expect(parseHistory('{"a":1}')).toEqual([]);
    expect(parseHistory('[1,2]')).toEqual([]);
  });
});
