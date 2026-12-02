// Typing, as the app sees it (docs/typing-practice.md §4): the reader types MLR keys into a buffer and
// the codec turns the buffer into Burmese. Pure functions, so the island only draws what they return.
import { MlrError, decode, spec } from '@winmetta/mlr';

/** The longest buffer the app keeps. A practice line is far shorter. */
export const MAX_BUFFER = 200;

/**
 * Burmese for what has been typed. MLR needs a vowel letter after every consonant, so the codec refuses
 * a consonant still waiting for its vowel (`k`, `kh`) or a key with nothing to attach to (`ka:`). Those
 * stay Latin, one key at a time, while everything the codec accepts is shown as Burmese.
 */
export function preview(buffer: string): string {
  let out = '';
  let rest = buffer;
  while (rest !== '') {
    try {
      return out + decode(rest);
    } catch (error) {
      if (!(error instanceof MlrError)) throw error;
      const at = Math.min(error.index, rest.length - 1);
      out += (at > 0 ? tryDecode(rest.slice(0, at)) : '') ?? rest.slice(0, at);
      out += rest.charAt(at);
      rest = rest.slice(at + 1);
    }
  }
  return out;
}

function tryDecode(mlr: string): string | null {
  try {
    return decode(mlr);
  } catch {
    return null;
  }
}

export interface Piece {
  text: string;
  /** Latin letters the codec has not turned into Burmese yet. */
  pending: boolean;
}

/**
 * `preview` split into Burmese runs and pending runs, so the view can dim the pending ones. A pending run
 * that is a whole consonant key (`k`, `ny`) waiting for its vowel shows that consonant's letter (က, ည),
 * so the reader sees what the key typed; anything else stays Latin until the codec accepts it.
 */
export function pieces(buffer: string): Piece[] {
  return preview(buffer)
    .split(/([A-Za-z]+)/u)
    .filter((text) => text !== '')
    .map((text) => {
      if (!/^[A-Za-z]+$/u.test(text)) return { text, pending: false };
      return { text: spec.consonants.explicit[text] ?? text, pending: true };
    });
}

export type Step =
  | { kind: 'next'; buffer: string }
  | { kind: 'wrong'; expected: string }
  | { kind: 'done'; buffer: string };

/**
 * One key pressed while practising `target` (an MLR string). A key that is not the next one of the target
 * is refused and the reader is told which one was expected, so the buffer is always on the way to the target.
 */
export function step(target: string, buffer: string, typed: string): Step {
  const expected = target.charAt(buffer.length);
  if (typed !== expected) return { kind: 'wrong', expected };
  const next = buffer + typed;
  return next === target
    ? { kind: 'done', buffer: next }
    : { kind: 'next', buffer: next };
}

/** The key to press next, or null when the target is typed. */
export const nextChar = (target: string, buffer: string): string | null =>
  buffer.length < target.length ? target.charAt(buffer.length) : null;
