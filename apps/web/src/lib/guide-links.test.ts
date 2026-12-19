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
