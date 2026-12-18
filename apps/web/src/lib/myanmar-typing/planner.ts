// The key planner of Myanmar Typing Practice (docs/typing-lessons.md section 2): it turns canonical Unicode
// text into the physical key presses that type it on one of the four built-in layouts. The practice judges these
// key presses, not the text the operating system would insert.
import {
  LAYOUTS,
  LAYOUT_ORDER,
  type KeyCode,
  type LayoutId,
} from '../typing-practice/os-layouts';

/** One physical key press: the key and the modifiers held with it. `Space` is the space bar. */
export interface KeyPress {
  code: KeyCode | 'Space';
  shift: boolean;
  option: boolean;
}

/**
 * Where a layout puts the vowel sign ေ (U+1031) when it is typed: `before` the consonant (visual order) or
 * `after` the consonant and its medials (the order the text is stored in).
 *
 * UNVERIFIED (docs/typing-lessons.md section 2). Windows Visual order `before` follows MyanTyper's documentation;
 * the rest are working assumptions until the Windows Notepad test and a macOS check are done. This is the one
 * value to change when a result comes in; no lesson text depends on it.
 */
export const VOWEL_E_ORDER: Readonly<Record<LayoutId, 'before' | 'after'>> = {
  'windows-visual': 'before',
  'windows-phonetic': 'after',
  'mac-myanmar': 'after',
  'mac-qwerty': 'after',
};

const VOWEL_E = '\u1031';
const VIRAMA = '\u1039';
const MEDIALS = /[\u103B-\u103E]/;
const CONSONANT = /[\u1000-\u1021\u1025\u1027\u103F\u104E\u1050-\u1055]/;

/**
 * Moves each ေ in front of the consonant it belongs to, which is how a visual-order layout is typed. The consonant
 * cluster is the consonant, any stacked consonants (virama + consonant) or kinzi before it and the medials after it, so for
 * ကျေ the order is ေ က ျ. Assumption: a stacked cluster counts as one unit.
 */
export function toVisualOrder(text: string): string {
  const chars = Array.from(text);
  for (let i = 0; i < chars.length; i += 1) {
    if (chars[i] !== VOWEL_E) continue;
    let start = i - 1;
    while (start >= 0 && MEDIALS.test(chars[start]!)) start -= 1;
    if (start < 0 || !CONSONANT.test(chars[start]!)) continue;
    while (start >= 2 && chars[start - 1] === VIRAMA) {
      // A kinzi is င + asat + virama before the consonant; any other stack is consonant + virama.
      const kinzi =
        chars[start - 2] === '\u103A' && chars[start - 3] === '\u1004';
      start -= kinzi ? 3 : 2;
    }
    chars.splice(i, 1);
    chars.splice(start, 0, VOWEL_E);
  }
  return chars.join('');
}

interface Candidate {
  text: string;
  press: KeyPress;
  cost: number;
}

const candidateCache = new Map<LayoutId, readonly Candidate[]>();

/** Every output a layout can type, with the cheapest key press for it first (fewest modifiers). */
function candidates(id: LayoutId): readonly Candidate[] {
  const cached = candidateCache.get(id);
  if (cached) return cached;
  const best = new Map<string, Candidate>();
  for (const [code, outputs] of Object.entries(LAYOUTS[id].keys)) {
    outputs.forEach((text, index) => {
      if (!text) return;
      const option = index >= 2;
      const shift = index % 2 === 1;
      const cost = (option ? 2 : 0) + (shift ? 1 : 0);
      const found = best.get(text);
      if (!found || cost < found.cost) {
        best.set(text, {
          text,
          press: { code: code as KeyCode, shift, option },
          cost,
        });
      }
    });
  }
  const list = [...best.values()].sort((a, b) => b.text.length - a.text.length);
  candidateCache.set(id, list);
  return list;
}

/**
 * The key presses that type `text` on layout `id`, or null when some character cannot be typed on it (the lesson
 * is then not offered on that layout). The longest output that matches the rest of the text wins, because some
 * macOS QWERTY keys type several characters.
 */
export function planKeys(text: string, id: LayoutId): KeyPress[] | null {
  const typed = VOWEL_E_ORDER[id] === 'before' ? toVisualOrder(text) : text;
  const list = candidates(id);
  const plan: KeyPress[] = [];
  let at = 0;
  while (at < typed.length) {
    if (typed[at] === ' ') {
      plan.push({ code: 'Space', shift: false, option: false });
      at += 1;
      continue;
    }
    const hit = list.find((c) => typed.startsWith(c.text, at));
    if (!hit) return null;
    plan.push({ ...hit.press });
    at += hit.text.length;
  }
  return plan;
}

/** The layouts that can type all of `text`, in the order layouts are offered. */
export function layoutsThatCanType(text: string): LayoutId[] {
  return LAYOUT_ORDER.filter((id) => planKeys(text, id) !== null);
}

export function samePress(a: KeyPress, b: KeyPress): boolean {
  return a.code === b.code && a.shift === b.shift && a.option === b.option;
}
