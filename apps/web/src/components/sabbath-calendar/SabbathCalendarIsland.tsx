// The Sabbath Calendar (docs/sabbath-calendar.md): a month view with the Myanmar date on every day, the
// Sabbath days, Sabbath eves and full-moon holy days highlighted, and a list of the next Sabbath days.
// The calendar engine is @winmetta/myanmar-calendar; nothing leaves the browser.
import { useEffect, useMemo, useState } from 'react';
import {
  fortnightLabel,
  monthNameOf,
  weekdayName,
  HOLY_DAYS,
  type Weekday,
} from '@winmetta/myanmar-calendar';
import type { MessageKey } from '../../i18n/messages';
import { format } from '../../i18n/messages';
import { track } from '../../lib/analytics';
import { numberingSystemOf } from '../../lib/library-url';
import { ChevronLeftIcon, ChevronRightIcon, ExternalLinkIcon } from '../icons';
import {
  clampMonth,
  firstYear,
  inRange,
  isFirstMonth,
  isLastMonth,
  isoDate,
  lastYear,
  monthView,
  nextSabbaths,
  ruleChoices,
  sameDate,
  shiftMonth,
  todayOf,
  defaultRule,
  type DayInfo,
  type GregorianDate,
  type MonthRef,
  type RuleChoice,
} from '../../lib/sabbath-calendar/calendar';
import {
  monthChange,
  rangeEdge,
  ruleChange,
  sourceClick,
  type CalendarEvent,
} from '../../lib/sabbath-calendar/events';
import { loadRule, saveRule } from '../../lib/sabbath-calendar/storage';

/** Every `sabbath*` message, passed in by the page. */
export type Labels = Record<Extract<MessageKey, `sabbath${string}`>, string>;
type Language = 'en' | 'my';
type Message = { kind: 'status' | 'error'; text: string };

const monthKeys = [
  'sabbathMonth1',
  'sabbathMonth2',
  'sabbathMonth3',
  'sabbathMonth4',
  'sabbathMonth5',
  'sabbathMonth6',
  'sabbathMonth7',
  'sabbathMonth8',
  'sabbathMonth9',
  'sabbathMonth10',
  'sabbathMonth11',
  'sabbathMonth12',
] as const satisfies readonly (keyof Labels)[];

const weekdayKeys = [
  'sabbathDay0',
  'sabbathDay1',
  'sabbathDay2',
  'sabbathDay3',
  'sabbathDay4',
  'sabbathDay5',
  'sabbathDay6',
] as const satisfies readonly (keyof Labels)[];

const send = (event: CalendarEvent) => track(event.name, event.data);

