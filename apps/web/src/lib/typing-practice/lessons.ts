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

/** The 33 consonants in Unicode order (ka, kha, ga … ha, La). MLR v2: a consonant is typed with a vowel letter. */
const consonantSyllables = (): string[] =>
  Object.entries(spec.consonants.explicit)
    .sort(([, a], [, b]) => (a.codePointAt(0) ?? 0) - (b.codePointAt(0) ?? 0))
    .map(([key]) => `${key}a`);

export const lessons: readonly Lesson[] = [
  { id: 'consonants', items: consonantSyllables() },
  {
    id: 'rhymes',
    items: [
      'a',
      'ka',
      'kaa',
      'ki',
      'kii',
      'ku',
      'kuu',
      'ke',
      'ko',
      'kae',
      'kaw',
      'kan',
      'king',
      'kaung',
      'kat',
      'kit',
      'kap',
      'kam',
      'kauk',
      'kaik',
      'kaing',
    ],
  },
  {
    id: 'tones',
    items: [
      'kaa:',
      'kii:',
      'kuu:',
      'ke.',
      'ke:',
      'ko.',
      'ko:',
      'kan.',
      'kan:',
      'kaung:',
      'kaw.',
      'kaw:',
      'kae.',
      'kae:',
      'kaing.',
      'kaing:',
      'kam.',
      'kam:',
      'kaung.',
      'king.',
      'king:',
    ],
  },
  {
    id: 'medials',
    items: [
      'kya',
      'kra',
      'kwa',
      'kywa',
      'hma',
      'hna',
      'hla',
      'shwa',
      'kyaa',
      'gya',
      'pya',
      'mya',
      'pwa',
      'twa',
      'thwa',
      'gwe',
      'hmya',
      'hnya',
      'hya',
      'kyi',
      'kyuu',
      'mra',
      'hlaa',
      'shwe',
      'shwi',
    ],
  },
  {
    id: 'stacking',
    items: [
      'NyaaNf',
      'dhamxma',
      'thasxsaa',
      'manxtale:',
      'mangxgalaapaa',
      'bhudxdha',
      'paTxHtaanf:',
      'I.nxdre',
      'U.puthf',
      'thatipaTxHtaanf',
    ],
  },
  {
    id: 'words',
    items: [
      'shwe',
      'pyaw',
      'panyaa',
      'thaadhu',
      'taungpaw',
      'khingbhyaa:',
      'kywantaw',
      'nekaung:laa:',
      'chyitkhing',
      'mratswaaburaa:',
      'kaung:',
      'buraa:',
      'thabaw:taraa:',
      'kye:zuu:pruprii:',
      'hsaraatawburaa:',
      'thuungaechying:',
      'buraa:shikho:',
      'Eraawatii',
      'wipaSnaa',
      // Added later, so a saved place in the lesson keeps its meaning: short everyday words first.
      're',
      'saa',
      'ame',
      'aphe',
      'hsaraa',
      'zwun',
      'taraa:',
      'thati',
      'daana',
      'rahan:',
      'htaming:',
      'kyaung:',
      'mranmaa',
      'thiila',
      'thaMghaa',
      'paaLi',
      'baawanaa',
      'thamahta',
      'kutholf',
      'kyaung:thaa:',
      'hsaraataw',
      'metxtaa',
      'karuNaa',
      'muditaa',
      'thutxtan',
      'piTakat',
      'anisxsa',
      'dukxkha',
      'anatxta',
      'thamaadhi',
      'winanyf:',
      'nibhxbhaanf',
      'abidhamxmaa',
      'thiiting:kywat',
      'kamxmaTxHtaanf:',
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
