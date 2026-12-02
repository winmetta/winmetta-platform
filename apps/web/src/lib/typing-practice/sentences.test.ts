import { describe, expect, it } from 'vitest';
import { decode, encode } from '@winmetta/mlr';
import { SENTENCES, sentenceRows } from './sentences';

describe('help sentences', () => {
  it('turns every sentence into MLR and back to the same Burmese', () => {
    for (const row of sentenceRows()) {
      expect(row.mlr.length).toBeGreaterThan(0);
      expect(decode(row.mlr)).toBe(row.my);
      expect(encode(decode(row.mlr))).toBe(row.mlr);
    }
  });

  it('has no repeats and no Latin letters in the Burmese', () => {
    expect(new Set(SENTENCES.map((s) => s.my)).size).toBe(SENTENCES.length);
    for (const { my } of SENTENCES) expect(my).not.toMatch(/[A-Za-z]/);
  });
});
