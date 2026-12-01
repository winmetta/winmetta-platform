import { describe, expect, it } from 'vitest';
import { lessonById } from './lessons';
import { doneIn, emptyProgress, parseProgress } from './progress';

describe('typing progress', () => {
  it('starts fresh without saved data', () => {
    expect(parseProgress(null)).toEqual(emptyProgress);
    expect(doneIn(emptyProgress, 'tones')).toBe(0);
  });

  it('keeps a valid saved lesson and counts', () => {
    const progress = parseProgress(
      '{"lesson":"words","done":{"consonants":4,"words":2}}',
    );
    expect(progress.lesson).toBe('words');
    expect(doneIn(progress, 'consonants')).toBe(4);
    expect(doneIn(progress, 'words')).toBe(2);
    expect(doneIn(progress, 'tones')).toBe(0);
  });

  it('allows a finished lesson but nothing past its end', () => {
    const total = lessonById('tones').items.length;
    expect(doneIn(parseProgress(`{"done":{"tones":${total}}}`), 'tones')).toBe(
      total,
    );
    expect(
      doneIn(parseProgress(`{"done":{"tones":${total + 1}}}`), 'tones'),
    ).toBe(0);
  });

  it('drops one bad value at a time and ignores bad data', () => {
    const progress = parseProgress(
      '{"lesson":"nope","done":{"consonants":"4","rhymes":1.5,"medials":3,"x":1}}',
    );
    expect(progress.lesson).toBe('consonants');
    expect(progress.done).toEqual({ medials: 3 });
    expect(parseProgress('not json')).toEqual(emptyProgress);
    expect(parseProgress('42')).toEqual(emptyProgress);
  });
});
