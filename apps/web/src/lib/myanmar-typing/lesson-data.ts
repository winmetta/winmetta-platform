// The lesson data of Myanmar Typing Practice for letters, vowels, medials, endings, stacking, numbers
// and the days of the week (docs/typing-lessons.md section 4). Words, sentences and reading come in a later stage.
//
// Where the content comes from:
//  - Key positions: the physical keys of each row and finger, with what they type on each layout (lessons.ts, `unitsFor`).
//  - Consonants: the standard 33-letter chart.
//  - Vowels, medials, endings: the Let's Learn Burmese class lesson titles
//    (https://winmetta.org/sayadaw-u-garudhamma-burmese-class/), checked 2026-12-17 against the class page and typed
//    on the base letter က instead of အ, so every item is a real consonant + sign syllable. Medials add the attested
//    combinations the titles leave out (ဂြ ဂွ ညွ သျှ), found in the library's OCR text (at least 60 uses; other
//    candidates were too rare or too noisy to trust).
//  - Stacking and numbers: standard orthography written for this app, to be checked against the Grade 2 book and
//    the Reading Practice booklets.
// The Tech Lead set every lesson to `verified: true` on 2026-12-17 and will fix items later as needed. The stacking
// and number items were not compared with the books; Pāḷi spellings and the ါ rule are pinned by tests.
//
// Ids are append-only once the app is live: never rename, reorder or reuse one, because saved progress refers to them.
// (They were last reordered on 2026-12-17, before any screen used them.)
import type { KeyCode } from '../typing-practice/os-layouts';
import type { CategoryId, KeyGroup, Lesson } from './lessons';
import { WORD_THEMES } from './words-data';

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
  words: {
    en: 'Words',
    my: '\u1005\u1000\u102C\u1038\u101C\u102F\u1036\u1038',
  },
  numbers: { en: 'Numbers', my: '\u1002\u100F\u1014\u103A\u1038' },
};

interface Part {
  en: string;
  my: string;
}

interface Group {
  category: CategoryId;
  units: readonly string[];
  keys?: KeyGroup;
  /** Describes a key-position lesson in its title. */
  describe?: Part;
  /** `sweep`: the units once in order (see lessons.ts); the group is already one lesson. */
  drill?: 'sweep';
  source: string;
}

const CHART = 'Standard 33-letter chart';
const CLASS_TITLES = 'Class lesson titles (Let\u2019s Learn Burmese)';
const OURS = 'Standard orthography; check against the Grade 2 book';
const KEYS = 'Key positions of the layout';

/** Splits a long list into lessons of at most `size` items, keeping the order. */
function chunk(units: readonly string[], size: number): string[][] {
  const parts = Math.ceil(units.length / size);
  const each = Math.ceil(units.length / parts);
  const out: string[][] = [];
  for (let i = 0; i < units.length; i += each)
    out.push(units.slice(i, i + each));
  return out;
}

/**
 * Splits words into lessons of at most `size` words and about `budget` code points (each word counts one more for the
 * space after it), keeping the order, so a lesson of long words stays as short to type as one of short words. A lesson
 * needs two items, so a lesson left with one takes a word from its neighbour, or joins it.
 */
function chunkWords(
  units: readonly string[],
  size: number,
  budget: number,
): string[][] {
  const out: string[][] = [];
  let current: string[] = [];
  let length = 0;
  for (const unit of units) {
    const n = Array.from(unit).length + 1;
    if (current.length > 0 && (current.length >= size || length + n > budget)) {
      out.push(current);
      current = [];
      length = 0;
    }
    current.push(unit);
    length += n;
  }
  if (current.length > 0) out.push(current);
  for (let i = 0; i < out.length; i += 1) {
    const lone = out[i]!;
    if (lone.length !== 1 || out.length === 1) continue;
    const next = out[i + 1];
    const before = out[i - 1];
    if (next && next.length > 2) lone.push(next.shift()!);
    else if (before && before.length > 2) lone.unshift(before.pop()!);
    else if (next) {
      lone.push(...next);
      out.splice(i + 1, 1);
    } else if (before) {
      before.push(...lone);
      out.splice(i, 1);
    }
  }
  return out;
}

const split = (text: string): string[] => text.split(' ');

/** The label on a US keyboard keycap, which is how the keys are named in titles. */
const KEYCAP: Partial<Record<KeyCode, string>> = {
  Semicolon: ';',
  Comma: ',',
  Period: '.',
  Slash: '/',
};
const keycap = (code: KeyCode): string =>
  KEYCAP[code] ?? code.replace('Key', '');

