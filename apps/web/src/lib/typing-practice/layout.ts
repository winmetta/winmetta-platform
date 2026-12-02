// The on-screen keyboard of the MLR Burmese Typing mini app (docs/typing-practice.md §3). It is an ordinary
// QWERTY layout, because the point is to learn which ASCII keys make Burmese. What each key shows comes
// from the MLR codec, not from a table kept here: a consonant key shows what `decode(key + "a")` gives (MLR:
// a consonant needs a vowel letter), so the keyboard cannot drift from the spec. The few keys that only
// make sense after a consonant (the vowel and tone signs) carry the sign and a probe the unit test decodes
// to prove it.
import { decode, spec } from '@winmetta/mlr';

/** `decode`, but MLR text that is not valid yet (a consonant still waiting for its vowel) gives null. */
function tryDecode(mlr: string): string | null {
  try {
    return decode(mlr);
  } catch {
    return null;
  }
}

export type Layer = 'base' | 'shift';

export type FaceKind =
  | 'consonant'
  | 'vowel'
  | 'special'
  | 'alias'
  | 'sign'
  | 'digit'
  | 'punctuation'
  | 'separator'
  | 'partial';

export interface Face {
  /** What the key shows: a Burmese letter or sign. A sign is drawn on a dotted circle by the view. */
  glyph: string;
  kind: FaceKind;
  /** For a `partial` key, the whole MLR it starts, such as `Hta` for ဌ. */
  partOf?: string;
  /** What to type for this letter or sign when it is not just the key: `ka` for က. For an `alias` key, the explicit MLR that writes the same letter (`sa` for `c`). */
  mlr?: string;
}

/**
 * The dependent signs and the tones. `probe` is typed after nothing else; the unit test checks that
 * `decode(probe)` ends with `sign`, so a spec change that moves a sign fails a test, not a lesson.
 */
export const SIGNS: Readonly<Record<string, { sign: string; probe: string }>> =
  {
    e: { sign: 'ေ', probe: 'ke' },
    i: { sign: 'ိ', probe: 'ki' },
    o: { sign: 'ို', probe: 'ko' },
    u: { sign: 'ု', probe: 'ku' },
    '.': { sign: '့', probe: 'ke.' },
    ':': { sign: 'း', probe: 'kaa:' },
    f: { sign: '်', probe: 'kf' },
    x: { sign: '္', probe: 'kx' },
    M: { sign: 'ံ', probe: 'kaM' },
  };

/** Keys that are only the first letter of a longer key, and the MLR they start. */
const PARTIAL: Readonly<Record<string, string>> = {
  H: 'Hta',
  A: 'Aw',
  c: 'chya',
};

const CONSONANT = /^[က-အ]$/u;
/** The independent vowels and ဿ, which MLR writes as whole keys (`U`, `E`, `S`). */
const SPECIAL = /^[ဣ-ဪဿ]$/u;

const faceCache = new Map<string, Face | null>();

/** What the key for `ch` (as typed, so `T` is the Shift layer's key) shows, or null if it does nothing. */
export function face(ch: string): Face | null {
  const cached = faceCache.get(ch);
  if (cached !== undefined) return cached;
  const result = computeFace(ch);
  faceCache.set(ch, result);
  return result;
}

function computeFace(ch: string): Face | null {
  const sign = SIGNS[ch];
  if (sign) return { glyph: sign.sign, kind: 'sign' };
  if (ch === 'a') return { glyph: 'အ', kind: 'vowel' };
  const partOf = PARTIAL[ch];
  if (partOf) {
    const glyph = tryDecode(partOf);
    return glyph ? { glyph, kind: 'partial', partOf } : null;
  }
  if (ch === '-') return { glyph: '-', kind: 'separator' };
  if (ch === ',' || ch === '|')
    return { glyph: decode(ch), kind: 'punctuation' };
  if (/^[0-9]$/u.test(ch)) return { glyph: decode(ch), kind: 'digit' };
  if (!/^[A-Za-z]{1,2}$/u.test(ch)) return null;
  // A consonant needs a vowel letter, so the key is read with the short `a` after it.
  const withVowel = tryDecode(`${ch}a`);
  if (withVowel && CONSONANT.test(withVowel))
    return { glyph: withVowel, kind: 'consonant', mlr: `${ch}a` };
  const alone = tryDecode(ch);
  if (alone && SPECIAL.test(alone)) return { glyph: alone, kind: 'special' };
  return aliasFace(ch);
}

