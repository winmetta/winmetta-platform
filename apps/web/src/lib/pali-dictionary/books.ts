// Where an entry's page can be read (docs/pali-dictionary.md §2.4). Some sources give no definition, only
// the volume and page of a book, and every entry of a book that is in the Dhamma Library can link to the PDF
// at its page.
import { fileUrl } from '../library-index';

interface Book {
  /** The library file. Checked against the library manifest in books.test.ts. */
  key: string;
  /** PDF page minus printed page: the scans have front matter before page 1. */
  offset?: number;
  /**
   * For a volume whose offset changes inside it: [first printed page, last printed page, offset]. A printed
   * page between two spans is not linked, because the change happened somewhere there.
   */
  spans?: [number, number, number][];
  /** The PDF's page count, so a link never points past its end. */
  pages: number;
}

// Offsets were read off the scans on 2026-11-30: the page number printed in the header was read (by OCR, then
// checked by eye where printed pages 100, 200, 500 and so on fall) on about every second PDF page. A volume with
// one steady offset has `offset`. In some volumes the offset changes by two pages once or a few times (the scan
// has pages the numbering skips): `spans` lists the stretches, and the few printed pages around each change
// have no link until they are pinned down. Volumes 14b, 14c and 22 to 25 have no PDF in the library. Volume 21's
// PDF has fewer pages than the dictionary's last page for it, so its last pages have no link.
const BOOKS: Record<string, Record<string, Book>> = {
  'pitaka-lamnyun': {
    '01': {
      key: '၁၂။ ပိဋကလမ်းညွှန်/ပိဋကလမ်းညွှန် ၁.pdf',
      offset: 20,
      pages: 779,
    },
    '02': {
      key: '၁၂။ ပိဋကလမ်းညွှန်/ပိဋကလမ်းညွှန် ၂.pdf',
      offset: 14,
      pages: 738,
    },
    '03': {
      key: '၁၂။ ပိဋကလမ်းညွှန်/ပိဋကလမ်းညွှန် ၃.pdf',
      offset: 0,
      pages: 703,
    },
  },
  'tipitaka-abhidhana': {
    '01': {
      key: '၈။ ပါဠိမြန်မာ အဘိဓာန်/၀၁။ တိပိဋကပါဠိမြန်မာအဘိဓာန် ၁ (အ).pdf',
      offset: 120,
      pages: 914,
    },
    '02': {
      key: '၈။ ပါဠိမြန်မာ အဘိဓာန်/၀၂။ တိပိဋကပါဠိမြန်မာအဘိဓာန် ၂ (အနု).pdf',
      offset: 18,
      pages: 898,
    },
    '4a': {
      key: '၈။ ပါဠိမြန်မာ အဘိဓာန်/၀၄။ တိပိဋကပါဠိမြန်မာအဘိဓာန် ၄ (၁) (အာ).pdf',
      offset: 42,
      pages: 863,
    },
    '4c': {
      key: '၈။ ပါဠိမြန်မာ အဘိဓာန်/၀၆။ တိပိဋကပါဠိမြန်မာအဘိဓာန် ၄ (၃) (ဦ).pdf',
      offset: 27,
      pages: 736,
    },
    '05': {
      key: '၈။ ပါဠိမြန်မာ အဘိဓာန်/၀၇။ တိပိဋကပါဠိမြန်မာအဘိဓာန် ၅ (က).pdf',
      offset: 54,
      pages: 883,
    },
    '06': {
      key: '၈။ ပါဠိမြန်မာ အဘိဓာန်/၀၈။ တိပိဋကပါဠိမြန်မာအဘိဓာန် ၆ (ကိလေသ).pdf',
      offset: 22,
      pages: 1039,
    },
    '09': {
      key: '၈။ ပါဠိမြန်မာ အဘိဓာန်/၁၁။ တိပိဋကပါဠိမြန်မာအဘိဓာန် ၉ (တ).pdf',
      offset: 52,
      pages: 893,
    },
    '10': {
      key: '၈။ ပါဠိမြန်မာ အဘိဓာန်/၁၂။ တိပိဋကပါဠိမြန်မာအဘိဓာန် ၁၀ (ဒ).pdf',
      offset: 48,
      pages: 981,
    },
    '11': {
      key: '၈။ ပါဠိမြန်မာ အဘိဓာန်/၁၃။ တိပိဋကပါဠိမြန်မာအဘိဓာန် ၁၁ (ဓ).pdf',
      offset: 80,
      pages: 769,
    },
    '12': {
      key: '၈။ ပါဠိမြန်မာ အဘိဓာန်/၁၄။ တိပိဋကပါဠိမြန်မာအဘိဓာန် ၁၂ (နိက္ခိတ္တ ).pdf',
      offset: 37,
      pages: 1123,
    },
    '13': {
      key: '၈။ ပါဠိမြန်မာ အဘိဓာန်/၁၅။ တိပိဋကပါဠိမြန်မာအဘိဓာန် ၁၃ (ပ).pdf',
      offset: 30,
      pages: 896,
    },
    '14': {
      key: '၈။ ပါဠိမြန်မာ အဘိဓာန်/၁၆။ တိပိဋကပါဠိမြန်မာအဘိဓာန် ၁၄ (၁) (ပဋိဘံသု ).pdf',
      offset: 21,
      pages: 820,
    },
    '19': {
      key: '၈။ ပါဠိမြန်မာ အဘိဓာန်/၂၁။ တိပိဋကပါဠိမြန်မာအဘိဓာန် ၁၉ (ဝါ).pdf',
      offset: 17,
      pages: 976,
    },
    '03': {
      key: '၈။ ပါဠိမြန်မာ အဘိဓာန်/၀၃။ တိပိဋကပါဠိမြန်မာအဘိဓာန် ၃ (အဗျဂ္ဂ).pdf',
      pages: 1177,
      spans: [[7, 1167, 8]],
    },
    '4b': {
      key: '၈။ ပါဠိမြန်မာ အဘိဓာန်/၀၅။ တိပိဋကပါဠိမြန်မာအဘိဓာန် ၄ (၂) (ဥဒ).pdf',
      pages: 679,
      spans: [
        [3, 369, 16],
        [381, 663, 14],
      ],
    },
    '07': {
      key: '၈။ ပါဠိမြန်မာ အဘိဓာန်/၀၉။ တိပိဋကပါဠိမြန်မာအဘိဓာန် ၇ (စ).pdf',
      pages: 863,
      spans: [
        [5, 551, 60],
        [555, 779, 62],
      ],
    },
    '08': {
      key: '၈။ ပါဠိမြန်မာ အဘိဓာန်/၁၀။ တိပိဋကပါဠိမြန်မာအဘိဓာန် ၈ (ဆိဒ္ဒ ).pdf',
      pages: 850,
      spans: [
        [5, 206, 40],
        [208, 775, 42],
      ],
    },
    '15': {
      key: '၈။ ပါဠိမြန်မာ အဘိဓာန်/၁၇။ တိပိဋကပါဠိမြန်မာအဘိဓာန် ၁၅ (ဖ).pdf',
      pages: 853,
      spans: [[5, 817, 28]],
    },
    '16': {
      key: '၈။ ပါဠိမြန်မာ အဘိဓာန်/၁၈။ တိပိဋကပါဠိမြန်မာအဘိဓာန် ၁၆ (မ).pdf',
      pages: 890,
      spans: [[5, 855, 26]],
    },
    '17': {
      key: '၈။ ပါဠိမြန်မာ အဘိဓာန်/၁၉။ တိပိဋကပါဠိမြန်မာအဘိဓာန် ၁၇ (ယ).pdf',
      pages: 873,
      spans: [
        [5, 55, 22],
        [61, 105, 20],
        [115, 329, 18],
        [341, 807, 16],
      ],
    },
    '18': {
      key: '၈။ ပါဠိမြန်မာ အဘိဓာန်/၂၀။ တိပိဋကပါဠိမြန်မာအဘိဓာန် ၁၈ (လ).pdf',
      pages: 888,
      spans: [
        [9, 219, 18],
        [225, 867, 16],
      ],
    },
    '20': {
      key: '၈။ ပါဠိမြန်မာ အဘိဓာန်/၂၂။ တိပိဋကပါဠိမြန်မာအဘိဓာန် ၂၀ (ဝိ).pdf',
      pages: 943,
      spans: [
        [3, 307, 30],
        [311, 913, 28],
      ],
    },
    '21': {
      key: '၈။ ပါဠိမြန်မာ အဘိဓာန်/၂၃။ တိပိဋကပါဠိမြန်မာအဘိဓာန် ၂၁ (သံသ).pdf',
      pages: 923,
      spans: [
        [7, 41, 28],
        [47, 285, 26],
        [289, 895, 24],
      ],
    },
  },
};

