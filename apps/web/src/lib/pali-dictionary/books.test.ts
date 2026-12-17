import { describe, expect, it } from 'vitest';
import manifest from '../../library/manifest.json';
import { bookKeys, bookLink, sourceBookLink, sourceVolumeLinks } from './books';

const BASE = 'https://cdn.example';

describe('bookLink', () => {
  it('links known single-file sources to the book without guessing a page', () => {
    for (const id of [
      'sutethana-thayokpya',
      'pitaka-thayokson',
      'u-hoke-sein',
    ]) {
      expect(sourceBookLink(BASE, id)).toMatch(/\.pdf$/);
    }
    expect(
      decodeURIComponent(sourceBookLink(BASE, 'sutethana-thayokpya')!),
    ).toContain('သုတေသနသရုပ်ပြအဘိဓာန်');
    expect(sourceBookLink(BASE, 'unknown')).toBeNull();
    expect(sourceBookLink(BASE, 'tipitaka-abhidhana')).toBeNull();
  });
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

  it('opens the guide at the right page for volumes 1 and 2', () => {
    // Printed page 130 of volume 1 is PDF page 150; printed page 698 of volume 2 is PDF page 712.
    expect(
      decodeURIComponent(bookLink(BASE, 'pitaka-lamnyun', '01', 130)!),
    ).toContain('၁.pdf#page=150');
    expect(
      decodeURIComponent(bookLink(BASE, 'pitaka-lamnyun', '02', 698)!),
    ).toContain('၂.pdf#page=712');
  });

  it('follows an offset that changes inside a volume and skips the pages around the change', () => {
    // Volume 4b: offset 16 up to printed page 369, 14 from page 381; pages 370 to 380 are not linked.
    const at = (page: number) =>
      decodeURIComponent(
        bookLink(BASE, 'tipitaka-abhidhana', '4b', page) ?? '',
      );
    expect(at(200)).toContain('#page=216');
    expect(at(500)).toContain('#page=514');
    expect(at(375)).toBe('');
  });

  it('gives nothing for a page past the end of the PDF', () => {
    expect(bookLink(BASE, 'tipitaka-abhidhana', '11', 690)).toBeNull();
    expect(bookLink(BASE, 'tipitaka-abhidhana', '11', 689)).not.toBeNull();
  });

  it('gives nothing for another source, an unknown volume or a missing page', () => {
    expect(bookLink(BASE, 'dhatuattha-pankone', '03', 374)).toBeNull();
    // A volume that is in the library but whose offset is not settled.
    expect(bookLink(BASE, 'tipitaka-abhidhana', '22', 5)).toBeNull();
    expect(bookLink(BASE, 'tipitaka-abhidhana', '21', 900)).toBeNull();
    expect(bookLink(BASE, 'tipitaka-abhidhana', '14b', 5)).toBeNull();
    expect(bookLink(BASE, 'pitaka-lamnyun', '09', 374)).toBeNull();
    expect(bookLink(BASE, 'pitaka-lamnyun', '03', undefined)).toBeNull();
    expect(bookLink(BASE, 'pitaka-lamnyun', undefined, 374)).toBeNull();
  });

  it('only names books that are in the library', () => {
    const keys = new Set(manifest.map((file: { key: string }) => file.key));
    for (const key of bookKeys()) expect(keys.has(key)).toBe(true);
  });
});

describe('sourceVolumeLinks', () => {
  it('lists the library volumes of a multi-volume book', () => {
    const guide = sourceVolumeLinks(BASE, 'pitaka-lamnyun');
    expect(guide.map((volume) => volume.volumeCode)).toEqual([
      '01',
      '02',
      '03',
    ]);
    for (const volume of guide) {
      expect(decodeURIComponent(volume.url)).toMatch(/\.pdf$/);
    }
  });

  it('lists the volumes in numeric order, not in key order', () => {
    const codes = sourceVolumeLinks(BASE, 'tipitaka-abhidhana').map(
      (volume) => volume.volumeCode,
    );
    expect(codes.slice(0, 8)).toEqual([
      '01',
      '02',
      '03',
      '4a',
      '4b',
      '4c',
      '05',
      '06',
    ]);
    expect(codes.at(-1)).toBe('21');
  });

  it('gives nothing for a source without volumes in the library', () => {
    expect(sourceVolumeLinks(BASE, 'u-hoke-sein')).toEqual([]);
    expect(sourceVolumeLinks(BASE, 'u-hoke-sein-mep')).toEqual([]);
  });
});
