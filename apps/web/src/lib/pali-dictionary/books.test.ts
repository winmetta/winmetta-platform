import { describe, expect, it } from 'vitest';
import manifest from '../../library/manifest.json';
import { bookKeys, bookLink } from './books';

const BASE = 'https://cdn.example';

describe('bookLink', () => {
  it('opens the volume PDF at the page', () => {
    const link = bookLink(BASE, 'pitaka-lamnyun', '03', 374)!;
    expect(link.startsWith(`${BASE}/`)).toBe(true);
    expect(link.endsWith('.pdf#page=374')).toBe(true);
    expect(decodeURIComponent(link)).toContain('ပိဋကလမ်းညွှန် ၃.pdf');
  });

  it("adds the volume's offset to the printed page", () => {
    // Printed page 43 of volume 11 (ဓ) is PDF page 123: the scan has 80 pages before page 1.
    const link = bookLink(BASE, 'tipitaka-abhidhana', '11', 43)!;
    expect(decodeURIComponent(link)).toContain('၁၁ (ဓ).pdf#page=123');
  });

  it('gives nothing for a page past the end of the PDF', () => {
    expect(bookLink(BASE, 'tipitaka-abhidhana', '11', 690)).toBeNull();
    expect(bookLink(BASE, 'tipitaka-abhidhana', '11', 689)).not.toBeNull();
  });

  it('gives nothing for another source, an unknown volume or a missing page', () => {
    expect(bookLink(BASE, 'dhatuattha-pankone', '03', 374)).toBeNull();
    // A volume that is in the library but whose offset is not settled.
    expect(bookLink(BASE, 'tipitaka-abhidhana', '22', 5)).toBeNull();
    expect(bookLink(BASE, 'tipitaka-abhidhana', '07', 5)).toBeNull();
    expect(bookLink(BASE, 'pitaka-lamnyun', '09', 374)).toBeNull();
    // Volumes 1 and 2 wait until their page offset is checked.
    expect(bookLink(BASE, 'pitaka-lamnyun', '01', 10)).toBeNull();
    expect(bookLink(BASE, 'pitaka-lamnyun', '03', undefined)).toBeNull();
    expect(bookLink(BASE, 'pitaka-lamnyun', undefined, 374)).toBeNull();
  });

  it('only names books that are in the library', () => {
    const keys = new Set(manifest.map((file: { key: string }) => file.key));
    for (const key of bookKeys()) expect(keys.has(key)).toBe(true);
  });
});
