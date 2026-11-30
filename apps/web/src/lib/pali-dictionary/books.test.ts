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

  it('gives nothing for another source, an unknown volume or a missing page', () => {
    expect(bookLink(BASE, 'tipitaka-abhidhana', '03', 374)).toBeNull();
    expect(bookLink(BASE, 'pitaka-lamnyun', '09', 374)).toBeNull();
    expect(bookLink(BASE, 'pitaka-lamnyun', '03', undefined)).toBeNull();
    expect(bookLink(BASE, 'pitaka-lamnyun', undefined, 374)).toBeNull();
  });

  it('only names books that are in the library', () => {
    const keys = new Set(manifest.map((file: { key: string }) => file.key));
    for (const key of bookKeys()) expect(keys.has(key)).toBe(true);
  });
});
