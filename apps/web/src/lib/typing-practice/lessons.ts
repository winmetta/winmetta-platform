// The practice lessons (docs/typing-practice.md §5). Each item is an MLR string; the Burmese the reader is
// asked to produce is `decode(mlr)`, so a lesson can never ask for something the codec would not give.
// Consonants come straight from the spec. The rest are short curated lists, and `lessons.test.ts` checks
// that each round-trips and that every word is one of the spec's own test vectors.
import { decode, spec } from '@winmetta/mlr';

/** Fixed ids: they are analytics values (docs/analytics.md §3), so never rename one. */
export const lessonIds = [
  'consonants',
  'rhymes',
  'tones',
  'medials',
  'stacking',
  'words',
] as const;
export type LessonId = (typeof lessonIds)[number];

export interface Lesson {
  id: LessonId;
  items: readonly string[];
}

/** The 33 consonants and the vowel carrier, in Unicode order (ka, kha, ga … ha, lla, a). */
const consonantKeys = (): string[] =>
  Object.entries(spec.consonants.explicit)
    .filter(([key]) => key !== 'a.')
    .sort(([, a], [, b]) => (a.codePointAt(0) ?? 0) - (b.codePointAt(0) ?? 0))
    .map(([key]) => key);

export const lessons: readonly Lesson[] = [
  { id: 'consonants', items: consonantKeys() },
  {
    id: 'rhymes',
    items: ['ka', 'ki', 'ku', 'ke', 'ko', 'kae', 'kaw', 'kan', 'king', 'kaung'],
  },
  {
    id: 'tones',
    items: ['ka:', 'ki.', 'ki:', 'ku.', 'ku:', 'ke.', 'ke:', 'kan.', 'kan:'],
  },
  { id: 'medials', items: ['kya', 'kra', 'kwa', 'hma', 'hna', 'hla', 'shwe'] },
  {
    id: 'stacking',
    items: ['NyaN\\', 'dhm+m', 'ths+sa', 'mn+tle:', 'mng+glapa'],
  },
  {
    id: 'words',
    items: [
      'shwe',
      'pyaw',
      'pnya',
      'thadhu.',
      'taungpaw',
      'khingvya:',
      'kywantaw',
      'nekaung:la:',
      'chyitkhing',
      'mratswabhu.ra:',
    ],
  },
];

export const lessonById = (id: LessonId): Lesson => {
  const lesson = lessons.find((l) => l.id === id);
  if (!lesson) throw new Error(`Unknown lesson ${id}`);
  return lesson;
};

/** The Burmese the reader is asked to produce for an item. */
export const target = (mlr: string): string => decode(mlr);
