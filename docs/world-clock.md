# World clock (Clock mini app)

**Status:** planned 2026-12-12, nothing built. It extends the [Clock](clock.md) mini app, so it stays behind `PUBLIC_MINI_APPS` with it and is not announced until the go-live checks in section 11 are done.

**Why:** people who sit, teach or join Zoom classes across Pacific, Myanmar and other zones want to see several places at once: the time there, whether it is day, and how far ahead or behind it is. The Clock shows only the device's own time. Like every mini app it needs no sign-in, sends nothing to a server and keeps its data in the browser.

---

## 1. Decisions (2026-12-12)

| Decision | Choice | Notes |
| --- | --- | --- |
| How a clock is added | Pick a **friendly time zone name** from one searchable list, then type an optional name | No country step, no city database, no IANA ids shown (`America/Chicago`); ids are matched in search only (decided 2026-12-13, see the search bullet). Explored in chat on 2026-12-12 and chosen over a GeoNames city list (about 1,400 cities, 21 KB brotli) because the city list needs attribution and a place database, and the user's wording is "name the clock" |
| The list | About **90 entries** generated from the tz database's `zonenow.tab` (91 rows on 2026-12-12) | One entry per set of clocks planned to agree from now on, so Cairo and Athens stay apart even when both read "Eastern European Time" |
| Entry label | `-08:00 Pacific Time (PST/PDT) · US, MX`: the current UTC offset in `±HH:MM` format, the friendly name, an abbreviation only where it is reliable, up to three country codes ranked by population, then `+N` | Country codes also tell apart entries that share a name; Myanmar Time is `+06:30 Myanmar Time · MM, CC` |
| Country search | A small country-name index maps "Germany" or "Sri Lanka" to its entries | Search only; there is no country step |
| Location name | Optional, any Unicode text, at most **30 visible characters** (counted with `Intl.Segmenter`) | Blank hides the location-name heading. Truncated with a CSS ellipsis on one line. Stays on the device |
| Clocks | At most **10 in total**, including the current-location clock (raised from 8 on 2026-12-13) | |
| Current-location clock | Unlabelled while it is the only clock. With two or more it shows an editable label, default "Current Location" | |
| Sunrise and sunset | Only on the current-location clock; none on other rows in the first version | Zone entries are too wide to give a sun time (Central European Time spans Madrid to Warsaw) |
| Day and night | Each row is light by day and dark by night, by the fixed 6 AM to 6 PM rule where it is; the current-location clock uses the real sun | Already built: `lib/clock/daynight.ts` ([clock.md](clock.md) §3) |
| Language | English labels and Western digits in both locales; Burmese only for alerts and notices | Same rule as the Clock ([meditation-bell.md](meditation-bell.md) §7.1) |
| Order | Sorted automatically by UTC offset, the current-location clock included: the earliest date and time first (decided 2026-12-13). No manual reordering | Rename and Remove are in |

---

## 2. What the visitor sees

