import { describe, expect, it } from 'vitest';
import {
  placeForZone,
  roundCoordinate,
  sunTimes,
  validLatitude,
  validLongitude,
} from './sun';

/** Minutes since midnight in `zone` for a UTC instant. */
function minutes(ms: number, zone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    hour: 'numeric',
    minute: 'numeric',
    hourCycle: 'h23',
  }).formatToParts(ms);
  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)!.value);
  return get('hour') * 60 + get('minute');
}
const at = (hour: number, minute: number) => hour * 60 + minute;

function expectTimes(
  result: ReturnType<typeof sunTimes>,
  zone: string,
  rise: number,
  set: number,
  tolerance = 3,
) {
  if (result.kind !== 'times')
    throw new Error('expected a sunrise and a sunset');
  expect(Math.abs(minutes(result.rise, zone) - rise)).toBeLessThanOrEqual(
    tolerance,
  );
  expect(Math.abs(minutes(result.set, zone) - set)).toBeLessThanOrEqual(
    tolerance,
  );
}

/**
 * A second, independent method to check against: the "sunrise equation" (Julian dates, the sun's
 * transit and one hour angle) from the Astronomical Almanac, good to about a minute.
 */
function sunriseEquation(
  year: number,
  month: number,
  day: number,
  lat: number,
  lon: number,
) {
  const rad = Math.PI / 180;
  const jd = Date.UTC(year, month - 1, day, 12) / 86_400_000 + 2440587.5;
  const n = Math.round(jd - 2451545);
  const jStar = n - lon / 360;
  const m = (357.5291 + 0.98560028 * jStar) % 360;
  const c =
    1.9148 * Math.sin(m * rad) +
    0.02 * Math.sin(2 * m * rad) +
    0.0003 * Math.sin(3 * m * rad);
  const lambda = (m + c + 180 + 102.9372) % 360;
  const transit =
    2451545 +
    jStar +
    0.0053 * Math.sin(m * rad) -
    0.0069 * Math.sin(2 * lambda * rad);
  const sinDecl = Math.sin(lambda * rad) * Math.sin(23.4397 * rad);
  const cosDecl = Math.cos(Math.asin(sinDecl));
  const cosOmega =
    (Math.sin(-0.833 * rad) - Math.sin(lat * rad) * sinDecl) /
    (Math.cos(lat * rad) * cosDecl);
  const omega = Math.acos(cosOmega) / rad;
  const toMs = (j: number) => (j - 2440587.5) * 86_400_000;
  return {
    rise: toMs(transit - omega / 360),
    set: toMs(transit + omega / 360),
  };
}

describe('sunTimes', () => {
  // Well-known values for two cities (timeanddate.com and NOAA publish the same to the minute).
  it('San Francisco in December', () => {
    expectTimes(
      sunTimes(2026, 12, 12, 37.77, -122.42),
      'America/Los_Angeles',
      at(7, 15),
      at(16, 51),
    );
  });
  it('New York at the June solstice', () => {
    expectTimes(
      sunTimes(2026, 6, 21, 40.71, -74.01),
      'America/New_York',
      at(5, 25),
      at(20, 31),
    );
  });

  const places: [string, number, number][] = [
    ['Yangon', 16.78, 96.17],
    ['Auckland', -36.85, 174.76],
    ['Los Angeles', 34.05, -118.24],
    ['London', 51.51, -0.13],
    ['Nairobi', -1.28, 36.82],
    ['Kolkata', 22.57, 88.37],
    ['Honolulu', 21.31, -157.86],
    ['Anchorage', 61.22, -149.9],
    ['Kiritimati', 1.87, -157.4],
  ];
  const dates: [number, number, number][] = [
    [2026, 3, 20],
    [2026, 6, 21],
    [2026, 9, 23],
    [2026, 12, 12],
  ];
  for (const [name, lat, lon] of places) {
    it(`agrees with the sunrise equation in ${name} on every season's date`, () => {
      for (const [y, m, d] of dates) {
        const ours = sunTimes(y, m, d, lat, lon);
        const check = sunriseEquation(y, m, d, lat, lon);
        if (ours.kind !== 'times')
          throw new Error(`${name} ${m}/${d}: expected times`);
        expect(Math.abs(ours.rise - check.rise)).toBeLessThan(3 * 60_000);
        expect(Math.abs(ours.set - check.set)).toBeLessThan(3 * 60_000);
      }
    });
  }
  it('puts the sunrise on the local calendar day, east and west of Greenwich', () => {
    // Auckland (UTC+13) rises on the previous UTC day; Honolulu (UTC-10) late on the same UTC day.
    for (const [lat, lon, zone] of [
      [-36.85, 174.76, 'Pacific/Auckland'],
      [21.31, -157.86, 'Pacific/Honolulu'],
    ] as const) {
      const result = sunTimes(2026, 12, 12, lat, lon);
      if (result.kind !== 'times') throw new Error('expected times');
      const day = new Intl.DateTimeFormat('en-CA', { timeZone: zone }).format(
        result.rise,
      );
      expect(day).toBe('2026-12-12');
      expect(result.set).toBeGreaterThan(result.rise);
    }
  });
  it('a day of about twelve hours at the equator', () => {
    const result = sunTimes(2026, 3, 20, 0, 0);
    if (result.kind !== 'times') throw new Error('expected times');
    const hours = (result.set - result.rise) / 3_600_000;
    expect(hours).toBeGreaterThan(12);
    expect(hours).toBeLessThan(12.2);
  });
  it('has the sun up all day in the polar summer and down all day in the polar winter', () => {
    expect(sunTimes(2026, 6, 21, 78.22, 15.65)).toEqual({
      kind: 'polar',
      state: 'up',
    });
    expect(sunTimes(2026, 12, 21, 78.22, 15.65)).toEqual({
      kind: 'polar',
      state: 'down',
    });
  });
});

describe('placeForZone', () => {
  it('finds a point for a zone, including an old name', () => {
    expect(placeForZone('America/Los_Angeles')).toEqual({
      latitude: 34.05,
      longitude: -118.24,
    });
    expect(placeForZone('Asia/Calcutta')).toEqual(placeForZone('Asia/Kolkata'));
    expect(placeForZone('Asia/Yangon')?.longitude).toBeCloseTo(96.17, 2);
  });
  it('does not know a made-up zone', () => {
    expect(placeForZone('Mars/Olympus')).toBeUndefined();
    expect(placeForZone(undefined)).toBeUndefined();
  });
});

describe('coordinates', () => {
  it('checks the range and rounds to two decimals', () => {
    expect(validLatitude(90)).toBe(true);
    expect(validLatitude(90.1)).toBe(false);
    expect(validLongitude(-180)).toBe(true);
    expect(validLongitude(Number.NaN)).toBe(false);
    expect(roundCoordinate(37.774929)).toBe(37.77);
  });
});
