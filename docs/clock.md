# Clock mini app

**Status:** built 2026-12-12 behind `PUBLIC_MINI_APPS`, like the other mini apps. Not linked, indexed or announced until the go-live checks in section 8 are done.

**Why:** the Meditation Bell shows the device's date, time and zone under its timer, but there is no plain clock. People who sit, teach or join Zoom classes across Pacific and Myanmar time want a calm, large, customisable clock that shows the zone in plain words and the sun's rise and set. Like every mini app it needs no sign-in, sends nothing to a server and keeps its settings in the browser.

---

## 1. Decisions (2026-12-12)

| Decision           | Choice                                                                                                                                                                                   | Notes                                                                                                                                                                                                                           |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Name and address   | **Clock**, `/<locale>/mini-apps/clock/`                                                                                                                                                  | The request said "word clock"; it describes a numeric clock, so this is a normal clock. Rename if a spelled-out time was meant.                                                                                                 |
| Language           | **English labels and Western digits in both locales**; Burmese warning, alerts, notices and errors                                                                                       | The bell's rule ([meditation-bell.md](meditation-bell.md) §7.1, design-guide §9 "Language exception"). The full-screen battery warning uses the Burmese wording supplied for Clock.                                             |
| Time               | The browser's clock, **12-hour with AM/PM and seconds** by default                                                                                                                       | 24-hour and no seconds are settings.                                                                                                                                                                                            |
| Zone line          | `Pacific Standard Time`: the **long** zone name for the date shown, with no offset in it                                                                                                 | Never an IANA id (`America/Los_Angeles`). Settings: Long (default), Short (`PST`, or the long name where Intl has no abbreviation), Offset only (no zone line). Changed 2026-12-13.                                             |
| Offset             | `GMT -08:00` (a space, the sign, hours and minutes), always shown at the top right of the card, on the same line as the location name (alone when the Current Location card has no name) | Changed 2026-12-13 from `GMT-0800` inside the zone line.                                                                                                                                                                        |
| Date               | `Saturday, December 12, 2026`                                                                                                                                                            | Changed 2026-12-13 from `Sat Dec 12 2026`.                                                                                                                                                                                      |
| Looks              | **Soft**, **Tonal**, **Flat**, picked by detecting the device, changeable in Settings. Light by day and dark by night, with no Appearance setting (2026-12-12)                           | Neutral names. No platform or company name in any label, message key, class, file name or metadata (§3).                                                                                                                        |
| Sunrise and sunset | **On by default**, switch off in Settings                                                                                                                                                | Computed in the browser; no service.                                                                                                                                                                                            |
| Full screen        | A button before Add clock opens a battery warning, then shows only the clocks and requests a Screen Wake Lock where supported                                                            | Suggests plugging in; tap anywhere to reveal the temporary exit button (an exit icon and the words "Exit full screen"), or press Esc. The wake lock is released on exit and requested again when a hidden page becomes visible. |
| Location           | **Approximate from the time zone by default**; "Use my location" (opt-in) or typed latitude and longitude                                                                                | Coordinates never leave the device (§5).                                                                                                                                                                                        |
| Storage            | `localStorage` key `winmetta.clock`, versioned, Zod-validated                                                                                                                            | Like the bell ([meditation-bell.md](meditation-bell.md) §6.1).                                                                                                                                                                  |
| Analytics          | Cookieless counts of settings and location use; never coordinates, zone, time or typed text                                                                                              | [analytics.md](analytics.md) §3, questions 62–64.                                                                                                                                                                               |

Out of scope: alarms and timers (the bell has them), a native or installable app. A second time zone and more clocks are planned in [world-clock.md](world-clock.md).

---

## 2. Time and zone

`lib/clock/format.ts` formats with luxon in `en-US` and never prints the zone id. Checked with `Intl` on 2026-12-12: the long name follows the date (Pacific Standard Time in December, Pacific Daylight Time in July); the short name is an abbreviation only where the locale has one (PST, EDT), and otherwise is the offset (`GMT+8`, `GMT+6:30` for Singapore, Yangon); Yangon's long name is "Myanmar Time". The setting's help says so. The offset is written `GMT` plus `±hhmm` as the bell does, so half-hour zones read `+0630`, `+0530`, `+0545`. Pacific time is `GMT-0800`; `GMT+0800` is Singapore.

The clock repaints on the second boundary and catches up when a hidden tab wakes. A visually hidden polite live region changes once a minute, so a screen reader does not read every second.

## 3. The three looks

Names are **Soft**, **Tonal** and **Flat**. They are modelled loosely on the clock apps of the three common device families, but the UI, messages, classes and files carry no platform name. Only this section names them, as design rationale.

| Look  | Modelled on       | Traits                                                                                                     |
| ----- | ----------------- | ---------------------------------------------------------------------------------------------------------- |
| Soft  | iPhone, iPad, Mac | Centred, thin to medium digits, no card, pure black in the dark theme, rounded system font, 10–12 px radii |
| Tonal | Android           | A tonal card, large regular digits, 28 px card radius, small AM/PM                                         |
| Flat  | Windows 11        | Left-aligned, light digits, 8 px containers and 4 px controls, flat tinted base                            |

