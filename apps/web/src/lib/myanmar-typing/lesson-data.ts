// The lesson data of Myanmar Typing Practice for letters, vowels, medials, endings, stacking, numbers
// and the days of the week// (docs/typing-lessons.md section 4). Words, sentences and reading come in a later stage, and so do the keyboard
// basics, which differ per layout.
//
// Checked 2026-12-17 against the class page: every vowel, medial and ending item with a base letter is in the
// Grade 1 and 2 lesson titles (ဦ is the single code point U+1026 here, ဥ + ီ on the page; သြ is as on the page).
// Where the content comes from: the letter rows are the standard 33-letter chart; the vowel and medial sets are the
// titles of the Let's Learn Burmese class lessons (https://winmetta.org/sayadaw-u-garudhamma-burmese-class/);
// the endings, stacking and number items are standard orthography written for this app, to be checked against the
// Grade 2 book and the Reading Practice booklets. Every lesson is `verified: false` until the Tech Lead has checked
// its items against those pages.
//
// Ids are append-only once the app is live: never rename, reorder or reuse one, because saved progress refers to them.
// (They were last reordered on 2026-12-17, before any screen used them.)
import { buildTarget, type CategoryId, type Lesson } from './lessons';

/** Burmese digits for the lesson numbers in titles. */
const MY_DIGITS =
  '\u1040\u1041\u1042\u1043\u1044\u1045\u1046\u1047\u1048\u1049';
const myNumber = (n: number): string =>
  String(n)
    .split('')
    .map((d) => MY_DIGITS[Number(d)])
    .join('');

/** The category name in each language, as used in lesson titles. */
export const CATEGORY_LABELS: Readonly<
  Partial<Record<CategoryId, { en: string; my: string }>>
> = {
  consonants: { en: 'Consonants', my: '\u1017\u103B\u100A\u103A\u1038' },
  vowels: { en: 'Vowels', my: '\u101E\u101B' },
  medials: {
    en: 'Medials',
    my: '\u1017\u103B\u100A\u103A\u1038\u1010\u103D\u1032',
  },
  endings: { en: 'Endings', my: '\u1021\u101E\u1010\u103A' },
  stacking: {
    en: 'Stacked letters',
    my: '\u1017\u103B\u100A\u103A\u1038\u1006\u1004\u103A\u1037',
  },
  numbers: { en: 'Numbers', my: '\u1002\u100F\u1014\u103A\u1038' },
};

interface Group {
  category: CategoryId;
  units: readonly string[];
  source: string;
}

const CHART = 'Standard 33-letter chart';
const CLASS_TITLES = 'Class lesson titles (Let\u2019s Learn Burmese)';
const OURS = 'Standard orthography; check against the Grade 2 book';

/** Splits a long list into lessons of at most `size` items, keeping the order. */
function chunk(units: readonly string[], size: number): string[][] {
  const parts = Math.ceil(units.length / size);
  const each = Math.ceil(units.length / parts);
  const out: string[][] = [];
  for (let i = 0; i < units.length; i += each)
    out.push(units.slice(i, i + each));
  return out;
}

const split = (text: string): string[] => text.split(' ');

