// Options and environment of `npm run dev` / `just dev`, kept apart from dev.mjs so they can be
// tested without starting anything.

/** The feedback stub's port, and the book-search stub's (each can be changed by an environment variable). */
export const FEEDBACK_PORT = 4322;
export const BOOK_SEARCH_PORT = 4323;
/** The dictionary stub's port. */
export const DICTIONARY_PORT = 4324;
/** The English–Myanmar Dictionary review stub's port. */
export const REVIEWS_PORT = 4325;

/**
 * Splits the arguments into the two switches this script owns and the rest, which go to
 * the Astro dev server unchanged (`--force`, `--port`, ...).
 */
export function parseDevArgs(args) {
  return {
    feedback: !args.includes('--no-feedback'),
    bookSearch: !args.includes('--no-book-search'),
    dictionary: !args.includes('--no-dictionary'),
    rest: args.filter(
      (arg) =>
        arg !== '--no-feedback' &&
        arg !== '--no-book-search' &&
        arg !== '--no-dictionary',
    ),
  };
}

/**
 * The environment the dev server runs with. Each feature is switched explicitly in both
 * directions, so a stale `.env.local` cannot turn on one that was asked to be off.
 * `hasIndex` says whether a built book-search index exists to serve; `dictionaryTag` is the
 * release of the served dictionary cache, empty when there is none. The Dāna page needs no
 * stand-in, so it is always linked locally, to show how it looks once PUBLIC_DONATE is on. The same goes for
 * the mini apps (PUBLIC_MINI_APPS).
 */
export function devEnv({
  feedback,
  bookSearch,
  hasIndex,
  dictionaryTag = '',
  ports,
}) {
  const searchOn = bookSearch && hasIndex;
  return {
    PUBLIC_FEEDBACK: String(feedback),
    PUBLIC_FEEDBACK_POSTS_REVIEWED: String(feedback),
    FEEDBACK_STUB_URL: feedback ? `http://127.0.0.1:${ports.feedback}` : '',
    PUBLIC_BOOK_SEARCH: String(searchOn),
    BOOK_SEARCH_STUB_URL: searchOn
      ? `http://127.0.0.1:${ports.bookSearch}`
      : '',
    // The dictionary reads the local cache when one is served, else its sample entries.
    PUBLIC_PALI_DATA_URL: dictionaryTag
      ? `http://127.0.0.1:${ports.dictionary ?? DICTIONARY_PORT}`
      : '',
    // The English–Myanmar Dictionary review endpoint does not exist yet: a local stand-in answers it, so
    // the review features are always on in local dev (docs/english-myanmar-dictionary.md §11).
    PUBLIC_DICTIONARY_REVIEWS: 'true',
    // The Burmese → English direction (docs/english-myanmar-dictionary.md §13) answers from the sample data
    // or from the local files; it is always on in local dev.
    PUBLIC_DICTIONARY_REVERSE: 'true',
    REVIEWS_STUB_URL: `http://127.0.0.1:${ports.reviews ?? REVIEWS_PORT}`,
    PUBLIC_DONATE: 'true',
    PUBLIC_MINI_APPS: 'true',
  };
}
