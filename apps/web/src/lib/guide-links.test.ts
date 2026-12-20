import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { libraryCdnBase } from './site';

// The guides link straight to library PDFs; a file renamed or removed in S3 (and so in the
// manifest) must not leave a dead link behind.
const manifest = JSON.parse(
  readFileSync(new URL('../library/manifest.json', import.meta.url), 'utf8'),
) as { key: string }[];
const keys = new Set(manifest.map((entry) => entry.key));

describe('library links in guides', () => {
  for (const locale of ['en', 'my']) {
    it(`${locale}: every library PDF link is a file in the manifest`, () => {
      const markdown = readFileSync(
        new URL(
          `../content/guides/${locale}/pali-grammar-guide.md`,
          import.meta.url,
        ),
        'utf8',
      );
      const base = 'https://dhamma-library.b-cdn.net/';
      const links = [
        ...markdown.matchAll(/\]\((https:\/\/dhamma-library[^)]+)\)/g),
      ];
      expect(links.length).toBe(14);
      expect(libraryCdnBase).toBe(base.slice(0, -1));
      for (const [, url = ''] of links) {
        const key = decodeURIComponent(url.slice(base.length));
        expect(keys.has(key), key).toBe(true);
      }
    });
  }
});

// The Pāḷi Tipiṭaka guide links to books outside the library too (publisher and university sites),
// so only its Dhamma Library link is checked against the manifest.
describe('Pāḷi Tipiṭaka guide links', () => {
  for (const locale of ['en', 'my']) {
    it(`${locale}: sixteen source links, the library one is in the manifest`, () => {
      const markdown = readFileSync(
        new URL(
          `../content/guides/${locale}/pali-tipitaka-history.md`,
          import.meta.url,
        ),
        'utf8',
      );
      const links = [...markdown.matchAll(/\]\((https:\/\/[^)]+)\)/g)].map(
        (match) => match[1] ?? '',
      );
      expect(links.length).toBe(16);
      const base = 'https://dhamma-library.b-cdn.net/';
      const library = links.filter((url) => url.startsWith(base));
      expect(library.length).toBe(1);
      for (const url of library) {
        expect(keys.has(decodeURIComponent(url.slice(base.length)))).toBe(true);
      }
    });
  }
});
