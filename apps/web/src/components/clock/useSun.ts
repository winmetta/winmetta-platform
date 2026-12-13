// The place the Clock works the sun out for, and the sunrise and sunset there today (docs/clock.md §5).
// Shared by the sun panel and the day/night colours, so the colours keep working when the panel is off.
import { useMemo } from 'react';
import { DateTime } from 'luxon';
import type { ClockLocation } from '../../lib/clock/schema';
import {
  placeForZone,
  sunTimes,
  type Place,
  type SunTimes,
} from '../../lib/clock/sun';

export interface SunToday {
  /** The saved location, or an approximate point for the device's time zone; undefined if neither is known. */
  place: Place | undefined;
  /** Undefined without a place, or before the clock has mounted. */
  sun: SunTimes | undefined;
}

export function useSun(
  now: number | undefined,
  location: ClockLocation | undefined,
  zoneId: string | undefined,
): SunToday {
  // The calendar date where the visitor is, so the times roll over at their midnight.
  const day =
    now === undefined ? '' : DateTime.fromMillis(now).toFormat('yyyy-M-d');
  const place = location ?? placeForZone(zoneId);
  const latitude = place?.latitude;
  const longitude = place?.longitude;
  const sun = useMemo(() => {
    if (!day || latitude === undefined || longitude === undefined)
      return undefined;
    const [y = 0, m = 0, d = 0] = day.split('-').map(Number);
    return sunTimes(y, m, d, latitude, longitude);
  }, [day, latitude, longitude]);
  return { place, sun };
}