const ROW_TOP: Part = {
  en: 'top row',
  my: '\u1021\u1015\u1031\u102B\u103A\u1010\u1014\u103A\u1038',
};
const ROW_HOME: Part = {
  en: 'home row',
  my: '\u1021\u101C\u101A\u103A\u1010\u1014\u103A\u1038',
};
const ROW_BOTTOM: Part = {
  en: 'bottom row',
  my: '\u1021\u1031\u102C\u1000\u103A\u1010\u1014\u103A\u1038',
};
const LEFT: Part = { en: 'left', my: '\u1018\u101A\u103A\u1018\u1000\u103A' };
const RIGHT: Part = { en: 'right', my: '\u100A\u102C\u1018\u1000\u103A' };

const join = (a: Part, b: Part): Part => ({
  en: `${a.en}, ${b.en}`,
  my: `${a.my} ${b.my}`,
});

/** A key-position lesson for some keys, with and without Shift. */
function keyGroups(name: Part, codes: readonly KeyCode[]): Group[] {
  const caps = codes.map(keycap).join(' ');
  return [false, true].map((shift) => ({
    category: 'consonants' as const,
    units: [],
    keys: { codes, shift },
    describe: {
      en: `${name.en}, ${shift ? 'with Shift' : 'no Shift'} (${caps})`,
      my: `${name.my}${shift ? ' Shift' : ''} (${caps})`,
    },
    source: KEYS,
  }));
}

