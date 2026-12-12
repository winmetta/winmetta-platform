// The Convert view of MLR Burmese Typing (docs/typing-practice.md §3c): Burmese in Unicode to MLR, and MLR back
// to Burmese, with the real MLR codec. Pure, so it is tested without a browser.
import { decode, encode, MlrError } from '@winmetta/mlr';

export type Direction = 'toMlr' | 'toBurmese';

export type Conversion =
  | { ok: true; text: string }
  /** `at` is the 1-based position of the first character the codec refused, when it says where. */
  | { ok: false; at: number | null };

export function convert(direction: Direction, input: string): Conversion {
  if (input === '') return { ok: true, text: '' };
  try {
    return {
      ok: true,
      text: direction === 'toMlr' ? encode(input) : decode(input),
    };
  } catch (error) {
    return {
      ok: false,
      at: error instanceof MlrError ? error.index + 1 : null,
    };
  }
}

/** A few starting points for each direction; each is checked to convert in convert.test.ts. */
export const EXAMPLES: Record<Direction, readonly string[]> = {
  toMlr: ['မင်္ဂလာပါ။', 'ကျေးဇူးတင်ပါတယ်', 'ဓမ္မ', 'ချစ်ခင်'],
  toBurmese: ['mangxgalaapaa|', 'kye:zuu:tingpaatae', 'dhamxma', 'chyitkhing'],
};
