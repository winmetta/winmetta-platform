# Sabbath and Holy Days mini app

**Status:** built 2026-12-15 behind `PUBLIC_MINI_APPS` (Beta), like the other mini apps. **Teacher review is pending** for the Sabbath convention and the holy-day list; until teachers confirm them the page says so (section 6). Slug `sabbath-calendar`, address `/<locale>/mini-apps/sabbath-calendar/`.

**Why:** people who keep Sabbath (ဥပုသ်နေ့) days want a calm, free calendar that shows them for each month with the Myanmar date on every day, without signing in. The calendar engine is the Win Metta package [`@winmetta/myanmar-calendar`](https://github.com/winmetta/mmcal-ts) (a TypeScript port of Yan Naing Aye's mmcal, Cool-Emerald algorithm; its `docs/algorithm.md` and `docs/oracle.md` describe the method and what was checked). This app is its first user and the only engine; nothing else computes a date.

---

## 1. Decisions (2026-12-15)

| Decision | Choice | Notes |
| --- | --- | --- |
| Name | **Sabbath and Holy Days**; Burmese **ဥပုသ်နေ့ ပြက္ခဒိန်** | Title Case in English (design-guide §9). The Burmese name was reviewed with Gemini (section 8). |
| Scope of version 1 | A Gregorian month view with the Myanmar date on each day, a list of the month's special days and the next Sabbath days | Narrow on purpose: no reminders, no export, no Thingyan or public holidays. |
| Sabbath rule | Default: **four days a month** (`RULE_MMCAL`: waxing 8, full moon, waning 8, new moon). Option: **six days** (`RULE_WITH_FOURTEENTH`, adds waxing 14 and waning 14) | Shown as a two-way choice above the calendar, with the days each rule uses in plain words. Teachers may still change the default. |
| Holy days | The package's `HOLY_DAYS` table (Kason, Waso, Thadingyut, Tazaungmon and Tabaung full moons), names only | No descriptions are written here. In a watat year only the second Waso full moon is listed (the package's rule). |
| Highlight | Sabbath: filled; Sabbath eve (`isSabbathEve`): dashed frame; holy day: a bigger amber star (`--sabbath-holy`) and an amber bar along the bottom of the cell; today: heavy red outline (`--danger`) | Never colour alone; each day has screen-reader text with the full date, the Myanmar date and the marks. |
| Range | 1900–2100, the package's `SUPPORTED_RANGE` | At the edge Previous or Next is disabled with a notice; a year typed outside the range gives an error and keeps the month shown. |
| Today | The device's own calendar date (`todayOf`), never a timestamp | The page is empty until mounted (the server does not know the visitor's date). |
| Where it appears | Last tile of the Mini Apps listing | Registry entry `sabbath-calendar`, status `beta`. |
| Language | Fully translated (`en`, `my`) | Short weekdays are the English three letters (Sun to Sat) in both languages, by the owner's decision of 2026-12-16 (they replaced နွေ, လာ, ဂါ…); screen readers still hear the full Burmese weekday. Western digits for dates and years in both languages; the package supplies Myanmar month names and fortnight labels (which use Myanmar digits in `my`). |
| Settings panel | None: the rule choice is core to what the calendar shows, so it is a visible choice above the grid, not in a Settings panel | Revisit if more settings arrive. |

## 2. What a day shows

Gregorian day number, a moon symbol (empty = new moon, half = waxing or waning, full = full moon), the day of its fortnight, a star on a holy day, and the Myanmar month name on the first day of a Gregorian or Myanmar month. The heading shows the Myanmar year, the Sasana year and whether the year is watat (leap); a month that holds Thingyan shows both years.

## 3. Code

