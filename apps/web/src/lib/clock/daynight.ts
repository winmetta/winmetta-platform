// Day or night, for the colours of a clock (docs/clock.md §3). A dark card means night and a light
// card means day. The clock for the visitor's own place uses the real sunrise and sunset; a clock
// without a place, and any place near a pole where the sun does not rise or set that day, uses fixed
// hours instead. Pure: nothing here reads the device.
import { DateTime } from 'luxon';
import { sunTimes, type Place } from './sun';

export type DayPhase = 'day' | 'night';

/** The fixed rule: day is 6 AM up to, not including, 6 PM, by the clock where the place is. */
export const dayStartHour = 6;
export const dayEndHour = 18;

/** Day or night by the fixed hours. `zone` is an IANA id used only to read the hour; without it, the device's zone. */
export function phaseByHours(ms: number, zone?: string): DayPhase {
  let moment = DateTime.fromMillis(ms);
  if (zone) moment = moment.setZone(zone);
  return moment.hour >= dayStartHour && moment.hour < dayEndHour
    ? 'day'
    : 'night';
}

/**
 * Day or night at `ms`. With a place, the real sunrise and sunset decide. The sun's day is the solar
 * date at the place's longitude, not the calendar date on the clock, so zones far from their own
 * longitude (UTC+14 with a western longitude, for one) are not a day out. With no place, or with the
 * sun up or down all day, the fixed hours decide.
 */
export function dayPhase(ms: number, place?: Place, zone?: string): DayPhase {
  if (place) {
    const solar = new Date(ms + place.longitude * 240_000);
    const sun = sunTimes(
      solar.getUTCFullYear(),
      solar.getUTCMonth() + 1,
      solar.getUTCDate(),
      place.latitude,
      place.longitude,
    );
    if (sun.kind === 'times') {
      return sun.rise <= ms && ms < sun.set ? 'day' : 'night';
    }
  }
  return phaseByHours(ms, zone);
}
