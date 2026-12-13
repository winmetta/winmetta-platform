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
});
