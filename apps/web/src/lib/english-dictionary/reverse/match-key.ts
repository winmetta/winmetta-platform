// The match key of the Burmese → English lookup (docs/english-myanmar-dictionary.md §13). A gloss and a typed
// word are both turned into a key and keys are compared. The data repository computes the same key
// (`src/match_key.py`); `match-key.vectors.json` is shared with its tests, so change both together and bump
// KEY_VERSION. Display text is never changed by this.
import { canonicalize } from '@winmetta/myanmar-input';
import { normalizeSearch } from '@winmetta/search-text';

/** Words after which a gloss is also found without them (`ပြေး` finds `ပြေးသည်`). */
export const PARTICLES = ['သည်', 'သော', 'ခြင်း', 'များ'] as const;
/** A stem needs at least this many code points left. */
const MIN_STEM = 2;

const length = (text: string): number => [...text].length;

/** The key: canonical mark order, the shared search normalization, then every space removed. */
export function matchKey(text: string): string {
  return normalizeSearch(canonicalize(text).text).replace(/\s+/g, '');
}

/** The key without one trailing particle, or the key itself when it has none or too little would be left. */
export function stemOf(key: string): string {
  for (const particle of PARTICLES)
    if (key.endsWith(particle) && length(key) - length(particle) >= MIN_STEM)
      return key.slice(0, key.length - particle.length);
  return key;
}

/** Code points in a key (what the minimum query counts). */
export const keyLength = length;
