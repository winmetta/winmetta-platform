// The lesson model of Myanmar Typing Practice (docs/typing-lessons.md section 3). The lesson data itself comes in
// a later stage; this file holds the types, the pass marks and the rules that do not depend on any lesson.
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

export interface Lesson {
  /** Stable, never renamed or reused, for example `vowels-03`. */
  id: string;
  category: CategoryId;
  title: { en: string; my: string };
  /** What the lesson drills, in canonical Unicode. */
  units: readonly string[];
  /** How many times the units repeat (section 3.4). */
  rounds: number;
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

export function lessonTarget(lesson: Lesson): string {
  return buildTarget(lesson.units, lesson.rounds);
}

export type Outcome = 'complete' | 'below-speed';

/** A finished run is complete when its speed reaches the category's pass mark (the text is always 100% correct). */
export function outcomeFor(category: CategoryId, wpm: number): Outcome {
  return wpm >= PASS_WPM[category] ? 'complete' : 'below-speed';
}
