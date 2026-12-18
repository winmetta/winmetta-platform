// Progress of Myanmar Typing Practice (docs/typing-lessons.md section 6): saved on this device only, per layout.
// Missing, invalid or unreadable storage means an empty record; writes merge with what is already stored, so one
// tab never erases another's progress.
import { LAYOUT_ORDER, type LayoutId } from '../typing-practice/os-layouts';

export const progressKey = 'winmetta.myanmar-typing-practice';
export const PROGRESS_VERSION = 1;

export interface DoneEntry {
  bestWpm: number;
  /** When it was completed (ISO date and time). */
  at: string;
}

export interface Progress {
  version: typeof PROGRESS_VERSION;
  layout: LayoutId | null;
  dark: boolean;
  hints: boolean;
  done: Partial<Record<LayoutId, Record<string, DoneEntry>>>;
  last: { layout: LayoutId; lesson: string } | null;
}

/** An own property of a record, so an id such as `constructor` never finds an inherited value. */
function own<T>(
  record: Record<string, T> | undefined,
  key: string,
): T | undefined {
  return record && Object.hasOwn(record, key) ? record[key] : undefined;
}

export function emptyProgress(): Progress {
  return {
    version: PROGRESS_VERSION,
    layout: null,
    dark: false,
    hints: true,
    done: {},
    last: null,
  };
}

const isLayoutId = (value: unknown): value is LayoutId =>
  typeof value === 'string' &&
  (LAYOUT_ORDER as readonly string[]).includes(value);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function parseDone(value: unknown): Progress['done'] {
  const done: Progress['done'] = {};
  if (!isRecord(value)) return done;
  for (const [layout, lessons] of Object.entries(value)) {
    if (!isLayoutId(layout) || !isRecord(lessons)) continue;
    const entries: Record<string, DoneEntry> = {};
    for (const [lesson, entry] of Object.entries(lessons)) {
      if (!isRecord(entry)) continue;
      const { bestWpm, at } = entry;
      if (typeof bestWpm !== 'number' || !Number.isFinite(bestWpm)) continue;
      if (bestWpm < 0 || typeof at !== 'string') continue;
      entries[lesson] = { bestWpm, at };
    }
    done[layout] = entries;
  }
  return done;
}

/** Anything that is not valid saved progress falls back to its default, one value at a time. */
export function parseProgress(raw: string | null): Progress {
  if (raw === null) return emptyProgress();
  try {
    const value: unknown = JSON.parse(raw);
    if (!isRecord(value) || value.version !== PROGRESS_VERSION) {
      return emptyProgress();
    }
    const last = value.last;
    return {
      version: PROGRESS_VERSION,
      layout: isLayoutId(value.layout) ? value.layout : null,
      dark: value.dark === true,
      hints: value.hints !== false,
      done: parseDone(value.done),
      last:
        isRecord(last) &&
        isLayoutId(last.layout) &&
        typeof last.lesson === 'string'
          ? { layout: last.layout, lesson: last.lesson }
          : null,
    };
  } catch {
    return emptyProgress();
  }
}

/** Records a completed lesson on a layout; the best speed is kept, and the first completion time stays. */
export function recordComplete(
  progress: Progress,
  layout: LayoutId,
  lesson: string,
  wpm: number,
  at: string,
): Progress {
  const current = own(progress.done[layout], lesson);
  const entry: DoneEntry = current
    ? { bestWpm: Math.max(current.bestWpm, wpm), at: current.at }
    : { bestWpm: wpm, at };
  return {
    ...progress,
    done: {
      ...progress.done,
      [layout]: { ...progress.done[layout], [lesson]: entry },
    },
    last: { layout, lesson },
  };
}

/** Merges two records of the same device: every completion of either is kept, with the better speed. */
export function mergeProgress(stored: Progress, mine: Progress): Progress {
  const done: Progress['done'] = {};
  for (const layout of LAYOUT_ORDER) {
    const a = stored.done[layout] ?? {};
    const b = mine.done[layout] ?? {};
    const lessons: Record<string, DoneEntry> = { ...a };
    for (const [id, entry] of Object.entries(b)) {
      const other = own(lessons, id);
      lessons[id] = other
        ? {
            bestWpm: Math.max(other.bestWpm, entry.bestWpm),
            at: other.at < entry.at ? other.at : entry.at,
          }
        : entry;
    }
    if (Object.keys(lessons).length > 0) done[layout] = lessons;
  }
  return { ...mine, done };
}

export function isDone(
  progress: Progress,
  layout: LayoutId,
  lesson: string,
): boolean {
  return own(progress.done[layout], lesson) !== undefined;
}

export function loadProgress(): Progress {
  try {
    return parseProgress(localStorage.getItem(progressKey));
  } catch {
    return emptyProgress();
  }
}

/** Saves `progress` merged with what is stored now; returns false when storage is unavailable. */
export function saveProgress(progress: Progress): boolean {
  try {
    const merged = mergeProgress(loadProgress(), progress);
    localStorage.setItem(progressKey, JSON.stringify(merged));
    return true;
  } catch {
    return false;
  }
}

/** The JSON text of a progress file the learner can keep. */
export function exportProgress(progress: Progress): string {
  return JSON.stringify(progress, null, 2);
}

/** Reads an exported file; null when it is not a valid progress file (the page then says so and changes nothing). */
export function importProgress(text: string): Progress | null {
  try {
    const value: unknown = JSON.parse(text);
    if (!isRecord(value) || value.version !== PROGRESS_VERSION) return null;
  } catch {
    return null;
  }
  return parseProgress(text);
}

export function resetProgress(): void {
  try {
    localStorage.removeItem(progressKey);
  } catch {
    /* Nothing to remove when storage is unavailable. */
  }
}
