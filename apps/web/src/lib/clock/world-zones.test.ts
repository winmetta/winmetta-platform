import { describe, expect, it } from 'vitest';
import { DateTime } from 'luxon';
import data from './world-zones.generated.json';

// Checks on the committed list itself (docs/world-clock.md §9): what the picker and the saved zones rely on.
const zones = data.zones as Array<{
  zone: string;
  name: string;
  offsets: [number, number];
  countries: string[];
  members: string[];
  hidden?: true;
}>;

describe('world-zones.generated.json', () => {
  it('has a plausible number of entries and is dated', () => {
    expect(zones.length).toBeGreaterThan(55);
    expect(zones.length).toBeLessThan(100);
    expect(data.tzdb).toMatch(/^\d{4}[a-z]/);
  });

  it('lists every zone in exactly one entry, and each entry among its own members', () => {
    const seen = new Map<string, string>();
    for (const entry of zones) {
      expect(entry.members).toContain(entry.zone);
      for (const member of entry.members) {
        expect(seen.get(member), member).toBeUndefined();
        seen.set(member, entry.zone);
      }
    }
  });

  it('only lists zones the browser accepts, with the offsets Intl gives now', () => {
    for (const entry of zones) {
      for (const member of entry.members) {
        expect(
          () => new Intl.DateTimeFormat('en', { timeZone: member }),
          member,
        ).not.toThrow();
      }
      const at = (month: number) =>
        DateTime.utc(2026, month, 15, 12).setZone(entry.zone).offset;
      expect([at(1), at(7)], entry.zone).toEqual(entry.offsets);
    }
  });

  it('gives every visible entry its own name', () => {
    const names = data.zones.filter((z) => !('hidden' in z)).map((z) => z.name);
    expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
  });

  it('shows plain names, never a place id', () => {
    for (const entry of zones) {
      expect(entry.name, entry.zone).not.toMatch(/[/_]/);
      expect(entry.name.length).toBeGreaterThan(2);
    }
  });

  it('names every country used, with Myanmar not Burma', () => {
    const names = data.countries as Record<string, string>;
    for (const entry of zones)
      for (const code of entry.countries)
        expect(names[code], code).toBeTruthy();
    expect(names.MM).toBe('Myanmar');
    expect(Object.values(names).join(' ')).not.toMatch(/Burma/);
  });

  it('gives Myanmar its own entry, and hides only Antarctic ones', () => {
    const myanmar = zones.find((z) => z.members.includes('Asia/Yangon'))!;
    expect(myanmar.name).toBe('Myanmar Time');
    expect(myanmar.offsets).toEqual([390, 390]);
    expect(myanmar.countries[0]).toBe('MM');
    for (const entry of zones.filter((z) => z.hidden))
      expect(entry.countries.every((c) => c === 'AQ')).toBe(true);
  });

  it('keeps the entries the Clock depends on apart: Pacific Time and Eastern Time in the US', () => {
    const pacific = zones.find((z) =>
      z.members.includes('America/Los_Angeles'),
    )!;
    const eastern = zones.find((z) => z.members.includes('America/New_York'))!;
    expect(pacific.name).toBe('Pacific Time');
    expect(eastern.name).toBe('Eastern Time');
    expect(pacific.countries[0]).toBe('US');
  });
});
