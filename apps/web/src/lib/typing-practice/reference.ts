// The Chart view's sections (docs/typing-practice.md §3a): how MLR works from a consonant to a whole word.
// Everything the codec produces comes from the spec tables or from `decode`, so a cell can never show a
// letter the codec would not give; the few curated lists (stacking, letters on their own, words, extras)
// are checked against the spec's test vectors in `reference.test.ts`.
import { decode, encode, spec } from '@winmetta/mlr';
import { chartRows } from './chart';
import { face } from './layout';

export const sectionIds = [
  'consonants',
  'vowels',
  'tones',
  'medials',
  'stacking',
  'letters',
  'words',
  'extras',
  'build',
] as const;
export type SectionId = (typeof sectionIds)[number];

export interface RefCell {
  /** The MLR to type. */
  mlr: string;
  /** What the codec gives for it. */
  glyph: string;
}

export interface RefGroup {
  /** Fixed id, also the message key suffix. */
  id: string;
  cells: readonly RefCell[];
  /** Long items (words) need wider cells. */
  wide?: boolean;
}

/** The codec's own spelling of a glyph, so the chart never shows a spelling the spec writes differently (`kin` is `king`). */
const canonical = (glyph: string, fallback: string): string => {
  try {
    return encode(glyph);
  } catch {
    return fallback;
  }
};

const cell = (mlr: string): RefCell | null => {
  try {
    const glyph = decode(mlr);
    return { mlr: canonical(glyph, mlr), glyph };
  } catch {
    return null;
  }
};

const cells = (list: readonly string[]): RefCell[] =>
  list.flatMap((mlr) => {
    const c = cell(mlr);
    return c ? [c] : [];
  });

const { openAndNasal, stopped } = spec.rhymes;
const CARRIER = 'k';

/** The key of a rhyme family in one tone: `a` has its own spellings, the rest take `.` or `:`. */
export function rhymeKey(
  family: string,
  tone: 'creaky' | 'plain' | 'high',
): string | null {
  const def = openAndNasal[family];
  if (!def) return null;
  const toneName = tone === 'plain' ? 'low' : tone;
  if (def[toneName].length === 0) return null;
  if (def.keys) return def.keys[toneName];
  return family + (tone === 'creaky' ? '.' : tone === 'high' ? ':' : '');
}

const families = Object.entries(openAndNasal);
const plainOf = (family: string) => `${CARRIER}${rhymeKey(family, 'plain')}`;

const OPEN = ['a', 'i', 'u', 'e', 'ae', 'aw', 'o', 'oy'];
const NASAL = ['an', 'in', 'aung', 'aing', 'ein', 'on', 'wun'];

function vowelGroups(): RefGroup[] {
  const variants = families.filter(([, d]) => d.explicitOnly).map(([f]) => f);
  return [
    { id: 'open', cells: cells(OPEN.map(plainOf)) },
    { id: 'nasal', cells: cells(NASAL.map(plainOf)) },
    {
      id: 'stopped',
      cells: cells(
        Object.entries(stopped)
          .filter(([, d]) => !d.explicitOnly)
          .map(([key]) => `${CARRIER}${key}`),
      ),
    },
    {
      id: 'variants',
      cells: cells([
        ...variants.map(plainOf),
        ...Object.entries(stopped)
          .filter(([, d]) => d.explicitOnly)
          .map(([key]) => `${CARRIER}${key}`),
      ]),
    },
  ].filter((g) => g.cells.length > 0);
}

export interface ToneRow {
  family: string;
  creaky: RefCell | null;
  plain: RefCell | null;
  high: RefCell | null;
}

/** One row per rhyme family: the same syllable in the three tones (`k` + the rhyme, then `.` or `:`). */
export function toneRows(): ToneRow[] {
  const pick = (family: string, tone: 'creaky' | 'plain' | 'high') => {
    const key = rhymeKey(family, tone);
    return key === null ? null : cell(`${CARRIER}${key}`);
  };
  return [...OPEN.slice(0, 7), ...NASAL]
    .filter((family) => openAndNasal[family] !== undefined)
    .map((family) => ({
      family: endingKey(family),
      creaky: pick(family, 'creaky'),
      plain: pick(family, 'plain'),
      high: pick(family, 'high'),
    }));
}

