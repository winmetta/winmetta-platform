import { describe, expect, it } from 'vitest';
import {
  emptyProgress,
  exportProgress,
  importProgress,
  isDone,
  mergeProgress,
  parseProgress,
  recordComplete,
} from './progress';

describe('parseProgress', () => {
  it('falls back to empty for missing, broken or other-version data', () => {
    expect(parseProgress(null)).toEqual(emptyProgress());
    expect(parseProgress('not json')).toEqual(emptyProgress());
    expect(parseProgress('{"version":2}')).toEqual(emptyProgress());
    expect(parseProgress('[]')).toEqual(emptyProgress());
  });

  it('drops invalid values one at a time', () => {
    const p = parseProgress(
      JSON.stringify({
        version: 1,
        layout: 'dvorak',
        dark: 'yes',
        hints: false,
        done: {
          'mac-myanmar': {
            a: { bestWpm: 9, at: 'x' },
            b: { bestWpm: 'fast', at: 'x' },
          },
          nope: { a: { bestWpm: 1, at: 'x' } },
        },
        last: { layout: 'mac-myanmar' },
      }),
    );
    expect(p.layout).toBeNull();
    expect(p.dark).toBe(false);
    expect(p.hints).toBe(false);
    expect(p.done).toEqual({ 'mac-myanmar': { a: { bestWpm: 9, at: 'x' } } });
    expect(p.last).toBeNull();
  });
});

describe('recordComplete and mergeProgress', () => {
  it('keeps the best speed and the first completion time', () => {
    let p = recordComplete(emptyProgress(), 'mac-myanmar', 'l1', 10, 't1');
    p = recordComplete(p, 'mac-myanmar', 'l1', 8, 't2');
    expect(p.done['mac-myanmar']!.l1).toEqual({ bestWpm: 10, at: 't1' });
    p = recordComplete(p, 'mac-myanmar', 'l1', 12, 't3');
    expect(p.done['mac-myanmar']!.l1).toEqual({ bestWpm: 12, at: 't1' });
    expect(p.last).toEqual({ layout: 'mac-myanmar', lesson: 'l1' });
  });

  it('is per layout', () => {
    const p = recordComplete(emptyProgress(), 'mac-myanmar', 'l1', 10, 't');
    expect(isDone(p, 'mac-myanmar', 'l1')).toBe(true);
    expect(isDone(p, 'windows-visual', 'l1')).toBe(false);
  });

  it('does not mistake an inherited name for a completed lesson', () => {
    const p = recordComplete(emptyProgress(), 'mac-myanmar', 'l1', 10, 't');
    expect(isDone(p, 'mac-myanmar', 'constructor')).toBe(false);
    const q = recordComplete(p, 'mac-myanmar', 'toString', 6, 't2');
    expect(q.done['mac-myanmar']!.toString).toEqual({ bestWpm: 6, at: 't2' });
    const merged = mergeProgress(p, q);
    expect(merged.done['mac-myanmar']!.toString).toEqual({
      bestWpm: 6,
      at: 't2',
    });
  });

  it('merge keeps completions from both tabs', () => {
    const a = recordComplete(emptyProgress(), 'mac-myanmar', 'l1', 10, 't1');
    const b = recordComplete(emptyProgress(), 'windows-visual', 'l2', 7, 't2');
    const merged = mergeProgress(a, b);
    expect(isDone(merged, 'mac-myanmar', 'l1')).toBe(true);
    expect(isDone(merged, 'windows-visual', 'l2')).toBe(true);
  });
});

describe('export and import', () => {
  it('round-trips', () => {
    const p = recordComplete(emptyProgress(), 'mac-qwerty', 'l1', 11, 't');
    expect(importProgress(exportProgress(p))).toEqual(p);
  });

  it('refuses a file that is not progress', () => {
    expect(importProgress('hello')).toBeNull();
    expect(importProgress('{"version":9}')).toBeNull();
  });
});
