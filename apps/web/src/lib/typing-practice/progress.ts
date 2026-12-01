// Where the reader stopped in each practice lesson (docs/typing-practice.md §6), saved on this device only.
// It holds the lesson last open and, for each lesson, how many items are done (0 to its length). Nothing
// about what was typed is kept, and storage that is missing, invalid or unreadable means a fresh start.
import { lessonById, lessonIds, type LessonId } from './lessons';

export const progressKey = 'winmetta.typing-practice.progress';

export interface Progress {
  /** The lesson last open. */
  lesson: LessonId;
  /** Items done per lesson; a lesson that is not listed is at 0. */
  done: Partial<Record<LessonId, number>>;
}

export const emptyProgress: Progress = { lesson: 'consonants', done: {} };

const isLesson = (value: unknown): value is LessonId =>
  typeof value === 'string' && (lessonIds as readonly string[]).includes(value);

/** Anything that is not a valid saved value is left out, one lesson at a time. */
export function parseProgress(raw: string | null): Progress {
  if (raw === null) return emptyProgress;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) return emptyProgress;
    const record = value as Record<string, unknown>;
    const saved =
      typeof record.done === 'object' && record.done !== null
        ? (record.done as Record<string, unknown>)
        : {};
    const done: Progress['done'] = {};
    for (const id of lessonIds) {
      const count = saved[id];
      if (
        typeof count === 'number' &&
        Number.isInteger(count) &&
        count > 0 &&
        count <= lessonById(id).items.length
      )
        done[id] = count;
    }
    return {
      lesson: isLesson(record.lesson) ? record.lesson : emptyProgress.lesson,
      done,
    };
  } catch {
    return emptyProgress;
  }
}

export function loadProgress(): Progress {
  try {
    return parseProgress(localStorage.getItem(progressKey));
  } catch {
    return emptyProgress;
  }
}

export function saveProgress(progress: Progress): void {
  try {
    localStorage.setItem(progressKey, JSON.stringify(progress));
  } catch {
    /* Storage is optional: the progress then lasts for this page view. */
  }
}

/** Items already done in a lesson. */
export const doneIn = (progress: Progress, id: LessonId): number =>
  progress.done[id] ?? 0;
