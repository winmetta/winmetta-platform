import { describe, expect, it } from 'vitest';
import { LAYOUT_ORDER } from '../typing-practice/os-layouts';
import {
  catalogFor,
  continueLesson,
  countDone,
  flatLessons,
  lessonAfter,
} from './catalog';
import { emptyProgress, recordComplete } from './progress';

describe('catalog', () => {
  it('offers only verified lessons that exist on the layout, in category order', () => {
    for (const layout of LAYOUT_ORDER) {
      const catalog = catalogFor(layout);
      expect(catalog.length).toBeGreaterThan(0);
      for (const category of catalog) {
        expect(category.lessons.length).toBeGreaterThan(0);
        for (const lesson of category.lessons) {
          expect(lesson.category).toBe(category.id);
          expect(lesson.verified).toBe(true);
        }
      }
    }
    expect(catalogFor('windows-visual')[0]?.id).toBe('consonants');
  });

  it('finds the lesson after one, and none after the last', () => {
    const catalog = catalogFor('mac-qwerty');
    const all = flatLessons(catalog);
    expect(lessonAfter(catalog, all[0]!.id)?.id).toBe(all[1]!.id);
    expect(lessonAfter(catalog, all.at(-1)!.id)).toBeNull();
    expect(lessonAfter(catalog, 'no-such-lesson')).toBeNull();
  });

  it('continues after the last completed lesson, skipping done ones and wrapping around', () => {
    const layout = 'windows-visual';
    const catalog = catalogFor(layout);
    const all = flatLessons(catalog);
    expect(continueLesson(catalog, emptyProgress(), layout)?.id).toBe(
      all[0]!.id,
    );
    // Done the third lesson only: the next open lesson after it is the fourth.
    let progress = recordComplete(
      emptyProgress(),
      layout,
      all[2]!.id,
      20,
      '2026-12-17T10:00:00Z',
    );
    expect(continueLesson(catalog, progress, layout)?.id).toBe(all[3]!.id);
    // Everything after the last one done is done too: wrap to the first open lesson.
    for (const lesson of all.slice(3)) {
      progress = recordComplete(progress, layout, lesson.id, 20, 'a');
    }
    expect(continueLesson(catalog, progress, layout)?.id).toBe(all[0]!.id);
    // All done.
    for (const lesson of all) {
      progress = recordComplete(progress, layout, lesson.id, 20, 'a');
    }
    expect(continueLesson(catalog, progress, layout)).toBeNull();
    expect(countDone(all, progress, layout)).toBe(all.length);
    // Another layout's progress does not count.
    expect(countDone(all, progress, 'mac-qwerty')).toBe(0);
  });
});