- `apps/web/src/lib/sabbath-calendar/calendar.ts`: pure wrapper over the package (`monthView`, `nextSabbaths`, `shiftMonth`, `clampMonth`, `todayOf`, rule mapping). `CalendarRangeError` is thrown for a month outside 1900–2100 and re-exported.
- `storage.ts`: the saved rule. `events.ts`: analytics builders (section 7).
- `apps/web/src/components/sabbath-calendar/SabbathCalendarIsland.tsx`, `apps/web/src/styles/sabbath-calendar.css` (shared `--mini-*` colours), page `apps/web/src/pages/[locale]/mini-apps/sabbath-calendar/index.astro`, messages `miniAppSabbath*`, `sabbath*`, `privacySabbath*`.

## 4. Look

Shared `mini-*` look (design-guide §9), 44 px controls (Month and Year the same height), Previous, Today and Next in a compact 36 px row at the end of the month heading line (wrapping under it, right-aligned, when too narrow), Previous and Next as `.mini-step` buttons with chevrons (design-guide §9), Today as a jump button (`.mini-button--jump`, design-guide §9; the app has no primary action), two help lines in a row as separate paragraphs, extra Burmese line height (design-guide §9), a 7-column table that fits 320 px, light palette only (the site has no dark mode). The list of special days repeats the grid in words, for narrow screens and screen readers.

**Help article.** `SabbathHelpDialog.astro` is a modal with seven topics (Sabbath days, moon phases, Myanmar year, Sasana year, watat years, full-moon holy days, why a date can differ), plain text from the `sabbathHelp*` messages. A link at the end of the intro opens it (`#help`, or `#help=<topic>`, e.g. `#help=watat`); Back or Escape closes it. Holy days are named, not explained, until teachers confirm the list. The Burmese text was reviewed with Gemini (2026-12-16; 10 of 12 suggestions applied) and still needs reader review.

## 5. Storage

`localStorage` key `winmetta.sabbath-calendar`: `{"version":1,"rule":"four"|"six"}`. Anything unreadable or unknown means the four-day rule. No sign-in, nothing sent to a server. The Settings page does not have a row for it (it holds no personal data).

## 6. The honest note

On the page: the dates are calculated (Cool-Emerald algorithm), not an official calendar; a day may differ by one from a printed calendar; future years are predictions; the Sabbath convention and the holy-day list are awaiting confirmation by teachers and are not authoritative; official public holidays are not included. Do not soften this before teachers have reviewed it.

## 7. Analytics

Cookieless events built by `lib/sabbath-calendar/events.ts`, fixed words only ([analytics.md](analytics.md) §3, questions 68–70): `sabbath_month_change` (`move`: `previous`, `next`, `today`, `jump`), `sabbath_rule_change` (`rule`: `four`, `six`), `sabbath_range_edge` (`edge`: `first`, `last`, `outside`). Never a date, year or month. A unit test checks every property is a fixed word, and an end-to-end test checks that no digit or date reaches the tracker.

## 8. Tests and go-live

- **Unit:** the wrapper (the Waso full moon of 20 July 2024 is a Sabbath and a holy day, its eve the day before; four and six-day counts; the 14th only under the six-day rule; Myanmar and Sasana year; month shifting across a year end; both edges; `CalendarRangeError`; next Sabbath days), the stored rule, the events.
- **End to end** (`apps/web/tests/sabbath-calendar.spec.ts`, device date fixed to 16 December 2026): both locales without errors, the Sabbath days and eve of December 2026, the next-days list, keyboard month moves, the rule switch and its persistence, a damaged saved value, holy-day names, the range edges, the honest note, 320 px, and the tracker check.
- **Language:** the Burmese wording was reviewed with Gemini (`gemini-language-review`) before the PR; seven findings were checked one by one and applied (a missing negative in "before relying", a missing "in", "practise" for a teacher's convention, a repeated နေ့, "sign-in" as အကောင့်ဝင်, a stiff phrase in the Privacy text, and "end" for "edge"); analytics keeps the word the Clock Privacy text already uses. No Pāḷi term or teacher's wording was changed on Gemini's word.
- **Go-live:** `PUBLIC_MINI_APPS` is already on in production, so **merging publishes the page**. Still open: teacher confirmation of the Sabbath convention and holy days, and a printed-almanac comparison for years beyond the two printed 2026–2027 moon-date calendars already checked in the package.