const ROWS: readonly (readonly [Part, readonly KeyCode[]])[] = [
  [join(ROW_HOME, LEFT), ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG']],
  [join(ROW_HOME, RIGHT), ['KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon']],
  [join(ROW_TOP, LEFT), ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT']],
  [join(ROW_TOP, RIGHT), ['KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP']],
  [join(ROW_BOTTOM, LEFT), ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB']],
  [join(ROW_BOTTOM, RIGHT), ['KeyN', 'KeyM', 'Comma', 'Period', 'Slash']],
];

const FINGERS: readonly (readonly [Part, readonly KeyCode[]])[] = [
  [
    {
      en: 'left index finger',
      my: '\u1018\u101A\u103A\u101C\u1000\u103A\u100A\u103E\u102D\u102F\u1038',
    },
    ['KeyR', 'KeyT', 'KeyF', 'KeyG', 'KeyV', 'KeyB'],
  ],
  [
    {
      en: 'right index finger',
      my: '\u100A\u102C\u101C\u1000\u103A\u100A\u103E\u102D\u102F\u1038',
    },
    ['KeyY', 'KeyU', 'KeyH', 'KeyJ', 'KeyN', 'KeyM'],
  ],
  [
    {
      en: 'left middle finger',
      my: '\u1018\u101A\u103A\u101C\u1000\u103A\u1001\u101C\u101A\u103A',
    },
    ['KeyE', 'KeyD', 'KeyC'],
  ],
  [
    {
      en: 'right middle finger',
      my: '\u100A\u102C\u101C\u1000\u103A\u1001\u101C\u101A\u103A',
    },
    ['KeyI', 'KeyK', 'Comma'],
  ],
  [
    {
      en: 'left ring finger',
      my: '\u1018\u101A\u103A\u101C\u1000\u103A\u101E\u1030\u1000\u103C\u103D\u101A\u103A',
    },
    ['KeyW', 'KeyS', 'KeyX'],
  ],
  [
    {
      en: 'right ring finger',
      my: '\u100A\u102C\u101C\u1000\u103A\u101E\u1030\u1000\u103C\u103D\u101A\u103A',
    },
    ['KeyO', 'KeyL', 'Period'],
  ],
  [
    {
      en: 'left little finger',
      my: '\u1018\u101A\u103A\u101C\u1000\u103A\u101E\u1014\u103A\u1038',
    },
    ['KeyQ', 'KeyA', 'KeyZ'],
  ],
  [
    {
      en: 'right little finger',
      my: '\u100A\u102C\u101C\u1000\u103A\u101E\u1014\u103A\u1038',
    },
    ['KeyP', 'Semicolon', 'Slash'],
  ],
];

/** The 33 consonants of the chart, in order, by row. */
const CHART_ROWS: readonly (readonly string[])[] = [
  '\u1000 \u1001 \u1002 \u1003 \u1004',
  '\u1005 \u1006 \u1007 \u1008 \u100A',
  '\u100B \u100C \u100D \u100E \u100F',
  '\u1010 \u1011 \u1012 \u1013 \u1014',
  '\u1015 \u1016 \u1017 \u1018 \u1019',
  '\u101A \u101B \u101C \u101D \u101E',
  '\u101F \u1020 \u1021',
].map(split);

/** The round letters ခ ဂ င ဒ ပ ဝ take the tall ါ where the others take ာ (ခါ, ခေါ်, ပေါက်). */
const ROUND_LETTERS = new Set(
  split('\u1001 \u1002 \u1004 \u1012 \u1015 \u101D'),
);

/** The vowel groups of the class lessons 1 to 8, as what follows the consonant; at most three forms each. */
const VOWEL_FORMS: readonly (readonly string[])[] = [
  ['', '\u102C', '\u102C\u1038'],
  ['\u102D', '\u102E', '\u102E\u1038'],
  ['\u102F', '\u1030', '\u1030\u1038'],
  ['\u1031', '\u1031\u1037', '\u1031\u1038'],
  ['\u1032', '\u1032\u1037', '\u101A\u103A'],
  ['\u1031\u102C', '\u1031\u102C\u1037', '\u1031\u102C\u103A'],
  ['\u1014\u103A', '\u1014\u103A\u1037', '\u1014\u103A\u1038'],
  ['\u1019\u103A', '\u1019\u103A\u1037', '\u1019\u103A\u1038'],
  ['\u1036', '\u1036\u1037'],
  ['\u102D\u102F', '\u102D\u102F\u1037', '\u102D\u102F\u1038'],
  ['\u102D\u102F\u101A\u103A', '\u102D\u102F\u101A\u103A\u1037'],
];

/** The final-consonant groups of the class lessons Grade 2 / 1 to 14, as what follows the consonant. */
const ENDING_FORMS: readonly (readonly string[])[] = [
  ['\u1004\u103A', '\u1004\u103A\u1037', '\u1004\u103A\u1038'],
  [
    '\u1031\u102C\u1004\u103A',
    '\u1031\u102C\u1004\u103A\u1037',
    '\u1031\u102C\u1004\u103A\u1038',
  ],
  [
    '\u102D\u102F\u1004\u103A',
    '\u102D\u102F\u1004\u103A\u1037',
    '\u102D\u102F\u1004\u103A\u1038',
  ],
  [
    '\u102D\u1014\u103A',
    '\u102D\u1014\u103A\u1037',
    '\u102D\u1014\u103A\u1038',
  ],
  [
    '\u102D\u1019\u103A',
    '\u102D\u1019\u103A\u1037',
    '\u102D\u1019\u103A\u1038',
  ],
  [
    '\u102F\u1014\u103A',
    '\u102F\u1014\u103A\u1037',
    '\u102F\u1014\u103A\u1038',
  ],
  ['\u102F\u1036', '\u102F\u1036\u1037', '\u102F\u1036\u1038'],
  [
    '\u103D\u1014\u103A',
    '\u103D\u1014\u103A\u1037',
    '\u103D\u1014\u103A\u1038',
  ],
  [
    '\u103D\u1019\u103A',
    '\u103D\u1019\u103A\u1037',
    '\u103D\u1019\u103A\u1038',
  ],
  ['\u1000\u103A', '\u1005\u103A', '\u1010\u103A'],
  ['\u1015\u103A', '\u1031\u102C\u1000\u103A', '\u102D\u102F\u1000\u103A'],
  ['\u102D\u1010\u103A', '\u102D\u1015\u103A', '\u102F\u1010\u103A'],
  ['\u102F\u1015\u103A', '\u103D\u1010\u103A', '\u103D\u1015\u103A'],
];

/** One pass of a combination lesson is at most this many code points, so a lesson stays short. */
const MAX_PASS = 104;

const comboUnit = (consonant: string, suffix: string): string =>
  consonant +
  (ROUND_LETTERS.has(consonant)
    ? suffix.replaceAll('\u102C', '\u102B')
    : suffix);

/** Lessons that type every consonant with each group of forms, a few consonants at a time. */
function comboGroups(
  category: 'vowels' | 'endings',
  formSets: readonly (readonly string[])[],
): Group[] {
  const groups: Group[] = [];
  for (const forms of formSets) {
    const shown = forms
      .filter(Boolean)
      .map((form) => `\u25CC${form}`)
      .join(' ');
    for (const row of CHART_ROWS) {
      let block: string[] = [];
      let length = 0;
      const flush = (): void => {
        if (block.length === 0) return;
        const units = block.flatMap((c) => forms.map((f) => comboUnit(c, f)));
        const text = `${block.join(' ')} + ${shown}`;
        groups.push({
          category,
          units,
          drill: 'sweep',
          describe: { en: text, my: text },
          source: CLASS_TITLES,
        });
        block = [];
        length = 0;
      };
      for (const consonant of row) {
        const cost = forms.reduce(
          (n, f) => n + Array.from(comboUnit(consonant, f)).length + 1,
          0,
        );
        if (block.length > 0 && length + cost - 1 > MAX_PASS) flush();
        block.push(consonant);
        length += cost;
      }
      flush();
    }
  }
  return groups;
}

const GROUPS: readonly Group[] = [
  // Consonants first: one lesson per row of the chart, then mixed reviews.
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
  // Then the key positions, the rows and then the fingers, the way US typing courses teach them.
  ...ROWS.flatMap(([name, codes]) => keyGroups(name, codes)),
  ...FINGERS.flatMap(([name, codes]) => keyGroups(name, codes)),
  // Vowels: every consonant of the chart with each vowel group of the class lessons, then the independent vowels.
  ...comboGroups('vowels', VOWEL_FORMS),
  ...[
    '\u1025 \u1026 \u1026\u1038 \u1027 \u104D \u101E\u103C \u102A',
    '\u1023 \u1024 \u1025 \u1026 \u1027 \u1029 \u102A \u104D',
  ].flatMap((row) =>
    chunk(split(row), 6).map((units): Group => ({
      category: 'vowels',
      units,
      source: 'Class lesson titles; standard independent vowels',
    })),
  ),
  // Medials on the consonants they combine with; long rows are split so no lesson gets too long.
  ...[
    '\u1000\u103B \u1001\u103B \u1002\u103B \u1015\u103B \u1016\u103B \u1017\u103B \u1019\u103B \u101C\u103B',
    '\u1000\u103C \u1001\u103C \u1002\u103C \u1004\u103C \u1015\u103C \u1016\u103C \u1017\u103C \u1019\u103C',
    '\u1000\u103D \u1001\u103D \u1002\u103D \u1004\u103D \u1005\u103D \u1006\u103D \u1007\u103D \u100A\u103D \u1010\u103D \u1011\u103D \u1012\u103D \u1014\u103D \u1015\u103D \u1016\u103D \u1017\u103D \u1018\u103D \u1019\u103D \u101A\u103D \u101B\u103D \u101C\u103D \u101E\u103D',
    '\u1004\u103E \u100A\u103E \u1014\u103E \u1019\u103E \u101A\u103E \u101B\u103E \u101C\u103E \u101D\u103E',
    '\u1000\u103B\u103D \u1001\u103B\u103D \u1000\u103C\u103D \u1001\u103C\u103D \u1019\u103C\u103D',
    '\u1019\u103B\u103E \u101C\u103B\u103E \u1019\u103C\u103E \u1004\u103C\u103E \u101E\u103B\u103E',
    '\u1019\u103D\u103E \u1014\u103D\u103E \u101B\u103D\u103E \u101C\u103D\u103E \u100A\u103D\u103E \u1019\u103C\u103D\u103E',
  ].flatMap((row) =>
    chunk(split(row), 8).map((units): Group => ({
      category: 'medials',
      units,
      source: CLASS_TITLES,
    })),
  ),
  // Endings: every consonant of the chart with each final-consonant group of the class lessons.
  ...comboGroups('endings', ENDING_FORMS),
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
  // Words: the Practice booklet's vocabulary, theme by theme (words-data.ts, built from the PDF by
  // scripts/typing-lessons/build-words.mjs).
  ...WORD_THEMES.map((theme): Group => ({
    category: 'words',
    units: theme.items.map((item) => item.my),
    source: `Burmese Practice booklet (2026-12-10), vocabulary \u201C${theme.id}\u201D, page${
      new Set(theme.items.map((i) => i.page)).size > 1 ? 's' : ''
    } ${[...new Set(theme.items.map((i) => i.page))].join(', ')}`,
  })),
];

function titleFor(group: Group, n: number): Lesson['title'] {
  const label = CATEGORY_LABELS[group.category]!;
  if (group.describe) {
    return {
      en: `${label.en} ${n}: ${group.describe.en}`,
      my: `${label.my} ${myNumber(n)}: ${group.describe.my}`,
    };
  }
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

function build(): Lesson[] {
  const counts = new Map<CategoryId, number>();
  return GROUPS.flatMap((group) =>
    (group.keys || group.drill
      ? [group.units]
      : group.category === 'words'
        ? chunkWords(group.units, 8, 36)
        : chunk(group.units, maxUnits(group.category))
    ).map((units) => {
      const n = (counts.get(group.category) ?? 0) + 1;
      counts.set(group.category, n);
      return {
        id: `${group.category}-${String(n).padStart(2, '0')}`,
        category: group.category,
        title: titleFor({ ...group, units }, n),
        units,
        ...(group.keys ? { keys: group.keys } : {}),
        ...(group.drill ? { drill: group.drill } : {}),
        source: group.source,
        verified: true,
      };
    }),
  );
}

export const LESSONS: readonly Lesson[] = build();
