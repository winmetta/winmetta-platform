// What the app offers a learner on one keyboard layout (docs/typing-lessons.md sections 3.1 and 6): the verified
// lessons that have at least two items there, in category order, and which one comes next.
import type { LayoutId } from '../typing-practice/os-layouts';
import { LESSONS } from './lesson-data';
import {
  isOffered,
  CATEGORY_IDS,
  type CategoryId,
  type Lesson,
} from './lessons';
import { isDone, type Progress } from './progress';

export interface CatalogCategory {
  id: CategoryId;
  lessons: Lesson[];
}

/** The categories that have an offered lesson on `layout`, with those lessons in their fixed order. */
export function catalogFor(layout: LayoutId): CatalogCategory[] {
  const result: CatalogCategory[] = [];
  for (const id of CATEGORY_IDS) {
    const lessons = LESSONS.filter(
      (lesson) =>
        lesson.category === id && lesson.verified && isOffered(lesson, layout),
    );
    if (lessons.length > 0) result.push({ id, lessons });
  }
  return result;
}

export const flatLessons = (catalog: readonly CatalogCategory[]): Lesson[] =>
  catalog.flatMap((category) => category.lessons);

/** The lesson after `lessonId` in the list, or null at the end. */
export function lessonAfter(
  catalog: readonly CatalogCategory[],
  lessonId: string,
): Lesson | null {
  const all = flatLessons(catalog);
  const at = all.findIndex((lesson) => lesson.id === lessonId);
  return at >= 0 ? (all[at + 1] ?? null) : null;
}

/**
 * The lesson "Continue" opens: the first lesson not yet done after the last one the learner completed, then the
 * first not done from the top; null when every lesson is done.
 */
export function continueLesson(
  catalog: readonly CatalogCategory[],
  progress: Progress,
  layout: LayoutId,
): Lesson | null {
  const all = flatLessons(catalog);
  const open = (lesson: Lesson) => !isDone(progress, layout, lesson.id);
  const last =
    progress.last?.layout === layout
      ? all.findIndex((lesson) => lesson.id === progress.last!.lesson)
      : -1;
  return (
    all.slice(last + 1).find(open) ?? all.slice(0, last + 1).find(open) ?? null
  );
}

export function countDone(
  lessons: readonly Lesson[],
  progress: Progress,
  layout: LayoutId,
): number {
  return lessons.filter((lesson) => isDone(progress, layout, lesson.id)).length;
}
