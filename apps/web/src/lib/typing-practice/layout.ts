// The on-screen keyboard of the Burmese Typing mini app (docs/typing-practice.md §3). It is an ordinary
// QWERTY layout, because the point is to learn which ASCII keys make Burmese. What each key shows comes
// from the MLR codec, not from a table kept here: a consonant key shows what `decode(key)` gives, so the
// keyboard cannot drift from the spec. The few keys that only make sense after a consonant (the vowel and
// tone signs) carry the sign and a probe the unit test decodes to prove it.
import { decode, spec } from '@winmetta/mlr';

export type Layer = 'base' | 'shift';

export type FaceKind =
  'consonant' | 'sign' | 'digit' | 'punctuation' | 'separator' | 'partial';

export interface Face {
  /** What the key shows: a Burmese letter or sign. A sign is drawn on a dotted circle by the view. */
  glyph: string;
  kind: FaceKind;
  /** For a `partial` key, the whole MLR key it starts, such as `bh`. */
  partOf?: string;
}

/**
 * The dependent signs and the tones. `probe` is typed after nothing else; the unit test checks that
 * `decode(probe)` ends with `sign`, so a spec change that moves a sign fails a test, not a lesson.
 */
export const SIGNS: Readonly<Record<string, { sign: string; probe: string }>> =
  {
    a: { sign: 'ာ', probe: 'ka' },
    e: { sign: 'ေ', probe: 'ke' },
    i: { sign: 'ီ', probe: 'ki' },
    o: { sign: 'ို', probe: 'ko' },
    u: { sign: 'ူ', probe: 'ku' },
    '.': { sign: '့', probe: 'ke.' },
    ':': { sign: 'း', probe: 'ka:' },
    '\\': { sign: '်', probe: 'k\\' },
    '+': { sign: '္', probe: 'k+' },
    M: { sign: 'ံ', probe: 'kaM' },
  };

/** Keys that are only the first letter of a two-letter key. */
const PARTIAL: Readonly<Record<string, string>> = { b: 'bh', H: 'Ht' };

const CONSONANT = /^[က-အဿ]$/u;
const DIGIT = /^[၀-၉]$/u;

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
  const partOf = PARTIAL[ch];
  if (partOf) return { glyph: decode(partOf), kind: 'partial', partOf };
  if (ch === '-') return { glyph: '-', kind: 'separator' };
  const out = decode(ch);
  if (CONSONANT.test(out)) return { glyph: out, kind: 'consonant' };
  if (DIGIT.test(out)) return { glyph: out, kind: 'digit' };
  if (ch === ',' || ch === '|') return { glyph: out, kind: 'punctuation' };
  return null;
}

export interface Key {
  /** Lower-case id: the key's name on a keyboard, and what `data-key` carries. */
  id: string;
  base: string;
  shift: string;
}

const row = (chars: string): Key[] =>
  [...chars].map((c) => ({ id: c, base: c, shift: c.toUpperCase() }));

/** A QWERTY layout. Keys that do nothing in MLR stay in place (blank), so fingers learn real positions. */
export const ROWS: readonly (readonly Key[])[] = [
  row('1234567890'),
  row('qwertyuiop'),
  row('asdfghjkl'),
  row('zxcvbnm'),
  ['.', ':', '\\', '+', '-', ',', '|'].map((c) => ({
    id: c,
    base: c,
    shift: c,
  })),
];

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
  const seconds = Object.keys(spec.consonants.explicit)
    .filter((key) => key.length === 2 && key.startsWith(first))
    .map((key) => key.charAt(1));
  return [...new Set(seconds)].flatMap((ch) => {
    const press = pressFor(ch);
    return press ? [press] : [];
  });
}
