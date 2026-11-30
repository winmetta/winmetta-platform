// The words a reader looked up before (docs/pali-dictionary.md §2.2): the last few that found
// something, newest first, kept in this browser only. Never sent anywhere and never given to analytics.
import { z } from 'zod';

export const historyKey = 'winmetta.pali-dictionary.history';
export const HISTORY_LIMIT = 100;

const schema = z.array(z.string());

/** Anything that is not a saved list of words is an empty history. */
export function parseHistory(raw: string | null): string[] {
  if (raw === null) return [];
  try {
    const parsed = schema.safeParse(JSON.parse(raw));
    if (!parsed.success) return [];
    return parsed.data
      .map((word) => word.trim())
      .filter(Boolean)
      .slice(0, HISTORY_LIMIT);
  } catch {
    return [];
  }
}

/** `word` first, any earlier copy removed, the list cut to the limit. */
export function addToHistory(history: readonly string[], word: string) {
  const next = word.trim();
  if (!next) return [...history];
  return [next, ...history.filter((item) => item !== next)].slice(
    0,
    HISTORY_LIMIT,
  );
}

// Blocked storage (private mode): the list lives here for the page view.
let memory: string[] | null = null;

export function readHistory(): string[] {
  try {
    const raw = localStorage.getItem(historyKey);
    if (raw !== null) return parseHistory(raw);
  } catch {
    /* Storage is optional. */
  }
  return memory ?? [];
}

/** Saves the list; storage that is blocked still keeps it for this page view. */
export function writeHistory(history: readonly string[]): void {
  memory = [...history];
  try {
    if (history.length === 0) localStorage.removeItem(historyKey);
    else localStorage.setItem(historyKey, JSON.stringify(history));
  } catch {
    /* Kept in memory. */
  }
}