function medialGroups(): RefGroup[] {
  const after = Object.keys(spec.medials.postConsonant).map(
    (m) => `${CARRIER}${m}a`,
  );
  // hY and hW are IME-only spellings: their capital letter is not a key of the layout.
  const onsets = Object.keys(spec.medials.preConsonantOnsets)
    .filter((key) => [...key].every((ch) => face(ch) !== null))
    .map((key) => `${key}a`);
  return [
    { id: 'after', cells: cells(after) },
    { id: 'onsets', cells: cells(onsets) },
  ];
}

const STACKS = [
  'dhamxma',
  'thasxsaa',
  'manxtale:',
  'mangxgalaapaa',
  'bhudxdha',
  'paTxHtaanf:',
  'I.nxdre',
];
const MARKS = ['NyaaNf', 'kayf.', 'U.puthf', 'kaM', 'kan', 'kam'];
const INDEPENDENT = ['I.', 'I', 'U.', 'U', 'U:', 'E', 'Aw', 'Aw:', 'S'];
const SPECIAL = ['E.', 'ywe.', 'hnai.'];
const WORDS_DHAMMA = [
  'buraa:',
  'taraa:',
  'thaMghaa',
  'thiila',
  'thamaadhi',
  'panyaa',
  'metxtaa',
  'karuNaa',
  'muditaa',
  'anisxsa',
  'dukxkha',
  'anatxta',
  'nibhxbhaanf',
  'kutholf',
  'thati',
  'thamahta',
  'wipaSnaa',
  'baawanaa',
  'daana',
  'rahan:',
  'hsaraataw',
  'hsaraatawburaa:',
  'mratswaaburaa:',
  'thabaw:taraa:',
  'buraa:shikho:',
  'abidhamxmaa',
  'thutxtan',
  'piTakat',
  'paaLi',
  'kamxmaTxHtaanf:',
  'winanyf:',
  'thatipaTxHtaanf',
  'Eraawatii',
];
const WORDS_EVERYDAY = [
  'shwe',
  'pyaw',
  're',
  'saa',
  'ame',
  'aphe',
  'hsaraa',
  'zwun',
  'htaming:',
  'kyaung:',
  'kyaung:thaa:',
  'mranmaa',
  'taungpaw',
  'thiiting:kywat',
];
const WORDS_PHRASES = [
  'mangxgalaapaa',
  'nekaung:laa:',
  'kye:zuu:pruprii:',
  'khingbhyaa:',
  'kywantaw',
  'chyitkhing',
  'thuungaechying:',
  'thaadhu',
];
export const WORDS = [...WORDS_DHAMMA, ...WORDS_EVERYDAY, ...WORDS_PHRASES];
const DIGITS = [...'0123456789'];
const SPACING = ['ka-a', 'kaa', 'kan-aung', 'kanaung', 'kaa|kaa,'];

/** The curated lists, so the tests can check each one against the spec's vectors. */
export const curated = {
  stacking: [...STACKS, ...MARKS],
  letters: [...INDEPENDENT, ...SPECIAL],
  words: WORDS,
  extras: SPACING,
} as const;