export default function SabbathCalendarIsland({
  labels,
  locale,
}: {
  labels: Labels;
  locale: Language;
}) {
  // Empty until mounted: the server does not know the visitor's date.
  const [today, setToday] = useState<GregorianDate>();
  const [rule, setRule] = useState<RuleChoice>(defaultRule);
  const [ref, setRef] = useState<MonthRef>({ year: 2026, month: 1 });
  const [yearText, setYearText] = useState('');
  const [message, setMessage] = useState<Message>();
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    const date = todayOf(new Date());
    setToday(date);
    const start = clampMonth(date);
    setRef(start);
    setYearText(String(start.year));
    setRule(loadRule());
  }, []);

  const monthLabel = (r: MonthRef) =>
    `${labels[monthKeys[r.month - 1]!]} ${r.year}`;

  function show(next: MonthRef, event?: CalendarEvent) {
    setRef(next);
    setYearText(String(next.year));
    setMessage(undefined);
    setAnnouncement(format(labels.sabbathShowing, { month: monthLabel(next) }));
    if (event) send(event);
  }

  function move(by: 1 | -1) {
    const next = shiftMonth(ref, by);
    if (next === ref) return;
    show(next, monthChange(by === 1 ? 'next' : 'previous'));
  }

  function jump(next: MonthRef) {
    if (!inRange(next)) {
      setMessage({
        kind: 'error',
        text: format(labels.sabbathRangeOutside, {
          first: firstYear,
          last: lastYear,
        }),
      });
      // Back to the year shown, so leaving the box does not report the same slip twice.
      setYearText(String(ref.year));
      send(rangeEdge('outside'));
      return;
    }
    show(next, monthChange('jump'));
  }

  function chooseRule(next: RuleChoice) {
    if (next === rule) return;
    setRule(next);
    send(ruleChange(next));
    setMessage(
      saveRule(next)
        ? undefined
        : { kind: 'error', text: labels.sabbathNoStorage },
    );
  }

  // The range edge is announced once when the reader arrives at it (Previous or Next is then disabled).
  const atFirst = isFirstMonth(ref);
  const atLast = isLastMonth(ref);
  useEffect(() => {
    if (!today) return;
    if (atFirst) send(rangeEdge('first'));
    if (atLast) send(rangeEdge('last'));
  }, [atFirst, atLast, today]);

  const view = useMemo(() => monthView(ref, rule), [ref, rule]);
  const upcoming = useMemo(
    () => (today ? nextSabbaths(today, rule) : []),
    [today, rule],
  );

  const holyName = (id: string) =>
    HOLY_DAYS.find((h) => h.id === id)?.names[locale] ?? id;

  /** The Myanmar date in words: month and the day of its fortnight ("Waso, Waxing 8"). */
  const myanmarText = (d: DayInfo) =>
    `${monthNameOf(d.myanmar, locale)}, ${fortnightLabel(d.myanmar, locale)}`;

  /** Whole numbers in the interface language's digits, with no thousands separator. */
  const digits = new Intl.NumberFormat(locale, {
    numberingSystem: numberingSystemOf(locale),
    useGrouping: false,
  });

  const dateText = (g: GregorianDate) =>
    format(labels.sabbathDateLong, {
      day: g.day,
      month: labels[monthKeys[g.month - 1]!],
      year: g.year,
    });

  /**
   * The date with its weekday for the lists. English keeps the short form and Latin digits
   * ("Tue, 1 December 2026"); Burmese writes the full weekday and Burmese digits
   * ("ကြာသပတေး၊ ၁၇ ဒီဇင်ဘာ ၂၀၂၆", decided 2026-12-16).
   */
  const listDateText = (g: GregorianDate) => {
    const dayOfWeek = new Date(
      Date.UTC(g.year, g.month - 1, g.day),
    ).getUTCDay();
    const burmese = numberingSystemOf(locale) === 'mymr';
    return format(labels.sabbathDateWeekday, {
      weekday: burmese
        ? weekdayName((dayOfWeek === 0 ? 7 : dayOfWeek) as Weekday, locale)
        : labels[weekdayKeys[dayOfWeek]!],
      date: burmese
        ? format(labels.sabbathDateLong, {
            day: digits.format(g.day),
            month: labels[monthKeys[g.month - 1]!],
            year: digits.format(g.year),
          })
        : dateText(g),
    });
  };

  /** What a screen reader hears for a day (the visible cell is compact). */
  const spokenDay = (d: DayInfo, isToday: boolean) =>
    [
      `${weekdayName(d.myanmar.weekday as Weekday, locale)} ${dateText(d.gregorian)}`,
      myanmarText(d),
      d.sabbath ? labels.sabbathSabbath : '',
      d.sabbathEve ? labels.sabbathEve : '',
      ...d.holyDayIds.map(holyName),
      isToday ? labels.sabbathTodayLabel : '',
    ]
      .filter(Boolean)
      .join('; ');

  const special = view.days.filter(
    (d) => d.sabbath || d.sabbathEve || d.holyDayIds.length > 0,
  );

  const relative = (d: DayInfo) => {
    if (!today) return '';
    const days = Math.round(
      (Date.UTC(d.gregorian.year, d.gregorian.month - 1, d.gregorian.day) -
        Date.UTC(today.year, today.month - 1, today.day)) /
        86_400_000,
    );
    if (days === 0) return labels.sabbathToday;
    if (days === 1) return labels.sabbathTomorrow;
    return format(labels.sabbathInDays, { n: days });
  };

  const rows: (DayInfo | undefined)[][] = [];
  const cells: (DayInfo | undefined)[] = [
    ...Array<undefined>(view.leading).fill(undefined),
    ...view.days,
  ];
  while (cells.length % 7 !== 0) cells.push(undefined);
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));

  if (!today) {
    return (
      <p className="mini-help" data-testid="sabbath-loading">
        {labels.sabbathLoading}
      </p>
    );
  }

  // The Myanmar and Sasana years follow the interface language's digits (၁၃၈၈ in Burmese), with no
  // thousands separator. Gregorian dates keep Latin digits in the grid and headings, but the two lists use
  // Burmese digits in Burmese (docs/sabbath-calendar.md §1).
  const eraYear = (year: number) => digits.format(year);

  const yearsLine = view.years
    .map((y) =>
      format(labels.sabbathYearsLine, {
        year: eraYear(y.myanmarYear),
        sasana: eraYear(y.sasanaYear),
        type: y.isWatat ? labels.sabbathWatat : labels.sabbathCommon,
      }),
    )
    .join(' · ');

  return (
    <div className="sabbath-app" data-testid="sabbath">
      <p className="mini-help">
        {labels.sabbathIntro} <a href="#help">{labels.sabbathHelpLink}</a>
      </p>

      <div className="sabbath-jump">
        <div className="sabbath-jump-field">
          <label className="mini-label" htmlFor="sabbath-month">
            {labels.sabbathMonthSelect}
          </label>
          <select
            id="sabbath-month"
            className="mini-field"
            value={ref.month}
            onChange={(e) =>
              jump({ year: ref.year, month: Number(e.target.value) })
            }
          >
            {monthKeys.map((key, i) => (
              <option key={key} value={i + 1}>
                {labels[key]}
              </option>
            ))}
          </select>
        </div>
        <div className="sabbath-jump-field">
          <label className="mini-label" htmlFor="sabbath-year">
            {labels.sabbathYearSelect}
          </label>
          <input
            id="sabbath-year"
            className="mini-field"
            type="number"
            inputMode="numeric"
            value={yearText}
            aria-invalid={message?.kind === 'error' || undefined}
            onChange={(e) => setYearText(e.target.value)}
            onBlur={() => {
              if (yearText !== String(ref.year))
                jump({ year: Number(yearText), month: ref.month });
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter')
                jump({ year: Number(yearText), month: ref.month });
            }}
          />
        </div>
      </div>

      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
      {message && (
        <p
          className={message.kind === 'error' ? 'mini-error' : 'mini-notice'}
          role={message.kind === 'error' ? 'alert' : 'status'}
          data-testid="sabbath-message"
        >
          {message.text}
        </p>
      )}
      {(atFirst || atLast) && !message && (
        <p className="mini-notice" role="status" data-testid="sabbath-edge">
          {atFirst ? labels.sabbathRangeFirst : labels.sabbathRangeLast}
        </p>
      )}

      <section aria-labelledby="sabbath-heading" className="sabbath-month">
        <div className="sabbath-head">
          <h2 id="sabbath-heading" className="sabbath-heading">
            {monthLabel(ref)}
          </h2>
          <div
            className="sabbath-nav"
            role="group"
            aria-label={labels.sabbathNavLabel}
          >
            <button
              type="button"
              className="mini-step"
              onClick={() => move(-1)}
              disabled={atFirst}
              aria-label={labels.sabbathPrevious}
              data-testid="sabbath-previous"
            >
              <span className="mini-arrow">
                <ChevronLeftIcon />
              </span>
              {labels.sabbathPreviousShort}
            </button>
            <button
              type="button"
              className="mini-button mini-button--small mini-button--jump"
              onClick={() => show(clampMonth(today), monthChange('today'))}
              data-testid="sabbath-today-button"
            >
              {labels.sabbathToday}
            </button>
            <button
              type="button"
              className="mini-step"
              onClick={() => move(1)}
              disabled={atLast}
              aria-label={labels.sabbathNext}
              data-testid="sabbath-next"
            >
              {labels.sabbathNextShort}
              <span className="mini-arrow">
                <ChevronRightIcon />
              </span>
            </button>
          </div>
        </div>
        <p className="mini-help" data-testid="sabbath-years">
          {yearsLine}
        </p>

        <table className="sabbath-grid" data-testid="sabbath-grid">
          <caption className="sr-only">
            {format(labels.sabbathTableCaption, { month: monthLabel(ref) })}
          </caption>
          <thead>
            <tr>
              {[0, 1, 2, 3, 4, 5, 6].map((w) => (
                <th
                  key={w}
                  scope="col"
                  data-weekend={w === 0 || w === 6 || undefined}
                >
                  <span aria-hidden="true">{labels[weekdayKeys[w]!]}</span>
                  <span className="sr-only">
                    {weekdayName(w as Weekday, locale)}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, r) => (
              <tr key={r}>
                {row.map((d, c) => {
                  if (!d) return <td key={c} className="sabbath-empty" />;
                  const isToday = sameDate(d.gregorian, today);
                  const m = d.myanmar;
                  const startsMonth = m.day === 1 || d.gregorian.day === 1;
                  return (
                    <td
                      key={c}
                      className="sabbath-day"
                      data-date={isoDate(d.gregorian)}
                      data-sabbath={d.sabbath || undefined}
                      data-eve={d.sabbathEve || undefined}
                      data-holy={d.holyDayIds.length > 0 || undefined}
                      data-today={isToday || undefined}
                      data-weekend={c === 0 || c === 6 || undefined}
                      aria-current={isToday ? 'date' : undefined}
                    >
                      <span className="sr-only">{spokenDay(d, isToday)}</span>
                      <span aria-hidden="true" className="sabbath-cell">
                        <span className="sabbath-num">{d.gregorian.day}</span>
                        <span
                          className="sabbath-moon"
                          data-phase={m.moonPhase}
                        />
                        {m.moonPhase === 'waxing' ||
                        m.moonPhase === 'waning' ? (
                          <span className="sabbath-fortnight">
                            {m.fortnightDay}
                          </span>
                        ) : null}
                        {d.holyDayIds.length > 0 && (
                          <span className="sabbath-star">✦</span>
                        )}
                        {startsMonth && (
                          <span className="sabbath-mmonth">
                            {monthNameOf(m, locale)}
                          </span>
                        )}
                      </span>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>

        <ul className="sabbath-legend" aria-label={labels.sabbathLegendLabel}>
          <li>
            <span
              className="sabbath-key"
              data-kind="sabbath"
              aria-hidden="true"
            />
            {labels.sabbathSabbath}
          </li>
          <li>
            <span className="sabbath-key" data-kind="eve" aria-hidden="true" />
            {labels.sabbathEve}
          </li>
          <li>
            <span className="sabbath-key" data-kind="holy" aria-hidden="true">
              ✦
            </span>
            {labels.sabbathHolyDay}
          </li>
          <li>
            <span
              className="sabbath-key"
              data-kind="today"
              aria-hidden="true"
            />
            {labels.sabbathTodayLabel}
          </li>
        </ul>
        <p className="mini-help mini-help--small">{labels.sabbathCellHelp}</p>
      </section>

      <section
        className="mini-panel sabbath-rule"
        aria-labelledby="sabbath-rule-title"
      >
        <h2 id="sabbath-rule-title" className="sabbath-subheading">
          {labels.sabbathRuleTitle}
        </h2>
        <div
          className="mini-choices"
          role="group"
          aria-labelledby="sabbath-rule-title"
        >
          {ruleChoices.map((choice) => (
            <button
              key={choice}
              type="button"
              className="mini-choice"
              aria-pressed={rule === choice}
              data-testid={`sabbath-rule-${choice}`}
              onClick={() => chooseRule(choice)}
            >
              {choice === 'four'
                ? labels.sabbathRuleFour
                : labels.sabbathRuleSix}
            </button>
          ))}
        </div>
        <p className="mini-help" data-testid="sabbath-rule-help">
          {rule === 'four'
            ? labels.sabbathRuleFourHelp
            : labels.sabbathRuleSixHelp}
        </p>
        <p className="mini-help mini-help--small">{labels.sabbathRuleSaved}</p>
      </section>

      <section
        aria-labelledby="sabbath-days-title"
        className="sabbath-list-section"
      >
        <h2 id="sabbath-days-title" className="sabbath-subheading">
          {labels.sabbathDaysTitle}
        </h2>
        <ul className="sabbath-list" data-testid="sabbath-days">
          {special.map((d) => (
            <li key={isoDate(d.gregorian)} data-date={isoDate(d.gregorian)}>
              <span className="sabbath-list-date">
                {listDateText(d.gregorian)}
              </span>
              <span className="sabbath-list-detail">
                {myanmarText(d)}
                {' · '}
                {[
                  d.sabbath ? labels.sabbathSabbath : '',
                  d.sabbathEve ? labels.sabbathEve : '',
                  ...d.holyDayIds.map(holyName),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section
        aria-labelledby="sabbath-next-title"
        className="sabbath-list-section"
      >
        <h2 id="sabbath-next-title" className="sabbath-subheading">
          {labels.sabbathNextTitle}
        </h2>
        {upcoming.length === 0 ? (
          <p className="mini-help">{labels.sabbathNextEmpty}</p>
        ) : (
          <ul className="sabbath-list" data-testid="sabbath-next-list">
            {upcoming.map((d) => (
              <li key={isoDate(d.gregorian)} data-date={isoDate(d.gregorian)}>
                <span className="sabbath-list-date">
                  {listDateText(d.gregorian)}
                </span>
                <span className="sabbath-list-detail">
                  {myanmarText(d)}
                  {d.holyDayIds.length > 0
                    ? ` · ${d.holyDayIds.map(holyName).join(' · ')}`
                    : ''}
                  {' · '}
                  {relative(d)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section
        className="mini-panel sabbath-note"
        aria-labelledby="sabbath-note-title"
      >
        <h2 id="sabbath-note-title" className="sabbath-subheading">
          {labels.sabbathNoteTitle}
        </h2>
        <p className="mini-help">{labels.sabbathNote}</p>
        <p className="mini-help sabbath-sources">
          {(
            [
              [
                'https://github.com/yan9a/mmcal',
                labels.sabbathSourceAlgorithm,
                'algorithm',
              ],
              [
                'https://github.com/winmetta/mmcal-ts',
                labels.sabbathSourceCode,
                'code',
              ],
            ] as const
          ).map(([href, text, source]) => (
            <a
              key={href}
              onClick={() => send(sourceClick(source))}
              className="mini-link mini-source-link"
              href={href}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>{text}</span>
              <ExternalLinkIcon />
            </a>
          ))}
        </p>
        <p className="mini-help mini-help--small">{labels.sabbathPrivacy}</p>
      </section>
    </div>
  );
}
