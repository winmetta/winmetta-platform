# Analytics (Phase 4): privacy-first activity measurement

**Status:** planned 2026-10-26; live once the go-live change (stage 4 in [implementation-plan.md](implementation-plan.md) §5A) is deployed. The server (stage 2) has run since 2026-10-31. The tracker and the events (stage 3) are in the code, built only when `PUBLIC_ANALYTICS=true` and a website id are set, and the go-live change sets both for the production build and publishes the Privacy wording of section 8 in the same change. Until then, [prd.md](prd.md) §4.7 and [tech-architecture.md](tech-architecture.md) §4.4 describe what is live.

**Why:** the site is public and Win Metta has no view of what helps learners: which classes and retreats people look up, whether the library search finds books, whether Burmese and Chinese readers use their language. The product measures resource usage without collecting names or learner progress.

---

## Short-lived IP logging

The raw-IP rollout adds a private Caddy access log for the analytics origin and a `visitor_ip` property on individual Umami sessions. It is staged separately from the existing tracker. The site publishes the IP notice through `PUBLIC_ANALYTICS_IP_LOGGING` as part of the approved server rollout. The default Privacy page also acknowledges that older proxy error logs may contain IP addresses.

* Caddy records the peer IP, time, method, route category, status and duration. It omits request and response headers and full URLs. Requests with `DNT: 1` are skipped. Runtime error logs omit the request object. The private access files live on the encrypted root volume, outside the analytics data backups, and rotate daily with up to six days of rolled files.
* The collector receives the address from a header set by Caddy, forwards the event to Umami and then saves the IP as a custom property of the returned session. Authorized dashboard users can see the property on the session profile. It does not set a Distinct ID. Session hashes still rotate daily, but maintainers can compare the recorded IP across sessions during its retention window. A shared IP does not establish that two sessions belong to the same person.
* The nightly SQL deletes IP properties once they reach six days of age, keeping them for up to seven days under the normal schedule. Database dumps expire after 21 days and data-volume snapshots after 14 days. Run maintenance before serving a restored database so expired IP properties do not become visible again.
* The rollout and rollback require the bilingual Privacy notice and server behavior to agree. Before enabling raw collection, confirm that people with access to session-level data and server logs are authorized to see IP addresses. The two build modes and the local Caddy-to-Umami smoke test use synthetic data.

## 1. Decisions

| Decision | Choice | Notes |
| --- | --- | --- |
| Identity model | **Cookieless, daily session IDs** | No cookie, no localStorage, no fingerprinting script, no persistent visitor ID. See short-lived IP logging for the separately authorized raw-IP collection. Decided 2026-10-26. |
| Tool | **Umami, self-hosted** | MIT license, light to run (Node.js + PostgreSQL), custom events, no cookies by default. |
| Hosting | One **AWS EC2** instance (`t4g.small`, 2 GB) in the existing AWS account, defined in Pulumi, with PostgreSQL on the same instance. Changed from Lightsail on 2026-10-29 | Host `stats.app.winmetta.org`, a record in the existing `app.winmetta.org` Route 53 zone (no new zone). Decided 2026-10-26; alternatives in section 5. |
| HTTPS | **Caddy** on the instance, Let's Encrypt | Not an Application Load Balancer (about $16 a month, more than the server) and not nginx + certbot (same result, more parts). |
| Scope | `winmetta-platform` only | The retreat apps and `learn_burmese` are out of scope. |

### What cookieless means for the questions we can answer

Umami derives a visitor hash from the site, IP address, user agent and a rotating salt, and stores no ID in the browser. With the salt rotated daily, the same person on two different days looks like two visitors. So:

* **We can answer:** page views, unique visitors per day, which pages, classes, library folders, books (downloads), posts, tags and languages are used, which interface and reading languages, referrers, countries and device types, how many searches return nothing, and trends of all of these over weeks and months.
* **We cannot reliably answer:** whether the same person came back next week, a single person's journey across days, or per-learner retention. IP addresses can be compared during their retention window, but networks and devices may share or change addresses. The candidate measures in [prd.md](prd.md) §6 that need this (return-to-learn, bridge-to-community) stay unmeasured on the server. If a learner-progress feature is built later, progress stays **on the learner's own device** (IndexedDB, [tech-architecture.md](tech-architecture.md) §4.3), not sent to us.
* **Not decided, and not built:** an opt-in "recognize me across visits" ID (a random UUID kept in the browser only after the visitor agrees, passed to Umami as a distinct ID). It would add a consent banner, change the Privacy promise and need a legal check, so it is a separate decision for a later phase if per-visitor continuity is ever needed.

## 2. Tools considered

Vendor facts below come from 2026 third-party comparisons and vendor pages; verify prices and defaults on the vendor's site before relying on them (checked 2026-10-26).

| Tool | Type | Cross-day identity | Operations | Verdict |
| --- | --- | --- | --- | --- |
| **Umami** | Open source (MIT), self-host or cloud (free tier about 100K events a month; Pro from about $20 a month) | None by default; optional customer-supplied distinct ID | Node.js + PostgreSQL | **Chosen.** Light, permissive license, custom events and funnels, same features self-hosted or cloud. |
| Plausible | Open source (AGPL) or cloud from about $9 a month | None by design (daily salt) | Self-host needs PostgreSQL + ClickHouse; Community Edition lacks some features | Good and simpler dashboards, but heavier to host and no free cloud tier. Fallback if Umami disappoints. |
| Matomo | Open source (GPL), self-host free, cloud from about $26 a month | Cookie-based or configurable | PHP + MySQL | Closest to Google Analytics; larger, and some features are paid plugins. More than we need. |
| PostHog | Open source (MIT), cloud with a free tier (about 1M events a month) | `memory` mode or server-side daily hash; `identify()` turns IDs into personal data | Self-hosting wants roughly 16 GB RAM | Product-analytics suite (replay, flags); overkill, and its strengths conflict with our principles. |
| Cloudflare Web Analytics | Free hosted | None | None | No custom events, so it cannot answer the questions above. |
| Fathom, Simple Analytics | Paid hosted (about $15–20 a month and up) | None | None | Fine privacy, but closed source and a recurring cost for what Umami does free. |
| Mixpanel, Amplitude | Paid hosted (free tiers about 1–2M events) | Persistent user IDs | None | User-level tracking conflicts with the mission; not considered further. |
| Google Analytics | Free hosted | Cookies, Google profiles | None | Rejected: data goes to an advertising company. |

Cloud option for Umami (Hobby/Pro) remains a fallback if self-hosting stops being practical; moving between self-hosted and cloud does not change the tracker or events.

## 3. What we collect

Browser events use non-identifying properties and omit text the visitor types. The analytics server handles IP addresses as described above.

