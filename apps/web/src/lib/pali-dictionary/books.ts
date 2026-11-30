// Where an entry's page can be read (docs/pali-dictionary.md §2.4). Some sources give no definition, only
// the volume and page of a book, and every entry of a book that is in the Dhamma Library can link to the PDF
// at its page.
import { fileUrl } from '../library-index';

interface Book {
  /** The library file. Checked against the library manifest in books.test.ts. */
  key: string;
  /** PDF page minus printed page: the scans have front matter before page 1. */
  offset: number;
  /** The PDF's page count, so a link never points past its end. */
  pages: number;
}

// Only volumes whose offset was read off the scan at two places (printed pages 200 and 500 found at the
// expected PDF pages, 2026-11-30) are listed. The rest are in the library but left out until checked: their
// offset shifts by about two pages inside the volume (4b, 18, 20), could not be read (3, 7, 8, 15, 16, 17,
// 21) or their PDF is missing (14b, 14c and 22 to 25). Guide volumes 1 and 2 were read on 2026-11-30 at
// about 30 and 20 places from the first to the last numbered page: one steady offset each (20 and 14).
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
  },
};

export const bookKeys = (): string[] =>
  Object.values(BOOKS).flatMap((volumes) =>
    Object.values(volumes).map((book) => book.key),
  );

/** The PDF address at the page, or null when that volume is not in the library or the page is past its end. */
export function bookLink(
  base: string,
  sourceId: string,
  volumeCode: string | undefined,
  page: number | undefined,
): string | null {
  const book = volumeCode ? BOOKS[sourceId]?.[volumeCode] : undefined;
  if (!book || !page || page < 1) return null;
  const pdfPage = page + book.offset;
  if (pdfPage > book.pages) return null;
  return `${fileUrl(base, book.key)}#page=${pdfPage}`;
}
