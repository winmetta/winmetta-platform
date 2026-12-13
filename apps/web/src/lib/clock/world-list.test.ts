import { describe, expect, it } from 'vitest';
import {
  entryForZone,
  pickableEntries,
  pickerLabel,
  searchEntries,
} from './world-list';

describe('world list', () => {
  it('leaves out hidden entries', () => {
    expect(pickableEntries.length).toBeGreaterThan(55);
    expect(pickableEntries.every((entry) => !entry.hidden)).toBe(true);
  });

  it('finds the entry of a saved zone, including a zone that only behaves the same', () => {
    expect(entryForZone('Asia/Yangon')?.name).toBe('Myanmar Time');
    expect(entryForZone('America/Chicago')?.name).toBe('Central Time');
    expect(entryForZone('America/Indiana/Knox')?.name).toBe('Central Time');
    expect(entryForZone('Old/Place')).toBeUndefined();
  });

  it('labels an entry with its abbreviation and up to three countries', () => {
    const pacific = entryForZone('America/Los_Angeles')!;
    expect(pickerLabel(pacific)).toBe('Pacific Time (PST/PDT) · US, MX');
    const europe = entryForZone('Europe/Paris')!;
    expect(pickerLabel(europe)).toMatch(
      /^Central European Time · DE, ES, IT \+\d+$/,
    );
  });

  it('searches names, abbreviations and country names, ignoring case and accents', () => {
    const names = (q: string) => searchEntries(q).map((e) => e.name);
    expect(names('myanmar')).toContain('Myanmar Time');
    expect(names('MYANMAR')[0]).toBe('Myanmar Time');
    expect(names('pst')).toContain('Pacific Time');
    expect(names('india')).toContain('India Standard Time');
    expect(names('türkiye')).toContain('Türkiye Standard Time');
    expect(names('turkiye')).toContain('Türkiye Standard Time');
    expect(names('kosovo')).toContain('Central European Time');
    expect(names('  pacific   time ')).toContain('Pacific Time');
  });

  it('puts names that start with the search first, and gives everything for an empty one', () => {
    expect(searchEntries('central')[0]!.name).toMatch(/^Central/);
    expect(searchEntries('')).toHaveLength(pickableEntries.length);
    expect(searchEntries('zzzz')).toEqual([]);
  });

  it('finds an entry by a zone id it holds, with _, / and - read as a space or nothing', () => {
    const names = (q: string) => searchEntries(q).map((e) => e.name);
    expect(names('America/Mexico_City')).toContain('Central Standard Time');
    expect(names('mexico city')).toContain('Central Standard Time');
    expect(names('mexicocity')).toContain('Central Standard Time');
    expect(names('mexico_city')).toContain('Central Standard Time');
    expect(names('Los_Angeles')).toContain('Pacific Time');
    expect(names('los-angeles')).toContain('Pacific Time');
    expect(names('asia/yangon')).toContain('Myanmar Time');
    expect(names('Indiana/Knox')).toContain('Central Time');
  });

  it('finds an entry by the old name of a zone', () => {
    const names = (q: string) => searchEntries(q).map((e) => e.name);
    expect(names('Asia/Calcutta')).toContain('India Standard Time');
    expect(names('rangoon')).toContain('Myanmar Time');
    expect(names('kiev')).toContain('Eastern European Time');
  });

  it('lists matches on name, abbreviation or country before matches on an id only', () => {
    const result = searchEntries('pacific');
    const first = result.findIndex((e) => e.name === 'Pacific Time');
    const idOnly = result.findIndex(
      (e) =>
        e.members.some((id) => id.startsWith('Pacific/')) &&
        !/pacific/i.test(e.name),
    );
    expect(first).toBeGreaterThanOrEqual(0);
    if (idOnly >= 0) expect(first).toBeLessThan(idOnly);
  });

  it('finds Myanmar Time by the name of a major city, old names included', () => {
    const names = (q: string) => searchEntries(q).map((e) => e.name);
    for (const city of [
      'Mandalay',
      'Naypyidaw',
      'nay pyi taw',
      'Moulmein',
      'Taunggyi',
      'hpa-an',
      'Sittwe',
    ]) {
      expect(names(city), city).toContain('Myanmar Time');
    }
    expect(names('mandalay')).toHaveLength(1);
  });

  it('finds India Standard Time by IST, first, and other zones by their usual abbreviation', () => {
    const names = (q: string) => searchEntries(q).map((e) => e.name);
    expect(names('IST')[0]).toBe('India Standard Time');
    expect(names('ist')[0]).toBe('India Standard Time');
    expect(names('MMT')).toEqual(['Myanmar Time']);
    expect(names('JST')[0]).toBe('Japan Standard Time');
    expect(names('npt')).toContain('Nepal Time');
  });
});
