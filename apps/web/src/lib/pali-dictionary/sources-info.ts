// The dictionaries the Pāḷi Dictionary can answer from, in the order the page shows them, with what the
// "About all available sources" list prints for each. Titles, authors and scope follow the dataset
// (winmetta/pali-myanmar-dictionaries README, "Planned Datasets"); the shard files' `sources.json` has no
// scope or romanised author, so this list is kept here. A source the dataset adds later and this list does not
// know is shown in answers (after the listed ones, before the Tipiṭaka Abhidhāna) but not in the list.

export interface SourceInfo {
  sourceId: string;
  /** The Burmese title. */
  title: string;
  /** The author or compiler, in Burmese, with a romanised name where the dataset gives one. */
  author: string;
  /** How much the source holds, in English. Empty for a source this list does not know. */
  scope: string;
}

/** Display order of the dictionaries: the order requested for answers and for the sources list. */
export const SOURCES: readonly SourceInfo[] = [
  {
    sourceId: 'u-hoke-sein-mep',
    title: 'ဦးဟုတ်စိန် အများသုံး မြန်မာ-အင်္ဂလိပ်-ပါဠိ အဘိဓာန်',
    author: 'ဦးဟုတ်စိန် (U Hoke Sein)',
    scope:
      '71,427 Burmese headwords mapped to English and Pāḷi, with page numbers',
  },
  {
    sourceId: 'u-hoke-sein',
    title: 'ဦးဟုတ်စိန် ပဒတ္ထမဉ္ဇူသာ ပါဠိ-မြန်မာ အဘိဓာန်',
    author: 'ဦးဟုတ်စိန် (U Hoke Sein, 1954–1959)',
    scope: '4-part lexicon, ~58,144 headwords (60,782 entries)',
  },
  {
    sourceId: 'pali-abhidhana-chok',
    title: 'ပါဠိအဘိဓာန်ချုပ်',
    author: 'လယ်တီပဏ္ဍိတ ဦးမောင်ကြီး (Ledi Paṇḍita U Maung Gyi, 1914)',
    scope: '~13,745 concise Pāḷi–Burmese entries',
  },
  {
    sourceId: 'dhatuattha-pankone',
    title: 'ဓာတွတ္ထပန်းကုံး',
    author: 'အရှင်ကုမာရ (Ashin Kumāra)',
    scope: '~9,553 headwords (11,086 root/derivation entries)',
  },
  {
    sourceId: 'visuddharama-abhidhana',
    title: 'ဝိသုဒ္ဓါရုံ ပိဋကအဘိဓာန်',
    author: 'မဟာဝိသုဒ္ဓါရုံဂဏဝါစကအဖွဲ့',
    scope: '~6,778 Pāḷi–Burmese entries (partial coverage)',
  },
  {
    sourceId: 'pali-dhatu-abhidhana',
    title: 'ပါဠိဓာတ်အဘိဓာန်',
    author: 'ပါဠိပါမောက္ခ ဆရာဉာဏ် (Prof. Sayā Ñāṇ)',
    scope: '~1,882 Pāḷi dhātu roots (1,894 entries)',
  },
  {
    sourceId: 'pitaka-lamnyun',
    title: 'ပိဋကလမ်းညွှန် (အတွဲ ၁–၃)',
    author: 'ဆရာတော် ဦးသီဟဗလ (Sayadaw U Sīhabala)',
    scope:
      '3 volumes, 18,398 Tipiṭaka topic/phrase index entries, with volume and page',
  },
  {
    sourceId: 'pitaka-thayokson',
    title: 'ပိဋကတ်သုံးပုံ သရုပ်စုံအဘိဓာန်',
    author: 'စိန်ရတနာဆရာတော် ဘဒ္ဒန္တသာသနဝရ နှင့် ဓမ္မဗိမာန်အဖွဲ့',
    scope: '6,984 canonical enumerative entries with citations',
  },
  {
    sourceId: 'sutethana-thayokpya',
    title: 'သုတေသနသရုပ်ပြအဘိဓာန်',
    author: 'ဖျာပုံတိုက်သစ်ဆရာတော် အရှင်ဩဘာသာဘိဝံသ',
    scope: '2,269 numbered/topical Buddhist reference entries',
  },
  {
    sourceId: 'pitaka-vatthu-lamnyun',
    title: 'ပိဋကဝတ္ထုလမ်းညွှန်',
    author: 'Ven. Indobhāsa (Pitaka Guide digitization)',
    scope: '3,005 Jātaka and canonical narrative summaries',
  },
  {
    sourceId: 'tipitaka-abhidhana',
    title: 'တိပိဋက ပါဠိ-မြန်မာ အဘိဓာန်',
    author: 'သာသနာရေးဝန်ကြီးဌာန / မစိုးရိမ်စသည့် အဖွဲ့ ၅ ဖွဲ့ (1964–2023)',
    scope:
      '25 volumes (29 books), ~221,764 headwords with volume and page numbers',
  },
];

const ORDER = SOURCES.map((source) => source.sourceId);
/** A source not in the list: after the listed ones, but before the last one. */
const UNLISTED = ORDER.length - 1;

/** Position of a source in the display order. Unknown ids sit just before the last listed source. */
export function displayPosition(sourceId: string): number {
  const index = ORDER.indexOf(sourceId);
  return index === -1 ? UNLISTED - 0.5 : index;
}

/**
 * Compares two source ids for display: the order above first, then the dataset's own rank for ids
 * the list does not know (so a new dataset source keeps the dataset's order among its peers).
 */
export function compareSources(
  a: string,
  b: string,
  datasetRank: (sourceId: string) => number,
): number {
  return (
    displayPosition(a) - displayPosition(b) || datasetRank(a) - datasetRank(b)
  );
}

/**
 * The list to show: every known source, then any source in the current answer the list does not know (before the last one), so
 * its licence and attribution still have a place on the page.
 */
export function sourcesToShow(
  answered: readonly { sourceId: string; title: string; author?: string }[],
): SourceInfo[] {
  const known = new Set(ORDER);
  const unknown = answered
    .filter((source) => !known.has(source.sourceId))
    .map((source) => ({
      sourceId: source.sourceId,
      title: source.title,
      author: source.author ?? '',
      scope: '',
    }));
  // Before the last listed source, as in answers.
  return [...SOURCES.slice(0, -1), ...unknown, ...SOURCES.slice(-1)];
}