| Area | Events (name: properties) |
| --- | --- |
| All pages | Automatic page view: path (no query string), referrer (sanitized, see section 4), interface locale (`en`, `my`), plus what Umami derives itself and the Privacy page discloses: country, region, city, browser, operating system, device type, browser language, time of day. Screen size is **not** kept (removed in the tracker's before-send hook and scrubbed nightly). Region and city **are** kept for 13 months (decided 2026-11-08, to plan class times); the server looks them up from the IP address, and they are reported only as totals, never for a group under 10 |
| Classes | `class_zoom_join_click`: class id, `source` (`schedule`, `next`, `class_page`); `class_detail_open`: class id (only if a class opens in a panel; separate pages are covered by page views); `class_timezone_change`: zone (only while the schedule has a time-zone control) |
| Retreats | `retreat_link_click`: retreat id, `kind` (`register`, `zoom`, `info`, `external`); `retreat_archive_open`: retreat id |
| Library | `library_search`: result count bucket, `script` (`my`, `latin`, `mixed`), `similar_shown` (true or false), `zawgyi_suspected` (true or false, decided in the browser; never the text); `library_result_click`: position bucket (1, 2–3, 4–10, more), `kind` (`exact`, `similar`); `library_tag_filter`: tag id; `library_folder_open`: folder id; `library_pdf_download`: book id, `from` (`search`, `folder`, `other`); `book_search` (search inside PDFs, only when `PUBLIC_BOOK_SEARCH` is on): `results` count bucket and `script` (`my`, `latin`, `mixed`, `other`), sent once when a search returns, never the words; `book_search_result_click`: `kind` (`open`, `copy`) |
| Dhamma Posts | `post_open`: post id, `langs` (languages shown, for example `my,en`); `post_language_change`: new set; `post_filter`: tag slug; `post_search`: result count bucket, `script`; `post_result_click`: position bucket; `post_share`: `kind` (`index`, `tag`, `post`); `post_print`: post id; `post_reaction`: `post` (the post id), `kind` (`sadhu`; planned, see [feedback.md](feedback.md) §4); `post_end_reached`: post id (once per page view, when the end of the post scrolls into view; a post short enough to fit on screen reports it at once) |
| Feedback (live since 2026-11-16) | `feedback_open`: `ctx` (`post`, `class`, `library`, `general`); `feedback_submit`: `ctx`, `type` (from the fixed list for that context), `ok` (true or false); `mini_app_love` (the "I find this app useful" button in a mini app's feedback box, at most once per app per page view): `app` (the mini app's path, e.g. `mini-apps/pali-dictionary/`). Never the message, the reply address or the page text ([feedback.md](feedback.md) §6) |
| Mini apps (timer, schedule and CSV events; [meditation-bell.md](meditation-bell.md) §11) | `bell_timer_start`: `mode` (`countdown`, `alarm`), `length` bucket (1–5, 6–15, 16–30, 31–60, 61–120, more minutes), `from` (`preset`, `custom`, `time`), `start_bell` (true or false); `bell_timer_end`: `mode`, `how` (`rang`, `reset`, `cleared`, `missed`); `bell_ring_now`: `view` (`timer`, `schedule`); `bell_sound_change`: `role` (`start`, `end`), `sound` (id from the fixed list, or `off`), `rings` (1–6, Alarm bell only); `bell_schedule_switch`: `on` (true or false), `bells` count bucket; `bell_schedule_edit`: `action` (`add`, `edit`, `delete`), `days` (`1`, `2-6`, `7`); `bell_schedule_ring` (no properties); `bell_conflict`: `kind` (`start_timer`, `schedule_on`), `choice` (`confirm`, `cancel`); `bell_csv`: `action` (`import`, `export`), `ok`, `bells` count bucket, `skipped` (true or false), `how` (`replace`, `add`). Never bell labels, bell or alarm times, CSV contents or file names |
| Burmese Text Converter (decided 2026-11-26; [myanmar-converter.md](myanmar-converter.md) §6) | `converter_convert` (once per page view, when something is first converted): `from` (`auto`, `unicode`, `zawgyi`, `win-innwa`), `to` (`unicode`, `zawgyi`, `win-innwa`), `length` bucket (1–100, 101–1000, 1001–10000, more characters); `converter_copy`: `box` (`input`, `result`), `from`, `to`, `length`; `converter_swap`, `converter_clear`, `converter_load_error` (no properties); `converter_font_change`: `font`; `converter_encoding_change`: `side` (`from`, `to`), `value`; `converter_issue`: `kind` (`choose-source`, `too-long`). `from` is what the reader chose, never what Auto found. Never the text, the result, the exact length or the detector's verdict on a text |
| Burmese typing (site-wide setting and the shared field; built 2026-11-27; sent by the Settings rows and the shared field; [myanmar-input.md](myanmar-input.md) §10) | `input_method_change`: `method` (`auto-correct`, `unicode`, `win-innwa`), `via` (`settings`, `field`); `input_stack_key_change`: `on` (true or false; the Shift+F switch); `input_keys_use`: `app` (the mini app's registry id), `kind` (`stack`, `letter`, `ligature`, `kinzi`, or `keyboard` once per page view for the on-screen keyboard), when a key from the Pāḷi keys tray or the on-screen keyboard is used; `input_auto_fix`: `app`, `fix` (`moved-e`, `reordered-marks`, `moved-stack`, `merged-nya-u`, `removed-zero-width`, `removed-duplicate-marks`, `zawgyi-converted`, `unsure`), once per lookup or submit in which Auto changed something or could not tell. Never the text, the Unicode it became, which letters were fixed or the detector's verdict on a particular text; `method` is the reader's choice |
| Pāḷi Dictionary (proposed 2026-11-27, not built; [pali-dictionary.md](pali-dictionary.md) §9) | `pali_lookup` (one per Look up, never while typing): `method` (`auto-correct`, `unicode`, `win-innwa`), `length` bucket (1–5, 6–15, 16 or more characters), `match` (`exact`, `loose`, `prefix`, `none`), `results` bucket (dictionaries in the answer: 0, 1, 2–3, 4 or more), `via` (`cdn`, `api`, `mock`); `pali_example` (an example word was used; no properties); `pali_retry`: `kind` (`other-reading`); `pali_related` (an "Also matches" word was used; no properties); `pali_filter`: `scope` (`all`, `one`); `pali_share` (no properties); `pali_issue`: `kind` (`error`, `too-long`, `key-mismatch`). Never the word, the matched headword, a definition, the source ids it came from, the exact length or the example chosen |
| MLR Burmese Typing (built 2026-11-30; [typing-practice.md](typing-practice.md) §7) | `typing_tab`: `view` (`keyboard`, `chart`, `practice`); `typing_first_key` (the first key in a view per page view, not every key): `view`, `source` (`screen`, `physical`); `typing_help_open` (a Help tab was shown): `topic` (`basics`, `how`, `compare`, `glossary`); `typing_chart_section` (a Chart section was opened): `section` (`consonants`, `vowels`, `tones`, `medials`, `stacking`, `letters`, `words`, `extras`, `build`); `typing_detail` (a key or chart letter was opened in the details panel; hovering is not counted): `from` (`keyboard`, `chart`); `typing_lesson_start`: `lesson` (`consonants`, `rhymes`, `tones`, `medials`, `stacking`, `words`); `typing_item_done`: `lesson`, `misses` bucket (0, 1–2, 3 or more wrong keys); `typing_lesson_done`: `lesson`; `typing_lesson_reset` (the Start over button): `lesson`; `typing_setting_change`: `setting` (`legend`, `keys`), `on` (true or false); `typing_clear` (no properties). Never what was typed, the practice item, a key, or an exact count |
| Reliability | `search_index_load`: `area` (`library`, `posts`), `ok` (true or false), time bucket (under 1 s, 1–3 s, 3–10 s, over 10 s); `page_not_found`: `section` (the first path segment only if it is a known section such as `classes`, `dhamma-library` or `dhamma-posts`, otherwise `other`; the requested path itself is never sent, because it is typed by the visitor or a link) |
| General | `locale_switch`: from and to; `outbound_click`: destination domain only |

**Built in stage 3 (2026-11-08), where it differs from the table:** every event above is sent except `post_end_reached` (added 2026-11-09, see below) and `class_detail_open` (classes have no panel). `class_zoom_join_click` has only `source=class_page`, because the schedule and the next-class line have no join link. `retreat_link_click` uses `register` (the source page of an upcoming retreat), `info` (timetables, notes, session posts, the source page of a past retreat) and `external` (the map); there is no Zoom link to report. `library_tag_filter` sends the tag name (the public folder name, from a fixed list) as its id. `library_search` and `post_search` send one event after the visitor stops typing for 1.5 seconds, with a `results` bucket and the `script` label. `post_end_reached` was added later (2026-11-09): a marker element after the last post section reports the post id once when it scrolls into view, and it sends nothing else, so the Privacy page needs no change. Events sent while the tracker script is still loading wait in a queue and are dropped if it never loads or Do Not Track is on.

**Pāḷi Dictionary and Burmese typing (proposed 2026-11-27, nothing sent yet):** `pali_lookup` is sent once when the reader submits a word, with the answer's `match`, `results` bucket and `via` taken from the response, not from the word; nothing is sent while typing, and no event carries a word. The input events use the registry id of the app (`app`) so a later app with a Burmese field reuses them. The lookup service must not store the query: no request logging of the query, no CloudFront access logging, and a static CDN option is requested by the key's shard (its first syllables) only, with logging off, as for book search ([book-search.md](book-search.md) §12–§13). The Privacy page needs a paragraph in both languages (the Burmese flagged for review) before the mini app is linked: the typed word is sent to the dictionary service to be looked up, and is not stored; the typing method is saved on this device only. The `length` and dictionary-count buckets are finer than the general ones (0, 1–5, 6–20, more) because the numbers are small. Add `pali_*` and `input_*` to the end-to-end check that no request to the tracker carries the typed text.

Rules for this table: add an event only with a question it answers (section 3.1); no free-text properties; counts and times are bucketed (counts 0, 1–5, 6–20, more) so a rare query or a single visitor cannot be recognized; `zawgyi_suspected` and `script` are computed in the browser and only the label is sent; changes to the table are made here first, in a PR. The list is a starting point and is expected to change as questions are added or dropped.

### 3.1 Questions and denominators

Without a visitor ID, the unit of counting is the **visitor-day (VD)**: one Umami session in one UTC day. A week's "visitors" is the sum of VDs, not the number of different people. Rates compare VDs that did something with VDs that could have: the share of VDs that viewed a page and then used a feature on it, or the share of events with a given outcome. "Page VD" below means the VDs that viewed that page or section.

Reporting rules: do not read or publish a rate when its denominator is under 30; do not report a breakdown with a group under 10; compare periods of the same length; report trends, not single days. Add a question here before adding an event for it, and drop events nobody reads.

| # | Question | Numerator | Denominator | Notes |
| --- | --- | --- | --- | --- |
| **Reach and audience** | | | | |
| 1 | How many people use the site, and is it growing? | VDs per day and week | Previous period | Weekly total is visitor-days, not unique people |
| 2 | Where do visitors come from, and does the link from winmetta.org work? | VDs by referrer | All VDs | Referrer `winmetta.org` is the link in the WordPress menu |
| 3 | Which language do visitors use? | VDs by interface locale and by browser language | All VDs | Shows how many Burmese-language browsers reach the site |
| 4 | Is the default language wrong for some visitors? | `locale_switch` VDs, by direction | All VDs, split by browser language | For example `en` to `my` among Burmese browsers |
| 5 | Mobile or desktop, which countries, regions and cities, which hours? | VDs by device, country, region, city, hour | All VDs | Plan class times and announcements, maintenance windows and layout work; a region or city with fewer than 10 VDs is not reported |
| **Classes and retreats** | | | | |
| 6 | Do visitors who look at classes find how to join? | VDs with `class_zoom_join_click` | Classes-page VDs | |
| 7 | Which classes get the most join clicks? | Join clicks by class id | All join clicks | |
| 8 | Is the "next class" shortcut used more than the full schedule? | Join clicks by `source` | All join clicks | |
| 9 | Do visitors need the Zoom help page? | Zoom-help page VDs | Classes-page VDs | |
| 10 | Do retreat pages lead anywhere? | VDs with `retreat_link_click`, by `kind` | Retreat-page VDs | Archive use: `retreat_archive_open` VDs over Retreats-page VDs |
| 11 | Are the Sayadaw and study group pages visited? | Page VDs per page | Classes-group VDs | |
| **Library** | | | | |
| 12 | Do searches succeed? | Searches with at least one result | All `library_search` events | Split by `script`; zero-result rate is the opposite |
| 13 | Do people open a result after searching? | `library_result_click` VDs | VDs with a search that had results | Share of clicks at position 1 shows whether ranking puts the best match first |
| 14 | Are "Similar books" (fuzzy matches) useful? | Result clicks with `kind=similar` | All result clicks | Also searches where `similar_shown` is true |
| 15 | Do Zawgyi-typed queries matter? | Searches with `zawgyi_suspected` true | All searches with `script=my` | Decides whether the Zawgyi search item in the backlog is worth doing |
| 16 | Do people browse folders or search? | Folder opens plus tag filters | Searches plus folder opens plus tag filters | Per library-page VD |
| 17 | Which books are downloaded? | `library_pdf_download` by book id and `from` | Library-page VDs | Counts clicks; real file delivery is in CDN logs |
| 18 | Does search work on slow connections? | `search_index_load` with `ok` true, by time bucket | All `search_index_load` events | Split by country and device; the weak-connection promise in prd.md §3 |
| **Dhamma Posts** | | | | |
| 19 | Which posts and topics are read? | `post_open` by post id; tag filters | Posts-section VDs | `post_end_reached` over `post_open` shows reading to the end |
| 20 | Which language combinations do readers choose? | `post_open` by `langs`; `post_language_change` VDs | `post_open` VDs | Includes how many readers add Chinese |
| 21 | Do readers find posts by search? | Searches with results; `post_result_click` | All `post_search` events | |
| 22 | Do readers share or print? | `post_share` and `post_print` VDs | `post_open` VDs | By `kind` |
| **Site health** | | | | |
| 23 | Are there broken links? | `page_not_found` by `section` and by referrer | All VDs | Should be close to zero. An internal referrer (sanitized to a known route) is the page that holds the broken link; the missing path is deliberately not recorded |
| 24 | Are the outside channels used? | `outbound_click` by destination domain | All VDs | YouTube, Facebook, winmetta.org |
| **Feedback** | | | | |
| 25 | Which posts do readers appreciate? | `post_reaction` (`kind=sadhu`) by `post` | `post_open` by post id | Clicks, not people: a reload allows another click. Never shown on the site or used to rank posts |
| 26 | Where do visitors want to report problems? | `feedback_open` by `ctx`; `feedback_submit` by `ctx` and `type` | `feedback_open` | A high open-to-submit gap means the form is too hard or the link is misleading |
| **Mini apps** (planned 2026-11-25) | | | | |
| 27 | Is the meditation bell used, and which mode? | VDs with `bell_timer_start` by `mode`; VDs with `bell_schedule_switch` (`on=true`) | Meditation bell page VDs | |
| 28 | Which timer lengths do people choose, presets or their own? | `bell_timer_start` by `length` and `from` | All `bell_timer_start` | Decides whether the preset values are right |
| 29 | Do timers run to the bell? | `bell_timer_end` with `how=rang` | All `bell_timer_end` | `missed` shows sleep or closed tabs, the case for a desktop or mobile app |
| 30 | Do people keep a weekly schedule, and does it ring? | VDs with `bell_schedule_ring`; `bell_schedule_edit` by `action` | VDs with `bell_schedule_switch` (`on=true`) | A schedule that never rings means the page is not left open |
| 31 | Does the "one or the other" rule get in the way? | `bell_conflict` with `choice=cancel`, by `kind` | All `bell_conflict` | A high cancel rate reopens the rule |
| 32 | Are CSV import and export used, and do imports fail? | `bell_csv` by `action`, `ok` and `skipped` | Schedule users (VDs with `bell_schedule_edit` or `bell_csv`) | |
| 33 | Is "Ring now" used, and which bells do people choose? | `bell_ring_now` by `view`; `bell_sound_change` by `role`, `sound` and `rings`; `bell_timer_start` by `start_bell` | Meditation bell page VDs | |
| 34 | Is the converter used, and in which directions? | VDs with `converter_convert` by `from` and `to` | Converter page VDs | Shows whether people mostly go Zawgyi to Unicode, as expected |
| 35 | Do people take the result away? | `converter_copy` with `box=result` | VDs with `converter_convert` | Copy is the sign that a conversion was useful |
| 36 | Is the font choice for the input used? | `converter_font_change` by `font` | Converter page VDs | Low use means the feature can be simpler |
| 37 | Does Auto get in the way? | `converter_issue` with `kind=choose-source` against `converter_convert` with `from=auto` | VDs with `converter_convert` | A high rate means Auto should guess more or explain more |
| 38 | Are Swap, Clear and the input Copy used? | `converter_swap`, `converter_clear`, `converter_copy` with `box=input` | VDs with `converter_convert` | |
| 39 | Is the Pāḷi Dictionary used, and with which typing methods? | VDs with `pali_lookup` by `method` | Pāḷi Dictionary page VDs | Shows whether Win Innwa and Zawgyi typists are real users or only Unicode ones |
| 40 | Do lookups find something, and do the recovery offers rescue the rest? | `pali_lookup` with `match=none`; `pali_retry` by `kind` | All `pali_lookup` events | A high none rate points at the data, the key or the typing, in that order of checking; `pali_retry` over `match=none` shows the offers work |
| 41 | Are the Pāḷi keys tray and the on-screen keyboard needed? | `input_keys_use` by `kind`, `app=pali-dictionary` | VDs with `pali_lookup` | Low use means the dead key or Unicode typing covers it; high `stack` use is the case for a better stack shortcut |
| 42 | Does Auto-correct do useful work, and how often does it not know? | `input_auto_fix` by `fix` | VDs with `pali_lookup` and `method=auto-correct` | A high `unsure` share (the field says nothing about it) means Auto-correct needs more evidence or a clearer prompt |
| 43 | Which typing method do people choose, and do they change it? | `input_method_change` by `method` and `via` | VDs of pages with a Burmese field (the Pāḷi Dictionary today) | One site-wide choice is changed from the field or from Settings; `via=settings` shows whether the Settings row is found |
| 44 | Is the Shift+F stacking switch turned off? | `input_stack_key_change` with `on=false` | VDs with `pali_lookup` and `method=win-innwa` | Frequent switching off means the dead key conflicts with how people type |
| 45 | Are the examples, "Also matches", the dictionary filter and Share used? | `pali_example`, `pali_related`, `pali_filter`, `pali_share` | VDs with `pali_lookup` | Drop a feature nobody uses |
| 46 | What goes wrong? | `pali_issue` by `kind` | All `pali_lookup` events | `key-mismatch` should be zero in production |
| 47 | Is the typing keyboard used, and on screen or on the real keyboard? | VDs with `typing_first_key` by `view` and `source` | MLR Burmese Typing page VDs | A high `physical` share on phones would be odd; on computers it shows the on-screen keys are a guide more than an input |
| 48 | Which views do people use: the keyboard, the chart or practice? | `typing_tab` by `view`; `typing_detail` by `from`; `typing_chart_section` by `section`; `typing_help_open` by `topic` | MLR Burmese Typing page VDs | Drop or merge a view nobody opens; cut Chart sections nobody reads; which Help topics people open |
| 49 | Do learners finish lessons, and which are hard? | `typing_item_done` by `lesson` and `misses`; `typing_lesson_done` by `lesson` against `typing_lesson_start` | VDs with `typing_lesson_start` | Many `3+` misses on a lesson mean its items or its hints need work |
| 50 | Are the key legend and the practice keys kept on? | `typing_setting_change` by `setting` and `on` | MLR Burmese Typing page VDs | Turned off often means the legend is noise, or the keys are learned |

**Not reliably measurable from daily session records:** the same person returning, unique people per week or month, a visitor's path across days, and the prd.md §6 measures return-to-learn and bridge-to-community. If one becomes important, see the opt-in ID in section 1.

### Never collected

Names, email addresses, search or form text, screen size, Zoom IDs or passcodes a visitor types, precise location, device fingerprints, cookies, localStorage values, session replays, heatmaps, and any ID that survives past the daily salt. No advertising or third-party scripts. Nothing is shared or sold. Do Not Track is honored: the tracker script is not even loaded.

## 4. Privacy requirements

1. **No device storage.** The tracker must write no cookie and no localStorage or sessionStorage key. This keeps us outside the consent requirement of ePrivacy Article 5(3) and avoids a cookie banner. Verified in the browser's storage panel before launch and after any Umami upgrade.
2. **Daily salt rotation.** Umami's source (checked 2026-10-29) derives the session ID from the site, IP address, user agent and a salt that follows the `SALT_ROTATION` setting, which **defaults to monthly**. Set `SALT_ROTATION=day` explicitly and test it on the running server (the same IP and browser on two days must give two sessions); the default would let the same visitor be linked for a month and make the Privacy wording untrue. The salt is computed from the date and the app secret, not stored, so keep the app secret private. Visits (not sessions) also use an hourly salt, which is harmless.
3. **First-party only.** The tracker script and the data both live on `stats.app.winmetta.org`, and the data is used only by Win Metta.
4. **URLs and referrers without search words or typed paths.** The library and posts keep the search in `?q=`. The tracker must report the path without query strings (`data-exclude-search="true"`), but that option only cleans the current page's URL: Umami collects the referrer separately, and the browser's default referrer policy sends the full previous address (including `?q=`, or a typed path on a 404 page) to the next same-site page. The before-send hook therefore also **sanitizes the referrer**: an external referrer is cut to its host name; an internal one is kept only as a path matching a known route (otherwise `/other/`) with no query string or fragment. Search words and typed paths never reach analytics through either field. This also closes the gap the Privacy page already warns about for CDN logs.
5. **Retention.** No copy of an event outlives 13 months, **backups included** (decided 2026-10-29, backups added 2026-10-30): delete live events older than 12 months, expire database dumps after 21 days and EBS snapshots after 14 days (by age; the daily report checks their age). Deleting live data at 13 months and keeping 13-month-old dumps would stretch real retention to about 26 months and make the Privacy statement false.
6. **Honest wording.** Update the Privacy page (English and Burmese, with the "last updated" date) in the same PR that ships the tracker, saying what is counted and what is not. Draft wording, and the rule that the Burmese must match the English in meaning with some terms intentionally left in English, are in section 8.
7. **Private dashboard.** The dashboard has logins for authorized maintainers only; there is no public or shared read-only link (decided 2026-10-29). Every account requires two-factor sign-in. Who has access and how accounts are requested, created and removed is internal information kept in the private companion repo (section 10).
8. **No free text in paths or properties.** The visitor or a link controls what a URL path says (for example an email address or a reset token typed after the domain). The 404 page therefore reports a constant path (`/404/`) for its page view, using the tracker's before-send hook (verify the name in the pinned Umami version), and `page_not_found` sends only a known section label. Any new event that would carry a path or ID is checked against this rule.
9. **Do Not Track is respected before loading.** Umami's `data-do-not-track` option stops tracking but the script is still requested. The layout checks the browser's Do Not Track signal and injects the script only when it is off (no cookie or storage needed for the check); the option stays on as a second layer.
10. **Not a metric goal.** No streaks, DAU targets, rankings or engagement scores ([prd.md](prd.md) §3); this data is read by humans to improve content and fix problems.

## 5. Architecture

```
Visitor's browser (app.winmetta.org)
   | loads script.js and sends events (no cookie, no storage)
   v
stats.app.winmetta.org (Route 53 record in the app.winmetta.org zone, Elastic IP)
   |
   v
One EC2 instance (t4g.small, 2 GB RAM, Linux, Elastic IP attached, IAM instance role)
   - Caddy: HTTPS with Let's Encrypt, ports 80 and 443 only, reverse proxy
   - Umami (Node.js) on localhost
   - PostgreSQL on localhost or the container network
```

* **Budget and tags (decided 2026-10-31):** everything the stack creates for the analytics server carries the tag `component=analytics`, and a monthly AWS budget of $30 (the estimate is about $22) covers only that tag, with notices at 80% actual, 100% forecast and 100% actual to the alert topic. The tag must be activated once as a cost allocation tag after the first apply.
* **Laptop test (2026-10-31):** `infra/analytics/test/smoke.sh` (needs Docker) starts the pinned PostgreSQL and Umami, lets Umami create its real schema and checks the admin password replacement, the retention and scrub SQL, the 2FA reset and the Caddyfile with its login rate limit. It passed on 2026-10-31 and failed, as it should, against the first version of the retention SQL.
* **Implementation (stage 2, written 2026-10-30, applied 2026-10-31, done 2026-11-07):** AWS resources in `infra/pulumi/analytics.ts` (off unless `analyticsEnabled` is true), what runs on the instance in `infra/analytics/` (installer, systemd units, Caddy, scripts, SQL), operation in the private operations runbook ([runbook.md](runbook.md) is the pointer). The server creates its own secrets in Parameter Store on first boot; the alert email subscription is made by hand.
* Defined in Pulumi under `infra/pulumi`, reviewed with `pulumi preview`; **`pulumi up` is a manual maintainer step and needs explicit confirmation** (cloud write).
* Secrets (Umami app secret, database password, admin password) are set with `pulumi config set --secret` or come from the environment, never committed.
* Region: `us-east-1` (N. Virginia, the same region as the site) for the EC2 instance, snapshots and backup bucket (decided 2026-10-29).
* EC2 specifics: `t4g.small` (ARM, 2 GB RAM; the Umami image supports arm64; use `t3.small` if an x86 image is ever needed) in the default VPC, a 20 GB encrypted gp3 volume, an Elastic IP, and a security group that opens only ports 80 and 443. There is **no SSH port**: maintainers use AWS Systems Manager Session Manager through IAM sign-in, which keeps an audit log. The instance has an IAM role that can write one S3 prefix for backups and read its own secrets from Systems Manager Parameter Store; no access key is stored on the machine. Daily EBS snapshots (Data Lifecycle Manager, keep 14) are a second, whole-machine recovery path.
* Backups: nightly `pg_dump` to a private S3 bucket with a lifecycle rule that expires each dump after 21 days (a snapshot alone is not enough; snapshots are kept 14 days, see retention in section 4); restore is rehearsed once and written in the runbook.
* Updates: pin the Umami image or version, upgrade monthly, apply all OS updates of the latest Amazon Linux release weekly (an AL2023 instance only sees its launch image's repository version unless told `--releasever=latest`; `analytics-os-update.timer` does that, and the daily report checks it ran and asks for a reboot when needed), record in the runbook.
* Estimated cost (rough, from memory of AWS pricing; verify before building): about $17–18 a month, or $200–220 a year: `t4g.small` about $12, 20 GB EBS about $2, public IPv4 address about $3.65 (AWS charges for every public IPv4), snapshots and backups a few dollars at most, Route 53 record and Let's Encrypt $0, data transfer negligible. Plus a small amount of maintenance time each month for updates and backup checks.
* If a CloudFront cache or DDoS cushion is wanted later, put it in front of the instance; not needed at launch.
* An ad blocker will hide some visitors, so counts are a floor, not a census. Proxying the script through the main domain is a later option.

### Hosting alternatives considered (2026-10-26)

| Option | Rough monthly cost | Why not now |
| --- | --- | --- |
| **EC2 `t4g.small`, Postgres on the same instance (chosen)** | $17–18 | Instance role means no stored backup key, Session Manager means no SSH port, and it matches how the rest of the AWS account is managed. |
| Lightsail VM (2 GB), Postgres on the same VM | $12 | About $5 cheaper with transfer and IPv4 bundled, but it cannot use an IAM role (so a backup access key would live on the machine) and has its own separate permission model. Fallback if cost matters more. |
| EC2 + Amazon RDS PostgreSQL | $20–25 | About double the cost for managed backups and patching; analytics data is small and easy to rebuild, so nightly dumps are enough. A reasonable upgrade later by changing the database URL. |
| Azure Container Apps + Azure Database for PostgreSQL (nonprofit grant) | $25–35, paid from the grant | The grant does not roll over and must be renewed yearly, and a second cloud adds credentials, a Pulumi provider and OIDC to maintain. Container Apps has built-in HTTPS, so no load balancer would be needed. Fallback if AWS spend becomes a concern. |
| Umami Cloud (free Hobby, Pro about $20) | $0–20 | No server to own; data lives with the vendor. Fallback if self-hosting stops being practical. |
| Application load balancer in front of any option | +$16 or more | Not needed for one instance; Caddy terminates HTTPS. |

## 6. Decisions

Decided 2026-10-29:

* **No public dashboard.** Numbers are visible only to authorized maintainers who have a login.
* **Retention:** no copy of an event, including backups, outlives 13 months: live events are deleted after 12 months, dumps expire after 21 days and snapshots after 14 days (by age; the daily report checks their age).
* **AWS region:** `us-east-1`, the same region as the site and the Pulumi state, so the same AWS provider covers the EC2 instance, its snapshots and the S3 backup bucket. Route 53 is global. Changed from `us-west-2` on 2026-10-29 for simplicity.
* **Internal information lives in the private companion repo** `winmetta/winmetta-platform-private` (decided 2026-10-30): who maintains the server, dashboard login process, alert routing and similar organization details are documented there, not here (section 10).
* **Alerts:** all alerts from the analytics server and AWS go to one organization admin group mailbox (details in the private repo), so no alert depends on one person.
* **Burmese Privacy wording review is a future todo** (decided 2026-10-30): the Burmese text in section 8 is published as drafted and reviewed by a Burmese speaker afterwards ([implementation-plan.md](implementation-plan.md) §6.1, group 5). The rule that it must match the English in meaning still applies.
* **Opt-in returning-visitor ID:** not now; it may be added in a future phase if a real need appears (section 1). It would need its own decision, a consent banner, a Privacy page change and a new legal check.
* **Legal review: done, low risk accepted.** See section 7.

How Win Metta is organized or run (who maintains the server, who administers what) is not published in this repository. Docs describe the system and its rules, not people or roles.

## 7. Legal review (completed 2026-10-29)

Review of the design, with the residual risks accepted as low. This is our own reading, not legal advice.

1. **Consent for device access (EU/UK ePrivacy, Article 5(3)):** applies only when information is stored on or read from the visitor's device. The design stores nothing and reads nothing from the device, so no consent or cookie banner is required. Kept true by checking storage before launch and after every Umami upgrade (section 4.1).
2. **GDPR and UK GDPR:** the daily hash is built from IP address, user agent and a salt, and regulators may treat an IP-derived value as personal data while the salt exists. The original aggregate analytics design cited legitimate interest (Article 6(1)(f)) for running the site. The short-lived IP rollout separately retains raw addresses. The salt still rotates daily (`SALT_ROTATION=day`).
3. **Transparency:** the Privacy page, in English and Burmese, states what is counted and why, the daily hash, the 13-month retention and a contact (`hello@winmetta.org`), changing in the same PR as the tracker (section 8).
4. **Objection:** Do Not Track is honored. No separate opt-out page, because it would itself need storage.
5. **Retention:** 13 months at most for any copy of an event, backups included (live events 12 months, dumps 21 days, snapshots 14 days).
6. **Processor and region:** the data stays in Win Metta's own AWS account in `us-east-1`; AWS is the only processor and no analytics company receives the data.
7. **California (CCPA/CPRA):** no sale or sharing, no advertising use. The IP rollout adds a session property visible to authorized dashboard users.
8. **Myanmar and other countries:** the Privacy page describes aggregate counts and the IP addresses retained during the short-lived IP rollout.
9. **If an opt-in visitor ID is added later:** consent comes before anything is stored, with a way to withdraw, and this review is repeated.

## 8. Original Privacy page wording (stage 4)

Published with the go-live change (stage 4, 2026-11-08) as drafted. The live wording is maintained in the English and Burmese locale files. The raw-IP rollout supersedes the original IP storage wording below. Checking each statement against the running system (no IP stored, daily salt, 13-month deletion, storage empty, region and city) is a backlog todo done right after go-live, decided 2026-11-08 ([implementation-plan.md](implementation-plan.md) §6.1, Operations).

> **Translation rule.** The Burmese Privacy text must mean exactly the same as the English text. Some terms are deliberately left in English (for example Umami, analytics, server, IP, hash, cookie, Do Not Track) because a Burmese rendering risks changing the meaning, or the Burmese word is not settled or not widely understood. Do not "fix" these by translating them. If the two versions ever differ in meaning, the English wording is checked first and the Burmese is corrected to match. Use the same Burmese nouns the site already uses elsewhere (for example for classes and retreats in `apps/web/src/i18n/messages/my.json`). A Burmese speaker reviews the published text afterwards; that review is a future todo ([implementation-plan.md](implementation-plan.md) §6.1, group 5), so the Burmese must be written carefully to match the English the first time.

**Replacement for `privacyNone`** (the first sentence changes; the rest stays):

* English: "This site has no accounts, no advertising and no tracking cookies, and it does not use analytics that identify you. It only counts visits anonymously (see \"Anonymous visit counts\" below). Searching and filtering happen in your browser, and typing a search does not send it to us. See \"Search words in the page address\" below for one exception."
* Burmese: "ဤဆိုက်တွင် အကောင့်၊ ကြော်ငြာနှင့် ခြေရာခံ ကွတ်ကီး (cookie) များ မရှိပါ။ သင့်ကို ခွဲခြားမှတ်သားနိုင်သည့် analytics ကိုလည်း မသုံးပါ။ လာရောက်မှုများကို အမည်မဖော်ဘဲသာ ရေတွက်ပါသည် (အောက်ပါ \"အမည်မဖော်သော လာရောက်မှု ရေတွက်ခြင်း\" ကို ကြည့်ပါ)။ ရှာဖွေခြင်းနှင့် စစ်ထုတ်ခြင်းကို သင့်ဘရောက်ဇာထဲတွင်ပင် လုပ်ဆောင်ပြီး ရိုက်ထည့်သော ရှာဖွေစကားလုံးများကို ကျွန်ုပ်တို့ထံ ပို့ခြင်း မရှိပါ။ ခြွင်းချက်တစ်ခုအတွက် အောက်ပါ \"စာမျက်နှာလိပ်စာထဲရှိ ရှာဖွေစကားလုံးများ\" ကို ကြည့်ပါ။"

**New section `privacyAnalyticsTitle` and `privacyAnalytics`:**

* English title: "Anonymous visit counts"
* English: "We count visits so that we can see which pages, classes, retreats, library folders, books and Dhamma posts are used, and in which languages. We use Umami, software that we run ourselves on our own server (hosted with Amazon Web Services in the United States), so no analytics company receives this data. The counting uses no cookies and stores nothing on your device. It does not collect your name, e-mail address, the words you search for, or anything you type. Your IP address is not stored. It is only used to make a hash (a scrambled code that cannot be turned back into the address) that changes every day, so we can count a visitor once a day but cannot recognise the same person on another day. Like any website, we can see the country, region and city (looked up from your IP address, which we do not store), browser, operating system, device type, browser language and time of day that come with each visit, and the website that linked you here (only its address, not the page), but only as totals. We keep the counts for at most 13 months. If your browser sends Do Not Track, we do not count your visit."
* Burmese title: "အမည်မဖော်သော လာရောက်မှု ရေတွက်ခြင်း"
* Burmese: "မည်သည့်စာမျက်နှာများ၊ သင်တန်းများ၊ တရားစခန်းများ၊ စာကြည့်တိုက်ဖိုလ်ဒါများ၊ စာအုပ်များနှင့် ဓမ္မဆောင်းပါးများကို မည်သည့်ဘာသာစကားဖြင့် အသုံးပြုသည်ကို သိနိုင်ရန် ကျွန်ုပ်တို့သည် လာရောက်မှုများကို ရေတွက်ပါသည်။ ကျွန်ုပ်တို့သည် Umami ဟူသော ဆော့ဖ်ဝဲကို ကျွန်ုပ်တို့၏ကိုယ်ပိုင် server ပေါ်တွင် (အမေရိကန်ပြည်ထောင်စုရှိ Amazon Web Services တွင် ဟိုစ်တင်း) ကိုယ်တိုင်လည်ပတ်စေသဖြင့် analytics ကုမ္ပဏီတစ်ခုခုက ဤအချက်အလက်ကို မရရှိပါ။ ရေတွက်ရာတွင် ကွတ်ကီး (cookie) မသုံးဘဲ သင့်စက်ထဲတွင် မည်သည့်အရာမျှ မသိမ်းဆည်းပါ။ သင့်အမည်၊ အီးမေးလ်လိပ်စာ၊ ရှာဖွေသည့်စကားလုံးများ သို့မဟုတ် သင်ရိုက်ထည့်သည့် မည်သည့်အရာကိုမျှ မစုဆောင်းပါ။ သင့် IP လိပ်စာကို မသိမ်းပါ။ နေ့စဉ်ပြောင်းလဲသော hash (မူလလိပ်စာသို့ ပြန်မဖော်နိုင်သည့် ရောထွေးကုဒ်) တစ်ခု ပြုလုပ်ရန်သာ အသုံးပြုသဖြင့် လာရောက်သူတစ်ဦးကို တစ်နေ့လျှင် တစ်ကြိမ်သာ ရေတွက်နိုင်ပြီး အခြားနေ့တွင် တူညီသူကို မသိနိုင်ပါ။ ဝက်ဘ်ဆိုက်အားလုံးကဲ့သို့ပင် လာရောက်မှုတစ်ခုစီနှင့်အတူ ပါလာသော နိုင်ငံ၊ ဒေသနှင့် မြို့ (သင့် IP လိပ်စာမှ ရှာယူထားခြင်းဖြစ်၍ ထိုလိပ်စာကို မသိမ်းပါ)၊ ဘရောက်ဇာ၊ operating system၊ စက်အမျိုးအစား၊ ဘရောက်ဇာဘာသာစကား၊ နေ့အချိန်နှင့် သင့်ကို ဤဆိုက်သို့ ပို့ပေးသော ဝက်ဘ်ဆိုက်၏ လိပ်စာ (စာမျက်နှာမပါ) တို့ကို စုစုပေါင်းအဖြစ်သာ ကြည့်ရှုပါသည်။ ရေတွက်ထားသည့် အရေအတွက်များကို အများဆုံး ၁၃ လ သိမ်းထားပါသည်။ သင့်ဘရောက်ဇာက Do Not Track ပို့လျှင် သင့်လာရောက်မှုကို မရေတွက်ပါ။"

Also update on the Privacy page: `privacyHosting` should list the stats server's host (`stats.app.winmetta.org`, Amazon Web Services) among the providers that see technical information such as IP address; word it the same way in both languages.

## 9. Before implementing (review 2026-10-29)

Items found in a review of this plan. The stage that must settle each is in brackets (implementation-plan.md §5A).

### Must settle first

1. **Daily salt** [stage 2]: Umami's session salt defaults to monthly. Set `SALT_ROTATION=day` and prove it on the running server: the same browser on two different days must give two different sessions. Until proven, the Privacy wording about a daily-changing hash is not true. The salt is computed from the date and the app secret and is not stored, so the app secret stays private and is never committed.
2. **Backup permissions** [stage 2]: the EC2 instance role may add, list and read the `dumps/` prefix of the backup bucket (restore needs to read a dump; a dump holds what the live database already holds on the instance) but never delete, and read `config/` and only its own Parameter Store secrets. No access key is created or stored. Keep secrets out of git and out of Pulumi user data (user data is readable in the AWS console); the install script fetches them from Parameter Store at boot. Write the restore steps in the runbook.
3. **Retention mechanism** [stage 2]: confirm whether Umami deletes old events by itself. If not, add a scheduled job that deletes live events older than 12 months, and an S3 lifecycle rule that expires dumps after 21 days (EBS snapshots after 14), so no copy outlives 13 months. Check it works with a test row.
4. **Dashboard login** [stage 2]: the login page is on the public internet, so harden it (decided 2026-10-30). Umami installs a default `admin` / `umami` login; the installer replaces that password with a random one before Caddy starts listening (the maintainer reads it once from Parameter Store, changes it and deletes it), so there is no moment when the default works from the internet:
   * **Mandatory two-factor sign-in for every account.** Umami v3.3.0 or later supports authenticator-app (TOTP) 2FA and lets an administrator require it globally. Pin Umami to at least that version. The installer sets the installation-wide requirement itself (`sql/enable-global-2fa.sql`: the `app_setting` row `twoFactorRequiredGlobal`, the setting behind Admin > Security) and checks it before Caddy starts, so the generated administrator password never works without a second factor; the smoke test checks that Umami then reports 2FA as required for everyone.
   * **`TWO_FACTOR_ENCRYPTION_KEY`** (64 hex characters, unique to this installation) must be set on the server or nobody can enrol. Store it in AWS Parameter Store. **It is not in the database dump or the data volume**, so a database restore alone does not bring it back: the recovery procedure has an explicit step that restores the sealed copy (kept by the administrators, private repo) into Parameter Store, and `restore-dump.sh` then copies it into the Umami environment file (which was written at first boot) before Umami starts, so existing users' codes are accepted. If the key is lost or changed, stored 2FA secrets become unreadable and every user must re-enrol.
   * **Individual, least-privilege accounts:** readers have the account role view-only and are View Only members of a team that owns the website (a new account sees nothing otherwise); two named administrators with separate credentials; no shared logins; no public share links.
   * **Harden the public login:** change the default administrator credentials before the server is reachable, rate-limit authentication in Caddy (Umami also locks 2FA attempts for 15 minutes after five failures), and apply Umami and OS security updates promptly.
   * **Option for later:** make the dashboard reachable only over a private network (Tailscale), leaving only the tracker script and collection endpoints public. It needs the dashboard users to install Tailscale, so it is revisited after launch ([Tailscale Serve](https://tailscale.com/docs/features/tailscale-serve)).
   * **Break-glass recovery:** if every administrator loses their authenticator and backup codes, a password reset is not enough (Umami still asks for a second factor and its 2FA reset needs another signed-in administrator). Stage 2 inspects the installed schema, writes the server-level 2FA reset for the runbook, and tests it on a clean instance.
   The account and 2FA process is in the private repo (section 10).

### Settle during the build

5. **Test and preview traffic** [stage 3]: the Playwright smoke tests run against the live site after each deploy. Restrict the tracker with `data-domains="app.winmetta.org"`, keep it off in dev, previews and the default CI build (build flag), and check that Umami ignores headless-browser traffic or the tests add events. **Stage 3 (2026-11-08):** the tracker is built only with `PUBLIC_ANALYTICS=true` plus a website id (off in dev, tests, PR builds and previews) and carries `data-domains="app.winmetta.org"`. **Decided 2026-11-08:** the tracker does not filter or tag the post-deploy smoke tests. Their visits are counted like any other, unless Umami ignores them as bot traffic; they are a few page views per deploy, so they are accepted as a small, known inflation of the numbers. The additional enabled build in [CI](../.github/workflows/ci.yml) uses a synthetic website ID and the Playwright Umami stub on a reserved domain.
6. **Duplicate page views** [stage 3]: the library and posts pages change the address (`?q=`, `?lang=`) without reloading. With query strings excluded, check that a search or filter does not count as a new page view. **Stage 3 (2026-11-08):** settled by `data-exclude-search` and `data-exclude-hash`. In the 3.4.1 tracker a `history.replaceState` only counts as a page view when the URL without query and fragment changes, so `?q=` and `?lang=` updates do not. Re-check on the live site at stage 4.
7. **Pulumi permissions** [stage 2]: the read-only preview role used by pull requests needs read access to the EC2, EBS, Elastic IP, security group and Systems Manager resources it will describe, or `pulumi-preview` fails; `pulumi up` stays a manual run with the admin profile. Put the analytics stack in its own file (`infra/pulumi/index.ts` is already about 500 lines).
8. **Instance size** [stage 2]: 2 GB RAM (`t4g.small`) is the minimum for Umami and PostgreSQL; confirm the price and watch memory.
9. **Fake events** [stage 2]: the collection endpoint is public, so anyone can send made-up events. Accept it, add Caddy rate limits, and treat the numbers as indicative.
10. **Ad blockers** [stage 3]: the default script and endpoint names are on blocklists. They can be renamed with `TRACKER_SCRIPT_NAME` and `COLLECT_API_ENDPOINT`. **Stage 3 (2026-11-08):** default script and endpoint names kept for now (renaming needs `TRACKER_SCRIPT_NAME` and `COLLECT_API_ENDPOINT` on the server and a matching site build); revisit with the first month of numbers.
11. **Monitoring** [stage 2] (decided 2026-10-30): a script on the instance, not CloudWatch metrics, alarms or a Route 53 health check (their cost, and they cannot see swap, I/O pressure, pending reboots or our own retention and scrub promises). A systemd timer runs `bin/health-report.sh` every night at 05:00 UTC, after the backup and retention jobs. It checks load, memory, swap, disk and inodes, I/O and CPU pressure, network history, time sync, failed units and container restarts, HTTPS and the certificate, security updates and whether a reboot is needed, that the nightly backup and retention jobs finished, that no event is older than the retention limit, that no scrubbed field remains, and that events are still arriving. It emails **one digest** through the SNS topic to the organization admin group mailbox (set-up and subscription steps are in the private repo, section 10) when anything needs attention, and a short "all OK" only on Mondays. The one outside check is a single CloudWatch alarm on EC2's own free status-check metric (about $0.10 a month), because a dead server cannot report itself. Known limits, accepted: a service that is down while the instance is up, or a stopped timer, is noticed only by the next report (up to a day later), and a missing Monday email is easy to miss. Also set an AWS budget alert for the new resources.
12. **Content security policy** [later]: the site sends none today. If one is added, it must allow `stats.app.winmetta.org`.
13. **Runbook** [stage 2 and 4]: add deploy, upgrade, backup, restore, retention and salt-check sections to the operations runbook (private repository, see [runbook.md](runbook.md)), and have someone who did not build the server run the restore drill (a backlog todo, not a go-live condition, decided 2026-11-08), including restoring the sealed 2FA key into Parameter Store as its own step.
14. **Rollout order** [stages 2 to 4]: deploy the server first and check it with a test site, then ship the tracker behind the build flag, and turn the flag on only in the same PR as the Privacy page change (the restore drill and the Privacy statement check are backlog todos after go-live, decided 2026-11-08).

15. **Collected dimensions and referrer** [stage 3]: list exactly what the installed tracker and server store per session and event (screen size, OS, browser, device, language, country, region, city, referrer), turn off or strip what is not needed (screen size), sanitize the referrer, and keep the Privacy wording in step with what remains. Tests: the stored session row has no screen size; a referrer from a search result page or a 404 shows no query or typed path. **Stage 3 (2026-11-08), partly done:** the before-send hook (`apps/web/src/lib/analytics.ts`) removes screen size, reports paths without query or fragment, reports `/404/` for the 404 page, and reduces the referrer to an outside origin or `/<locale>/<section>/`; unit and Playwright tests cover it. **Checked 2026-11-08 on the live dashboard:** the server stores region and city (looked up from the IP address, which is not stored). **Decided 2026-11-08:** keep them for planning class times, stop scrubbing them (`maintenance.sql`, the health report and the smoke test changed) and say so on the Privacy page; screen size and the distinct id are still scrubbed.

## 10. Internal information (private companion repo)

Information about people and how Win Metta is run is **not** kept in this public repo. It lives in the private companion repo `winmetta/winmetta-platform-private` (cloned next to this one; access on request). Rule: facts about the system and rules for contributors are public; names, mailboxes, access lists and how the organization or its volunteers are run are private. See `AGENTS.md` §2 in both repos.

What the private repo holds for this phase:

* **Roles and contacts:** who maintains the analytics server, who administers the dashboard, who is in the alert group (`winmetta-platform-private/docs/roles-and-contacts.md`).
* **Dashboard logins:** who may have an account, the request, creation, review and removal process, and the first-boot administrator steps (`winmetta-platform-private/docs/analytics-operations.md`, section 1).
* **Alerts:** where they go, how the email subscription is confirmed, what the group must allow, a quarterly test, and what to do on arrival (`winmetta-platform-private/docs/analytics-operations.md`, section 2).
* **Decisions and org-side todos** such as the Burmese-wording reviewer (`winmetta-platform-private/docs/decisions.md`, `winmetta-platform-private/docs/todo.md`).

Scripts for private operations, if any are needed, go in `winmetta-platform-private/scripts/`. Never put a password, key or token in either repo; say where it lives (the organization's password manager, AWS Parameter Store).