/**
 * The IME-only consonant keys (`c` is စ, `j` is ဇ, `v` is ဗ): the spec's fuzzy table has them and
 * explicit MLR does not, so the keyboard shows the letter dimmed and points to the explicit spelling.
 * The explicit key comes from the spec by its glyph, so it cannot drift.
 */
function aliasFace(ch: string): Face | null {
  const glyph = spec.consonants.fuzzy[ch]?.[0];
  if (!glyph || spec.consonants.explicit[ch] !== undefined) return null;
  const explicit = Object.entries(spec.consonants.explicit).find(
    ([, g]) => g === glyph,
  );
  return explicit ? { glyph, kind: 'alias', mlr: `${explicit[0]}a` } : null;
}

export interface Key {
  /** Lower-case id: the key's name on a keyboard, and what `data-key` carries. */
  id: string;
  base: string;
  shift: string;
}

const row = (chars: string): Key[] =>
  [...chars].map((c) => ({ id: c, base: c, shift: c.toUpperCase() }));

/** A key whose Shift layer is the same character, such as a digit or `,`. */
const plain = (chars: string): Key[] =>
  [...chars].map((c) => ({ id: c, base: c, shift: c }));

/**
 * A US keyboard, as far as MLR uses it: the number row with `-`, QWERTY, the home row with `;`, and the
 * bottom row with `,` and `.`. Two MLR keys sit where a US keyboard puts them: the high tone `:` is
 * Shift + `;` and the separator `|` is Shift + `\`. Keys that do nothing in MLR stay in place (blank), so
 * fingers learn real positions. The view staggers the rows like a US keyboard (docs/typing-practice.md §3).
 */
export const ROWS: readonly (readonly Key[])[] = [
  plain('1234567890-'),
  [...row('qwertyuiop'), { id: '\\', base: '\\', shift: '|' }],
  [...row('asdfghjkl'), { id: ';', base: ';', shift: ':' }],
  [...row('zxcvbnm'), ...plain(',.')],
];

/**
 * The row under the space bar: the consonants MLR writes with two letters, one key each, so every consonant
 * can be found on the screen. `base` is the plain layer and `shift` the Shift layer, which also lists the
 * single capital letters (`T`, `D`, `N`, `L`) so the retroflex consonants are together. Pressing one types
 * all its letters. The unit test checks the two layers hold every consonant key of the spec that needs
 * more than a lower-case letter and a Shift, so a key added to the spec shows up as a failing test.
 */
export const PAIR_KEYS: Readonly<Record<Layer, readonly string[]>> = {
  base: ['kh', 'gh', 'ng', 'hs', 'zh', 'ny', 'ht', 'dh', 'ph', 'bh', 'th'],
  shift: ['T', 'Ht', 'D', 'Dh', 'N', 'Ny', 'L'],
};

export const keyChar = (key: Key, layer: Layer): string =>
  layer === 'shift' ? key.shift : key.base;

/** One character of MLR as a key press: which key, and whether Shift is held. */
export interface Press {
  id: string;
  shift: boolean;
}

/** The key press that types `ch`, or null for something with no key (a space, a brace). */
export function pressFor(ch: string): Press | null {
  for (const r of ROWS) {
    for (const key of r) {
      if (key.base === ch) return { id: key.id, shift: false };
      if (key.shift === ch && key.shift !== key.base)
        return { id: key.id, shift: true };
    }
  }
  return null;
}

/** The keys to press to type an MLR string, in order. */
export const pressesFor = (mlr: string): Press[] =>
  [...mlr].flatMap((ch) => {
    const press = pressFor(ch);
    return press ? [press] : [];
  });

/** The second keys of the two-letter MLR consonants that start with `first`: after `k`, press `h` for ခ. */
export function followers(first: string): Press[] {
  // A key that is no consonant on its own (`c`) also starts the pre-consonant onsets (`chy`).
  const keys =
    spec.consonants.explicit[first] === undefined
      ? [
          ...Object.keys(spec.consonants.explicit),
          ...Object.keys(spec.medials.preConsonantOnsets),
        ]
      : Object.keys(spec.consonants.explicit);
  const seconds = keys
    .filter((key) => key.length >= 2 && key.startsWith(first))
    .map((key) => key.charAt(1));
  return [...new Set(seconds)].flatMap((ch) => {
    const press = pressFor(ch);
    return press ? [press] : [];
  });
}
