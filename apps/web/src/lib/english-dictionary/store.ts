// What stays in this browser (docs/english-myanmar-dictionary.md §3.3): the review choice, the random
// contributor code and the reader's own reviews. Never sent to the tracker. The code is made with
// `crypto.randomUUID()` only when the reader says yes, so a reader who declines never gets one.
import { z } from 'zod';

const PREFIX = 'winmetta.english-myanmar-dictionary.';
export const choiceKey = `${PREFIX}review-choice`;
export const contributorKey = `${PREFIX}contributor`;
export const reviewsKey = `${PREFIX}reviews`;
export const allKeys = [choiceKey, contributorKey, reviewsKey] as const;

/** How many senses keep their suggested text (docs §3.3 and open question 4). Every verdict is kept. */
export const DEFAULT_TEXT_CAP = 200;

export type ReviewChoice = 'on' | 'off';
export const VERDICTS = ['good', 'fix', 'fix_unsure'] as const;
export type Verdict = (typeof VERDICTS)[number];

const UUID_V4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export const isUuidV4 = (value: string): boolean => UUID_V4.test(value);

const storedReview = z.object({
  verdict: z.enum(VERDICTS),
  at: z.number(),
  text: z.string().optional(),
});
export type StoredReview = z.infer<typeof storedReview>;
const reviewsSchema = z.record(z.string(), storedReview);
export type Reviews = Record<string, StoredReview>;

/** Anything that is not a saved map of reviews is an empty one. */
export function parseReviews(raw: string | null): Reviews {
  if (raw === null) return {};
  try {
    const parsed = reviewsSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : {};
  } catch {
    return {};
  }
}

/** Drops the text of all but the latest `cap` suggestions; every sense keeps its verdict. */
export function pruneTexts(reviews: Reviews, cap: number): Reviews {
  const withText = Object.entries(reviews)
    .filter(([, review]) => review.text !== undefined)
    .sort(([, a], [, b]) => b.at - a.at);
  const dropped = new Set(withText.slice(Math.max(0, cap)).map(([id]) => id));
  if (dropped.size === 0) return reviews;
  return Object.fromEntries(
    Object.entries(reviews).map(([id, review]) =>
      dropped.has(id)
        ? [id, { verdict: review.verdict, at: review.at }]
        : [id, review],
    ),
  );
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface StoreOptions {
  storage: StorageLike | null;
  uuid?: () => string;
  now?: () => number;
  textCap?: number;
}

export function createStore({
  storage,
  uuid = () => crypto.randomUUID(),
  now = () => Date.now(),
  textCap = DEFAULT_TEXT_CAP,
}: StoreOptions) {
  // Blocked storage (private mode): the values live here for the page view.
  const memory = new Map<string, string>();
  const listeners = new Set<() => void>();
  let revision = 0;

  const read = (key: string): string | null => {
    try {
      const raw = storage?.getItem(key) ?? null;
      if (raw !== null) return raw;
    } catch {
      /* Storage is optional. */
    }
    return memory.get(key) ?? null;
  };
  const changed = () => {
    revision++;
    listeners.forEach((listener) => listener());
  };
  const write = (key: string, value: string): boolean => {
    memory.set(key, value);
    let ok = false;
    try {
      storage?.setItem(key, value);
      ok = storage?.getItem(key) === value;
    } catch {
      /* Reported by the return value. */
    }
    changed();
    return ok;
  };
  const remove = (keys: readonly string[]): boolean => {
    let ok = true;
    for (const key of keys) {
      memory.delete(key);
      try {
        storage?.removeItem(key);
      } catch {
        ok = false;
      }
    }
    changed();
    return ok;
  };

  const choice = (): ReviewChoice | null => {
    const value = read(choiceKey);
    return value === 'on' || value === 'off' ? value : null;
  };
  const contributor = (): string | null => {
    const value = read(contributorKey);
    return value !== null && isUuidV4(value) ? value : null;
  };
  const reviews = (): Reviews => parseReviews(read(reviewsKey));

  return {
    choice,
    /** Turning on makes the contributor code if there is none; turning off keeps it. */
    setChoice(next: ReviewChoice): boolean {
      if (next === 'on' && contributor() === null)
        write(contributorKey, uuid());
      return write(choiceKey, next);
    },
    /** Back to "not asked yet" (Reset on the Settings page). Saved reviews and the code stay. */
    clearChoice: () => remove([choiceKey]),
    contributor,
    reviews,
    reviewOf: (senseId: string): StoredReview | null =>
      reviews()[senseId] ?? null,
    /** Saves a review (the latest for a sense replaces the earlier one) and keeps only the latest texts. */
    rate(senseId: string, verdict: Verdict, text?: string): boolean {
      const review: StoredReview =
        text !== undefined
          ? { verdict, at: now(), text }
          : { verdict, at: now() };
      const next = pruneTexts({ ...reviews(), [senseId]: review }, textCap);
      return write(reviewsKey, JSON.stringify(next));
    },
    /** True when something is saved in this browser: the choice, the code or a review. */
    hasData: (): boolean => allKeys.some((key) => read(key) !== null),
    /** True when the choice is saved (what Reset on the Settings page can reset). */
    hasChoice: (): boolean => read(choiceKey) !== null,
    /** Removes the choice, the code and the reviews. A new code is made if the reader opts in again. */
    clearAll: () => remove(allKeys),
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      const onStorage = (event: StorageEvent) => {
        if (
          event.key === null ||
          (allKeys as readonly string[]).includes(event.key)
        )
          changed();
      };
      if (typeof window !== 'undefined')
        window.addEventListener('storage', onStorage);
      return () => {
        listeners.delete(listener);
        if (typeof window !== 'undefined')
          window.removeEventListener('storage', onStorage);
      };
    },
    /** Changes whenever anything saved changes: for `useSyncExternalStore`. */
    revision: () => revision,
  };
}

export type Store = ReturnType<typeof createStore>;

let shared: Store | null = null;

/** The browser's store, made on first use. */
export function store(): Store {
  if (!shared) {
    let storage: StorageLike | null;
    try {
      storage = localStorage;
    } catch {
      storage = null;
    }
    shared = createStore({ storage });
  }
  return shared;
}
