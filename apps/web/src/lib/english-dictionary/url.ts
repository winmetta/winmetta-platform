// The page address decides what is shown (docs/english-myanmar-dictionary.md §2): `?q=word` for a lookup,
// `?letter=s&page=3` for the A–Z browser. Other parameters stay as they are.
import type { Letter } from './contract';
import { parseLetter } from './match';

export type Place =
  | { kind: 'home' }
  | { kind: 'lookup'; q: string }
  | { kind: 'browse'; letter: Letter; page: number };

/** What the address asks for. A word wins over a letter. */
export function placeOf(search: string): Place {
  const params = new URLSearchParams(search);
  const q = params.get('q')?.trim() ?? '';
  if (q) return { kind: 'lookup', q };
  const letter = parseLetter(params.get('letter'));
  if (letter) {
    const page = Number.parseInt(params.get('page') ?? '1', 10);
    return {
      kind: 'browse',
      letter,
      page: Number.isFinite(page) && page > 1 ? page : 1,
    };
  }
  return { kind: 'home' };
}

/** The address for a place, or null when it already says that, so an arrival adds no history entry. */
export function withPlace(href: string, place: Place): string | null {
  const url = new URL(href);
  const before = url.search;
  for (const name of ['q', 'letter', 'page']) url.searchParams.delete(name);
  if (place.kind === 'lookup') url.searchParams.set('q', place.q.trim());
  if (place.kind === 'browse') {
    url.searchParams.set('letter', place.letter);
    if (place.page > 1) url.searchParams.set('page', String(place.page));
  }
  const same = (a: string, b: string) =>
    JSON.stringify(placeOf(a)) === JSON.stringify(placeOf(b)) &&
    [...new URLSearchParams(a).keys()].sort().join() ===
      [...new URLSearchParams(b).keys()].sort().join();
  if (same(before, url.search)) return null;
  return `${url.pathname}${url.search}${url.hash}`;
}

/** The direction the address asks for: `?dir=my` is Burmese → English, anything else English → Burmese. */
export type Dir = 'en' | 'my';
export const directionOf = (search: string): Dir =>
  new URLSearchParams(search).get('dir') === 'my' ? 'my' : 'en';

/**
 * The address for a direction, with no word, letter or page (they belong to the other direction), or null
 * when it already says that. Other parameters stay.
 */
export function withDirection(href: string, dir: Dir): string | null {
  const url = new URL(href);
  const before = `${url.pathname}${url.search}${url.hash}`;
  for (const name of ['q', 'letter', 'page', 'dir'])
    url.searchParams.delete(name);
  if (dir === 'my') url.searchParams.set('dir', 'my');
  const after = `${url.pathname}${url.search}${url.hash}`;
  return after === before ? null : after;
}

/** The shareable address of a lookup: `q`, and `dir=my` for a Burmese → English one. */
export function shareUrl(href: string, word: string, dir: Dir = 'en'): string {
  const url = new URL(href);
  url.search = '';
  if (dir === 'my') url.searchParams.set('dir', 'my');
  url.searchParams.set('q', word.trim());
  url.hash = '';
  return url.toString();
}
