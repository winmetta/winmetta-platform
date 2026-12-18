import { describe, expect, it } from 'vitest';
import { buildTarget, CATEGORY_IDS, outcomeFor, PASS_WPM } from './lessons';

describe('PASS_WPM', () => {
  it('has a positive pass mark for every category', () => {
    for (const id of CATEGORY_IDS) expect(PASS_WPM[id]).toBeGreaterThan(0);
  });
});

describe('buildTarget', () => {
  it('repeats each unit three times in round one', () => {
    expect(buildTarget(['a', 'b'], 1)).toBe('a a a b b b');
  });

  it('changes the order in round two', () => {
    expect(buildTarget(['a', 'b'], 2)).toBe('a a a b b b b a');
  });

  it('ends with pairs from round three on', () => {
    expect(buildTarget(['a', 'b', 'c'], 3)).toBe(
      'a a a b b b c c c b c a a b b c c a',
    );
  });

  it('is empty without units or rounds', () => {
    expect(buildTarget([], 3)).toBe('');
    expect(buildTarget(['a'], 0)).toBe('');
  });

  it('works for a single unit', () => {
    expect(buildTarget(['a'], 3)).toBe('a a a a a a');
  });
});

describe('outcomeFor', () => {
  it('is complete at or above the pass mark', () => {
    expect(outcomeFor('consonants', PASS_WPM.consonants)).toBe('complete');
    expect(outcomeFor('consonants', PASS_WPM.consonants - 0.1)).toBe(
      'below-speed',
    );
  });
});
