// The lesson model of Myanmar Typing Practice (docs/typing-lessons.md section 3). The lesson data itself comes in
// a later stage; this file holds the types, the pass marks and the rules that do not depend on any lesson.
import {
  outputFor,
  type KeyCode,
  type LayoutId,
} from '../typing-practice/os-layouts';

export const CATEGORY_IDS = [
  'basics',
  'consonants',
  'vowels',
  'medials',
  'endings',
  'stacking',
  'numbers',
  'words',
  'sentences-spoken',
  'sentences-formal',
  'reading',
] as const;

export type CategoryId = (typeof CATEGORY_IDS)[number];

/** Starting pass speeds in words per minute (section 3.3): an engineering guess, tuned from real use. */
export const PASS_WPM: Readonly<Record<CategoryId, number>> = {
  basics: 5,
  consonants: 8,
  vowels: 10,
  medials: 10,
  endings: 12,
  stacking: 10,
  numbers: 12,
  words: 15,
  'sentences-spoken': 18,
  'sentences-formal': 18,
  reading: 20,
};

/** The physical keys a key-position lesson drills; what they type depends on the layout. */
export interface KeyGroup {
  codes: readonly KeyCode[];
  shift: boolean;
}

export interface Lesson {
  /** Stable, never renamed or reused, for example `vowels-03`. */
  id: string;
  category: CategoryId;
  title: { en: string; my: string };
  /** What the lesson drills, in canonical Unicode; empty for a key-position lesson, which has `keys`. */
  units: readonly string[];
  /** Key-position lessons drill the same physical keys on every layout, whatever they type there. */
  keys?: KeyGroup;
  /** How many times the units repeat (section 3.4); chosen from the length when missing. */
  rounds?: number;
  /** `sweep`: the units once in order, and once more backwards when that is short, instead of repeating each three times. */
  drill?: 'sweep';
  /** Where the content comes from, for the Credits and for removing it. */
  source: string;
  /** Spelling checked by a person; only verified lessons ship. */
  verified: boolean;
}

/**
 * The practice text of a lesson: round 1 types each unit three times in a row, round 2 and later each unit once in
 * a changing order, and the last round types the units in pairs. A single unit repeats instead of changing order.
 */
export function buildTarget(units: readonly string[], rounds: number): string {
  if (units.length === 0 || rounds < 1) return '';
  const words: string[] = [];
  for (let round = 1; round <= rounds; round += 1) {
    if (round === 1) {
      for (const unit of units) words.push(unit, unit, unit);
    } else if (round < rounds || rounds === 2) {
      for (let i = 0; i < units.length; i += 1) {
        words.push(units[(i + round - 1) % units.length]!);
      }
    } else {
      for (let i = 0; i < units.length; i += 1) {
        words.push(units[i]!, units[(i + 1) % units.length]!);
      }
    }
  }
  return words.join(' ');
}

/** The base letter a bare sign is typed on in a key-position lesson. */
const CARRIER = '\u1000';
const LETTER = /^[\u1000-\u1021\u1023-\u102A\u103F]$/u;
// Vowel signs, dot below, visarga, asat and medials; the virama (U+1039) is left out, it needs a letter after it.
const SIGN = /^[\u102B-\u1038\u103A-\u103E]$/u;

/**
 * What a lesson drills on a layout. A key-position lesson types whatever its keys type there: a letter as itself and
 * a vowel sign, medial, asat or dot below on the base letter က, so the drill is real text. Other outputs are left out.
 */
export function unitsFor(lesson: Lesson, layout: LayoutId): string[] {
  const keys = lesson.keys;
  if (!keys) return [...lesson.units];
  const units: string[] = [];
  for (const code of keys.codes) {
    const out = outputFor(layout, code, { shift: keys.shift }) ?? '';
    const unit = LETTER.test(out) ? out : SIGN.test(out) ? CARRIER + out : '';
    if (unit && !units.includes(unit)) units.push(unit);
  }
  return units;
}

/** One round of three repeats is long enough for a lesson with several items; shorter ones repeat more. */
export function roundsFor(units: readonly string[]): number {
  const length = Array.from(buildTarget(units, 1)).length;
  if (length >= 40) return 1;
  return length >= 20 ? 2 : 3;
}

/** A lesson is offered on a layout when it has at least two items there. */
export function isOffered(lesson: Lesson, layout: LayoutId): boolean {
  return unitsFor(lesson, layout).length >= 2;
}

/** A sweep types the units once in order, then once backwards if one pass is short (at most about 52 code points). */
export function buildSweep(units: readonly string[]): string {
  const forward = units.join(' ');
  if (Array.from(forward).length > 52) return forward;
  return `${forward} ${[...units].reverse().join(' ')}`;
}

export function lessonTarget(lesson: Lesson, layout: LayoutId): string {
  const units = unitsFor(lesson, layout);
  if (lesson.drill === 'sweep') return buildSweep(units);
  return buildTarget(units, lesson.rounds ?? roundsFor(units));
}

export type Outcome = 'complete' | 'below-speed';

/** A finished run is complete when its speed reaches the category's pass mark (the text is always 100% correct). */
export function outcomeFor(category: CategoryId, wpm: number): Outcome {
  return wpm >= PASS_WPM[category] ? 'complete' : 'below-speed';
}
