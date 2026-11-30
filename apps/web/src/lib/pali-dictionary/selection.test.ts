import { describe, expect, it } from 'vitest';
import { MAX_QUERY_CHARS } from './contract';
import { appendWord, selectedWord } from './selection';

describe('selectedWord', () => {
  it('trims spaces and punctuation around the selection', () => {
    expect(selectedWord('  ဓမ္မ။ ')).toBe('ဓမ္မ');
    expect(selectedWord('(ဗုဒ္ဓ),')).toBe('ဗုဒ္ဓ');
  });

  it('keeps a word that has a sign inside it', () => {
    expect(selectedWord('ဓမ္မ-ကွန်')).toBe('ဓမ္မ-ကွန်');
  });

  it('turns line breaks inside the selection into single spaces', () => {
    expect(selectedWord('ဓမ္မ\n  ဗုဒ္ဓ')).toBe('ဓမ္မ ဗုဒ္ဓ');
  });

  it('offers nothing for an empty, Latin-only or too long selection', () => {
    expect(selectedWord('   ')).toBeNull();
    expect(selectedWord('buddha')).toBeNull();
    expect(selectedWord('၁၂၃')).not.toBeNull();
    expect(selectedWord('ဓ'.repeat(MAX_QUERY_CHARS + 1))).toBeNull();
  });
});

describe('appendWord', () => {
  it('adds the word right after what is in the box', () => {
    expect(appendWord('ဓမ္မ ', 'ကွန်')).toBe('ဓမ္မကွန်');
    expect(appendWord('', 'ဓမ္မ')).toBe('ဓမ္မ');
  });
});
