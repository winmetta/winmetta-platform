// Analytics events of the Sabbath Calendar (docs/sabbath-calendar.md §7, analytics.md §3). Every property
// comes from a fixed list, so no date, year, month or text can reach the tracker. Pure builders; the
// island passes the result to `track`.
import type { RuleChoice } from './calendar';

export type CalendarEvent = {
  name: string;
  data: Record<string, string>;
};

export type MonthMove = 'previous' | 'next' | 'today' | 'jump';
export type RangeEdge = 'first' | 'last' | 'outside';

export const monthChange = (move: MonthMove): CalendarEvent => ({
  name: 'sabbath_month_change',
  data: { move },
});

export const ruleChange = (rule: RuleChoice): CalendarEvent => ({
  name: 'sabbath_rule_change',
  data: { rule },
});

/** The reader met the end of 1900–2100 (or typed a year outside it). */
export const rangeEdge = (edge: RangeEdge): CalendarEvent => ({
  name: 'sabbath_range_edge',
  data: { edge },
});
