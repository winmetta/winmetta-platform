// Where an index entry's page can be read (docs/pali-dictionary.md §2.4). Some sources, such as
// ပိဋကလမ်းညွှန် (a guide to the Piṭaka), give no definition, only the volume and page of a book. When that
// book is in the Dhamma Library, the page links straight to the PDF at that page.
import { fileUrl } from '../library-index';

// Library keys by dictionary source and volume code. Checked against the library manifest in books.test.ts.
// The printed page number equals the PDF page for volume 3 (checked on pages 374 and 380 of the scan).
const BOOKS: Record<string, Record<string, string>> = {
  'pitaka-lamnyun': {
    '01': '၁၂။ ပိဋကလမ်းညွှန်/ပိဋကလမ်းညွှန် ၁.pdf',
    '02': '၁၂။ ပိဋကလမ်းညွှန်/ပိဋကလမ်းညွှန် ၂.pdf',
    '03': '၁၂။ ပိဋကလမ်းညွှန်/ပိဋကလမ်းညွှန် ၃.pdf',
  },
};

export const bookKeys = (): string[] =>
  Object.values(BOOKS).flatMap((volumes) => Object.values(volumes));

/** The PDF address at `page`, or null when that volume is not in the library. */
export function bookLink(
  base: string,
  sourceId: string,
  volumeCode: string | undefined,
  page: number | undefined,
): string | null {
  const key = volumeCode ? BOOKS[sourceId]?.[volumeCode] : undefined;
  if (!key || !page || page < 1) return null;
  return `${fileUrl(base, key)}#page=${page}`;
}
