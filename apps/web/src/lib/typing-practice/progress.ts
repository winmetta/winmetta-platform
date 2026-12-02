// What the reader has done in each practice lesson (docs/typing-practice.md §6), saved on this device only.
// It holds the lesson last open and, for each lesson, which items were typed (by position) and where to carry on.
// An item counts as done only when the reader typed it: choosing an example in "All examples" never marks the
// ones before it. Nothing about the keys typed is kept, and storage that is missing, invalid or unreadable
// means a fresh start.
import { lessonById, lessonIds, type LessonId } from './lessons';

export const progressKey = 'winmetta.typing-practice.progress';

export interface Progress {
  /** The lesson last open. */
  lesson: LessonId;
  /** The items typed per lesson, by position, in order; a lesson that is not listed has none. */
  done: Partial<Record<LessonId, number[]>>;
  /** Where to carry on in a lesson; a lesson that is not listed carries on from the first item. */
  at: Partial<Record<LessonId, number>>;
}

export const emptyProgress: Progress = {
  lesson: 'consonants',
  done: {},
  at: {},
};

const isLesson = (value: unknown): value is LessonId =>
  typeof value === 'string' && (lessonIds as readonly string[]).includes(value);

const isPosition = (value: unknown, total: number): value is number =>
  typeof value === 'number' &&
  Number.isInteger(value) &&
  value >= 0 &&
  value < total;

/**
 * The items typed in one saved lesson. An earlier version saved a count (the first n items), which still
 * reads as those items; a list keeps only valid positions, once each.
 */
function parseDone(value: unknown, total: number): number[] {
  if (typeof value === 'number') {
    return Number.isInteger(value) && value > 0 && value <= total
      ? Array.from({ length: value }, (_, at) => at)
      : [];
  }
  if (!Array.isArray(value)) return [];
  const valid = value.filter((at): at is number => isPosition(at, total));
  return [...new Set(valid)].sort((a, b) => a - b);
}

/** Anything that is not a valid saved value is left out, one lesson at a time. */
export function parseProgress(raw: string | null): Progress {
  if (raw === null) return emptyProgress;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) return emptyProgress;
    const record = value as Record<string, unknown>;
    const object = (field: unknown): Record<string, unknown> =>
      typeof field === 'object' && field !== null && !Array.isArray(field)
        ? (field as Record<string, unknown>)
        : {};
    const savedDone = object(record.done);
    const savedAt = object(record.at);
    const done: Progress['done'] = {};
    const at: Progress['at'] = {};
    for (const id of lessonIds) {
      const total = lessonById(id).items.length;
      const typed = parseDone(savedDone[id], total);
      if (typed.length > 0) done[id] = typed;
      const position = savedAt[id];
      if (isPosition(position, total) && position > 0) at[id] = position;
    }
    return {
      lesson: isLesson(record.lesson) ? record.lesson : emptyProgress.lesson,
      done,
      at,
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

/** The positions of the items typed in a lesson. */
export const doneSet = (
  progress: Progress,
  id: LessonId,
): ReadonlySet<number> => new Set(progress.done[id] ?? []);

/** How many items of a lesson were typed. */
export const doneIn = (progress: Progress, id: LessonId): number =>
  progress.done[id]?.length ?? 0;

/** The item typed: it counts as done, and the lesson carries on after it. */
export function markDone(
  progress: Progress,
  id: LessonId,
  position: number,
): Progress {
  const typed = [...new Set([...(progress.done[id] ?? []), position])].sort(
    (a, b) => a - b,
  );
  return {
    lesson: id,
    done: { ...progress.done, [id]: typed },
    at: { ...progress.at, [id]: position + 1 },
  };
}

/** Carry on from a chosen item without marking any item done. */
export function moveTo(
  progress: Progress,
  id: LessonId,
  position: number,
): Progress {
  return { ...progress, lesson: id, at: { ...progress.at, [id]: position } };
}

/** Forget a lesson's items and place, to practise it again. */
export function resetLesson(progress: Progress, id: LessonId): Progress {
  const done = { ...progress.done };
  const at = { ...progress.at };
  delete done[id];
  delete at[id];
  return { lesson: id, done, at };
}

/**
 * The next item to practise in a lesson, looking from `from` and wrapping round to the start, so an item
 * skipped earlier is not lost. It is the lesson's length when every item is done.
 */
export function nextItem(
  progress: Progress,
  id: LessonId,
  from: number,
): number {
  const total = lessonById(id).items.length;
  const typed = doneSet(progress, id);
  for (let step = 0; step < total; step += 1) {
    const at = (from + step) % total;
    if (!typed.has(at)) return at;
  }
  return total;
}
