import { describe, expect, it } from 'vitest';
import {
  CalendarRangeError,
  clampMonth,
  firstYear,
  inRange,
  isFirstMonth,
  isLastMonth,
  isoDate,
  lastYear,
  monthView,
  nextSabbaths,
  ruleOf,
  shiftMonth,
  todayOf,
} from './calendar';
import { RULE_MMCAL, RULE_WITH_FOURTEENTH } from '@winmetta/myanmar-calendar';

describe('rules', () => {
  it('maps the choices to the package presets', () => {
    expect(ruleOf('four')).toBe(RULE_MMCAL);
    expect(ruleOf('six')).toBe(RULE_WITH_FOURTEENTH);
  });
});

describe('todayOf', () => {
  it('takes the device date as year, month and day, not a timestamp', () => {
    expect(todayOf(new Date(2026, 11, 16, 23, 59))).toEqual({
      year: 2026,
      month: 12,
      day: 16,
    });
    expect(todayOf(new Date(2027, 0, 1, 0, 0))).toEqual({
      year: 2027,
      month: 1,
      day: 1,
    });
  });
});

describe('range', () => {
  it('covers 1900 to 2100', () => {
    expect([firstYear, lastYear]).toEqual([1900, 2100]);
    expect(inRange({ year: 1900, month: 1 })).toBe(true);
    expect(inRange({ year: 2100, month: 12 })).toBe(true);
    expect(inRange({ year: 1899, month: 12 })).toBe(false);
    expect(inRange({ year: 2101, month: 1 })).toBe(false);
    expect(inRange({ year: 2026, month: 13 })).toBe(false);
    expect(inRange({ year: 2026.5, month: 1 })).toBe(false);
    expect(inRange({ year: Number.NaN, month: 1 })).toBe(false);
  });

  it('moves a month at a time across a year end and stops at the edges', () => {
    expect(shiftMonth({ year: 2026, month: 12 }, 1)).toEqual({
      year: 2027,
      month: 1,
    });
    expect(shiftMonth({ year: 2027, month: 1 }, -1)).toEqual({
      year: 2026,
      month: 12,
    });
    const first = { year: 1900, month: 1 };
    const last = { year: 2100, month: 12 };
    expect(shiftMonth(first, -1)).toBe(first);
    expect(shiftMonth(last, 1)).toBe(last);
    expect(isFirstMonth(first)).toBe(true);
    expect(isLastMonth(last)).toBe(true);
    expect(isFirstMonth({ year: 1900, month: 2 })).toBe(false);
  });

  it('shows the nearest edge for a device date outside the range', () => {
    expect(clampMonth({ year: 1850, month: 5, day: 1 })).toEqual({
      year: 1900,
      month: 1,
    });
    expect(clampMonth({ year: 2200, month: 5, day: 1 })).toEqual({
      year: 2100,
      month: 12,
    });
    expect(clampMonth({ year: 2026, month: 5, day: 9 })).toEqual({
      year: 2026,
      month: 5,
    });
  });

  it('throws the package error for a month outside the range', () => {
    expect(() => monthView({ year: 1899, month: 12 }, 'four')).toThrow(
      CalendarRangeError,
    );
    expect(() => monthView({ year: 2026, month: 0 }, 'four')).toThrow(
      CalendarRangeError,
    );
  });
});

