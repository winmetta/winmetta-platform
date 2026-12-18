import { describe, expect, it } from 'vitest';
import { planKeys, type KeyPress } from './planner';
import {
  backspace,
  isFinished,
  nextKey,
  press,
  sessionWpm,
  startSession,
  wordsPerMinute,
} from './session';

const target = '\u1000\u1001';
const plan = planKeys(target, 'windows-visual')!;
const wrongKey: KeyPress = { code: 'KeyA', shift: false, option: false };

describe('wordsPerMinute', () => {
  it('is code points / 5 / minutes', () => {
    expect(wordsPerMinute(40, 60000)).toBe(8);
    expect(wordsPerMinute(100, 30000)).toBe(40);
  });

  it('is 0 without time or text', () => {
    expect(wordsPerMinute(10, 0)).toBe(0);
    expect(wordsPerMinute(0, 1000)).toBe(0);
  });
});

describe('session', () => {
  it('finishes only when every key matches the plan', () => {
    let s = startSession(plan, target);
    s = press(s, plan[0]!, 1000);
    expect(isFinished(s)).toBe(false);
    s = press(s, plan[1]!, 4000);
    expect(isFinished(s)).toBe(true);
    expect(s.wrong).toBe(0);
    expect(sessionWpm(s)).toBeCloseTo(2 / 5 / (3000 / 60000));
  });

  it('keeps a wrong key in the text and counts it', () => {
    let s = startSession(plan, target);
    s = press(s, wrongKey, 0);
    expect(s.typed).toHaveLength(1);
    expect(s.wrong).toBe(1);
    expect(nextKey(s)).toBeNull();
  });

  it('does not finish on a wrong full-length text, and finishes after the fix', () => {
    let s = startSession(plan, target);
    s = press(s, plan[0]!, 0);
    s = press(s, wrongKey, 1000);
    expect(isFinished(s)).toBe(false);
    s = press(s, plan[0]!, 1500); // beyond the plan: ignored
    expect(s.typed).toHaveLength(2);
    s = backspace(s);
    s = press(s, plan[1]!, 3000);
    expect(isFinished(s)).toBe(true);
    expect(s.wrong).toBe(1);
    expect(sessionWpm(s)).not.toBeNull();
  });

  it('offers the next key while on track', () => {
    let s = startSession(plan, target);
    expect(nextKey(s)).toEqual(plan[0]);
    s = press(s, plan[0]!, 0);
    expect(nextKey(s)).toEqual(plan[1]);
  });

  it('ignores keys and Backspace after finishing, and Backspace when empty', () => {
    let s = startSession(plan, target);
    expect(backspace(s)).toBe(s);
    s = press(press(s, plan[0]!, 0), plan[1]!, 10);
    expect(press(s, wrongKey, 20)).toBe(s);
    expect(backspace(s)).toBe(s);
  });

  it('has no speed before it is finished', () => {
    expect(sessionWpm(startSession(plan, target))).toBeNull();
  });
});
