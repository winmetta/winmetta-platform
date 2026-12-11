import { describe, expect, it } from 'vitest';
import vectors from './match-key.vectors.json';
import { matchKey, stemOf } from './match-key';

describe('the match key', () => {
  it('equals the data repository key on its shared vectors', () => {
    expect(vectors.length).toBeGreaterThan(50);
    for (const { input, key } of vectors as { input: string; key: string }[])
      expect(matchKey(input), input).toBe(key);
  });

  it('ignores spaces, zero-width characters and the two u letters', () => {
    expect(matchKey('ကျောင်း များ')).toBe(matchKey('ကျောင်းများ'));
    expect(matchKey('ဥပဒေ')).toBe(matchKey('ဉပဒေ'));
    expect(matchKey('ကျော​င်း')).toBe(matchKey('ကျောင်း'));
  });

  it('keeps the digit zero and the letter wa apart', () => {
    expect(matchKey('၀')).not.toBe(matchKey('ဝ'));
  });

  it('drops one particle, but never leaves less than two code points', () => {
    expect(stemOf('ပြေးသည်')).toBe('ပြေး');
    expect(stemOf('ကျောင်းများ')).toBe('ကျောင်း');
    expect(stemOf('ပြေး')).toBe('ပြေး');
    expect(stemOf('အများ')).toBe('အများ');
    expect(stemOf('ခြင်း')).toBe('ခြင်း');
  });
});