const GROUPS: readonly Group[] = [
  // Consonants: one lesson per row of the chart, then a mixed review.
  ...[
    '\u1000 \u1001 \u1002 \u1003 \u1004',
    '\u1005 \u1006 \u1007 \u1008 \u100A',
    '\u100B \u100C \u100D \u100E \u100F',
    '\u1010 \u1011 \u1012 \u1013 \u1014',
    '\u1015 \u1016 \u1017 \u1018 \u1019',
    '\u101A \u101B \u101C \u101D \u101E',
    '\u101F \u1020 \u1021',
    '\u1000 \u1005 \u100B \u1010 \u1015 \u101A \u101F \u1002 \u1007 \u100D \u1012 \u1017',
  ].map((row): Group => ({
    category: 'consonants',
    units: split(row),
    source: CHART,
  })),
  // Vowels: the class lesson titles, typed mostly on the base letter အ (a sign cannot be typed alone), then single letters.
  ...[
    '\u1021 \u1021\u102C \u1021\u102C\u1038',
    '\u1021\u102D \u1021\u102E \u1021\u102E\u1038',
    '\u1021\u102F \u1021\u1030 \u1021\u1030\u1038 \u1025 \u1026 \u1026\u1038',
    '\u1021\u1031 \u1021\u1031\u1037 \u1021\u1031\u1038 \u1027 \u104D',
    '\u1021\u1032 \u1021\u1032\u1037 \u1021\u101A\u103A',
    '\u1021\u1031\u102C \u1021\u1031\u102C\u1037 \u1021\u1031\u102C\u103A \u101E\u103C \u102A',
    '\u1021\u1014\u103A \u1021\u1014\u103A\u1037 \u1021\u1014\u103A\u1038 \u1021\u1019\u103A \u1021\u1019\u103A\u1037 \u1021\u1019\u103A\u1038 \u1021\u1036 \u1021\u1036\u1037',
    '\u1021\u102D\u102F \u1021\u102D\u102F\u1037 \u1021\u102D\u102F\u1038 \u1021\u102D\u102F\u101A\u103A \u1021\u102D\u102F\u101A\u103A\u1037',
  ].map((row): Group => ({
    category: 'vowels',
    units: split(row),
    source: CLASS_TITLES,
  })),
  {
    category: 'vowels',
    units: split('\u1023 \u1024 \u1025 \u1026 \u1027 \u1029 \u102A \u104D'),
    source: 'Standard independent vowels',
  },
  // Medials: the class lesson titles, long rows split so that no lesson gets too long.
  ...[
    '\u1000\u103B \u1001\u103B \u1002\u103B \u1015\u103B \u1016\u103B \u1017\u103B \u1019\u103B \u101C\u103B',
    '\u1000\u103C \u1001\u103C \u1015\u103C \u1016\u103C \u1017\u103C \u1019\u103C \u1004\u103C',
    '\u1000\u103D \u1001\u103D \u1004\u103D \u1005\u103D \u1006\u103D \u1007\u103D \u1010\u103D \u1011\u103D \u1012\u103D \u1014\u103D \u1015\u103D \u1016\u103D \u1017\u103D \u1018\u103D \u1019\u103D \u101A\u103D \u101B\u103D \u101C\u103D \u101E\u103D',
    '\u1004\u103E \u100A\u103E \u1014\u103E \u1019\u103E \u101A\u103E \u101B\u103E \u101C\u103E \u101D\u103E',
    '\u1000\u103B\u103D \u1001\u103B\u103D \u1000\u103C\u103D \u1001\u103C\u103D \u1019\u103C\u103D',
    '\u1019\u103B\u103E \u101C\u103B\u103E \u1019\u103C\u103E \u1004\u103C\u103E',
    '\u1019\u103D\u103E \u1014\u103D\u103E \u101B\u103D\u103E \u101C\u103D\u103E \u100A\u103D\u103E \u1019\u103C\u103D\u103E',
  ].flatMap((row) =>
    chunk(split(row), 8).map((units): Group => ({
      category: 'medials',
      units,
      source: CLASS_TITLES,
    })),
  ),
  // Endings: syllables with a final consonant, on the base letter အ.
  ...[
    '\u1021\u1004\u103A \u1021\u1004\u103A\u1037 \u1021\u1004\u103A\u1038',
    '\u1021\u1031\u102C\u1004\u103A \u1021\u1031\u102C\u1004\u103A\u1037 \u1021\u1031\u102C\u1004\u103A\u1038',
    '\u1021\u102D\u102F\u1004\u103A \u1021\u102D\u102F\u1004\u103A\u1037 \u1021\u102D\u102F\u1004\u103A\u1038',
    '\u1021\u102D\u1014\u103A \u1021\u102D\u1014\u103A\u1037 \u1021\u102D\u1014\u103A\u1038 \u1021\u102D\u1019\u103A \u1021\u102D\u1019\u103A\u1037 \u1021\u102D\u1019\u103A\u1038',
    '\u1021\u102F\u1014\u103A \u1021\u102F\u1014\u103A\u1037 \u1021\u102F\u1014\u103A\u1038 \u1021\u102F\u1036 \u1021\u102F\u1036\u1037 \u1021\u102F\u1036\u1038',
    '\u1021\u103D\u1014\u103A \u1021\u103D\u1014\u103A\u1037 \u1021\u103D\u1014\u103A\u1038 \u1021\u103D\u1019\u103A \u1021\u103D\u1019\u103A\u1037 \u1021\u103D\u1019\u103A\u1038',
    '\u1021\u1000\u103A \u1021\u1005\u103A \u1021\u1010\u103A \u1021\u1015\u103A',
    '\u1021\u1031\u102C\u1000\u103A \u1021\u102D\u102F\u1000\u103A \u1021\u102D\u1010\u103A \u1021\u102D\u1015\u103A',
    '\u1021\u102F\u1010\u103A \u1021\u102F\u1015\u103A \u1021\u103D\u1010\u103A \u1021\u103D\u1015\u103A',
  ].map((row): Group => ({
    category: 'endings',
    units: split(row),
    source: OURS,
  })),
  // Stacked letters and kinzi in Pāḷi words the class meets.
  ...[
    '\u1017\u102F\u1012\u1039\u1013 \u1013\u1019\u1039\u1019 \u101E\u1004\u103A\u1039\u1003\u102C \u1012\u102F\u1000\u1039\u1001',
    '\u1021\u1014\u102D\u1005\u1039\u1005 \u1021\u1014\u1010\u1039\u1010 \u101E\u1005\u1039\u1005\u102C \u1019\u1031\u1010\u1039\u1010\u102C',
    '\u1015\u102F\u1002\u1039\u1002\u102D\u102F\u101C\u103A \u1015\u100F\u1039\u100D\u102D\u1010 \u101E\u1019\u1039\u1019\u102C \u1000\u1019\u1039\u1019',
  ].map((row): Group => ({
    category: 'stacking',
    units: split(row),
    source: OURS,
  })),
  // Numbers and time.
  {
    category: 'numbers',
    units: split(
      '\u1040 \u1041 \u1042 \u1043 \u1044 \u1045 \u1046 \u1047 \u1048 \u1049',
    ),
    source:
      'Reading Practice 4, lesson 10 (numbers); check against the booklet',
  },
  {
    category: 'numbers',
    units: split(
      '\u1010\u1005\u103A \u1014\u103E\u1005\u103A \u101E\u102F\u1036\u1038 \u101C\u1031\u1038 \u1004\u102B\u1038 \u1001\u103C\u1031\u102C\u1000\u103A \u1001\u102F\u1014\u1005\u103A \u101B\u103E\u1005\u103A \u1000\u102D\u102F\u1038 \u1006\u101A\u103A',
    ),
    source:
      'Reading Practice 4, lesson 10 (numbers); check against the booklet',
  },
  {
    category: 'numbers',
    units: split(
      '\u1015\u1011\u1019 \u1012\u102F\u1010\u102D\u101A \u1010\u1010\u102D\u101A \u1005\u1010\u102F\u1010\u1039\u1011 \u1015\u1009\u1039\u1005\u1019',
    ),
    source:
      'Reading Practice 4, lesson 10 (ordinals); check against the booklet',
  },
  {
    category: 'numbers',
    units: split(
      '\u1010\u1014\u1004\u103A\u1039\u101C\u102C \u1021\u1004\u103A\u1039\u1002\u102B \u1017\u102F\u1012\u1039\u1013\u101F\u1030\u1038 \u1000\u103C\u102C\u101E\u1015\u1010\u1031\u1038 \u101E\u1031\u102C\u1000\u103C\u102C \u1005\u1014\u1031 \u1010\u1014\u1004\u103A\u1039\u1002\u1014\u103D\u1031',
    ),
    source: 'Reading Practice 3, lesson 4 (days); check against the booklet',
  },
];

