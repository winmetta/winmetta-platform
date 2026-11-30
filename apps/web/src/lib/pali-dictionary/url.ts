// The looked-up word lives in the page address (?q=…), so a refresh, a bookmark or a shared link
// opens the same answer (docs/pali-dictionary.md §2.5). Other parameters stay as they are.

/** The word in the address, or '' when there is none. */
export function queryOf(search: string): string {
  return new URLSearchParams(search).get('q')?.trim() ?? '';
}

/**
 * The address with `q` set to `word` (or removed when `word` is empty), or null when it already says that,
 * so a lookup that came from the address adds no history entry.
 */
export function withQuery(href: string, word: string): string | null {
  const url = new URL(href);
  if (queryOf(url.search) === word.trim()) return null;
  if (word.trim()) url.searchParams.set('q', word.trim());
  else url.searchParams.delete('q');
  return `${url.pathname}${url.search}${url.hash}`;
}