// Single-file editions in the library. These entries do not have verified PDF page offsets.
const SOURCE_BOOKS: Record<string, string> = {
  'sutethana-thayokpya':
    '၈။ ပါဠိမြန်မာ အဘိဓာန်/၃၀။ သုတေသနသရုပ်ပြအဘိဓာန် (အရှင်သြဘာသာဘိဝံသ).pdf',
  'pitaka-thayokson': '၈။ ပါဠိမြန်မာ အဘိဓာန်/၂၉။ ပိဋကတ်သုံးပုံသရုပ်စုံအဘိဓာန် (ဓမ္မဗိမာန်အဖွဲ့).pdf',
  'u-hoke-sein': '၈။ ပါဠိမြန်မာ အဘိဓာန်/၂၇။ ပါဠိမြန်မာအဘိဓာန် (ဦးဟုတ်စိန်).pdf',
};

export const bookKeys = (): string[] => [
  ...Object.values(SOURCE_BOOKS),
  ...Object.values(BOOKS).flatMap((volumes) =>
    Object.values(volumes).map((book) => book.key),
  ),
];

/** The whole book when a single-file edition is available. */
export function sourceBookLink(base: string, sourceId: string): string | null {
  const key = SOURCE_BOOKS[sourceId];
  return key ? fileUrl(base, key) : null;
}

/** The PDF address at the page, or null when that volume is not in the library or the page is past its end. */
export function bookLink(
  base: string,
  sourceId: string,
  volumeCode: string | undefined,
  page: number | undefined,
): string | null {
  const book = volumeCode ? BOOKS[sourceId]?.[volumeCode] : undefined;
  if (!book || !page || page < 1) return null;
  const offset =
    book.spans?.find(([from, to]) => page >= from && page <= to)?.[2] ??
    (book.spans ? undefined : book.offset);
  if (offset === undefined) return null;
  const pdfPage = page + offset;
  if (pdfPage > book.pages) return null;
  return `${fileUrl(base, book.key)}#page=${pdfPage}`;
}

/** The volumes of a multi-volume book that are in the library, in volume order, each opening at the first page. */
export function sourceVolumeLinks(
  base: string,
  sourceId: string,
): { volumeCode: string; url: string }[] {
  // Object keys like '10' come before '01', so sort by number, then by letter (4a, 4b, 4c, 05).
  return Object.entries(BOOKS[sourceId] ?? {})
    .map(([volumeCode, book]) => ({
      volumeCode,
      url: fileUrl(base, book.key),
    }))
    .sort(
      (a, b) =>
        parseInt(a.volumeCode, 10) - parseInt(b.volumeCode, 10) ||
        a.volumeCode.localeCompare(b.volumeCode),
    );
}