describe('monthView', () => {
  it('lists every day of the month with the weekday offset of the 1st', () => {
    const view = monthView({ year: 2024, month: 7 }, 'four');
    expect(view.days).toHaveLength(31);
    expect(view.leading).toBe(1); // 1 July 2024 was a Monday
    expect(view.days[0]!.gregorian).toEqual({ year: 2024, month: 7, day: 1 });
  });

  it('marks the Waso full moon of 2024 as a Sabbath and a holy day, with its eve before it', () => {
    const view = monthView({ year: 2024, month: 7 }, 'four');
    const full = view.days[19]!;
    expect(isoDate(full.gregorian)).toBe('2024-07-20');
    expect(full.myanmar.moonPhase).toBe('full');
    expect(full.sabbath).toBe(true);
    expect(full.holyDayIds).toEqual(['waso-full-moon']);
    expect(view.days[18]!.sabbathEve).toBe(true);
    expect(view.days[18]!.sabbath).toBe(false);
    expect(view.days[20]!.sabbathEve).toBe(false);
  });

  it('has four Sabbath days a month under the default rule and more under the six-day rule', () => {
    const total = { four: 0, six: 0 };
    for (const month of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
      const four = monthView({ year: 2026, month }, 'four');
      const six = monthView({ year: 2026, month }, 'six');
      const count = (v: typeof four) => v.days.filter((d) => d.sabbath).length;
      expect(count(four), `four ${month}`).toBeGreaterThanOrEqual(3);
      expect(count(four), `four ${month}`).toBeLessThanOrEqual(5);
      expect(count(six), `six ${month}`).toBeGreaterThanOrEqual(count(four));
      total.four += count(four);
      total.six += count(six);
      // Every four-day Sabbath is also a six-day Sabbath.
      four.days.forEach((d, i) => {
        if (d.sabbath) expect(six.days[i]!.sabbath).toBe(true);
      });
    }
    // About 4 and 6 days a month over the year.
    expect(total.four).toBeGreaterThan(44);
    expect(total.six).toBeGreaterThan(total.four + 15);
  });

  it('only marks a 14th as Sabbath under the six-day rule', () => {
    const four = monthView({ year: 2026, month: 12 }, 'four');
    const six = monthView({ year: 2026, month: 12 }, 'six');
    const fourteenth = (v: typeof four) =>
      v.days.filter((d) => d.myanmar.fortnightDay === 14 && d.sabbath);
    expect(fourteenth(four)).toHaveLength(0);
    expect(fourteenth(six).length).toBeGreaterThan(0);
  });

  it('reports the Myanmar and Sasana year, and both years in a month that holds Thingyan', () => {
    const december = monthView({ year: 2026, month: 12 }, 'four');
    expect(december.years).toEqual([
      expect.objectContaining({ myanmarYear: 1388, sasanaYear: 2570 }),
    ]);
    const april = monthView({ year: 2026, month: 4 }, 'four');
    expect(april.years.map((y) => y.myanmarYear)).toEqual([1387, 1388]);
    expect(typeof december.years[0]!.isWatat).toBe('boolean');
  });

  it('works at both edges of the range', () => {
    expect(monthView({ year: 1900, month: 1 }, 'four').days).toHaveLength(31);
    const last = monthView({ year: 2100, month: 12 }, 'four');
    expect(last.days.at(-1)!.gregorian).toEqual({
      year: 2100,
      month: 12,
      day: 31,
    });
  });
});

describe('nextSabbaths', () => {
  it('lists Sabbath days in order from the given date, starting with that day when it is one', () => {
    const list = nextSabbaths({ year: 2024, month: 7, day: 20 }, 'four', 4);
    expect(list).toHaveLength(4);
    expect(isoDate(list[0]!.gregorian)).toBe('2024-07-20');
    const days = list.map((d) => isoDate(d.gregorian));
    expect([...days].sort()).toEqual(days);
    expect(list.every((d) => d.sabbath)).toBe(true);
  });

  it('is shorter under the four-day rule than under the six-day rule over the same weeks', () => {
    const from = { year: 2026, month: 12, day: 16 };
    const four = nextSabbaths(from, 'four', 50, 30);
    const six = nextSabbaths(from, 'six', 50, 30);
    expect(six.length).toBeGreaterThan(four.length);
    expect(four.length).toBeGreaterThanOrEqual(3);
  });

  it('stops at the end of 2100 and is empty outside the range', () => {
    const end = nextSabbaths({ year: 2100, month: 12, day: 25 }, 'four', 8, 70);
    expect(end.every((d) => d.gregorian.year === 2100)).toBe(true);
    expect(nextSabbaths({ year: 2101, month: 1, day: 1 }, 'four')).toEqual([]);
    expect(nextSabbaths({ year: 1899, month: 1, day: 1 }, 'four')).toEqual([]);
  });
});
