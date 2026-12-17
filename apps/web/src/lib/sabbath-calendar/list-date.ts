import { weekdayName, type Weekday } from '@winmetta/myanmar-calendar';
import { format } from '../../i18n/messages';
import { numberingSystemOf } from '../library-url';
import type { GregorianDate } from './calendar';

type Language = 'en' | 'my';

/** The messages a list date uses: `sabbathMonth1`–`12`, `sabbathDay0`–`6`, `sabbathDateLong` and `sabbathDateWeekday`. */
type Labels = Record<string, string>;

/**
 * The date with its weekday for the lists. English keeps the short form and Latin digits
 * ("Tue, 1 December 2026"); Burmese writes the full weekday and Burmese digits
 * ("ကြာသပတေး၊ ၁၇ ဒီဇင်ဘာ ၂၀၂၆", decided 2026-12-16).
 */
export function listDateText(
  g: GregorianDate,
  locale: Language,
  labels: Labels,
): string {
  // 0 is Sunday, the same order as `Weekday` and `sabbathDay0`–`6`.
  const dayOfWeek = new Date(Date.UTC(g.year, g.month - 1, g.day)).getUTCDay();
  const burmese = numberingSystemOf(locale) === 'mymr';
  const digits = new Intl.NumberFormat(locale, {
    numberingSystem: numberingSystemOf(locale),
    useGrouping: false,
  });
  return format(labels.sabbathDateWeekday!, {
    weekday: burmese
      ? weekdayName(dayOfWeek as Weekday, locale)
      : labels[`sabbathDay${dayOfWeek}`]!,
    date: format(labels.sabbathDateLong!, {
      day: burmese ? digits.format(g.day) : g.day,
      month: labels[`sabbathMonth${g.month}`]!,
      year: burmese ? digits.format(g.year) : g.year,
    }),
  });
}
