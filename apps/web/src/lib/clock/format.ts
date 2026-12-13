// The Clock's date, time, offset and zone line (docs/clock.md §2). Always English and Western digits. The
// zone line is a plain name for the date shown (Pacific Standard Time) and the offset is a separate
// `GMT -08:00`, shown by the card at its top right. An id such as America/Los_Angeles is never shown.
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
  /** `Saturday, December 12, 2026`, or empty when the date is off. */
  date: string;
  /** `7:48:27` or `19:48:27`, without AM or PM. */
  time: string;
  /** `AM` or `PM` in the 12-hour clock, empty in the 24-hour one. */
  meridiem: string;
  /** `GMT -08:00`, always. */
  offset: string;
  /** `Pacific Standard Time` or `PST` (the long name where there is no abbreviation); empty for Offset only. */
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
  const offset = `GMT ${moment.toFormat('ZZ')}`;
  return {
    date: options.date ? moment.toFormat('cccc, LLLL d, yyyy') : '',
    time: moment.toFormat(
      `${options.hours === 12 ? 'h' : 'HH'}:mm${options.seconds ? ':ss' : ''}`,
    ),
    meridiem: options.hours === 12 ? moment.toFormat('a') : '',
    offset,
    zone: zoneLine(moment, options.zone),
  };
}

function zoneLine(moment: DateTime, format: ZoneFormat) {
  if (format === 'offset') return '';
  const long = moment.toFormat('ZZZZZ');
  // Some engines have no name for a zone (London in winter) and return the offset again: nothing to add.
  if (/^(GMT|UTC)[+-]/.test(long)) return '';
  if (format === 'long') return long;
  // Intl has a real abbreviation (PST, EDT) only for some zones; otherwise it returns the offset again
  // (GMT+8), which the offset at the top of the card already shows, so the long name is used instead.
  const short = moment.toFormat('ZZZZ');
  return /^(GMT|UTC)[+-]/.test(short) ? long : short;
}
