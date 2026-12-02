import { describe, expect, it } from 'vitest';
import { lessonById } from './lessons';
import {
  doneIn,
  doneSet,
  emptyProgress,
  markDone,
  moveTo,
  nextItem,
  parseProgress,
  resetLesson,
} from './progress';

describe('typing progress', () => {
  it('starts fresh without saved data', () => {
    expect(parseProgress(null)).toEqual(emptyProgress);
    expect(doneIn(emptyProgress, 'tones')).toBe(0);
  });

  it('keeps a valid saved lesson, items and place', () => {
    const progress = parseProgress(
      '{"lesson":"words","done":{"consonants":[0,1,5],"words":[2]},"at":{"consonants":6}}',
    );
    expect(progress.lesson).toBe('words');
    expect([...doneSet(progress, 'consonants')]).toEqual([0, 1, 5]);
    expect(doneIn(progress, 'words')).toBe(1);
    expect(doneIn(progress, 'tones')).toBe(0);
    expect(progress.at).toEqual({ consonants: 6 });
  });

  it('reads an earlier saved count as the first items', () => {
    const progress = parseProgress('{"done":{"consonants":4}}');
    expect([...doneSet(progress, 'consonants')]).toEqual([0, 1, 2, 3]);
  });

  it('allows a finished lesson but nothing past its end', () => {
    const total = lessonById('tones').items.length;
    expect(doneIn(parseProgress(`{"done":{"tones":${total}}}`), 'tones')).toBe(
      total,
    );
    expect(
      doneIn(parseProgress(`{"done":{"tones":${total + 1}}}`), 'tones'),
    ).toBe(0);
    const bad = parseProgress(
      `{"done":{"tones":[0,0,${total},-1,1.5,"2",3]},"at":{"tones":${total}}}`,
    );
    expect([...doneSet(bad, 'tones')]).toEqual([0, 3]);
    expect(bad.at).toEqual({});
  });

  it('drops one bad value at a time and ignores bad data', () => {
    const progress = parseProgress(
      '{"lesson":"nope","done":{"consonants":"4","rhymes":1.5,"medials":3,"x":1}}',
    );
    expect(progress.lesson).toBe('consonants');
    expect(progress.done).toEqual({ medials: [0, 1, 2] });
    expect(parseProgress('not json')).toEqual(emptyProgress);
    expect(parseProgress('42')).toEqual(emptyProgress);
    expect(parseProgress('{"done":[1],"at":"x"}')).toEqual(emptyProgress);
  });

  it('marks only the item that was typed, even after jumping ahead', () => {
    const jumped = moveTo(emptyProgress, 'consonants', 20);
    expect(doneIn(jumped, 'consonants')).toBe(0);
    const typed = markDone(jumped, 'consonants', 20);
    expect([...doneSet(typed, 'consonants')]).toEqual([20]);
    expect(typed.at.consonants).toBe(21);
  });

  it('finds the next item to practise, wrapping round, and none when all are done', () => {
    const total = lessonById('tones').items.length;
    let progress = markDone(emptyProgress, 'tones', 0);
    progress = markDone(progress, 'tones', 1);
    expect(nextItem(progress, 'tones', 0)).toBe(2);
    expect(nextItem(progress, 'tones', total - 1)).toBe(total - 1);
    const last = markDone(progress, 'tones', total - 1);
    expect(nextItem(last, 'tones', total - 1)).toBe(2);
    let all = emptyProgress;
    for (let at = 0; at < total; at += 1) all = markDone(all, 'tones', at);
    expect(nextItem(all, 'tones', 0)).toBe(total);
  });

  it('forgets one lesson when it is reset', () => {
    const progress = markDone(markDone(emptyProgress, 'tones', 3), 'words', 1);
    const reset = resetLesson(progress, 'tones');
    expect(doneIn(reset, 'tones')).toBe(0);
    expect(doneIn(reset, 'words')).toBe(1);
    expect(reset.at.tones).toBeUndefined();
  });
});
