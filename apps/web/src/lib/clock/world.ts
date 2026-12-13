// The world clock's pure helpers (docs/world-clock.md §4 and §5): how another zone differs from here, and
// clean-up of the name a visitor gives a clock. No React, no storage; the interface and the schema use these.
import { DateTime } from 'luxon';

/** The most clocks, counting the current-location clock. */
export const maxClocks = 10;
/** The longest name, in what a reader sees as characters (graphemes), not UTF-16 units. */
export const maxNameLength = 30;

// Invisible characters that make a name look different from what is stored: bidi marks and isolates,
// zero-width space, word joiner and byte order mark. The zero-width joiner and non-joiner stay, because
// emoji sequences and some scripts need them.
const invisible =
  /[\u061C\u200B\u200E\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/gu;
const control = /\p{Cc}/gu;

const segmenter =
  typeof Intl !== 'undefined' && 'Segmenter' in Intl
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : undefined;

/** The characters a reader sees, falling back to code points where `Intl.Segmenter` is missing. */
export function graphemes(text: string): string[] {
  return segmenter
    ? Array.from(segmenter.segment(text), (part) => part.segment)
    : Array.from(text);
}

/**
 * A visitor's name for a clock, made safe to store and show: whitespace trimmed and collapsed, NFC,
 * control and invisible characters removed, at most {@link maxNameLength} graphemes. Empty means "no name".
 */
export function cleanName(raw: string): string {
  // Invisible characters first: the byte order mark counts as whitespace and would leave a gap.
  const text = raw
    .replace(invisible, '')
    .replace(/\s+/gu, ' ')
    .replace(control, '')
    .replace(/\s+/gu, ' ')
    .normalize('NFC')
    .trim();
  return graphemes(text).slice(0, maxNameLength).join('').trim();
}

/** True if the browser knows the zone, so an old or damaged saved zone is noticed. */
export function isKnownZone(zone: string): boolean {
  return DateTime.fromMillis(0, { zone }).isValid;
}

/** How another zone differs from here at one instant. */
export interface ZoneDifference {
  /** There minus here, in minutes: positive is ahead. Exact for half-hour and 45-minute zones. */
  minutes: number;
  /** The calendar day there compared with here: -1 yesterday, 0 today, 1 tomorrow. */
  days: -1 | 0 | 1;
}

const dayNumber = (time: DateTime) =>
  Date.UTC(time.year, time.month - 1, time.day) / 86_400_000;

/** The difference of `there` from `here` at `ms`, or undefined if either zone is unknown. */
export function compareZones(
  ms: number,
  here: string,
  there: string,
): ZoneDifference | undefined {
  const a = DateTime.fromMillis(ms, { zone: here });
  const b = DateTime.fromMillis(ms, { zone: there });
  if (!a.isValid || !b.isValid) return undefined;
  // The calendar dates decide the day, not the hour difference (+14 and -12 are 26 hours apart).
  const days = Math.sign(dayNumber(b) - dayNumber(a)) as -1 | 0 | 1;
  return { minutes: b.offset - a.offset, days };
}

const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;

const dayWords = { '-1': 'Yesterday', '0': 'Today', '1': 'Tomorrow' } as const;

/** `Today, 2 hours ahead`, `Tomorrow, 13 hours 30 minutes ahead`, `Yesterday, 5 hours behind`, `Same time`. */
export function describeDifference({ minutes, days }: ZoneDifference): string {
  if (minutes === 0 && days === 0) return 'Same time';
  const size = Math.abs(minutes);
  const parts = [
    size >= 60 ? plural(Math.floor(size / 60), 'hour') : '',
    size % 60 ? plural(size % 60, 'minute') : '',
  ].filter(Boolean);
  const direction = minutes < 0 ? 'behind' : 'ahead';
  return `${dayWords[days]}, ${parts.join(' ')} ${direction}`;
}

/** At most {@link maxNameLength} graphemes, without trimming: for a field while the visitor is typing. */
export function limitName(text: string): string {
  return graphemes(text).slice(0, maxNameLength).join('');
}

/** The UTC offset in minutes of a zone at `ms`, or undefined if the zone is unknown. */
export function zoneOffset(ms: number, zone: string): number | undefined {
  const time = DateTime.fromMillis(ms, { zone });
  return time.isValid ? time.offset : undefined;
}

/**
 * The clocks in the order they are shown: the earliest date and time first, which is the smallest UTC
 * offset, so the clock furthest behind leads. Clocks at the same offset keep the order they came in
 * (the current-location clock is passed first, so it leads a tie); a zone that is no longer known goes last.
 */
export function sortByOffset<T extends { zone: string | undefined }>(
  ms: number,
  items: readonly T[],
): T[] {
  const offsets = new Map(
    items.map((item) => [
      item,
      item.zone ? zoneOffset(ms, item.zone) : undefined,
    ]),
  );
  const key = (item: T) => offsets.get(item) ?? Number.POSITIVE_INFINITY;
  return [...items].sort((a, b) => key(a) - key(b));
}
