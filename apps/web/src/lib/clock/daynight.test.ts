import { describe, expect, it } from 'vitest';
import { dayPhase, phaseByHours } from './daynight';

const la = { latitude: 34.05, longitude: -118.24 };
const at = (iso: string) => Date.parse(iso);

describe('phaseByHours', () => {
  it('is day from 6 AM up to 6 PM and night otherwise, by the clock in the zone', () => {
    const zone = 'America/Los_Angeles';
    expect(phaseByHours(at('2026-12-12T05:59:00-08:00'), zone)).toBe('night');
    expect(phaseByHours(at('2026-12-12T06:00:00-08:00'), zone)).toBe('day');
    expect(phaseByHours(at('2026-12-12T17:59:00-08:00'), zone)).toBe('day');
    expect(phaseByHours(at('2026-12-12T18:00:00-08:00'), zone)).toBe('night');
  });

  it('reads the hour where the zone is, not where the device is', () => {
    // Noon in Yangon is the middle of the night in Los Angeles.
    const noonYangon = at('2026-12-12T12:00:00+06:30');
    expect(phaseByHours(noonYangon, 'Asia/Yangon')).toBe('day');
    expect(phaseByHours(noonYangon, 'America/Los_Angeles')).toBe('night');
  });
});

describe('dayPhase with a place', () => {
  it('follows the real sun, not the fixed hours', () => {
    // Los Angeles in December: sunrise about 6:55 AM and sunset about 4:45 PM.
    const zone = 'America/Los_Angeles';
    const early = at('2026-12-12T06:30:00-08:00');
    const late = at('2026-12-12T17:00:00-08:00');
    expect(phaseByHours(early, zone)).toBe('day');
    expect(dayPhase(early, la, zone)).toBe('night');
    expect(phaseByHours(late, zone)).toBe('day');
    expect(dayPhase(late, la, zone)).toBe('night');
    expect(dayPhase(at('2026-12-12T12:00:00-08:00'), la, zone)).toBe('day');
  });

  it('keeps long summer evenings light', () => {
    // Los Angeles in June: the sun is still up at 7 PM, though the fixed hours say night.
    const evening = at('2026-06-21T19:00:00-07:00');
    expect(phaseByHours(evening, 'America/Los_Angeles')).toBe('night');
    expect(dayPhase(evening, la, 'America/Los_Angeles')).toBe('day');
  });

  it('is not a day out in a zone far east of its longitude', () => {
    // Kiritimati is UTC+14 on a western longitude: local noon is solar day, not the day before.
    const place = { latitude: 1.87, longitude: -157.4 };
    const noon = at('2026-12-12T12:00:00+14:00');
    expect(dayPhase(noon, place, 'Pacific/Kiritimati')).toBe('day');
    expect(
      dayPhase(at('2026-12-12T00:30:00+14:00'), place, 'Pacific/Kiritimati'),
    ).toBe('night');
  });
});

describe('dayPhase without a usable sun', () => {
  it('uses the fixed hours when there is no place', () => {
    expect(
      dayPhase(
        at('2026-12-12T12:00:00-08:00'),
        undefined,
        'America/Los_Angeles',
      ),
    ).toBe('day');
    expect(
      dayPhase(
        at('2026-12-12T23:00:00-08:00'),
        undefined,
        'America/Los_Angeles',
      ),
    ).toBe('night');
  });

  it('uses the fixed hours when the sun stays down or up all day', () => {
    // Longyearbyen in December (polar night) and in June (midnight sun).
    const place = { latitude: 78.22, longitude: 15.65 };
    const zone = 'Arctic/Longyearbyen';
    expect(dayPhase(at('2026-12-12T12:00:00+01:00'), place, zone)).toBe('day');
    expect(dayPhase(at('2026-12-12T23:00:00+01:00'), place, zone)).toBe(
      'night',
    );
    expect(dayPhase(at('2026-06-21T12:00:00+02:00'), place, zone)).toBe('day');
    expect(dayPhase(at('2026-06-21T23:00:00+02:00'), place, zone)).toBe(
      'night',
    );
  });
});
