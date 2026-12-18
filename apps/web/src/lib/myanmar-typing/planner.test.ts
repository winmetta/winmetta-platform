import { describe, expect, it } from 'vitest';
import { LAYOUT_ORDER, outputFor } from '../typing-practice/os-layouts';
import {
  layoutsThatCanType,
  planKeys,
  toVisualOrder,
  VOWEL_E_ORDER,
  type KeyPress,
} from './planner';

/** What a plan types on a layout, using the layout's own key table. */
function typeOut(id: Parameters<typeof outputFor>[0], plan: KeyPress[]) {
  return plan
    .map((k) =>
      k.code === 'Space'
        ? ' '
        : outputFor(id, k.code, { shift: k.shift, option: k.option }),
    )
    .join('');
}

describe('toVisualOrder', () => {
  it('moves ေ before its consonant and medials', () => {
    expect(toVisualOrder('\u1000\u1031')).toBe('\u1031\u1000');
    expect(toVisualOrder('\u1000\u103B\u1031')).toBe('\u1031\u1000\u103B');
    expect(toVisualOrder('\u1000\u103C\u103D\u1031')).toBe(
      '\u1031\u1000\u103C\u103D',
    );
  });

  it('moves ေ before a stacked cluster', () => {
    expect(toVisualOrder('\u1017\u1039\u1018\u1031')).toBe(
      '\u1031\u1017\u1039\u1018',
    );
  });

  it('moves ေ before a kinzi', () => {
    expect(toVisualOrder('\u1004\u103A\u1039\u1000\u1031')).toBe(
      '\u1031\u1004\u103A\u1039\u1000',
    );
  });

  it('handles several syllables and leaves other text alone', () => {
    expect(toVisualOrder('\u1000\u1031 \u1019\u1031')).toBe(
      '\u1031\u1000 \u1031\u1019',
    );
    expect(toVisualOrder('\u1000\u102C')).toBe('\u1000\u102C');
    expect(toVisualOrder('\u1031')).toBe('\u1031');
  });
});

describe('planKeys', () => {
  it('types a plain consonant on every layout and round-trips', () => {
    for (const id of LAYOUT_ORDER) {
      const plan = planKeys('\u1000\u1001\u1002', id);
      expect(plan, id).not.toBeNull();
      expect(typeOut(id, plan!), id).toBe('\u1000\u1001\u1002');
    }
  });

  it('uses the key with the fewest modifiers', () => {
    const plan = planKeys('\u1000', 'windows-visual')!;
    expect(plan).toEqual([{ code: 'KeyU', shift: false, option: false }]);
  });

  it('uses Shift where a letter needs it', () => {
    const plan = planKeys('\u1008', 'windows-visual')!;
    expect(plan[0]).toMatchObject({ code: 'KeyQ', shift: true });
  });

  it('plans a space as the space bar', () => {
    const plan = planKeys('\u1000 \u1001', 'mac-myanmar')!;
    expect(plan[1]).toEqual({ code: 'Space', shift: false, option: false });
  });

  it('presses ေ first on a layout that types it before the consonant', () => {
    expect(VOWEL_E_ORDER['windows-visual']).toBe('before');
    const visual = planKeys('\u1000\u1031', 'windows-visual')!;
    expect(typeOut('windows-visual', visual)).toBe('\u1031\u1000');
    const phonetic = planKeys('\u1000\u1031', 'windows-phonetic')!;
    expect(typeOut('windows-phonetic', phonetic)).toBe('\u1000\u1031');
  });

  it('returns null for a character no key types', () => {
    expect(planKeys('\u1000\uD83D\uDE00', 'windows-visual')).toBeNull();
    expect(layoutsThatCanType('\u1000\uD83D\uDE00')).toEqual([]);
  });

  it('prefers a multi-character key output when it matches', () => {
    // macOS QWERTY has one key that types ေ+ာ.
    const plan = planKeys('\u1000\u1031\u102C', 'mac-qwerty')!;
    expect(typeOut('mac-qwerty', plan)).toBe('\u1000\u1031\u102C');
    expect(plan.length).toBeLessThanOrEqual(2);
  });

  it('lists the layouts that can type a text, in offer order', () => {
    expect(layoutsThatCanType('\u1000')).toEqual([...LAYOUT_ORDER]);
  });
});