function titleFor(group: Group, n: number): Lesson['title'] {
  const label = CATEGORY_LABELS[group.category]!;
  const head = group.units.slice(0, 5).join(' ');
  const tail = group.units.length > 5 ? ' \u2026' : '';
  return {
    en: `${label.en} ${n}: ${head}${tail}`,
    my: `${label.my} ${myNumber(n)}: ${head}${tail}`,
  };
}

/** The longest lesson, in items: medial syllables are short, so they can take more. */
const maxUnits = (category: CategoryId): number =>
  category === 'medials' ? 8 : 6;

/** One round of three repeats is long enough for a lesson with several items; short ones repeat twice. */
function roundsFor(units: readonly string[]): number {
  return Array.from(buildTarget(units, 1)).length >= 40 ? 1 : 2;
}

function build(): Lesson[] {
  const counts = new Map<CategoryId, number>();
  return GROUPS.flatMap((group) =>
    chunk(group.units, maxUnits(group.category)).map((units) => {
      const n = (counts.get(group.category) ?? 0) + 1;
      counts.set(group.category, n);
      const part = { ...group, units };
      return {
        id: `${group.category}-${String(n).padStart(2, '0')}`,
        category: group.category,
        title: titleFor(part, n),
        units,
        rounds: roundsFor(units),
        source: group.source,
        verified: false,
      };
    }),
  );
}

export const LESSONS: readonly Lesson[] = build();
