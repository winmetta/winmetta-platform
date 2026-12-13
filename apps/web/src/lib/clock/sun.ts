// Sunrise and sunset in the browser (docs/clock.md §5): the public NOAA solar calculation, good to
// about a minute away from the poles. No service and no library.
import zonePoints from './zone-points.generated.json';

export type SunTimes =
  | { kind: 'times'; rise: number; set: number }
  | { kind: 'polar'; state: 'up' | 'down' };

const rad = Math.PI / 180;
const dayMs = 86_400_000;

/** Declination (degrees) and the equation of time (minutes) at an instant. */
function solar(ms: number) {
  const t = (ms / dayMs + 2440587.5 - 2451545) / 36525;
  const l0 = (280.46646 + t * (36000.76983 + t * 0.0003032)) % 360;
  const m = 357.52911 + t * (35999.05029 - 0.0001537 * t);
  const e = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
  const c =
    Math.sin(m * rad) * (1.914602 - t * (0.004817 + 0.000014 * t)) +
    Math.sin(2 * m * rad) * (0.019993 - 0.000101 * t) +
    Math.sin(3 * m * rad) * 0.000289;
  const omega = 125.04 - 1934.136 * t;
  const lambda = l0 + c - 0.00569 - 0.00478 * Math.sin(omega * rad);
  const obliquity =
    23 +
    (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60 +
    0.00256 * Math.cos(omega * rad);
  const declination =
    Math.asin(Math.sin(obliquity * rad) * Math.sin(lambda * rad)) / rad;
  const y = Math.tan((obliquity * rad) / 2) ** 2;
  const equation =
    4 *
    ((y * Math.sin(2 * l0 * rad) -
      2 * e * Math.sin(m * rad) +
      4 * e * y * Math.sin(m * rad) * Math.cos(2 * l0 * rad) -
      0.5 * y * y * Math.sin(4 * l0 * rad) -
      1.25 * e * e * Math.sin(2 * m * rad)) /
      rad);
  return { declination, equation };
}

/** Hour angle of the sun at sunrise (degrees), or the reason there is none. */
function hourAngle(latitude: number, declination: number) {
  const cos =
    Math.cos(90.833 * rad) /
      (Math.cos(latitude * rad) * Math.cos(declination * rad)) -
    Math.tan(latitude * rad) * Math.tan(declination * rad);
  if (cos > 1) return 'down';
  if (cos < -1) return 'up';
  return Math.acos(cos) / rad;
}

/**
 * Sunrise and sunset, as UTC milliseconds, on the calendar day `year`-`month`-`day` (month 1–12) where
 * the place is. Longitude is positive east. Near the poles there may be no rise or set.
 */
export function sunTimes(
  year: number,
  month: number,
  day: number,
  latitude: number,
  longitude: number,
): SunTimes {
  // Local mean noon, which the equation of time moves to solar noon; the hour angle then gives the
  // rise and set either side of it.
  const meanNoon = Date.UTC(year, month - 1, day, 12) - longitude * 240_000;
  const first = solar(meanNoon);
  const angle = hourAngle(latitude, first.declination);
  if (typeof angle === 'string') return { kind: 'polar', state: angle };
  let rise = meanNoon - first.equation * 60_000 - angle * 240_000;
  let set = meanNoon - first.equation * 60_000 + angle * 240_000;
  // The sun moves during the day, so work out its position again at the rise and the set found.
  const riseSun = solar(rise);
  const setSun = solar(set);
  const riseAngle = hourAngle(latitude, riseSun.declination);
  const setAngle = hourAngle(latitude, setSun.declination);
  if (typeof riseAngle !== 'string') {
    rise = meanNoon - riseSun.equation * 60_000 - riseAngle * 240_000;
  }
  if (typeof setAngle !== 'string') {
    set = meanNoon - setSun.equation * 60_000 + setAngle * 240_000;
  }
  return { kind: 'times', rise, set };
}

export interface Place {
  latitude: number;
  longitude: number;
}

/**
 * An approximate place for a time zone id: one point in it from the tz database. The id is only
 * looked up, never shown. Undefined for a zone the table does not know.
 */
export function placeForZone(zone: string | undefined): Place | undefined {
  const point = zone
    ? (zonePoints as unknown as Record<string, [number, number]>)[zone]
    : undefined;
  return point ? { latitude: point[0], longitude: point[1] } : undefined;
}

export const validLatitude = (n: number) =>
  Number.isFinite(n) && n >= -90 && n <= 90;
export const validLongitude = (n: number) =>
  Number.isFinite(n) && n >= -180 && n <= 180;
/** Two decimals is about a kilometre: enough for a sunrise, and less precise than the device gave. */
export const roundCoordinate = (n: number) => Math.round(n * 100) / 100;
