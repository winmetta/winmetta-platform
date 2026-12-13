// The Clock's date, time and zone line (docs/clock.md §2). Always English and Western digits. The zone
// is shown as an offset and a plain name for the date shown (GMT-0800 (Pacific Standard Time)), never
// as an id such as America/Los_Angeles.
import { DateTime } from 'luxon';

export const zoneFormats = ['long', 'short', 'offset'] as const;
export type ZoneFormat = (typeof zoneFormats)[number];

export interface ClockOptions {
  hours: 12 | 24;
  seconds: boolean;
  date: boolean;
  zone: ZoneFormat;
}

export const defaultClockOptions: ClockOptions = {
  hours: 12,
  seconds: true,
  date: true,
  zone: 'long',
};

export interface ClockParts {
  /** `Sat Dec 12 2026`, or empty when the date is off. */
  date: string;
  /** `7:48:27` or `19:48:27`, without AM or PM. */
  time: string;
  /** `AM` or `PM` in the 12-hour clock, empty in the 24-hour one. */
  meridiem: string;
  /** `GMT-0800 (Pacific Standard Time)`, `GMT-0800 (PST)` or `GMT-0800`. */
  zone: string;
}

/**
 * The parts of the clock at `ms`. `zone` is an IANA id used only to pick the time zone: it never
 * appears in the output. Without it the device's own zone is used.
 */
export function formatClock(
  ms: number,
  options: ClockOptions = defaultClockOptions,
  zone?: string,
): ClockParts {
  let moment = DateTime.fromMillis(ms, { locale: 'en-US' });
  if (zone) moment = moment.setZone(zone);
  const offset = `GMT${moment.toFormat('ZZZ')}`;
  return {
    date: options.date ? moment.toFormat('ccc LLL d yyyy') : '',
    time: moment.toFormat(
      `${options.hours === 12 ? 'h' : 'HH'}:mm${options.seconds ? ':ss' : ''}`,
    ),
    meridiem: options.hours === 12 ? moment.toFormat('a') : '',
    zone: zoneLine(moment, offset, options.zone),
  };
}

function zoneLine(moment: DateTime, offset: string, format: ZoneFormat) {
  if (format === 'offset') return offset;
  if (format === 'long') return `${offset} (${moment.toFormat('ZZZZZ')})`;
  // Intl has a real abbreviation (PST, EDT) only for some zones; otherwise it returns the offset again
  // (GMT+8), which adds nothing to the offset already shown.
  const short = moment.toFormat('ZZZZ');
  return /^(GMT|UTC)[+-]/.test(short) ? offset : `${offset} (${short})`;
}
