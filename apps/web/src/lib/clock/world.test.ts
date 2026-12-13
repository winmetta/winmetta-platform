import { describe, expect, it } from 'vitest';
import {
  cleanName,
  compareZones,
  describeDifference,
  graphemes,
  isKnownZone,
  maxNameLength,
  sortByOffset,
  zoneOffset,
} from './world';

const at = (iso: string) => Date.parse(iso);

describe('cleanName', () => {
  it('trims, collapses whitespace and removes control characters', () => {
    expect(cleanName('  Yangon \t\n  office\u0007 ')).toBe('Yangon office');
    expect(cleanName('a \u0000 b')).toBe('a b');
    expect(cleanName('   ')).toBe('');
  });

  it('removes bidi and zero-width characters that hide in a name', () => {
    expect(
      cleanName('a\u202Eb\u200Bc\u2066d\uFEFFe\u200Fe\u061Cf\u2060g'),
    ).toBe('abcdeefg');
  });

  it('normalises to NFC', () => {
    expect(cleanName('é')).toBe('é');
  });

  it('keeps emoji sequences and Burmese whole', () => {
    expect(cleanName('👨‍👩‍👧 home')).toBe('👨‍👩‍👧 home');
    expect(cleanName('ရန်ကုန်မြို့၊ မြန်မာနိုင်ငံ')).toBe('ရန်ကုန်မြို့၊ မြန်မာနိုင်ငံ');
  });

  it('limits to 30 graphemes, not UTF-16 units', () => {
    const long = 'ရန်ကုန်မြို့၊ မြန်မာနိုင်ငံ '.repeat(4);
    const cut = cleanName(long);
    expect(graphemes(cut).length).toBeLessThanOrEqual(maxNameLength);
    expect(graphemes(cut).length).toBeGreaterThan(20);
    expect(cut).toBe(cut.normalize('NFC'));
    expect(cleanName('x'.repeat(40))).toHaveLength(30);
    expect(graphemes(cleanName('👨‍👩‍👧'.repeat(40)))).toHaveLength(30);
  });
});

describe('isKnownZone', () => {
  it('accepts current and older names, and rejects the unknown', () => {
    expect(isKnownZone('Asia/Yangon')).toBe(true);
    expect(isKnownZone('Asia/Calcutta')).toBe(true);
    expect(isKnownZone('Old/Place')).toBe(false);
    expect(isKnownZone('')).toBe(false);
  });
});

describe('compareZones', () => {
  const noon = at('2026-12-13T20:00:00Z'); // noon in Los Angeles

  it('gives exact minutes for half-hour and 45-minute zones', () => {
    const la = 'America/Los_Angeles';
    expect(compareZones(noon, la, 'Asia/Yangon')).toEqual({
      minutes: 870,
      days: 1,
    });
    expect(compareZones(noon, la, 'Asia/Kolkata')?.minutes).toBe(810);
    expect(compareZones(noon, la, 'Asia/Kathmandu')?.minutes).toBe(825);
    expect(
      compareZones(at('2026-12-13T00:00:00Z'), 'UTC', 'Pacific/Chatham')
        ?.minutes,
    ).toBe(825);
  });

  it('follows each zone through a daylight saving change', () => {
    const la = 'America/Los_Angeles';
    // New York changes on 2027-03-14, Los Angeles on the same day: the gap holds at 3 hours.
    expect(
      compareZones(at('2027-03-14T12:00:00Z'), la, 'America/New_York')?.minutes,
    ).toBe(180);
    // London changes two weeks later, so the gap to Los Angeles moves by an hour.
    expect(
      compareZones(at('2027-03-20T12:00:00Z'), la, 'Europe/London')?.minutes,
    ).toBe(420);
    expect(
      compareZones(at('2027-03-29T12:00:00Z'), la, 'Europe/London')?.minutes,
    ).toBe(480);
  });

  it('decides the day from the calendar dates', () => {
    expect(
      compareZones(noon, 'America/Los_Angeles', 'America/Los_Angeles'),
    ).toEqual({ minutes: 0, days: 0 });
    expect(compareZones(noon, 'America/Los_Angeles', 'Asia/Tokyo')?.days).toBe(
      1,
    );
    expect(compareZones(noon, 'Asia/Tokyo', 'America/Los_Angeles')?.days).toBe(
      -1,
    );
    // Kiritimati (+14) and Pago Pago (-11) are 25 hours apart but only one day.
    const kiri = compareZones(
      at('2026-12-13T12:00:00Z'),
      'Pacific/Pago_Pago',
      'Pacific/Kiritimati',
    );
    expect(kiri).toEqual({ minutes: 1500, days: 1 });
    // Same hour offset, same date.
    expect(
      compareZones(at('2026-12-13T12:00:00Z'), 'UTC', 'Europe/London')?.days,
    ).toBe(0);
  });

  it('gives nothing for an unknown zone', () => {
    expect(compareZones(noon, 'Old/Place', 'UTC')).toBeUndefined();
    expect(compareZones(noon, 'UTC', 'Old/Place')).toBeUndefined();
  });
});