- The Clock card as today, and one compact card per added clock, all in time order: the earliest date and time first, the current-location clock included (zone entries at the same offset keep the order added). Then an **Add clock** text action, and the Settings button last, above the footer. At 10 clocks the action is replaced by a muted line saying the limit is reached.
- **Add clock** opens a panel like the Settings panel ([design-guide.md](design-guide.md) §9 "Settings panel"): it scrolls into view below the sticky page header, with a search box, the filtered list of entries, then a name field prefilled with the selected zone's friendly name (30 characters) and **Add**. The name is optional; clearing it leaves the clock name blank. An info button beside **Search time zones** explains search examples and ordering. Offsets appear before the friendly names, and the full list is sorted from the earliest current offset to the latest, like the clocks. Search results are sorted by offset within each relevance group. Pressing Enter in the search box picks the first match. A search with no match says so.
- Each added row shows an optional location-name heading, the time, the date if the Clock's Date setting is on, the zone line (`Central Standard Time`) and, at the top right of the name line, the offset (`GMT -06:00`), and how it differs from here: `Today, 2 hours ahead`, `Tomorrow, 13 hours 30 minutes ahead`, `Yesterday, 5 hours behind`, `Same time`. Clearing the location name hides its heading; the zone line can still identify the time zone. Rows use the Clock's own Look and its 12/24-hour, seconds, date and zone-name settings.
- **Edit mode (decided 2026-12-13):** the pencil (Rename) and the red bin (Remove) are hidden until the visitor presses **Edit**, a button after **Add clock** that shows once there is an added clock and turns into **Done** (check icon) while editing. In edit mode every card has a pencil (the current-location one too) and the added clocks have a bin. The icons are small icon-only buttons with the accessible name and tooltip `Rename <name>` and `Remove <name>`. The bin asks first in a modal dialog ("Remove this clock?", the clock's name, Remove in the red destructive style, Cancel; Esc cancels). Edit mode ends by itself when the last added clock is removed. The current-location clock cannot be removed; it can be renamed (once there are two or more clocks). **Reset settings** in the Clock resets the display settings and the location but keeps the added clocks and names, then briefly shows an inline confirmation beside the button; the Settings page "Clock data" row removes everything.
- Search matches the name, the abbreviation and the country names, ignoring case and accents. It also matches the IANA ids of every zone in an entry (`members`) and a few old names (`Asia/Calcutta`, `Asia/Rangoon`, `Europe/Kiev`; a hand-kept list in `world-list.ts`, the full list is the tz `backward` file), with `_`, `/` and `-` read as a space or as nothing, so `America/Mexico_City`, `mexico city` and `mexicocity` all find the same entry. It also matches the names of major Myanmar cities and their old names (Mandalay, Naypyidaw, Moulmein and others; the `places` list in `world-list.ts`), which all find Myanmar Time. Name, abbreviation and country matches come first, followed by matches found through a zone id or a place name; entries in each group are sorted by current UTC offset, earliest to latest. The displayed offset can change with daylight saving time. An id is never shown, because it names one city while an entry covers several zones. `clock_world_search` is sent once when the visitor leaves the search box, and `clock_world_limit` when an add reaches the limit.

## 3. The zone list and its data

- **Source:** `zonenow.tab` from the tz database ([data.iana.org](https://data.iana.org/time-zones/tzdb/zonenow.tab), public domain). Its header says each row is a zone "where civil timestamps are predicted to agree from now on", sorted by offset, and that the format is experimental, so the generator must fail loudly if it cannot read it. `zone.tab` (also public domain) gives the country of each zone. Neither file is in the macOS system tz folder, so the generator takes `--tzdb <dir>` pointing at an unpacked tzdb release and records the release in the output.
- **Generator:** `apps/web/scripts/generate-world-zones.mjs` writes `src/lib/clock/world-zones.generated.json`, committed, no network in builds (like `generate-zone-points.mjs`). Each entry holds the representative zone id (stored and used, never shown; it is the zone with the most city dwellers, so the entry is named after it), the friendly name, an optional abbreviation, the winter and summer offsets, the country codes ranked by population, and every `zone.tab` zone that behaves the same, so a saved zone is found. Search words are built in the browser from the name, abbreviation and country names.
- **Friendly names are frozen at build time**, not read from Intl in each browser. Checked on 2026-12-12 in Node 26 (ICU 78, CLDR 48): `longGeneric` gave a friendly name for all 91 rows and none fell back to a `GMT+x` form, but the Unicode spec allows a city-based fallback ([LDML](https://unicode.org/reports/tr35/tr35-dates.html#Time_Zone_Names)) and other engines may differ. The live time still comes from the visitor's own Intl.
- **Assigning countries:** every `zone.tab` zone is matched to the zonenow row whose offsets agree over 2026 to 2030 (a weekly sample). A zone that matches no row, or two, fails the generator: that is how a tz update is caught. Country codes are the countries of the matched zones, ranked by the population of the GeoNames cities in them (the same proxy used in the exploration; the GeoNames file is read only by the generator and only the resulting order ships). Top three are shown.
- **Shared names:** on 2026-12-12 five names were used by more than one zonenow row (Pacific, Mountain and Central Time each with a Canadian city, Eastern European Time by four zones, India Standard Time with Colombo). Two rows with the same name and the same offsets over 2026 to 2030 are merged; rows that differ stay apart and the generator gives the smaller one its representative city, so no two visible entries share a name (2026-12-13: Pacific Time (Vancouver), Mountain Time (Edmonton), Central Time (Winnipeg), Eastern European Time (Cairo); in this tzdb Canada stays on daylight time from November 2026, so those clocks part ways with the US ones). Athens, Cairo, Beirut and Gaza are separate zonenow rows, so they stay apart unless the generator finds them identical over 2026 to 2030.
- **Abbreviations:** shown only where Intl's short name is not a `GMT+x` form (CST/CDT yes, India no), and checked against the abbreviation in the zonenow comment. CST and IST are ambiguous ([theory.html](https://data.iana.org/time-zones/theory.html)), so the country codes always come with them.
- **Hidden:** Antarctic stations and uninhabited zones are left out of the list. They stay in the generator output flagged `hidden`, so a saved clock still works.
- **Our own country names**, not `Intl.DisplayNames`, which returns "Myanmar (Burma)" and "Hong Kong SAR China". Myanmar is written Myanmar. Kosovo is not in the tz files and is not added: no entry names it. Crimea stays in the entry its clocks follow (Türkiye Standard Time, Moscow time) but adds no country to it, so that entry shows only the time zone name for it (decided 2026-12-13, generator option `noCountry`). No flags anywhere.
- **Staleness:** the tz database changes a few times a year (Mexico left daylight saving in 2022). A stale label never makes the time wrong, because the time uses the representative zone in the visitor's Intl. `node apps/web/scripts/generate-world-zones.mjs --tzdb DIR --geonames DIR --check` compares the committed file with a tzdb release and reports differences. It runs with the monthly dependency check, not in CI.

## 4. Time maths and display

- **Difference:** `there.offset - here.offset` in minutes, at the current instant, so half-hour and 45-minute zones (Yangon +6:30, Kolkata +5:30, Kathmandu +5:45, Chatham +12:45) are exact. Never divide hours.
- **Day label:** compare the calendar date in each zone (`toISODate()`), not the hour difference.
- **Validity:** build a `DateTime` in the zone and check `isValid` on load. Do not use `Intl.supportedValuesOf('timeZone')`: Node 26 lists the older names (`Asia/Calcutta`) and omits `Asia/Kolkata`, `Asia/Yangon` and `Asia/Kathmandu`, though Intl accepts them.
- **Zone line, time and date** reuse `formatClock(ms, options, zone)`; the zone id only picks the zone and never appears in the output.
- **Screen readers:** each row's time sits in a visually hidden polite region that changes once a minute, never every second, like the Clock.
- **Ticking:** one shared tick for the whole page, not one timer per row.

## 5. Location names

- Trim, collapse repeated whitespace, normalise to NFC, and remove control characters and invisible bidi or zero-width characters (they make a name look different from what is stored). Duplicates are allowed.
- **Length:** at most 30 graphemes with `Intl.Segmenter` (`granularity: 'grapheme'`), falling back to code points if it is missing. HTML `maxlength` counts UTF-16 units, which allows 30 English characters but only about 15 Burmese ones. Measured in Node 26: "ရန်ကုန်မြို့၊ မြန်မာနိုင်ငံ" is 27 UTF-16 units and 14 graphemes. `Intl.Segmenter` is untested in Safari and Firefox; the end-to-end spec runs in those engines where the project's Playwright setup does.
- **Display:** one line, `overflow: hidden; text-overflow: ellipsis` with `min-width: 0` on the grid cell, so a character cluster is never cut (slicing the string in JavaScript can). The full name is in the DOM for screen readers and in the Rename field. A tooltip alone does not help on phones.
- **Privacy:** names stay on the device, never in analytics, URLs or logs, and are cleared by the Settings page "Clock data" row.

## 6. Storage

`winmetta.clock` goes to **version 2** and gains `clocks`: an array of at most 9 `{ id, zone, name? }` (10 with the current-location clock) (`zone` is the representative zone id) plus `homeName?` for the renamed current-location clock. Version 1 saves load as version 2 without clocks (every field is optional, the existing Zod schema pattern). Names are cleaned again on read; the zone is only a string, so an unknown one shows the "no longer available" row. An unreadable value is kept under `winmetta.clock.backup` with a notice, as now. A saved zone that is no longer valid shows the row with its name and "This time zone is no longer available" and a Remove action; it is never shown as an id.

## 7. Analytics

Events are built by `lib/clock/events.ts`, fixed values only. They and questions 65 to 67 are in [analytics.md](analytics.md) §3 and §3.1 (added 2026-12-12, before any code):

| Event | Properties | Question it answers |
| --- | --- | --- |
| `clock_world_add` | `count` (`1` to `10`), `how` (`search`, `list`) | Do people add world clocks, and how many |
| `clock_world_remove` | none | Are clocks added and then dropped |
| `clock_world_rename` | `target` (`home`, `world`) | Are names used |
| `clock_world_search` | `result` (`some`, `none`) | Do searches find an entry; many `none` means the list or aliases miss something |
| `clock_world_limit` | none | Is 10 too few |

Never the search text, a name, a zone, a country or a time. A unit test checks every event carries only fixed values, and an end-to-end check that no typed text reaches the tracker.

## 8. Privacy page

Done (stage 5). The Clock section of the Privacy page has one more paragraph in both languages (Burmese flagged for review): the added zones and the names you give them are saved on this device only and are never sent. Its last paragraph now says Reset settings keeps the added clocks and the Settings page "Clock data" row removes everything; the analytics paragraph names the world clock counts and says names, search text and zones are never counted. The Settings row help and its confirm text name the added clocks and names.

## 9. Tests

- **Unit:** the generator on a small fixture release (every `zone.tab` zone assigned to exactly one row, an unmatched zone fails, hidden rows flagged, labels unique); the difference and day label across daylight changes and for +5:30, +5:45, +12:45; a Kiritimati and a Chatham case; name clean-up (graphemes, Burmese, emoji sequence, bidi and zero-width removal, NFC, 30 limit); the version 1 to 2 schema and a broken save; the events.
- **End to end:** both locales load without console errors; add by zone and by country name; blank name shows the zone name; a long name is cut by CSS (`scrollWidth` greater than `clientWidth`) and the full name is in the Rename field; the label of the current-location clock appears at two clocks and goes at one; the limit of 10; Remove; reload keeps everything; day and night per row with a fixed clock (`page.clock`) and several `timezoneId`s; no name or search text reaches the tracker; the Settings page row clears the clocks. The spec pins `timezoneId` so it does not depend on the machine's zone (CI runs in UTC), and waits for the island to mount before clicking.
- **Checks:** `just check` clean; the pre-commit hooks are not bypassed.

## 10. Build order

1. **Docs.** This file, the events and questions in [analytics.md](analytics.md) §3 and §3.1, and the stage list in [implementation-plan.md](implementation-plan.md) §5H.
2. **Data.** `generate-world-zones.mjs`, the committed JSON and its tests; resolve the Crimea and Kosovo choices.
3. **Libraries.** Difference and day label, name clean-up, schema version 2 and storage, events, each with unit tests.
4. **Interface.** Add panel with search, rows, Rename and Remove, the current-location label, the 10 limit, per-row day and night.
5. **Messages, Privacy and end-to-end tests.** English and Burmese messages, the Privacy paragraph, the Settings page row, the Playwright spec.
6. **Go-live.** Section 11.

Each stage is its own branch and pull request, with `local-change-review` before every commit.

## 11. Go-live checks and open points

- [x] Burmese review of the new alerts, the "no longer available" message and the Privacy paragraph (done, marked 2026-12-13).
- Screenshots at 375 px and desktop, English and Burmese, light and dark rows, with 1, 2 and 10 clocks.
- [x] The CC BY 4.0 credit line for the GeoNames population order is shown in the Add clock panel (2026-12-13).
- [x] Crimea and Kosovo decided (section 3). Still open: a check of the country names list.
- Check `Intl.Segmenter` and the friendly names in Safari and Firefox, and on a phone.
- Keyboard-only pass on the search list, reduced motion, and a screen reader that does not read every second.
- [x] `PUBLIC_MINI_APPS` is already on in production, so the Clock is live with the other mini apps (checked 2026-12-13).

## 12. Not included

Sunrise and sunset on zone rows (a per-clock latitude and longitude may follow); reordering; a city search ("Dallas", "NYC"), which needs a place database and GeoNames attribution (measured: 1,395 cities at 500,000 or more, 21 KB brotli); a meeting planner grid; alarms and timers (the Meditation Bell has them); Burmese place names.

## 13. Sources and what was not verified

- `zonenow.tab` and `zone.tab` were read on 2026-12-12; the 91-row count, the five shared names and Intl's friendly names were measured then, in one engine.
- Not verified: how other engines name the same 91 rows, `Intl.Segmenter` in Safari and Firefox, why Chicago and Winnipeg are separate zonenow rows (the generator's 2026 to 2030 comparison decides whether they merge), and the Burmese coverage of any place names (not used).