export function sectionGroups(id: SectionId): RefGroup[] {
  switch (id) {
    case 'consonants':
      return chartRows().map((r) => ({ id: r.id, cells: r.cells }));
    case 'vowels':
      return vowelGroups();
    case 'medials':
      return medialGroups();
    case 'stacking':
      return [
        { id: 'stacks', cells: cells(STACKS), wide: true },
        { id: 'marks', cells: cells(MARKS) },
      ];
    case 'letters':
      return [
        { id: 'independent', cells: cells(INDEPENDENT) },
        { id: 'special', cells: cells(SPECIAL) },
      ];
    case 'words':
      return [
        { id: 'words-dhamma', cells: cells(WORDS_DHAMMA), wide: true },
        { id: 'words-everyday', cells: cells(WORDS_EVERYDAY), wide: true },
        { id: 'words-phrases', cells: cells(WORDS_PHRASES), wide: true },
      ];
    case 'extras':
      return [
        { id: 'digits', cells: cells(DIGITS) },
        { id: 'spacing', cells: cells(SPACING) },
      ];
    default:
      return [];
  }
}

// ---- Build a syllable ----

export const MEDIAL_KEYS = Object.keys(spec.medials.postConsonant);

export interface ConsonantOption {
  key: string;
  glyph: string;
}

/** The 33 consonants in Unicode order, for the builder's first choice. */
export const consonantOptions = (): ConsonantOption[] =>
  Object.entries(spec.consonants.explicit)
    .map(([key, glyph]) => ({ key, glyph }))
    .sort(
      (a, b) => (a.glyph.codePointAt(0) ?? 0) - (b.glyph.codePointAt(0) ?? 0),
    );

export interface Family {
  id: string;
  /** The key as the codec writes it after a consonant (`ing` for the family `in`). */
  label: string;
  /** The ending as the codec writes it after a consonant, such as `ောင်`. */
  ending: string;
  tones: readonly ('creaky' | 'plain' | 'high')[];
}

/** Every rhyme the spelling has one key for, with the tones it can take. */
export function buildFamilies(): Family[] {
  const open = families
    .filter(([, d]) => !d.explicitOnly)
    .map(([id, d]) => {
      const tones = (['creaky', 'plain', 'high'] as const).filter(
        (t) => d[t === 'plain' ? 'low' : t].length > 0,
      );
      return {
        id,
        label: endingKey(id),
        ending: endingOf(`${CARRIER}${rhymeKey(id, 'plain')}`),
        tones,
      };
    });
  const closed = Object.entries(stopped)
    .filter(([, d]) => !d.explicitOnly)
    .map(([id]) => ({
      id,
      label: endingKey(id),
      ending: endingOf(`${CARRIER}${id}`),
      tones: ['plain'] as const,
    }));
  return [...open, ...closed];
}

/** A family's plain key after the carrier consonant, in the codec's spelling. */
function endingKey(family: string): string {
  const key =
    stopped[family] !== undefined ? family : rhymeKey(family, 'plain');
  const mlr = cell(`${CARRIER}${key}`)?.mlr ?? '';
  return mlr.startsWith(CARRIER) ? mlr.slice(CARRIER.length) : (key ?? family);
}

function endingOf(mlr: string): string {
  const glyph = cell(mlr)?.glyph ?? '';
  return glyph.slice(1);
}

export interface BuildChoice {
  consonant: string;
  medial: string;
  family: string;
  tone: 'creaky' | 'plain' | 'high';
}

export interface Built {
  /** The three parts of the MLR, in order. */
  parts: { consonant: string; medial: string; rhyme: string };
  mlr: string;
  glyph: string;
}

/** The syllable for a choice, or null when the codec does not accept the combination. */
export function build(choice: BuildChoice): Built | null {
  const key =
    stopped[choice.family] !== undefined
      ? choice.family
      : rhymeKey(choice.family, choice.tone);
  if (key === null) return null;
  const parts = {
    consonant: choice.consonant,
    medial: choice.medial,
    rhyme: key,
  };
  const mlr = parts.consonant + parts.medial + parts.rhyme;
  try {
    const glyph = decode(mlr);
    const spelled = canonical(glyph, mlr);
    const prefix = parts.consonant + parts.medial;
    return {
      parts: spelled.startsWith(prefix)
        ? { ...parts, rhyme: spelled.slice(prefix.length) }
        : parts,
      mlr: spelled,
      glyph,
    };
  } catch {
    return null;
  }
}
