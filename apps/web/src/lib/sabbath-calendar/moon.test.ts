import { describe, expect, it } from 'vitest';
import { moonLit, moonPath } from './moon';

const waxing = (fortnightDay: number) =>
  ({ moonPhase: 'waxing', fortnightDay }) as const;
const waning = (fortnightDay: number) =>
  ({ moonPhase: 'waning', fortnightDay }) as const;

describe('moon symbol', () => {
  it('is empty at the new moon and full at the full moon', () => {
    expect(moonLit({ moonPhase: 'new', fortnightDay: 15 })).toBe(0);
    expect(moonPath({ moonPhase: 'new', fortnightDay: 15 })).toBe('');
    expect(moonLit({ moonPhase: 'full', fortnightDay: 15 })).toBe(1);
  });

  it('grows every day of the waxing fortnight and shrinks every day of the waning one', () => {
    const grow = Array.from({ length: 14 }, (_, i) => moonLit(waxing(i + 1)));
    const shrink = Array.from({ length: 14 }, (_, i) => moonLit(waning(i + 1)));
    for (let i = 1; i < 14; i++) {
      expect(grow[i]).toBeGreaterThan(grow[i - 1]!);
      expect(shrink[i]).toBeLessThan(shrink[i - 1]!);
    }
    expect(grow[0]!).toBeGreaterThan(0);
    expect(grow[13]!).toBeLessThan(1);
  });

  it('is about half lit on the eighth day of either fortnight', () => {
    expect(moonLit(waxing(8))).toBeCloseTo(0.5, 1);
    expect(moonLit(waning(8))).toBeCloseTo(0.5, 1);
  });

  it('draws a different shape on each day of a fortnight', () => {
    const shapes = new Set(
      Array.from({ length: 14 }, (_, i) => moonPath(waxing(i + 1))),
    );
    expect(shapes.size).toBe(14);
  });

  it('lights the right side when waxing and the left side when waning', () => {
    expect(moonPath(waxing(3))).toMatch(/^M10 1A9 9 0 0 1 10 19/);
    expect(moonPath(waning(3))).toMatch(/^M10 1A9 9 0 0 0 10 19/);
  });
});