- **Detection** (`lib/clock/platform.ts`, pure): `userAgentData.platform` where present (Chromium only), then the user agent (iPhone, iPad, Android, Windows), then `MacIntel` with touch points as iPad. iPhone, iPad and Mac give Soft; Android gives Tonal; Windows and everything else give Flat. No high-entropy client hints are requested. A look chosen in Settings always wins.
- **Fonts:** system stacks only (`system-ui`, `ui-rounded`, Roboto, Segoe UI Variable), ending in a Myanmar-capable font. No platform font is bundled or served (Apple's font licence bars SF in web content, Segoe UI Variable and Google Sans have no web licence). Digits are tabular so the clock does not jitter.
- **Colour:** each look has its own light and dark palette in `styles/clock.css` (our own values), an exception to "use the `--mini-*` variables" in design-guide §9 because the looks differ by palette. **Light means day and dark means night** (decided 2026-12-12): there is no Light or Dark setting and the device's own light or dark setting is not used. The card's `data-phase` is `day` or `night` from `lib/clock/daynight.ts`. The clock for the visitor's own place uses the real sunrise and sunset (the saved or approximate place of section 5, and it keeps working when "Show sunrise and sunset" is off); a clock with no place, and any place where the sun stays up or down all day, uses fixed hours, day from 6 AM up to 6 PM by the clock there. The sun's day is the solar date at the longitude, so a zone far from its own longitude is not a day out. Before the clock has mounted the card has no colour, so a light card does not flash at night. A change at sunrise or sunset is immediate, with no fade (see Motion).
- **Motion:** none. The Windows guidance gives 167 and 250 ms eased transitions, but a colour fade on first paint showed as a flash on load, and the calm rule (design-guide §7) says nothing else animates.
- **Evidence:** Windows type, shape, material and motion come from Microsoft's published guidance. Android and iOS traits are inferred from secondary sources (Material's and Apple's pages could not be read), so each look is compared with a real screenshot of its device's clock before go-live. Apple's guidelines bar copying its typefaces and site design; imitating a general look with CSS and neutral names is the course taken here. This is not legal advice.

## 4. Settings

A **Settings** button with a gear and a chevron sits under the clock, like the meditation bell's; the pattern is in [design-guide.md](design-guide.md) §9 "Settings panel". The panel opens above it, with a circled cross at its top end (the same as the Feedback dialog's) that closes it and returns focus to the button; the chevron points up while the panel is closed and down while it is open.

Look (Automatic, Soft, Tonal, Flat); Time format (12-hour, 24-hour); Show seconds; Show date; Time zone name (Long, Short, Offset only); Show sunrise and sunset; Location (Approximate, Use my location, Enter latitude and longitude); Reset settings. The location rows stay enabled when sunrise and sunset is off, because the place also sets the day and night colours (section 3).

The **Full screen** button appears before **Add clock**. Before entering, a dialog explains battery use, suggests plugging in and says how to exit. Full screen hides the mini-app header, footer and clock controls, expands the clocks to the screen, and asks the browser to keep the display awake with the Screen Wake Lock API where supported. A tap or click reveals a text button at the top right for six seconds (an exit icon and "Exit full screen", at least 44 px high; in Burmese **ထွက်ရန် (full screen)**, the words "full screen" kept in English on purpose; this button is the one exception to the English-only buttons of §1, decided 2026-12-15); **Esc** exits immediately. The wake lock is released on exit and reacquired when the page becomes visible again. Browser support and device policy can still prevent the screen from staying awake.

## 5. Sunrise, sunset and location

- `lib/clock/sun.ts` is the public NOAA solar algorithm, tested against published reference times. Polar day and night return no times and the app says "Sun stays up today" or "Sun stays down today". It is recomputed when the date changes.
- Why not a library: `suncalc`'s npm metadata has no licence field (its GitHub page says BSD-2-Clause), and the algorithm is about sixty lines. Revisit if accuracy needs it.
- **Approximate default:** `lib/clock/zone-points.generated.json` holds one point per time zone from the tz database `zone.tab` (public domain), made by `scripts/generate-zone-points.mjs` and committed. The device's zone id is only looked up, never shown. It can be several minutes off in wide zones (about 4 minutes per degree of longitude), so the row says "approximate".
- **Use my location:** the button asks the browser for permission (HTTPS needed). The site’s Permissions-Policy permits geolocation for its own origin, while the browser still asks for the visitor’s permission. The result is rounded to two decimals (about 1 km) and saved on the device. A refusal keeps the previous location and shows an alert in English and Burmese.
- **Typed coordinates** are checked (latitude −90 to 90, longitude −180 to 180) and saved.
- Coordinates are never sent anywhere, never put in a URL, never in an analytics property. The Settings page has a "Clock data" row with a Clear button; Reset settings inside the app also removes the location.

## 6. Storage

`winmetta.clock`, a JSON object with a `version`, validated on read; an unreadable value is kept under `winmetta.clock.backup` with a notice (never deleted). Every field is optional so older saves load. The Settings page Reset does not clear it; the separate "Clock data" row does, because saved coordinates are personal.

## 7. Analytics

Events are built by `lib/clock/events.ts`, fixed values only ([analytics.md](analytics.md) §3, questions 62–64): `clock_look_change` (`look`), `clock_setting_change` (`setting`, `value`), `clock_location_set` (`method`), `clock_location_error` (`reason`), `clock_settings_reset`. Never coordinates, the zone, the time or typed text. A unit test checks every event carries fixed values only, and an end-to-end check that no request to the tracker carries coordinates.

## 8. Tests and go-live

- **Unit:** the zone line across zones and dates (Pacific and Eastern across the daylight change, Singapore, Yangon, Kolkata, Kathmandu, London; never a `/`); detection across real user-agent shapes; the solar algorithm against reference values, including polar day and night; the storage schema; the events.
- **End to end:** both locales load without console errors; a fixed instant and time zone give the exact zone line and sun times; the detected look and the saved override; settings survive a reload; the sunrise switch; granting and refusing location; full-screen warning, shell and controls hiding, Wake Lock request, temporary exit control and Esc exit; no coordinates reach the tracker.
- **Go-live:** the Burmese review is done (2026-12-13) and `PUBLIC_MINI_APPS` is already on in production. Still open: a screenshot comparison of each look with its device, and keyboard and reduced-motion checks.
