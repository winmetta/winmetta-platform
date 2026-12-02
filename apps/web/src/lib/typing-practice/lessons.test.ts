import { describe, expect, it } from 'vitest';
import { decode, encode } from '@winmetta/mlr';
import vectors from '../../../../../packages/mlr/spec/test-vectors.json';
import { chartRows } from './chart';
import { lessonById, lessonIds, lessons, target } from './lessons';
import { face, pressesFor } from './layout';

const vectorMlr = new Set(vectors.roundTrip.map((v) => v.mlr));

describe('lessons', () => {
  it('has one lesson for every fixed id, in order', () => {
    expect(lessons.map((l) => l.id)).toEqual([...lessonIds]);
  });

  it('asks only for things that round-trip through the codec', () => {
    for (const lesson of lessons)
      for (const mlr of lesson.items) {
        const unicode = decode(mlr);
        expect(decode(encode(unicode)), `${lesson.id}: ${mlr}`).toBe(unicode);
        expect(encode(unicode), mlr).toBe(mlr);
      }
  });

  it('starts the stacking lesson with the spec test vectors', () => {
    for (const mlr of lessonById('stacking').items.slice(0, 9))
      expect(vectorMlr.has(mlr), mlr).toBe(true);
  });

  it('has more than 50 words, and the first ones stay where they were', () => {
    const words = lessonById('words').items;
    expect(words.length).toBeGreaterThan(50);
    expect(words.slice(0, 3)).toEqual(['shwe', 'pyaw', 'panyaa']);
  });

  it('can type every item with the on-screen keys', () => {
    for (const lesson of lessons)
      for (const mlr of lesson.items)
        expect(pressesFor(mlr).length, mlr).toBe([...mlr].length);
  });

  it('only asks for keys that type something in the app', () => {
    for (const lesson of lessons)
      for (const mlr of lesson.items)
        for (const ch of mlr) {
          const kind = face(ch)?.kind;
          expect(kind, `${lesson.id}: ${mlr}: ${ch}`).toBeDefined();
          expect(kind, `${lesson.id}: ${mlr}: ${ch}`).not.toBe('alias');
        }
  });

  it('covers all 33 consonants, each with its vowel letter', () => {
    const items = lessonById('consonants').items;
    expect(items).toHaveLength(99);
    expect(items[0]).toBe('ka');
    expect(items.slice(33, 35)).toEqual(['ki', 'khi']);
    expect(target(items[1] ?? '')).toBe('ခ');
  });

  it('has no empty lesson and no duplicate item', () => {
    for (const lesson of lessons) {
      expect(lesson.items.length).toBeGreaterThan(0);
      expect(new Set(lesson.items).size).toBe(lesson.items.length);
    }
  });
});

describe('consonant chart', () => {
  it('lists every consonant once, five to a group, from the codec', () => {
    const rows = chartRows();
    expect(rows.map((r) => r.id)).toEqual([
      'velar',
      'palatal',
      'retroflex',
      'dental',
      'labial',
      'other',
    ]);
    expect(rows.slice(0, 5).map((r) => r.cells.length)).toEqual([
      5, 6, 5, 5, 5,
    ]);
    const cells = rows.flatMap((r) => r.cells);
    expect(cells).toHaveLength(33);
    for (const c of cells) expect(decode(c.mlr)).toBe(c.glyph);
  });
});