describe('describeDifference', () => {
  it('reads like the plan', () => {
    expect(describeDifference({ minutes: 120, days: 0 })).toBe(
      'Today, 2 hours ahead',
    );
    expect(describeDifference({ minutes: 60, days: 0 })).toBe(
      'Today, 1 hour ahead',
    );
    expect(describeDifference({ minutes: 810, days: 1 })).toBe(
      'Tomorrow, 13 hours 30 minutes ahead',
    );
    expect(describeDifference({ minutes: -300, days: -1 })).toBe(
      'Yesterday, 5 hours behind',
    );
    expect(describeDifference({ minutes: 45, days: 0 })).toBe(
      'Today, 45 minutes ahead',
    );
    expect(describeDifference({ minutes: 0, days: 0 })).toBe('Same time');
  });
});

describe('sortByOffset', () => {
  const noon = Date.parse('2026-12-13T20:00:00Z');
  const zones = (list: { zone: string | undefined }[]) =>
    list.map((i) => i.zone);

  it('puts the earliest date and time first, the smallest UTC offset', () => {
    const sorted = sortByOffset(noon, [
      { zone: 'Asia/Yangon' },
      { zone: 'America/Los_Angeles' },
      { zone: 'Europe/London' },
      { zone: 'Pacific/Kiritimati' },
      { zone: 'Pacific/Pago_Pago' },
    ]);
    expect(zones(sorted)).toEqual([
      'Pacific/Pago_Pago',
      'America/Los_Angeles',
      'Europe/London',
      'Asia/Yangon',
      'Pacific/Kiritimati',
    ]);
  });

  it('keeps the given order at the same offset, and puts an unknown zone last', () => {
    const items = [
      { zone: 'Old/Place' },
      { zone: 'Europe/London', id: 'first' },
      { zone: 'Africa/Abidjan', id: 'second' },
      { zone: undefined },
    ];
    const sorted = sortByOffset(noon, items);
    expect(sorted.slice(0, 2)).toEqual([items[1], items[2]]);
    expect(sorted.slice(2)).toEqual([items[0], items[3]]);
  });

  it('follows daylight saving: the order can change with the date', () => {
    const pair = [{ zone: 'Africa/Casablanca' }, { zone: 'Europe/London' }];
    // December: London is on GMT, Casablanca on +1. July: both are on +1, so the given order stays.
    expect(
      zones(sortByOffset(Date.parse('2026-12-13T12:00:00Z'), pair)),
    ).toEqual(['Europe/London', 'Africa/Casablanca']);
    expect(
      zones(sortByOffset(Date.parse('2026-07-01T12:00:00Z'), pair)),
    ).toEqual(['Africa/Casablanca', 'Europe/London']);
    expect(zoneOffset(noon, 'Old/Place')).toBeUndefined();
  });
});
