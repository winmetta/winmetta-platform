// The date logic of the Sabbath Calendar (docs/sabbath-calendar.md §3): a thin, pure layer over
// @winmetta/myanmar-calendar, the only calendar engine. Dates are calendar dates (year, month, day),
// never timestamps; "today" is the device's own date, taken once by `todayOf`.
import {
  CalendarRangeError,
  HOLY_DAYS,
  RULE_MMCAL,
  RULE_WITH_FOURTEENTH,
  SUPPORTED_RANGE,
  addDays,
  fromGregorian,
  gregorianMonth,
  holyDaysOn,
  isSabbath,
  isSabbathEve,
  type GregorianDate,
  type MyanmarDate,
  type SabbathRule,
} from '@winmetta/myanmar-calendar';

export { CalendarRangeError, HOLY_DAYS };
export type { GregorianDate, MyanmarDate };

/** `four`: the package default (RULE_MMCAL). `six`: the variant that adds the 14th (RULE_WITH_FOURTEENTH). */
export type RuleChoice = 'four' | 'six';
export const defaultRule: RuleChoice = 'four';
export const ruleChoices: readonly RuleChoice[] = ['four', 'six'];

const rules: Record<RuleChoice, SabbathRule> = {
  four: RULE_MMCAL,
  six: RULE_WITH_FOURTEENTH,
};
export const ruleOf = (choice: RuleChoice): SabbathRule => rules[choice];

export const firstYear = SUPPORTED_RANGE.minYear;
export const lastYear = SUPPORTED_RANGE.maxYear;

export interface MonthRef {
  year: number;
  /** 1 to 12. */
  month: number;
}

/** The calendar date on the device: its own local year, month and day. */
export const todayOf = (now: Date): GregorianDate => ({
  year: now.getFullYear(),
  month: now.getMonth() + 1,
  day: now.getDate(),
});

export const inRange = (ref: MonthRef): boolean =>
  Number.isInteger(ref.year) &&
  Number.isInteger(ref.month) &&
  ref.month >= 1 &&
  ref.month <= 12 &&
  ref.year >= firstYear &&
  ref.year <= lastYear;

export const isFirstMonth = (ref: MonthRef): boolean =>
  ref.year === firstYear && ref.month === 1;
export const isLastMonth = (ref: MonthRef): boolean =>
  ref.year === lastYear && ref.month === 12;

/** The month before or after, or the same month when that would leave 1900–2100. */
export function shiftMonth(ref: MonthRef, by: 1 | -1): MonthRef {
  const index = ref.year * 12 + (ref.month - 1) + by;
  const next = { year: Math.floor(index / 12), month: (index % 12) + 1 };
  return inRange(next) ? next : ref;
}

/** The month to show for today, kept inside the range (a device date outside 1900–2100 shows the nearest edge). */
export function clampMonth(date: GregorianDate): MonthRef {
  if (date.year < firstYear) return { year: firstYear, month: 1 };
  if (date.year > lastYear) return { year: lastYear, month: 12 };
  return { year: date.year, month: date.month };
}

export interface DayInfo {
  gregorian: GregorianDate;
  myanmar: MyanmarDate;
  sabbath: boolean;
  sabbathEve: boolean;
  /** Ids of the package's holy days on this date (HOLY_DAYS). */
  holyDayIds: string[];
}

export function dayInfo(myanmar: MyanmarDate, rule: RuleChoice): DayInfo {
  const r = ruleOf(rule);
  return {
    gregorian: myanmar.gregorian,
    myanmar,
    sabbath: isSabbath(myanmar, r),
    sabbathEve: isSabbathEve(myanmar, r),
    holyDayIds: holyDaysOn(myanmar).map((h) => h.id),
  };
}

export interface MonthView {
  ref: MonthRef;
  /** Empty cells before day 1, for a week that starts on Sunday. */
  leading: number;
  days: DayInfo[];
  /** The Myanmar and Sasana year (and watat or not) of the first and last day: the year changes at Thingyan. */
  years: { myanmarYear: number; sasanaYear: number; isWatat: boolean }[];
}

/** Throws `CalendarRangeError` outside 1900–2100 (or for an invalid month). */
export function monthView(ref: MonthRef, rule: RuleChoice): MonthView {
  if (!inRange(ref))
    throw new CalendarRangeError(
      `${ref.year}-${ref.month} is outside ${firstYear}–${lastYear}`,
    );
  const days = gregorianMonth(ref.year, ref.month).map((d) => dayInfo(d, rule));
  const years: MonthView['years'] = [];
  for (const { myanmar } of days) {
    const last = years.at(-1);
    if (last?.myanmarYear === myanmar.myanmarYear) continue;
    years.push({
      myanmarYear: myanmar.myanmarYear,
      sasanaYear: myanmar.sasanaYear,
      isWatat: myanmar.isWatat,
    });
  }
  return {
    ref,
    leading: days[0]!.myanmar.weekday,
    days,
    years,
  };
}

/**
 * The next Sabbath days on or after `from`, at most `count`, looking at most `within` days ahead,
 * and never past 31 December 2100.
 */
export function nextSabbaths(
  from: GregorianDate,
  rule: RuleChoice,
  count = 8,
  within = 70,
): DayInfo[] {
  const out: DayInfo[] = [];
  if (from.year < firstYear || from.year > lastYear) return out;
  let day = fromGregorian(from.year, from.month, from.day);
  for (let i = 0; i <= within && out.length < count; i++) {
    const info = dayInfo(day, rule);
    if (info.sabbath) out.push(info);
    if (
      day.gregorian.year === lastYear &&
      day.gregorian.month === 12 &&
      day.gregorian.day === 31
    )
      break;
    day = addDays(day, 1);
  }
  return out;
}

export const sameDate = (a: GregorianDate, b: GregorianDate): boolean =>
  a.year === b.year && a.month === b.month && a.day === b.day;

/** `2026-12-16`, for a `<time dateTime>` and for test ids. */
export const isoDate = (d: GregorianDate): string =>
  `${String(d.year).padStart(4, '0')}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
