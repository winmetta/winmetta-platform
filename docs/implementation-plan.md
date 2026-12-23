# Implementation Plan: Phases 0–3 and backlog

The first three phases, all done, took the project from an empty repo to a public, bilingual site running in production (labelled Beta). Phase 3, merged on 2026-10-25 and live since the 2026-10-26 deploy, added Dhamma Posts, the first new content section after launch. Each phase has one purpose so a small volunteer team can finish and review it before starting the next.

| Phase                               | Goal                                                                                                                                                                                                                                                                                                                                                               | Deployed?                               |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------- |
| **0 — Foundation code**             | Repo scaffold: a basic Astro app with all the libraries, tooling and English/Burmese (`en`/`my`) support the site needs. No real pages or content, no deploy.                                                                                                                                                                                                      | No (local only)                         |
| **1 — Bilingual pages**             | Home, About, Privacy, the Classes group (classes with a weekly schedule, Sayadaws, Dhamma Study Groups, Retreats and Zoom help) and Dhamma Library (the whole S3 PDF library, tag browsing and fuzzy Burmese search), in English and Burmese, with curated public content. Reviewed from local builds; no deployment.                                              | No (local only)                         |
| **2 — Infrastructure & deployment** | Pulumi (TypeScript), domains, AWS hosting (S3 + CloudFront), Route 53 DNS, a CI deploy workflow, a Beta label and a single production environment. New media infrastructure and staging come later.                                                                                                                                                                | Yes (public)                            |
| **3 — Dhamma Posts**                | Short trilingual (Burmese, English, Simplified Chinese) Dhamma posts kept as markdown files in the repo: post, tag and paginated list pages, a "Read in" language choice that links can carry, share and print, and format checks in the hook, CI and build. Built 2026-10-23, merged into `main` on 2026-10-25 (PR #10) and deployed to production on 2026-10-26. | Yes (public)                            |
| **4 — Analytics**                   | Privacy-first, cookieless, aggregate activity measurement with self-hosted Umami at `stats.app.winmetta.org`. Planned 2026-10-26; stages 1–4 done (the tracker is live once the go-live change is deployed), stage 5 (review after one month) open. See §5A and [analytics.md](analytics.md).                                                                      | Yes (public)                            |
| **Feedback form**                   | An in-place report form on every page type (Dhamma Posts, classes and retreats, library, general) and a private Sādhu appreciation button on posts, with one small AWS Lambda endpoint and SNS email. Planned 2026-11-10; see §5B and [feedback.md](feedback.md).                                                                                                  | Partly (live; post links and Sādhu off) |
| **Book search, stage 1**            | Search inside library PDFs, locally only: index pilot PDFs with Poppler and Tesseract into a SQLite FTS5 file, serve the search API from a local server shaped like the future AWS backend, and call it through a base-URL API client and CLI, with tests. Planned 2026-11-20; see §5C and [book-search.md](book-search.md).                                       | No (local only)                         |

Everything not yet scheduled is in the **backlog (§6)**: the open todos left from the finished phases (reviews, the launch announcement, operations) and the candidate future phases (LLB lessons, the library upload pipeline, accounts, native apps; see also [prd.md](prd.md) §7). Reading order: toolchain (§1), Phases 0–3 (§2–§5), backlog (§6), then reference material (§7–§9). Scope per [prd.md](prd.md) (§4.7, §7) and [tech-architecture.md](tech-architecture.md) (§0): one static Astro web app designed for mobile and desktop — no backend, no database, no desktop/mobile apps.

## 1. Baseline Toolchain

Public GitHub repo [`winmetta/winmetta-platform`](https://github.com/winmetta/winmetta-platform) under the MIT License, native macOS development (no Docker, no database).

| Tool         | Version (as of September 2026 — verify before kickoff)   | Notes                                                                                                                                  |
| ------------ | -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Node.js      | 26.x (Active LTS, "Lithium"; 26.14.0 checked 2026-12-04) | Node 24 is Maintenance LTS. The Lambda functions use `nodejs26.x` too.                                                                 |
| npm          | 11.x                                                     | Bundled with Node 26 (npm 11.21).                                                                                                      |
| TypeScript   | ^6.0                                                     | TS 7.0 is stable, but `typescript-eslint` supports only TypeScript below 6.1 (checked 2026-10-06), so stay on 6.x until it supports 7. |
| Turborepo    | ^2.11                                                    |                                                                                                                                        |
| Astro        | ^7.3                                                     | Static-first pages, React islands.                                                                                                     |
| React        | ^19.3                                                    | Islands only, not the whole app shell.                                                                                                 |
| Tailwind CSS | ^4.3                                                     |                                                                                                                                        |

PostgreSQL and Fastify are **not** part of these phases (see [tech-architecture.md](tech-architecture.md) §10).

---

## 2. Phase 0 — Foundation Code

**Goal:** a basic app that builds, lints, type-checks and runs locally, with every library the later phases need already chosen and wired up, and full English/Burmese support in place. It contains no real pages or content and is not deployed.

### Scope

- Repo governance, tooling and dev environment (checklist below; config in §7–§9).
- `apps/web` scaffolded with Astro, React, Tailwind, shadcn/ui, and Zod content-collection schemas.
- Internationalization machinery (below).
- Responsive layout shell (header, footer, language switcher) for mobile and desktop with touch and keyboard support and Unicode Burmese font loading.
- Helpers and schemas that Phase 1 needs: library resource schema, class-schedule schema with IANA timezone handling, and a basic library filter helper.
- Basic CI: lint, typecheck and build on every PR. **No deploy.**
- One throwaway smoke page per locale using clearly synthetic fixtures, to prove routing, translations and layout work. Phase 1 replaces or removes it.

### Internationalization foundation

- Support **English (`en`) and Burmese (`my`)**. Use a central locale registry with BCP 47 language tags, display names, text direction and formatting defaults; new locales must be addable without redesigning page components.
- Generate locale-prefixed routes (e.g. `/en/classes/`, `/my/classes/`) from stable page identifiers via a shared route helper. The root `/` is a lightweight language choice linking to both homepages, except that a reader who already chose a language (saved in `localStorage`, changeable or clearable on the Settings page) is sent to that language's homepage; deep links render their URL's language with no automatic geographic redirects.
- Keep UI messages in keyed locale dictionaries and page text in localized content records, separate from layout code. Share stable class/resource IDs, URLs and schedule data across translations. Avoid hardcoded user-facing strings, binary language conditionals and sentence concatenation.
- **Locale-switch rule:** switching language changes only the locale segment of the URL. Page, search terms, filters, query parameters and fragment stay intact, computed from the URL at the moment the link is activated (not at page load). Any new stateful navigation (Classes, Dhamma Library) must keep this true. The language switcher saves an optional device-local preference with no profile. Explicit locale URLs take precedence; blocked browser storage must not prevent switching or navigation.
- Distinguish **interface locale**, **resource/teaching language** and **timezone**. Switching language does not translate a linked book or recording, or change the default schedule zones.
- Use locale-aware date/number formatting with explicit timezones. Set document `lang` and direction from the registry; retain Pāḷi diacritics; use Unicode Burmese fonts with generous line height. Allow text expansion and prefer logical layout properties.
- For partially translated future content, fall back to the source language with a visible language label; never present a fallback as a translation. A build-time check fails on missing translation keys.
- Each translated page has its own canonical URL and alternate-language links.

### Libraries to choose in Phase 0

Pick and install these now so Phase 1 is content work rather than tooling work: Astro + `@astrojs/react`, Tailwind 4, shadcn/ui, Zod, a Unicode Burmese web font (e.g. Noto Sans Myanmar), a small date/timezone library or `Intl` helpers (e.g. Luxon or date-fns with timezone support), Vitest for unit tests, ESLint, Prettier. Keep dependencies minimal and mainstream. No analytics SDK. Phase 1 additionally installs **MiniSearch** when the library search is built (the Phase 0 filter helper stays a simple substring filter until then).

### Phase 0 checklist

Repository & governance

- [x] Public GitHub repo `winmetta/winmetta-platform` created.
- [x] Add `LICENSE` (MIT License).
- [x] Add `.gitignore` covering `node_modules`, build output, `.env*`, Pulumi local state (`.pulumi/`) **before** any such file exists.
- [x] Enable GitHub secret scanning and push protection (repo **Settings → Advanced Security**; free for public repos). Secret scanning detects known credential formats (cloud keys, tokens) in the repo and its history and alerts maintainers. Push protection blocks a `git push` containing a recognized secret before it lands, unless the pusher bypasses it with a stated reason. Both are a backstop; never rely on them instead of keeping secrets out of commits (see [AGENTS.md](../AGENTS.md) §2).
- [x] Add a short `CONTRIBUTING.md` (how to propose content or code changes; contact@winmetta.org).

Tooling

- [x] Commit `.nvmrc`, root `package.json` (with `packageManager`), `turbo.json`, base `tsconfig`, Prettier and ESLint config, and the npm lockfile.
- [x] Add `scripts/setup-local-dev.sh` (`chmod +x`) for repo setup; shared tooling comes from the [`bootstrap-dev-env` repo](https://github.com/winmetta/bootstrap-dev-env) (`bootstrap.sh`, see its [README](https://github.com/winmetta/bootstrap-dev-env#readme)).
- [x] `.github/workflows/ci.yml`: lint, typecheck, unit tests and build on every PR (no deploy).

Web app

- [x] Initialize `apps/web` with Astro (`npm create astro@latest`), add React, Tailwind and shadcn/ui.
- [x] Responsive layout shell with touch and keyboard support, supported-browser checks and Unicode Burmese font loading.
- [x] Implement the locale registry, keyed messages, locale-prefixed routes, language switcher, formatting helpers and translation-coverage check.
- [x] Zod content-collection schemas for localized pages, resources, library categories and class schedules (stable IDs, source language, source URLs, verification dates). Keep synthetic fixtures separate from future published content.
- [x] Class schedule schema stores source IANA timezone and local recurrence; helper produces dated Pacific and Myanmar occurrences with daylight-saving and day-rollover unit tests.
- [x] Basic library filter helper with unit tests, including Burmese text. Phase 1 replaces its matching with the MiniSearch index but keeps its normalization tests.

### Phase 0 acceptance

- `npm ci`, `npm run dev`, `npm run build`, `npm run lint`, `npm run typecheck` and unit tests all pass on a fresh clone via the bootstrap script.
- The smoke page renders in both locales with correct `lang`, working switcher and Burmese font, on mobile and desktop widths; a missing translation key fails the build.
- Nothing in the repo contains real personal data or secrets; no analytics, backend or deploy configuration exists yet.

---

## 3. Phase 1 — Bilingual Pages

**Goal:** Home, About, Privacy, the Classes group (Classes, Sayadaws, Dhamma Study Groups, Retreats, Zoom help) and Dhamma Library, complete in English and Burmese, with concise curated public content, the full S3 PDF library indexed with tag browsing and fuzzy Burmese-aware search. Uploading new PDFs and refreshing the index is the future library pipeline (§6.2; tech-architecture.md §3, "Library content pipeline"). Phase 1 involves no hosting or deployment: pages are reviewed from local builds and the existing `ci.yml` checks. Static hosting and the deploy workflow are Phase 2, and the site is not public until then.

### Two primary user groups

1. **Students attending online Zoom classes:** quickly find their class, the schedule, joining information and relevant study resources.
2. **Anonymous independent learners worldwide:** discover Burmese-language learning resources and Dhamma (Buddhist teachings), with no assumed class enrollment, nationality, heritage or prior familiarity.

Both groups can use every page without an account, onboarding questionnaire or profile. **Classes** and **Dhamma Library** are the two main page groups: Classes primarily supports online students, the library primarily supports independent discovery. Class pages link to relevant library entries, and both groups remain open to everyone. Home offers clear paths to both; neither geography nor interface language decides which path a learner may take.

### Pages

Routes are relative to the locale prefix (`/en/` or `/my/`).

| Page                | Route                                              | Content and purpose                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ------------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Home                | `/`                                                | Short introduction to Win Metta and the platform, with clear links to Classes and Dhamma Library for both user groups.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| About               | `/about/`                                          | Concise mission, Theravāda teaching context, learning activities and public contact information. Link to the main organization site for further detail. Since 2026-12-12 it also has a short section for general readers on Myanmar, the names Myanmar, Burma and Burmese, the Burmese script and Pāḷi, with a few reference links (§3 "Other pages").                                                                                                                                                                                                                                                                                           |
| Privacy             | `/privacy/`                                        | Plain-language explanation specific to the platform as implemented: local language preferences and any other browser storage actually used, deferred product analytics, hosting/CDN operational processing, external links and a contact for questions. Do not copy WordPress policy text or claim that no provider processes visitor data. Describe lesson progress storage only when implemented.                                                                                                                                                                                                                                              |
| Classes             | `/classes/`                                        | Live-streamed Zoom classes taught by the Sayadaws: a weekly schedule table (one Time column with a time zone picker, Pacific by default, kept in `?tz=`), a card per class with the Sayadaw, the language it is taught in, weekly times, the next class in Pacific and Myanmar time, the Join on Zoom button with meeting ID and public passcode, watch links (YouTube, Facebook), recordings and course details, a reminder to set your correct name before joining, an Archive section for stopped classes, and links to the Sayadaws and Retreats pages. Verified against winmetta.org with source URLs and dates; never infer missing times. |
| Dhamma Study Groups | `/study-groups/`                                   | The Zoom-only group-reading sessions (not streamed or recorded), with the same schedule table and cards.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Sayadaws            | `/classes/sayadaws/` and `/classes/sayadaws/<id>/` | A list and a biography page per Sayadaw (portrait, place, biography in the original language with a draft-translation note on unreviewed English, their classes and retreats). Listed under Classes in the menu. "ဆရာတော်" is for monks only.                                                                                                                                                                                                                                                                                                                                                                                                     |
| Retreats            | `/classes/retreats/` and `/classes/retreats/<id>/` | The "none scheduled" notice or the upcoming retreats, how retreats work, and a searchable archive of 15 past retreats (filters for year, format, length and Sayadaw, kept in the URL) with a detail page for each. Listed under Classes in the menu.                                                                                                                                                                                                                                                                                                                                                                                             |
| Zoom help           | `/zoom-help/`                                      | Short cards and numbered steps with emoji, plus drawn illustrations (`src/assets/zoom-help/*.svg`, no screenshots, no link back to winmetta.org since 2026-11-29): install Zoom, set or change your name, join, microphone and camera, raise your hand (phone and computer), breakout rooms; linked from the footer and the Classes pages.                                                                                                                                                                                                                                                                                                       |
| Dhamma Library      | `/dhamma-library/`                                 | Unified discovery for Burmese and Dhamma resources: books and PDF files from S3 plus curated app URLs, blog posts and other links, with every PDF in the S3 bucket indexed: folder-style tag browsing and fuzzy search tuned for Burmese (see "Dhamma Library: S3 file index, tags and search"). Other resource types (apps, blog links) stay curated.                                                                                                                                                                                                                                                                                           |

Use shared mobile/desktop navigation in this order (changed 2026-11-26, Mini Apps moved first 2026-11-28): Mini Apps, Dhamma Library (with Dhamma Apps, Pāḷi Tipiṭaka, Pali Grammar and Dhamma Posts in a submenu; the Digital Pāḷi texts are a developer section of the Dhamma Apps page), Classes (with Sayadaws, Retreats and Dhamma Study Groups in a submenu) and Donate; keep About, Privacy and Zoom help easy to reach in the footer. The language switcher is visible and keyboard accessible on both layouts.

### Dhamma Library: S3 file index, tags and search

Phase 1 indexes **every PDF in the existing S3 bucket `dhamma-library`** (audited 2026-10-03: 3,040 objects, about 115 GiB, mostly Burmese books in about 20 numbered folders). All of these files are already public via winmetta.org and the bunny.net CDN, so Phase 1 adds links and search, not new republication. Design, data model and the generator are in [tech-architecture.md](tech-architecture.md) §3 ("Library model and discovery" and "Library content pipeline").

- **Audience and search behavior:** most visitors type Burmese words and do not know a book's title or author, so search is **fuzzy** and surfaces similar books, not only exact matches. Resources live within Dhamma Library; there is no separate top-level Dhamma Resources page.
- **Folders become tags, not categories.** Every path segment of an S3 key is a tag, with the leading number removed (`^[0-9၀-၉]+[။.]\s*`) and zero-width characters dropped. `၁၀။ မြန်မာရှား (၁)/၁။ ဝိနိစ္ဆယများ/…` is tagged `မြန်မာရှား (၁)` and `ဝိနိစ္ဆယများ`; `18. Ashin-Kelasa(Arizona)-ရေးပြီးကျမ်းများ` is tagged `Ashin-Kelasa(Arizona)-ရေးပြီးကျမ်းများ`. Folders with the same name after stripping share a tag. Tags display in their original spelling and match on their normalized form.
- **Folder-style browsing plus search.** The landing page has a search box and a folder (tag) tree; each folder is a pre-rendered static page with breadcrumbs and pagination, usable without JavaScript. Tag filter chips narrow search results. Keep query, tag and page state in the URL so links, back/forward and language switching preserve it (locale-switch rule above). Do not collect search queries as analytics.
- **Normalization (build and query share one function):** NFC; remove U+200B, U+200C and U+200D; lowercase; treat ဥ (U+1025) and ဉ (U+1009) as the same letter; treat Burmese digits ၀–၉ and ASCII digits 0–9 as the same; for Latin text only, fold diacritics (`pali` finds `Pāḷi`). Never strip combining marks on Burmese characters. The digit ၀ and the letter ဝ look alike and are **not** folded (open question for Burmese review). "Roman number" in the requirements means ASCII digits, not Roman numerals.
- **Search engine: MiniSearch**, with the index built at build time and loaded lazily on the library page only. Burmese is segmented into syllables with a deterministic syllable regex (not `Intl.Segmenter`, which differs across browsers) and indexed as 1–3 syllable n-grams, so unspaced and half-typed queries work. Query chunks separated by spaces must all match (AND); matches begin at syllable boundaries (so `က` does not match inside `ကျ`) but may end mid-syllable. Searchable text is the title, parenthetical title note, tags and folder-path names.
- **Results and ranking:** exact and prefix matches first, then a labelled **"Similar books"** group from fuzzy matching. Ranking tiers: exact title, title starts with the query, title contains it, then matches only in tags, folder path or note; ties by folder order, then title. Zero-result searches show fuzzy matches and "more in <tag>" suggestions. Show counts, active filters, a reset control and a helpful empty state.
- **Cards** show title, tags (folder path), size, language and a clear Download action. The original S3 filename is never merged into the title (it would clutter titles and reintroduce unsearchable Zawgyi text); when it differs from the displayed title, a card shows it as a small secondary line next to the folder path. Identify that downloads are PDFs and show file size.
- **Performance budget** (confirmed in a prototype before building the UI): serialized index at most about 400 KB gzipped, a query in well under 50 ms on a mid-range phone, results rendered in pages and never all 3,000 at once. If Burmese relevance or the budget fails, reduce n-gram size or fall back to a substring-plus-tiers matcher.
- **Not Phase 1:** audio, video and app resources (curated links only), file-body text search, OCR and transcription (future), and uploading new files (the future library pipeline). Curated blog-post links may still be added as library resources through the curated `resources` collection; there is no blog feed.

### Phase 1 library status and decisions (started 2026-10-03; later bullets carry their own dates)

- **Built and committed or in review:** normalization, syllable segmentation, record and tag helpers, `libraryFileSchema`, the generator, the manifest (3,009 records from 3,013 S3 objects), Zawgyi detection and conversion, the MiniSearch index with golden tests, the lazy-loaded search page, and the static folder tree and folder pages. **Not started at that date (since built, see below):** the other four pages (Home, About, Privacy, Classes). The deploy workflow is Phase 2.
- **Measured on the real manifest:** serialized index about 1.1 MB raw and 217 KB gzipped (budget 400 KB), build about 60 ms, load about 20 ms, queries about 0.1 to 3 ms in Node. Not yet measured on a phone.
- **Search decisions made while prototyping:**
  - Only the last term of the last chunk accepts a prefix. An earlier version let every term match as a prefix, so a finished word could extend into a different word.
  - Exact results are ordered by tier, then MiniSearch score, then folder order (a small change from "ties by folder order": score gave better results for broad queries).
  - The "Similar books" group is re-ranked by character-pair (Dice) similarity of query and title, and results below 0.2 are dropped, because MiniSearch's raw score favored long titles that merely contained a fuzzy-matched fragment.
  - A multi-word query typed with no space (for example `ဝိနယပိဋက`) has no exact match when no title contains the whole sequence; it falls back to similar books.
- **Zawgyi filenames (found in the audit):** the legacy encoding appears in about 11 titles. The detector alone is unsafe here (about 140 valid Pāḷi titles score as Zawgyi), so the generator converts only on detector score of at least 0.9 plus an impossible-in-Unicode marker, writes every conversion to `zawgyi-review.json`, and reports suspicious and ambiguous titles without changing them. `myanmar-tools` is pinned to 1.1.3 (1.2.0 on npm ships unbuilt sources). Conversion can be wrong on mixed text, so a Burmese speaker reviews it and corrections go in `overrides.json`.
- **Numbers and sizes:** counts, page numbers and file sizes use `Intl.NumberFormat` with the locale registry's `formatLocale` (`my-MM` for Burmese) but always with Latin digits (`numberingSystem: 'latn'`), so Burmese pages never mix Burmese and Latin digits (decided 2026-10-03). The unit label follows the formatter.
  - **Changed 2026-11-21 (maintainer):** in Burmese, counts, page numbers and file sizes now use Burmese digits (`၁၂ အုပ်`, with the counter `အုပ်` after the number), through `formatCount` and `formatSize`; English keeps Latin digits. Dates, times and class schedules still use Latin digits. The Burmese wording needs a native reader's review.
- **Visual design (2026-10-04):** the site uses the Win Metta Brand Kit palette from Canva (near-black ink `#121210`, white, warm sand `#ede7df`/`#e9dfd7`, sky `#d9e8f1`, dusty blue `#bdd2dc`, greys) and the brushed-ink-circle logo (header, favicon, Home hero, language chooser). The Brand Kit has no accent or text-grey that meets contrast, so three colors are derived and recorded in `global.css`. There is no dark mode yet. Fonts: the Brand Kit's font list is only Canva's default serif, so the site keeps the system sans plus Noto Sans Myanmar.
- **Other pages (as of 2026-10-04):** Home, About and Privacy exist in both locales at `/[locale]/`, `/[locale]/about/` and `/[locale]/privacy/`. Their text lives in the keyed message dictionaries (`about…`, `privacy…`, `home…`), so the build fails if a Burmese string is missing. About is a concise original summary of facts from the organization's own docs and, since 2026-11-29, carries the legal and tax facts from winmetta.org/about/ itself (no link back, so the platform does not depend on the WordPress site); a maintainer must check it against that page. Privacy describes only what the site does today (no accounts, advertising, analytics or tracking cookies; searching runs in the browser, but search words, filters and the chosen time zone are written to the page address, so a link that is opened, reloaded or shared sends them to the host and CDN request logs, which the page says; the optional language preference is stored on the device; PDFs come from bunny.net) and carries a last-updated date that must change whenever that behavior does. The About section "Myanmar and its languages" (keys `aboutMyanmar…`, `aboutCountry…`, `aboutNames…`, `aboutScript…`, `aboutPali…`, `aboutSource…`, added 2026-12-12) was checked against Wikipedia's History of Myanmar, Names of Myanmar, Burmese language, Burmese alphabet, Mon script, Pali and Sixth Buddhist council articles on that date, which are linked from the page; it takes no side on the Myanmar/Burma naming, and dates that sources dispute are labelled (984 vs 1035 for the earliest Burmese inscription). Re-check it against primary or scholarly sources if it is expanded. All Burmese text for these pages needs Burmese-speaker review.
- **Classes group (as of 2026-10-05):** built in both locales from winmetta.org's class, study group, retreat and bio pages. The classes, Sayadaws and retreats are committed JSON (`classes.json`, `teachers.json`, `retreats.json`, `channels.json`, `zoom-help.json`), the Sayadaw and retreat data come from read-only importers (`scripts/import-teachers.mjs`, `scripts/import-retreats.mjs`), and schemas validate them in Vitest. The schedule engine converts each class's source time zone (Pacific, or Arizona for Ashin Kelāsa) to any of 12 zones with daylight saving and day rollover. Retreat session days come from the title or list position, never the WordPress post date, with reviewed overrides. Contact numbers, forms, rosters, chat invites and lay participants' photos are never copied; only monastics' portraits and biographies already published on winmetta.org are committed, sourced in `src/assets/SOURCES.md`. Official YouTube, Facebook and Zoom icons are in `src/assets/brand/` with their brand pages recorded. An upcoming retreat can be added by hand with `"status": "upcoming"`. Source conflicts recorded: Ashin Kelāsa's time, the 11th retreat year, and the 3-day 2025 retreat naming. Burmese terminology: "ဆရာတော်" is reserved for monks, "ဘုန်းကြီးကျောင်း" for a monastery, and common English technical terms stay beside Burmese ones. All new Burmese text and the draft English bios need Burmese-speaker review.
- **Known limitation:** library search assumes Unicode input. A query typed in Zawgyi finds nothing. Supporting it is a future improvement with no scheduled phase or date (tech-architecture.md §10); do not build it in Phase 1.
- **Data cleanup done in S3:** the misspelled `Rear-Buddhist-Books` folders were removed in favor of `Rare-…` (with redirects on the old web pages), the zero-byte `done.txt` markers were deleted, 9 duplicate files were removed, and versioning with a 90-day noncurrent-version expiry was enabled. Two same-size name variants and one Zawgyi-named copy remain and are indexed once.

### Content and design boundaries

- Use [winmetta.org](https://winmetta.org/) as a factual reference with a deliberately small selection of high-level content for About, Classes and Home. The library is the exception: it indexes the whole S3 bucket through the generated manifest. Reference pages include [About](https://winmetta.org/about/), [Burmese classes](https://winmetta.org/sayadaw-u-garudhamma-burmese-class/), [Dhamma resources](https://winmetta.org/dhamma-download/) and the [library directory](https://winmetta.org/dhamma-library/). The homepage, resource directory and library were inspected during planning; About could not be fetched and needs verification during content preparation.
- Write concise original navigation and organizational summaries. Preserve teacher names, titles, source attribution and doctrinal wording; do not rewrite teachings. Link out to existing materials rather than importing the whole site. Library titles are derived from S3 filenames and corrected only through the overrides file; never rename S3 objects to fix a title.
- **No bulk blog import, automatic feed or WordPress content migration. Do not reuse winmetta.org's UI design**, layouts, styling, sidebars or navigation hierarchy. Develop a calm, accessible design for mobile and desktop.
- Store source URLs and a last-verified date with curated class/resource metadata. Generated library records carry the S3 key and last-modified time instead. Verify active schedules and destinations before publication; unresolved items may link to the source page without inventing details.
- Production pages use verified public facts and links. Synthetic data is for fixtures and previews only and must not ship as real class listings. Do not import student information or private meeting credentials. Library files are already public; any new media republication, and the JPTS and rare-book scans before the public launch, require the rights check in the PRD.
- Every page and all shared UI have complete English and Burmese translations. Never fabricate translations of teachings.

### Phase 1 checklist

- [x] Home, About, Privacy, Classes and Dhamma Library built in both locales (every page has an `/en/` and a `/my/` route, plus the root language entry page), with original layouts. **Done:** Home, About, Privacy and the library (with folder pages); the About and Privacy links are in the footer on every page and Home links to the library, About and Privacy. **Also done:** Classes, Study groups, Retreats (at `/classes/retreats/`, an archive of 15 past retreats with search and filters, plus detail pages), Sayadaws (8 bio pages at `/classes/sayadaws/`) and Zoom help, all linked from the header and Home. **Open for maintainers:** verify class times, Zoom IDs and which classes are live-streamed; Burmese-speaker review of new Burmese text and the draft English bios; confirm teachers are comfortable with their portraits in the public repo. **Source conflicts:** Ashin Kelāsa's Sunday class is stored as 2:00–3:00 PM Arizona time (`America/Phoenix`, no daylight saving, per the maintainer), so it equals 2:00 PM Pacific while California is on daylight time and 1:00 PM Pacific after it ends; winmetta.org's list (2:30–3:30) and weekly table (2:00–4:00) disagree with each other; the 11th retreat page says 2023 in one sentence but lists 2024 (list used); the 3-day 2025 retreat page is titled Ashin Kuṇḍadhāna but its English text says Ashin Kovida (title used). **Code and content done; the review and verification are in the backlog (§6.1).**
- [x] Curated, verified public content: About text and class summaries with Pacific/Myanmar schedules, with source URLs and verification dates. **Code and content done; the review and verification are in the backlog (§6.1).**
- [x] Library manifest generator (`scripts/generate-library-manifest.mjs`, `npm run library:manifest`): lists the S3 bucket with a read-only AWS profile and writes the committed manifest plus an overrides file; skips zero-byte objects, reports non-PDF files, detects duplicates by normalized path/name/size (for example the 9 under `၉။ ပေမူများ`, now removed from S3), fails on keys that do not round-trip through URL encoding, and sorts output deterministically.
- [x] `libraryFileSchema` and manifest validation in CI (a Vitest test validates the committed manifest: unique ids and keys, every key round-trips into a URL); the build needs no AWS credentials.
- [x] Zawgyi filenames detected and converted by the generator (`myanmar-tools@1.1.3`, converts only on detector score ≥ 0.9 plus an impossible-in-Unicode marker), every conversion listed in `zawgyi-review.json` and reviewed by a Burmese speaker; suspicious and ambiguous titles reported, not changed. **Code done; the Burmese-speaker review of the 11 conversions and 3 suspicious titles is in the backlog (§6.1).**
- [x] Shared search normalization (NFC, zero-width removal, ဥ/ဉ, Burmese/ASCII digits, Latin diacritics) and a Myanmar syllable segmentation helper, both unit-tested with real Burmese titles.
- [x] MiniSearch index built at build time and lazily loaded: Burmese n-gram tokenizer, AND of space-separated chunks, syllable-start matching, tiered ranking, labelled "Similar books" fuzzy group, tag suggestions on empty results. **Done:** `lib/library-search.ts` (index, tokenizer, tiered ranking, similar group, tag filter, serialization), the build-time files (`/library-data/index.<hash>.json` and `records.<hash>.json`, content-hashed for CDN caching), and the lazy-loaded search page at `/[locale]/dhamma-library/` (data downloads only on first focus, typing or a shared `?q=` link; URL state; "Similar books" group; folder-name suggestions on empty results; Playwright coverage).
- [x] Tag tree and static folder pages with breadcrumbs, pagination, counts and an empty state. **Done:** `/[locale]/dhamma-library/folders/<id>/` (page 1) and `.../<id>/<n>/`, 61 folders and 96 pages per locale at 50 books per page, the nested folder tree on the library landing page, and `folders.json` for stable ids. All of it works without JavaScript. Search keeps its own folder filter chips and URL state.
- [x] Golden-query suite (Burmese partial words, typos, spaced and unspaced queries, digits, ဥ/ဉ variants) reviewed by a Burmese speaker and run in Vitest against the real manifest; index size and query-time budgets recorded. **Golden tests exist (written by the developer, not yet reviewed by a Burmese speaker).** They name real titles, so regenerating the manifest after a rename or removal in S3 can break one; update the test to a title that still exists and never weaken an assertion (see AGENTS.md). **Code and content done; the review and verification are in the backlog (§6.1).**
- [x] Replace or remove the Phase 0 smoke page and synthetic fixtures from published content. The smoke page and its React island are gone and Home replaced it; the synthetic fixtures remain only as schema test data and are not read by any page.

Phase 1 is feature-complete: every item above is built. Its reviews and the acceptance walkthrough need the live site and reviewers, so they are open todos in the backlog (§6.1).

---

## 4. Phase 2 — Infrastructure & Deployment

**Goal:** host the Phase 1 site on AWS and deploy it to a single **production** environment (`app.winmetta.org`) with infrastructure defined as code, labelled **Beta** in the UI (the static site hosting and the CI deploy workflow moved here from Phase 1). Details in [tech-architecture.md](tech-architecture.md) §6–§8.

**Scope decisions (2026-10-06):**

- **One environment, production only.** The site is static with no backend, so a second environment adds buckets, certificates, roles and promotion steps without testing much. The first deploy is unindexed and not linked from winmetta.org; the pre-launch reviews were meant to run there before indexing was switched on (indexing went on first, on 2026-10-23; the reviews are in the backlog, §6.1). PR builds stay workflow artifacts. Staging and integration testing are planned when an API or backend exists (see tech-architecture.md §10); a PR preview host can be added once several people contribute or non-technical reviewers need to see PR changes (static previews added on 2026-12-23, tech-architecture.md §7).
- **Media infrastructure is deferred to a future phase.** The existing `dhamma-library` bucket and `dhamma-library.b-cdn.net` pull zone stay as they are, outside Pulumi, and builds keep the default `PUBLIC_LIBRARY_CDN_BASE`. New media buckets, Bunny pull zones and `cdn.app.winmetta.org` arrive when something needs them (for example LLB lesson audio).
- **Beta label.** Production is fully functional and public, and the UI says it is in beta.

### Implementation order

Do the steps in this order; each one lists what it needs first and how to tell it is done. Steps 0 and 1 could run in parallel. The detail for each item is in [tech-architecture.md](tech-architecture.md) §6–§8.

| Step | What                                               | Needs         | Done when                                                                                                                                | Status                                                                 |
| ---- | -------------------------------------------------- | ------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| 0    | Prerequisites: decisions, access, versions         | Nothing       | Every box in step 0 is ticked and the choices are recorded in the runbook.                                                               | Done                                                                   |
| 1    | App changes the hosting depends on (no AWS)        | Nothing       | `npm run build` outputs `404.html`, `robots.txt` and a sitemap, and CI uploads the built site as an artifact.                            | Done                                                                   |
| 2    | One-time AWS bootstrap                             | Step 0        | The state bucket, KMS key and OIDC provider exist and `pulumi login` works for a maintainer.                                             | Done                                                                   |
| 3    | Pulumi program, staged first apply                 | Steps 1 and 2 | `app.winmetta.org` serves a build over HTTPS from CloudFront.                                                                            | Done                                                                   |
| 4    | Verify hosting behavior by hand                    | Step 3        | Trailing-slash, 404, cache-header and `robots.txt` checks pass on the live distribution.                                                 | Done                                                                   |
| 5    | Deploy workflow, IAM roles, post-deploy smoke test | Steps 1 and 4 | A merge to `main` deploys to production once CI passes (after approval until 2026-11-25), and the smoke test runs against the live site. | Done                                                                   |
| 6    | Runbook and ruleset hardening                      | Step 5        | The runbook is written and the ruleset requires the `checks` status check and conversation resolution.                                   | Done (the rollback drill and later hardening are in the backlog, §6.1) |
| 7    | Launch: indexing on                                | Steps 5 and 6 | `PUBLIC_ALLOW_INDEXING=true` is deployed.                                                                                                | Done 2026-10-23, before the launch reviews (now in the backlog, §6.1)  |
| 8    | Reviews, announcement and the end of beta          | Step 7        | The open todos in the backlog (§6.1) are ticked or consciously dropped, and the Beta label is removed.                                   | Open (tracked in §6.1)                                                 |

**Step 0: prerequisites**

- [x] Merge the Phase 2 design PR (this plan, the doc updates and the Beta pill). **Done:** PR #2.
- [x] Confirm DreamHost accepts NS records for a subdomain (`app`), before building anything on it. DreamHost's help article on custom DNS records (checked 2026-10-07) says NS records added to a subdomain delegate it to the nameservers given, so this is documented as supported; still confirm it in the panel, and note its warning that such records may not show up in public `dig` lookups. If it does not work, the DNS design in tech-architecture.md §6 changes. **Done:** the four NS records are in place and `app.winmetta.org` resolves through Route 53 (checked 2026-10-23).
- [x] Name the maintainer who administers the AWS account and which login profile they use; choose the AWS region for the state bucket and site bucket (`us-east-1` is simplest, because CloudFront certificates must be there); set an AWS budget alert. Record the choices in the runbook, never the account ID. **Done (2026-10-10):** sign-in uses IAM Identity Center with an administrator role and a separate read-only role (profile setup is in the private operations runbook), and a monthly AWS budget alert exists. The region is **`us-east-1`** (chosen 2026-10-10) for the state bucket, site bucket and KMS key; the CloudFront certificate must be there anyway, so one AWS provider covers everything. The maintainer was named on 2026-10-10 (who: the private companion repository).
- [x] Confirm the team is comfortable with Pulumi (see tech-architecture.md §8). **Done:** the maintainer adopted it and the production stack is built and applied with it.
- [x] Create the GitHub `production` environment with a required reviewer and the variables `SITE_URL=https://app.winmetta.org` and `PUBLIC_ALLOW_INDEXING=false`. **Done 2026-10-11:** the environment exists with a required reviewer (named in the private companion repository; self-review allowed while the team has one maintainer; the reviewer was removed on 2026-11-25 so merges deploy automatically), deployments limited to the `main` branch, and the variables `SITE_URL`, `PUBLIC_ALLOW_INDEXING`, `SITE_BUCKET` and `CLOUDFRONT_DISTRIBUTION_ID`. The AWS account ID is the repository secret `AWS_ACCOUNT_ID` (both workflows build the role ARNs from it): this repository is public and GitHub never masks variables in logs, so the role ARNs were first stored as variables and showed the account ID in three workflow runs; they were replaced by the secret and those runs removed.
- [x] Look up the latest stable Pulumi CLI, `@pulumi/aws`, `pulumi/actions` and `aws-actions/configure-aws-credentials` versions from their registries and record them with the date in tech-architecture.md §2 (**done 2026-10-07**; re-check at step 3, since the Pulumi CLI releases often).
- [x] Choose the CloudFront pricing model. **Decided 2026-10-10: pay-as-you-go**, not a flat-rate plan, so the site never stops serving at a plan limit; the cost for a site this small should be well under a dollar a month, and the AWS budget alert (step 0) watches it. Custom domains, CloudFront Functions and origin access control are standard CloudFront features; confirm them when the distribution is first applied in step 3. Reasoning: the pricing page (checked 2026-10-07) lists flat-rate plans (Free at $0 with 100 GB and 1M requests a month and no overage charges; Pro at $15) next to pay-as-you-go, and did not confirm whether the old always-free allowance (1 TB a month) still applies. Check the actual bill after the first month and revisit if it is not small.
- [x] Burmese review of the new Burmese wording (the `beta…` and `notFound…` keys in `my.json`): reviewed and accepted for now on 2026-10-06; it can change later.

**Step 1: app changes**

- [x] Beta indicator: a visible "Beta" pill in the header on every page in both locales, keyboard and screen-reader accessible, linking to a short note on About (`#beta`) that the site is new and being reviewed. **Done:** `isBeta` in `lib/site.ts` is the one switch to remove it, the `beta…` message keys exist in `en` and `my` (the Burmese wording needs review), the styles use existing tokens, and `pages.spec.ts` covers it. The root language chooser (`/`) has no header and shows no pill.
- [x] Custom 404 page: with origin access control a missing key returns 403, so CloudFront answers with a real 404 page. **Done:** `src/pages/404.astro` shows the message in both languages with a link to each home page (the language of a missing address is unknown), always sends `noindex`, and is left out of the sitemap. The CloudFront error response that serves it is step 3.
- [x] `robots.txt` and a sitemap, built from `SITE_URL` and `PUBLIC_ALLOW_INDEXING`: allow all plus the sitemap URL when indexing is on, allow all without the sitemap while it is off (a `Disallow` would stop crawlers from fetching pages and seeing their `noindex` tag). The build variable stays the single switch for indexing (meta tag and sitemap line); CloudFront adds security headers but no `X-Robots-Tag`, so the two cannot disagree. **Done:** `src/pages/robots.txt.ts` (allow all, plus the sitemap URL only when indexing is on) and `@astrojs/sitemap` (`sitemap-index.xml`, 256 pages, each with its other-language alternate; the root chooser and 404 are excluded), covered by `pages.spec.ts`.
- [x] PR builds as artifacts: **Done:** `ci.yml` uploads `apps/web/dist` as `site-build` on pull requests (7 days), so reviewers can download a PR's build.
- [x] `BASE_URL` option in `apps/web/playwright.config.ts`: **Done:** `BASE_URL=https://… npm run test:smoke` runs the suite against a deployed site and starts no local server. The robots and 404 checks work for both indexing states.
- [x] Privacy page: **Done 2026-10-23:** `privacyHosting` now names Amazon Web Services CloudFront for pages and bunny.net for PDF files (`en` and `my`), with the last-updated date changed.

**Step 2: bootstrap**

- [x] One-time bootstrap by a maintainer, written into the runbook and not managed by Pulumi: a private, versioned S3 bucket for Pulumi state, an AWS KMS key, and the GitHub OIDC identity provider. These must exist before `pulumi login s3://…`. Record resource names, never the account ID. Use `infra/bootstrap/bootstrap.sh`: it is a dry run by default, prints every command, and creates the resources only with `--apply` (run it signed in with the administrator role). **Done 2026-10-10**, all in `us-east-1`: state bucket `winmetta-pulumi-state` (private, versioned, encrypted), KMS key alias `alias/winmetta-pulumi` (rotation on), and the OIDC provider `token.actions.githubusercontent.com`. `pulumi login s3://winmetta-pulumi-state` works with the administrator role. The KMS secrets provider is first used when the stack is created in step 3 (`--secrets-provider "awskms://alias/winmetta-pulumi?region=us-east-1"`).

**Step 3: Pulumi and DNS**

- [x] Pulumi (TypeScript) program in `infra/pulumi/` with one `production` stack: private site bucket with origin access control, CloudFront, ACM certificate, the CloudFront Function, a response headers policy, the Route 53 zone and records, and the deploy IAM role. Only non-secret `Pulumi.production.yaml` is committed; Phase 2 needs no secrets, so keep the stack config secret-free. `pulumi preview` runs on PRs touching `infra/` with a read-only role; `pulumi up` is a manual maintainer action. **Done (verified live 2026-10-23).**
- [x] Domains and DNS (AWS Route 53): a hosted zone for `app.winmetta.org`, delegated from DreamHost with four NS records for `app` added once in the DreamHost DNS panel. The first `pulumi up` is staged because ACM DNS validation waits for delegation: create the zone, add the NS records, wait until the delegation works, then apply the certificate validation, distribution and alias records. Check delegation by resolving a record that exists only in the new zone (for example a temporary TXT record) through a public resolver, not by looking up the NS records: DreamHost warns that subdomain NS records may not appear in public `dig` lookups. `winmetta.org` itself, its name servers (DreamHost's free nonprofit hosting requires them) and the WordPress records are unchanged. **Done (verified live 2026-10-23).**
- [x] CloudFront viewer-request Function: the site uses `trailingSlash: 'always'` and a private bucket behind origin access control does not serve directory indexes, so map `/en/about/` to its `index.html` and redirect a missing trailing slash. **Done (verified live 2026-10-23).**

**Step 4: verify hosting by hand**

- [x] Upload a local build with `aws s3 sync` and check by hand: directory URLs and the trailing-slash redirect, the 404 page, cache headers on hashed assets and HTML, `robots.txt` and the `noindex` meta tag while `PUBLIC_ALLOW_INDEXING=false`, and library search loading its lazy index. **Done (verified live 2026-10-23).**

**Step 5: CI deploy**

- [x] `.github/workflows/deploy-web.yml`: runs after CI passes on `main`, and by `workflow_dispatch` with a chosen ref for rollback. The deploy job uses the GitHub `production` environment with a required reviewer (removed on 2026-11-25: merges to `main` now deploy without an approval step). It builds with `SITE_URL=https://app.winmetta.org` and `PUBLIC_ALLOW_INDEXING` from the environment's variables, then publishes with `aws s3 sync` in two passes, because `sync` sets no `Cache-Control`: content-hashed `_astro/*` and `library-data/*.<hash>.json` get `immutable` for a year, and HTML and icons get a short or no-cache value. Upload HTML last, then invalidate `/*`. Do not delete old hashed files immediately (a tab opened before the deploy would 404 on its lazy search index); prune unreferenced hashed files only after about a week. **Done (verified live 2026-10-23):** the two triggers, the `production` environment, OIDC sign-in, three upload passes (`--size-only` for hashed files), invalidation and the post-deploy smoke test. Pruning of unreferenced hashed files is not implemented: nothing is deleted.
- [x] IAM, with no long-lived AWS keys in GitHub: the deploy role trusts only GitHub's OIDC token for the `production` environment of this repo and may touch only the site bucket and its distribution (sync and invalidation). The Pulumi preview role is read-only plus `kms:Decrypt` on the stack's key only (the KMS secrets provider keeps an encrypted data key with the stack; confirm in step 3 that a preview needs it and nothing broader). Fork pull requests get no OIDC token; use `pull_request`, never `pull_request_target`, in these workflows. **Applied (2026-10-12):** the role `winmetta-app-pulumi-preview` (state bucket read, `kms:Decrypt` and `kms:DescribeKey` on the stack key, two CloudFront data-source reads; trusts the `pull_request` OIDC subject) is in `infra/pulumi/index.ts` and created, and `.github/workflows/pulumi-preview.yml` runs `pulumi preview` on every pull request, doing nothing when none of the changed files is under `infra/pulumi/`. Its first run succeeded with the read-only role (23 resources unchanged), so a preview needs no write access to the state. The trust is wide (any pull request of this repository), which is acceptable only while the stack has no secrets; revisit it before one is added. **Done (verified live 2026-10-23).**
- [x] Post-deploy smoke test: the deploy workflow runs `test:smoke` against the live site using the `BASE_URL` option from step 1. **Done:** the last steps of `deploy-web.yml` install Chromium and run `test:smoke` against `SITE_URL`; run against production by hand on 2026-10-23, 98 of 100 passed and the two failures were only the Privacy date, which the unmerged Privacy fix changes.

**Step 6: runbook and hardening**

- [x] Runbook: bootstrap and the staged first apply, editing content and redeploying, rolling back by redeploying an earlier ref, and the choices recorded in step 0. **Runbook written (2026-10-12):** [runbook.md](runbook.md) covers access, deploying, rolling back, a manual publish, infrastructure changes, setup from nothing, switching indexing on, troubleshooting and the recorded choices. The rollback drill is in the backlog (§6.1); its log is the last section of the runbook.
- [x] Harden the default-branch ruleset once the CI workflows run reliably (it currently requires a pull request, squash merges only, no bypass, conversation resolution and the `checks` status check, with 0 approvals and code owner review off):
  - [x] Require the `checks` status check from `.github/workflows/ci.yml` (done, set not to require an up-to-date branch). The deploy workflow runs after the merge, so it has no PR check to require; up-to-date branches stay off in favour of the merge queue item in the backlog (§6.1).
  - [x] Turn on "Require conversation resolution before merging", so unresolved review threads, including the Codex app's findings, block the merge. Done.
  - Merge queue and the approval and code owner settings are in the backlog (§6.1): they matter once there are several contributors.

### Launch status

The site went public on 2026-10-23: `PUBLIC_ALLOW_INDEXING=true` is set in the `production` environment and deployed, so search engines can index `https://app.winmetta.org`. The Beta pill stays up. The reviews and announcements that were meant to come first were deferred by the maintainer; they are the first open todos in the backlog (§6.1), in the order to do them.

---

## 5. Phase 3 — Dhamma Posts

**Goal:** a free, calm place for short Dhamma teachings: explanations of Pāḷi words and phrases, sutta and Abhidhamma ideas, and questions, each readable in Burmese, English and Simplified Chinese, alone or side by side, and easy to share and print. Content comes from the teachers and is added by volunteers as markdown files in the repo; no CMS, backend or account. How to add a post: [AGENTS.md](../AGENTS.md) §7. Built 2026-10-23 on the `feat/dhamma-posts` branch and merged into `main` on 2026-10-25 (PR #10).

### Scope and decisions

- **One file per post, every language in it:** `apps/web/src/content/posts/YYYY-MM-DD-english-title-slug.md` with `created`, `updated` and `tags` frontmatter and one `<!-- lang: … -->` section per language (my, en, zh-Hans; all required, in that order). No author field. The dated file name is the permanent URL, so titles can change and two similar titles on different dates never clash.
- **Tags:** one registry (`apps/web/src/content/post-tags.json`). Each tag has a permanent slug (its URL), an English name (the main tag) and Burmese and Chinese aliases; posts may list any of them. No name or slug may belong to two tags.
- **Reading languages are separate from the interface language:** the "Read in" choice defaults to the interface language, keeps at least one language, always shows my → en → zh, is remembered in localStorage and is carried in links as `?lang=my,en,zh`; a link's languages become the reader's choice.
- **Pages:** `/<locale>/dhamma-posts/` (topics, then all posts), one page per tag (with related topics), one page per post; 50 posts per list page, newest or oldest first, all as static URLs. The `oldest/` lists are `noindex` and not in the sitemap. The home page shows the three latest posts.
- **Search:** a box on the posts index searches titles, topic names and body text in every language (Traditional Chinese queries are converted to Simplified) and shows results in the Read-in languages; it downloads its index only when used.
- **Share and print:** Share (index, tag and post pages) copies the address with the current languages (and, on the index, the active search), or opens the phone's share sheet. Print (posts) prints only the chosen languages, without the site header and footer.
- **Checks in one place:** `apps/web/src/lib/posts/` (parser, validator, tag registry, staged-change check) is used by the content loader (so the build fails), `npm run posts:validate`, the `dhamma-posts` pre-commit hook, a CI step and the unit tests. It checks file names and dates, the language sections and headings, raw HTML and unsafe links, Zawgyi in Burmese and Traditional characters in Chinese (OpenCC), that a changed post gets a new `updated` date, and (compared with `HEAD` in the hook and the pull request's base in CI) that no tag slug with a published page is removed or renamed.
- **No new infrastructure:** the posts are static pages in the existing build and deploy; no Pulumi or workflow change beyond the CI check.

### Phase 3 checklist

- [x] One markdown file per post with every language (Burmese, English, Simplified Chinese; all required, in that order), `created`/`updated` and tags (by English name) in frontmatter; dated file names (`YYYY-MM-DD-english-slug.md`) are the permanent URLs, so titles can change.
- [x] Shared parser and validator (`apps/web/src/lib/posts/`) used by a custom content loader, `npm run posts:validate`, the `dhamma-posts` pre-commit hook, a CI step and a golden test. Chinese is checked for Traditional characters with OpenCC; Burmese for Zawgyi markers.
- [x] Pages: index (topics, then all posts, newest first, with a newest/oldest toggle), one page per tag (its posts and related topics: the other tags on those posts, most shared first), one page per post; a home-page block with the three latest posts.
- [x] Post language picker separate from the interface language (defaults to the interface language, at least one, fixed my → en → zh order, remembered in localStorage), share (share sheet on phones, copy link elsewhere) and print without the site header and footer.
- [x] The nine starter posts from the maintainer's drafts, formatting only; one Chinese section was converted from Traditional to Simplified by OpenCC.
- [x] Trilingual tag registry (`post-tags.json`): each tag has a permanent slug (its URL) and English, Burmese and Chinese names; the English name is the main tag and the others are aliases; no name or slug may belong to two tags. Each language section shows its own tag names above its title.
- [x] Pagination (50 per page) for the index and tag pages as static URLs, with newest/oldest order as its own URL (`…/oldest/`, `…/page/2/`), so both work without JavaScript and can be shared.
- [x] "Read in" languages in the address (`?lang=en,zh`): set by the buttons, applied (and remembered) when a page opens with it; Share on the posts index, tag pages and post pages copies the address with the current languages.
- [x] Full-text search on the posts index: titles, topic names and body text in all three languages, the library's MiniSearch approach (shared tokenizer, now `packages/search-text/src/search-text.ts`, which now also splits Chinese into characters and character pairs), Traditional-Chinese queries converted to Simplified, results as list cards in the Read-in languages, the query in the address (`?q=`, kept with `?lang=`), loaded only on first use from `post-data/*.<hash>.json` (deployed as immutable, like `library-data/`). Golden queries in `apps/web/src/lib/posts/search.test.ts`; the index is about 6.6 KB gzipped per post (budget 10 KB per post and 400 KB in total).
- [x] Review by native readers: moved to the backlog (§6.1, group 6); it does not block the phase.
- [x] Docs: AGENTS.md §1 and §7 (how to add a post, the rules, adding a language), the Prettier-from-the-repo-root rule (AGENTS.md §6), prd.md §4.3 and §7, developer-guide.md, CONTRIBUTING.md.
- [x] Commit the work on `feat/dhamma-posts` and open PR #10; CI passed, the two automated review findings were fixed, and it was squash-merged on 2026-10-25 (`39d1169`).
- [x] Approve the production deploy of the merge and run the acceptance checks below on the live site. **Done 2026-10-26:** deployed (`b0ecb14`), and the smoke suite run against `https://app.winmetta.org` passed 148 of 148 (desktop and mobile), covering the reader flow below: language choice, shared `?lang=`/`?q=` links, print, tags, pagination and search.

### Phase 3 acceptance

- A volunteer who has not touched the repo starts a post with `npm run posts:new -- "English title"`, fills the three sections and tags from AGENTS.md §7, and `npm run posts:validate`, the pre-commit hook and CI pass; a broken file (missing language, unknown tag, Traditional Chinese, old `updated` date) is rejected with a message that says what to fix.
- On the live site, a reader can open a post, choose one to three languages, share a link that opens in those languages, print it without the site chrome, browse by topic and related topics, and page through the lists newest or oldest first, on a phone and a desktop, with no account.

### Out of scope for Phase 3

RSS/Atom feeds, posts in the Dhamma Library search (posts have their own search), comments or reactions, an author field, a CMS or teacher-facing editor, more post languages (the steps are in AGENTS.md §7), and importing posts from WordPress.

---

## 5A. Phase 4 — Analytics (planned 2026-10-26)

**Goal:** let volunteers see which classes, retreats, library folders, books and posts are used, in which languages, without direct identifiers, stored IP addresses or any identifier that links visits across days. (The daily hash is still handled conservatively, because some regulators may treat an IP-derived value as personal data; see [analytics.md](analytics.md) §7.) The design, tool comparison, event list and privacy rules are in [analytics.md](analytics.md); this section is the checklist. It is numbered 5A so the backlog keeps its §6 number, which other documents link to.

### Decisions (2026-10-26)

- **Cookieless, aggregate only.** No cookie, no localStorage, no persistent visitor ID. Visitors are counted per day; the same person returning on another day cannot be recognized. An opt-in returning-visitor ID is a separate later decision.
- **Umami, self-hosted**, on one AWS EC2 `t4g.small` instance (PostgreSQL on the same instance, IAM instance role, Session Manager instead of SSH) in the existing AWS account, defined in Pulumi, with Caddy and Let's Encrypt for HTTPS (no load balancer, no RDS). Region `us-east-1` (same as the site), 13-month retention, legal review done (low risk accepted, analytics.md §7). Rough cost $17–18 a month; alternatives (Lightsail, RDS, Azure grant, Umami Cloud) are weighed in analytics.md §5.
- **Host `stats.app.winmetta.org`**, a record in the existing `app.winmetta.org` Route 53 zone: no new hosted zone, and the WordPress DNS at DreamHost is untouched.
- Scope is `winmetta-platform` only.
- **Internal information is kept in the private companion repo** `winmetta/winmetta-platform-private` (2026-10-30): who maintains the server, the dashboard login process, alert routing (all alerts go to one organization admin group mailbox) and org-side todos. This public plan only points to it. Both repos' `AGENTS.md` explain the split.

### Stages

Each stage is reviewed and merged before the next starts. A stage that changes cloud resources needs the maintainer's explicit go-ahead before `pulumi up`.

- [x] **1. Docs only (no code, no infrastructure).** **Done 2026-10-29** on the `docs/phase-4-analytics` branch. Write [analytics.md](analytics.md); update prd.md (§4.7, §6, §7), tech-architecture.md (§2, §4.4, §6, §9), AGENTS.md (§1, §5, §6, §9, §11) and this plan so they say Phase 4 is planned and nothing is collected until stage 4. The Privacy page keeps saying "no analytics" until stage 4.
- [x] **2. Infrastructure.** **Done 2026-11-07** (merged 2026-10-31 in #17, applied the same day). The server answers at `stats.app.winmetta.org`, and the nightly health report of 2026-11-02 shows the backup and maintenance jobs and the weekly OS update ran, a database dump and data-volume snapshots exist, and nothing needed attention. The Pulumi component `infra/pulumi/analytics.ts` (behind `analyticsEnabled`, on in the committed stack config) defines: the EC2 instance in `us-east-1` with an Elastic IP, a security group for 80 and 443 only (no SSH), an instance role (Session Manager, its own Parameter Store secrets, read-only `config/`, add/list/read but never delete `dumps/`, read snapshot ages), the `stats` record in the `app.winmetta.org` zone, a separate data volume with daily snapshots kept 14 days by age, the config and dump bucket (dumps expire after 21 days), an SNS topic, one EC2 status-check alarm, an EventBridge rule for stop and terminate, and a $30 monthly budget for resources tagged `component=analytics`. The server side is `infra/analytics/` (installer, units, Caddy with rate limits, retention and scrub SQL, backup, restore, 2FA reset, the nightly health report that emails one digest through SNS, weekly OS updates from the latest AL2023 release, and the shell tools). The runbook is in the private repository. Retention: live events 12 months, dumps 21 days, snapshots 14 days, so no copy outlives 13 months; the daily report checks the dump and snapshot ages. The laptop test `infra/analytics/test/smoke.sh` passes (2026-10-31): the first-boot admin password replacement, the installation-wide 2FA requirement, `maintenance.sql`, `reset-2fa.sql`, restore (atomic) and the Caddyfile with its login rate limit. The restore, salt and 2FA-reset drills on the real instance are in the backlog (§6.1, Operations); the independent restore drill is a backlog todo too, not a go-live condition (decided 2026-11-08).
- [x] **3. Tracker and events (behind a build flag).** **Done 2026-11-08** (merged in #29 and #30): flag, loader, privacy hook and all events in analytics.md §3 are built (two optional ones are not, see the note under its table). Region and city are kept, not removed (decided 2026-11-08); the rollout is a backlog todo (§6.1, Operations). Add the Umami script to the shared layout (`apps/web/src/layouts/Shell.astro`), off in dev and tests, loaded only when the browser's Do Not Track signal is off (an inline check before injecting the script, with `data-do-not-track` as a second layer), the path reported without query strings, the 404 page reporting a constant path and `page_not_found` sending only a section label, never the requested path; add the `track()` helper (`apps/web/src/lib/analytics.ts`) and the events in analytics.md §3. Settle analytics.md §9 items 5, 6 and 10 here (smoke-test traffic, duplicate page views, script and endpoint names). Settle analytics.md §9 item 15 here (the dimensions Umami stores, referrer sanitized in the before-send hook, screen size removed; region and city kept, decided 2026-11-08). Tests: no tracker in dev, no `?q=` in reported URLs or referrers, no cookie or storage key, events carry no free text.
- [x] **4. Go live and update the Privacy page.** **Done 2026-11-08** in the go-live change: the deploy workflow passes `PUBLIC_ANALYTICS` and `PUBLIC_ANALYTICS_WEBSITE_ID` from the `production` environment variables (set by the maintainer), and the Privacy page text and date changed in the same change; the tracker is live from its production deploy. In one PR: turn the flag on, change the English and Burmese Privacy text (`apps/web/src/i18n/messages/en.json`, `my.json`) and its "last updated" date, update AGENTS.md and the docs from "planned" to "live", and publish the Burmese text as drafted (its review is a backlog item, §6.1 group 5, not a blocker). Check cookies and storage on the live site. The independent restore drill and the check that every Privacy statement is true of the running system are backlog todos (§6.1, Operations), decided 2026-11-08 not to gate this step.
- [ ] **5. Review after one month.** Read the numbers, drop events nobody uses, check the server cost, and decide whether the opt-in returning-visitor ID is still wanted.

### Acceptance

- The live site writes no cookie and no localStorage or sessionStorage key from the tracker, and, when Do Not Track is on, does not load the tracker script and sends no collection request.
- A search never sends its words: neither the event nor the page URL carries the query.
- A maintainer who did not build the server restores it from backup, and upgrades Umami, using only the runbook.
- An account without two-factor sign-in cannot reach the dashboard, and a restored server still accepts existing users' codes after the sealed encryption key is restored into Parameter Store as its own step (the key is not in the database dump).
- A new dashboard user can be added, and a leaver removed, by following only the private repo's process; and a test alert sent to the organization admin group reaches its members.
- The Privacy page, in both languages, matches what is collected.

---

## 5B. Feedback form and Sādhu button (planned 2026-11-10)

**Goal:** let visitors report a typo, wrong content, a wrong class schedule or a broken book link from the page where they see it, and let readers show appreciation for a post, without accounts, cookies or a database. Full design, request format and infrastructure: [feedback.md](feedback.md).

### Decisions (2026-11-10)

- Own form, in an in-place dialog, with four contexts (Dhamma Post, classes and retreats, library, general), each with its own problem types and recipient.
- One small endpoint: AWS Lambda behind an IAM-authenticated Function URL, reached through CloudFront at `/api/feedback`; CloudFront origin access control signs the origin request. Delivery by plain-text SNS email; nothing is stored. This is a deliberate exception to "no backend" (tech-architecture.md §4.5).
- A single Sādhu (သာဓု) button on posts, a private signal sent as an analytics event: no public count, no ranking, no thumbs-down.

### Stages

Each stage is reviewed and merged before the next starts. A stage that changes cloud resources needs the maintainer's explicit go-ahead before `pulumi up`.

- [x] **1. Design and docs.** Merged in [PR #34](https://github.com/winmetta/winmetta-platform/pull/34). This design, the plan, the architecture note, the analytics events and the AGENTS.md pointers.
- [x] **2. Infrastructure.** Merged in [PR #35](https://github.com/winmetta/winmetta-platform/pull/35), [#38](https://github.com/winmetta/winmetta-platform/pull/38) and [#39](https://github.com/winmetta/winmetta-platform/pull/39); applied by the maintainer. `infra/pulumi/feedback.ts` behind `feedbackEnabled`, the function in `infra/feedback/` with unit tests (field rules, honeypot, no logging of the body), the SNS topic, the CloudFront origin and behavior, the alarm and distribution-scoped Lambda permissions. `pulumi preview`, then apply with approval; test with `curl`: unsigned direct access is denied, a valid report gives `204` and the email arrives.
- [x] **3. Dialog and general feedback.** Merged 2026-11-11 in [PR #35](https://github.com/winmetta/winmetta-platform/pull/35). The shared dialog and contexts file, the footer link (and a menu entry if there is room), the `mailto:` fallback, the Privacy page text in both languages and the `feedback_open` and `feedback_submit` events, behind a build flag (`PUBLIC_FEEDBACK`) so the site can deploy before the endpoint is switched on. Unit and Playwright tests for both locales, keyboard use and no storage.
- [x] **4. Context links, one reviewed PR each.** Merged 2026-11-11 together with stage 3 in [PR #35](https://github.com/winmetta/winmetta-platform/pull/35) instead of three PRs. (a) Dhamma Posts: the per-language links and the Sādhu button with `post_reaction`. (b) Classes, study groups, retreats, Sayadaws and Zoom help: the "Something wrong?" links. (c) Library: the book card links.
- [ ] **5. Go live.** The maintainer sets `PUBLIC_FEEDBACK` in the `production` environment; group mailboxes subscribe to the SNS topic with their filter policies (private runbook); one test report per route reaches the right mailbox; the kill switch is tried once.
- [ ] **6. Review after one month.** How many reports, how many were real, spam or abuse, who answered and how fast, which posts get Sādhu clicks, and whether a daily cap or SES is needed.

### Status (2026-11-16)

Stages 2 to 4 are done: the endpoint infrastructure is applied, and the dialog, the context links and the Sādhu button are merged ([PR #35](https://github.com/winmetta/winmetta-platform/pull/35), with follow-ups [#36](https://github.com/winmetta/winmetta-platform/pull/36) to [#39](https://github.com/winmetta/winmetta-platform/pull/39)), with unit and browser tests. Stage 5 is partly done: `PUBLIC_FEEDBACK` was set in the `production` environment and deployed on 2026-11-16, so the footer, class, retreat, library and general links and the dialog are live, and two test reports reached the feedback mailbox. Still open for stage 5: one test report per route with separate mailboxes, the kill-switch drill, and the Burmese wording review that gates `PUBLIC_FEEDBACK_POSTS_REVIEWED` (the post report links and the Sādhu button stay off until then). Then stage 6, the one-month review. Details: [feedback.md](feedback.md) §10.

### Acceptance

See [feedback.md](feedback.md) §9.

---

## 5C. Book search, stage 1 (planned 2026-11-20)

**Goal:** prove that Win Metta can search inside its library PDFs and cite the exact page, on a developer's machine, before anything is deployed. The design, data model, API contract and test plan are in [book-search.md](book-search.md); installing Tesseract and the pinned models is in [developer-guide.md](developer-guide.md) §2 ("Book search tools"). It is numbered 5C so the backlog keeps its §6 number.

### Decisions (2026-11-20)

- Local only: no AWS resource, no deploy, no change to the website. The local server is a development tool, not a production backend.
- Poppler for the PDF text layer and page images, Tesseract 5.5.4 with the `mya` and `eng` models from `tessdata_best` pinned to one commit, run from `winmetta-platform/.cache/book-search/` (gitignored).
- Page results go to a JSONL state store first; one build step turns it into a versioned SQLite FTS5 file, opened with Node's built-in `node:sqlite`.
- One copy of the search text code: `normalize.ts`, `burmese.ts` and `search-text.ts` move to `packages/search-text`, used by the website, the builder and the API.
- The API contract is the one the AWS backend will serve later (`GET /api/search`, `GET /api/search/health`), and the client takes a base URL, so pointing it at AWS changes no client or test code.
- Later stages are not defined here; they are noted in [book-search.md](book-search.md) §12 and chosen by the maintainer after this stage.

### Steps

One reviewed PR each, in this order.

- [x] **1. Docs.** (merged, PR 67) This section, [book-search.md](book-search.md), the developer-guide tool setup, the tech-architecture note and the AGENTS.md pointers; `.cache/` in `.gitignore`.
- [x] **2. Shared text package.** Add `packages/*` to the workspaces; move `normalize.ts`, `burmese.ts` and `search-text.ts` into `packages/search-text` and import them from `apps/web`; add `ftsTokens()` with tests. The library and posts golden tests pass unchanged.
- [x] **3. Indexer.** `apps/book-search` with `book-search:setup` (checks Tesseract and Poppler, downloads the pinned models and verifies their hashes), `book-search:fetch` (pilot PDFs from the public CDN) and `book-search:index` (text layer, quality check, OCR, resumable JSONL), with tests for the quality check and the OCR smoke test.
- [x] **4. Builder.** `book-search:build`: the SQLite schema, `optimize`, `VACUUM`, integrity and completeness checks, versioned file name, SHA-256 and the indexing report, with fixture tests. The golden queries run from step 5 and in the pilot.
- [x] **5. API, client and CLI.** The search core and query parser, the local server (`book-search:serve`), the base-URL client and the CLI (`book-search`), with server, client, CLI and contract tests that run in CI without Tesseract.
- [~] **6. Pilot (partly).** Done on 2026-11-21 with five books and 15 golden queries written from the indexed text (14 of 15 found in the first five); the plan's 30 books and reader-supplied queries are not done. Results are in [book-search.md](book-search.md) §10. Original text: Index the 30 pilot books, collect at least 30 golden queries from Burmese and English readers, and record the report in [book-search.md](book-search.md) §10.
- [ ] **7. Search every book (planned 2026-12-21, not scheduled).** Index all library PDFs once the OCR from `winmetta-myanmar-ocr` is ready; the current state, measured size (865,454 pages, 91% needing OCR) and plan are in [book-search.md](book-search.md) §12.

### Acceptance

- A developer who follows [developer-guide.md](developer-guide.md) on a clean checkout installs the tools and models, indexes the pilot books, builds the index, starts the local server and finds an expected page with the CLI.
- `npm test` runs the tokenizer, parser, builder, server, client and CLI tests in CI, and the website's golden search tests pass unchanged.
- The pilot report is recorded: at least 90% of the golden queries return the expected book and page in the first five results, and every pilot result's page link was checked against its PDF. If the target is missed, the report says why and the maintainer decides the next stage.

---

## 5D. Dāna page and donation receipts (planned 2026-11-23)

**Goal:** tell donors why their dāna matters and how to give, on this site in both languages, and later give donors proper receipts with little volunteer work. Design: [donations.md](donations.md).

- [x] **A. Dāna page.** `/<locale>/donate/` with why to give, Zelle and check, memo purposes, the tax and receipt note, and other monasteries under a disclaimer. Built behind `PUBLIC_DONATE` (unlinked and `noindex` until then).
- [x] **A go-live.** The wording and listing approvals in [donations.md](donations.md) §1 passed, and `PUBLIC_DONATE` was turned on in `production` on 2026-11-24 (UTC).
- [ ] **B. Manual receipt generator** for `@winmetta.org` users (Google Apps Script, private repo; [donations.md](donations.md) §2).
- [ ] **C. Automatic receipts** from the giving platform and Chase Zelle alerts ([donations.md](donations.md) §3).

---

## 5E. Mini apps and the meditation bell (planned 2026-11-25)

**Goal:** add a listing of small self-contained tools at `/<locale>/mini-apps/`, and as the first one a meditation bell: a countdown timer, an alarm at a clock time, a manual bell and a weekly schedule with CSV import and export, all stored in the browser. Design, decisions and open questions: [meditation-bell.md](meditation-bell.md). It replaces, on this site, the bell from the archived `winmetta-retreat-web` repository, and since 2026-11-29 `retreat.winmetta.org` redirects to it.

### Decisions (2026-11-25)

- Two modes, Timer and Schedule; a timer and the weekly schedule never run at the same time, and turning the schedule off never deletes it.
- Mini app pages are standalone, mobile-first experiences with app-specific layouts and controls. The listing stays a normal site page.
- Meditation Bell has a compact top bar with a back arrow to Mini Apps, the app icon and name as the page heading, and a globe language menu.
- Under Timer / Schedule, Timer offers one top-right action: Set alarm from Countdown, or Countdown from Alarm. Keep the progress ring in Countdown, display milliseconds in both readouts, and use Reset in both modes. Alarm shows the target clock time and remaining minutes, seconds and milliseconds, and offers both minutes-from-now presets and a Ring at time field.
- Ring now is a full-width, 56 px minimum-height manual action below the active view, with a 24 px gap above it.
- Buttons and labels in English in both locales, Burmese only for alerts, notices and errors, Western digits everywhere ([meditation-bell.md](meditation-bell.md) §7).
- Browser storage only, no backend; CSV export is the backup. Built behind `PUBLIC_MINI_APPS`.
- Cookieless usage events for the timer and the schedule (bucketed, never labels, times or schedule contents), added to [analytics.md](analytics.md) §3 first.
- Every mini app has a footer with a Feedback button that opens the site's existing feedback dialog.
- Mini app icons are designed in Canva from basic shapes, exported as SVG; the shared rules are in [design-guide.md](design-guide.md) §9.
- Sounds: a short and a long bell cut from Win Metta's own recording, plus public-domain (CC0) bells as each is cleared, all prepared by one `ffmpeg` script; a short start bell and a long end bell (3x by default) on the timer ([meditation-bell.md](meditation-bell.md) §8).
- Desktop and mobile apps are not part of this plan; the bell logic is written without browser calls so they can reuse it later.

### Stages

One reviewed PR each, in this order.

- [ ] **1. Docs.** [meditation-bell.md](meditation-bell.md), this section, the mini apps section of [design-guide.md](design-guide.md) (§9), the planned events and questions in [analytics.md](analytics.md) §3 and §3.1, and the AGENTS.md pointer.
- [x] **2. Mini apps foundation.** (built 2026-11-25; the icons are working versions drawn from basic shapes, to be redone in Canva; the menu link is its own first-level item, to be confirmed.) The icons designed in Canva and exported as SVG ([meditation-bell.md](meditation-bell.md) §2.1), the registry, the listing page, `MiniAppShell.astro` (top bar, language switch, leave warning, footer with the Feedback button), the menu link, the `PUBLIC_MINI_APPS` flag, sitemap and `noindex` handling, `en`/`my` messages, unit and browser tests. The bell page is a placeholder.
- [ ] **3. Bell logic and sounds.** (in progress: the logic, its tests and `scripts/make-bell-sounds.sh` are written; the two WinMetta sound files wait for confirmation that Win Metta owns the recording, so the sound registry's `file` is still empty.) `lib/meditation-bell/` (stored-state schema, timer, alarm, schedule, CSV, sound registry, formatting) with unit tests, including daylight-saving days; `scripts/make-bell-sounds.sh` and the two WinMetta sounds, once Win Metta's ownership of the recording is confirmed. No UI.
- [x] **4. Timer UI.** **Built 2026-11-25** (PR pending). Countdown, alarm, presets, custom minutes, the start and end bell settings, Ring bell now, audio unlock, wake lock, resume after reload and the missed-bell rule; the timer's analytics events; design-guide patterns for the new controls; browser tests.
- [x] **4a. Mobile-first redesign.** Updated the header, language menu, Timer and Schedule navigation, countdown dial, alarm display and Ring now action. The light palette applies across the site and mini apps regardless of system appearance. Verified Timer layouts down to 320 px.
- [x] **5. Schedule UI.** Weekly list, add/edit/delete, On/Off with the two confirmations, alerts at the top, CSV import preview and export, and schedule analytics events. The Schedule view uses the same full-width Ring now button and Win Metta Brand Kit colors as Timer.
- [x] **5a. Settings and Privacy.** Added the separate Meditation Bell data row with confirmation and bilingual Privacy paragraphs about locally stored data and what analytics counts.
- [ ] **Later, any time: CC0 bells.** Each public-domain sound that passes [meditation-bell.md](meditation-bell.md) §8.3 is added in its own small PR (files, registry entry, `SOURCES.md`).
- [ ] **6. Go-live.** Burmese-speaker review of every message, the listening check of every sound ([meditation-bell.md](meditation-bell.md) §8), the manual browser checks (§10), then `PUBLIC_MINI_APPS=true` in `production` with the maintainer's approval.

### Acceptance

- On desktop Chrome, Firefox and Safari, a 20-minute countdown and an alarm for tomorrow morning ring on time with the tab open, and a reload during either resumes it.
- Starting a timer with the schedule on, and turning the schedule on during a timer, both ask first; the schedule's bells survive being turned off.
- Importing the sample CSV shows its skipped rows, and exporting then importing a schedule gives the same schedule.
- All seven day buttons fit at 320 px in both locales, and every alert names days in full.
- No request leaves the browser for the bell apart from loading the page, its sound files and the analytics page view and events in [meditation-bell.md](meditation-bell.md) §11; checked in the browser's network panel that no event carries a label, a bell time or CSV text.
- The footer Feedback button opens the dialog with the mini app filled in, and a test report arrives.

---

## 5F. Burmese font converter (proposed 2026-11-25)

**Goal:** a shared package, `@winmetta/myanmar-convert` in `packages/myanmar-convert`, that converts between Unicode, Zawgyi and Win Innwa in every direction, and a font converter mini app that uses it, all in the browser. Design, research and open questions: [myanmar-converter.md](myanmar-converter.md). Not approved yet; it starts after the mini apps foundation (§5E stage 2).

### Decisions (proposed 2026-11-25)

- One library per direction, always converting through Unicode: `myanmar-tools` 1.1.3 for Zawgyi, `knayi-myscript` for Win Innwa → Unicode, our own table (ported from `trhura/python-myanmar`, MIT) for Unicode → Win Innwa.
- Fixes live in the package's own steps with tests, never inside a library.
- Zawgyi is detected with the existing two-gate rule; Win Innwa is always chosen by the user.
- The Zawgyi rules move from `apps/web/src/lib/zawgyi.ts` into the package; every importer (book search, the manifest generator, the teacher import script, the library search island and the Dhamma Post checks) uses the package, and the `apps/web` copy is deleted.
- Publishing to npm comes later, after the mini app has been used.

### Stages

One reviewed PR each, in this order.

- [ ] **1. Docs.** [myanmar-converter.md](myanmar-converter.md), this section and the pointers in AGENTS.md, [prd.md](prd.md) and [meditation-bell.md](meditation-bell.md).
- [x] **2. Package** (built 2026-11-25). `packages/myanmar-convert` with the four converters, routing through Unicode and the Zawgyi rules moved from `apps/web` (no change in behaviour); round-trip tests on Pāḷi and common words and a check of every library title; the knayi-myscript vs python-myanmar comparison for Win Innwa → Unicode (knayi kept, [myanmar-converter.md](myanmar-converter.md) §4); two myanmar-tools bugs worked around (§5.4). **Still open:** Win Innwa samples typed by a volunteer with the font, and a reader checking the glyph variants in the font; reporting the two bugs upstream.
- [x] **3. Mini app** (built 2026-11-25). The page at `/<locale>/mini-apps/burmese-text-converter/`, the island, `en`/`my` messages (Burmese is a draft for reader review), notices, the 200,000-character limit and browser tests (including a check that no request carries the text). No analytics event.
- [x] **4. Go-live** (prepared 2026-11-26; merge only after the Burmese and Pāḷi reader review of every direction, the sheet for it is [myanmar-converter-review.md](myanmar-converter-review.md), and with the maintainer's approval). The tile changes from "Coming later" to Beta (registry status `beta`); like the bell, the page is then linked and indexable only when `PUBLIC_MINI_APPS` is on.
- [ ] **Later: npm.** Publishing setup and the first release ([myanmar-converter.md](myanmar-converter.md) §9), once the npm organization question is settled.

### Acceptance

- Every sample in the quality set converts to its expected output in all six directions, and round trips through Zawgyi and Win Innwa return the original Unicode.
- Auto leaves the Pāḷi titles that the Zawgyi detector scores high unchanged.
- No request leaves the browser carrying the text, checked in the browser's network panel.

---

## 5G. Clock mini app (planned and built 2026-12-12)

**Goal:** a calm, customisable Clock mini app: the browser's time in 12-hour AM/PM with seconds, the zone in plain words (`GMT-0800 (Pacific Standard Time)`), three looks picked from the device, and sunrise and sunset. Design, decisions and tests: [clock.md](clock.md).

### Stages

- [x] **1. Docs.** [clock.md](clock.md) and the events and questions in [analytics.md](analytics.md) §3 and §3.1.
- [x] **2. Libraries and tests.** Zone formatting, device detection, solar times, zone points, storage schema, events.
- [x] **3. Page and looks.** Registry entry, icon, page, live clock and the three looks.
- [x] **4. Settings and location.** Settings panel, storage, location flow, Settings page "Clock data" row.
- [x] **5. Messages, Privacy and end-to-end tests.** English and Burmese messages, Privacy paragraph, Playwright spec.
- [ ] **6. Go-live.** Burmese review, screenshot comparison of each look, then `PUBLIC_MINI_APPS=true` (the maintainer's decision).

---

## 5H. World clock (planned 2026-12-12)

**Goal:** add several clocks to the Clock mini app: pick a friendly time zone name (about 90 entries from the tz database's `zonenow.tab`), give it an optional name, and see its time, day or night and the difference from here, with sunrise and sunset kept on the current-location clock. Design, decisions, data, tests and build order: [world-clock.md](world-clock.md).

### Stages

- [x] **1. Docs.** [world-clock.md](world-clock.md), the events and questions 65–67 in [analytics.md](analytics.md) §3 and §3.1, and this section.
- [x] **2. Data.** `generate-world-zones.mjs`, the committed `world-zones.generated.json` and its tests; the Crimea and Kosovo choices (decided 2026-12-13: Kosovo is not added, Crimea adds no country; the entry shows only the time zone name).
- [x] **3. Libraries and tests.** Time difference and day label, name clean-up, storage version 2, events.
- [x] **4. Interface.** Add panel with search, rows, Rename and Remove, the current-location label, the limit of 8, per-row day and night.
- [x] **5. Messages, Privacy and end-to-end tests.** English and Burmese messages, Privacy paragraph, Settings page row, Playwright spec.
- [ ] **6. Go-live.** Burmese review done and the GeoNames credit line added (2026-12-13); `PUBLIC_MINI_APPS` is already on in production. Open: screenshot checks and Safari, Firefox and phone checks.

---

## 6. Backlog (not scheduled)

Phases 0–3 are done. Everything else lives here, in two groups: **open todos** left from the finished phases, and **future phases**, which are candidate directions rather than commitments. Nothing here is dated: the maintainer decides the order and scope as the work comes, and a future phase gets its own numbered section (like §5) when it starts. Product reasoning is in [prd.md](prd.md) §7; tentative technical notes are in [tech-architecture.md](tech-architecture.md) §10.

### 6.1 Open todos from Phases 1–3

Deferred when the site went public on 2026-10-23 (see "Launch status" in §4). Do them in this order when time allows, and tick them here. Phase 3's only open item, the native-reader review, is group 6 below.

**1. Reviews and consent (most time-sensitive: the site is already indexed)**

- [ ] Sayadaw review: each Sayadaw confirms they are comfortable with their portrait and biography on the public site and in the repo (remove them on request, per AGENTS.md §2).
- [ ] Class host review of public-facing facts: class times, Zoom IDs and the public passcode, which classes are live-streamed, and the language each class and study group is taught in (including the two study groups).
- [ ] Class host review of the About text, the retreat details (including the 13th retreat, which has no detail page on winmetta.org) and the Kuṇḍadhāna/Kovida naming on the 3-day 2025 retreat page.

**2. Acceptance walkthrough on the live site (formerly the Phase 1 acceptance list)**

- [ ] All pages work in both locales; direct loads and internal navigation work without login.
- [ ] Both journeys work on mobile and desktop: find a class and its joining information; search/browse the library by folder tag, find a book from a partial or misspelled Burmese phrase, and open its PDF.
- [ ] Burmese and English search (partial words, typos, spaces, digit and ဥ/ဉ variants), tag filters, empty results, reset, shareable URLs, back/forward, same-page language switching with filters, duplicate S3 copies shown once, and every library link returning the PDF.
- [ ] Translation coverage, blocked-storage behavior, mobile text wrapping, keyboard navigation, document language metadata and source-link validity.
- [ ] Pacific daylight-saving transitions and Myanmar date/day rollover independently of interface language. No analytics, blog feed or copied WordPress design.
- [x] Infrastructure end to end: trailing-slash redirect, 404, cache headers, and `robots.txt` with the `noindex` switch in both states. **Done 2026-10-23** (checked by hand against the live site); the rollback drill is under Operations below.

**3. Announce the site**

- [ ] Link to the site from winmetta.org: add a link to `https://app.winmetta.org` in the WordPress navigation (until then few visitors will find the site). The app can link back to winmetta.org for blog and news.
- [ ] Tell search engines about the site: submit `https://app.winmetta.org/sitemap-index.xml` in Google Search Console and Bing Webmaster Tools (optional, speeds up discovery). Verify ownership, for example with a DNS TXT record added through Pulumi in Route 53.

**4. Operations**

- [ ] Rollback drill: a maintainer who did not build the deploy redeploys an earlier ref and rolls back using only [runbook.md](runbook.md); record it in the log at the end of the runbook.
- [ ] Analytics drills on the real instance (the first nightly backups ran by 2026-11-02): restore the latest dump onto a clean instance; check that the visitor hash changes after the daily salt rotation (`SALT_ROTATION=day`); and run the server-level 2FA reset on a test account. Record the results in the private runbook. The restore drill must be run by a person who did not build the server, using only the runbook; it is a todo, not a go-live condition (decided 2026-11-08).
- [ ] Check that every statement on the Privacy page is true of the running analytics system ([analytics.md](analytics.md) §8 and §9 item 14): the daily-changing hash, the retention limit, no cookies or storage, no stored IP address, and the dimensions kept. Fix the system or the wording where they differ. Do it as soon as the tracker is live.
- [ ] Roll out the change that keeps region and city (decided 2026-11-08): until the new `maintenance.sql`, `health-report.sh` and shell aliases reach the analytics instance, the nightly scrub still deletes region and city, so earlier days lose them. Upload the changed files with `pulumi up` and sync them to the instance (private runbook); both steps need explicit approval. Afterwards check that region and city survive the next 01:30 UTC maintenance run while the screen size and distinct id are still scrubbed.
- [ ] Check the AWS bill after the first full month of traffic and revisit the CloudFront pricing choice if it is not small.
- [ ] Use GitHub's merge queue instead of the "Require branches to be up to date" setting, once several people open PRs in parallel or merges to `main` start deploying to production: add the `merge_group` trigger to `ci.yml` first, then switch on "Require merge queue" in the ruleset (confirm it is available for this organization's public repo).
- [ ] Revisit the approval and code owner settings once the team has a second member, for example 1 required approval with code owner review (this needs a new `.github/CODEOWNERS`, removed while the team is small), and whether to bring back a required reviewer on the `production` environment (removed on 2026-11-25 so merges to `main` deploy automatically).

**5. Burmese-speaker review (then end the beta)**

- [ ] The 11 Zawgyi conversions and 3 suspicious titles in `zawgyi-review.json`, recording corrections in `overrides.json`.
- [ ] The golden-query suite (partial words, typos, spaced and unspaced queries, digits, ဥ/ဉ variants), then record the index size and query-time budgets.
- [ ] All Burmese interface text on the Classes, Dhamma Study Groups, Retreats, Sayadaws and Zoom help pages, the schedule table, the time zone names, and the draft English biographies (set a teacher's English `reviewed` to `true` only after this).
- [ ] The Burmese Privacy wording for the analytics section and the changed `privacyNone` sentence (drafts in [analytics.md](analytics.md) §8; added 2026-10-30, to be reviewed after Phase 4 goes live; the Burmese must keep the same meaning as the English, with some terms deliberately left in English). Assign the reviewer in the private repo.
- [ ] The Burmese text of the feedback form, the Privacy sentences about it and the Sādhu (သာဓု) label and thank-you ([feedback.md](feedback.md) §4 and §7): a Burmese speaker, ideally a teacher, confirms them before the post links go live. Assign the reviewer in the private repo.
- [ ] Remove the Beta label once the reviews above are done or consciously accepted (set `isBeta` to `false` in `apps/web/src/lib/site.ts`).

**6. Review by native readers (Dhamma Posts)**

- [ ] A Chinese reader checks the section converted from Traditional to Simplified (`2026-10-11-the-four-characteristics-tetrad-of-greed-lobha.md`) and the Chinese tag names in `post-tags.json`.
- [ ] A Burmese speaker checks the new Dhamma Posts interface text and the Burmese tag names in `post-tags.json`.

### 6.2 Future phases

Candidate directions, in no fixed order:

- **Let's Learn Burmese (LLB) pilot:** digitize the LLB curriculum as an interactive self-paced app with local progress (needs the new media infrastructure and the adaptive onboarding in prd.md §4.1–§4.2).
- **Library content pipeline and class archive:** the repeatable upload-and-reindex workflow (outline below), a unified class archive, and full-text, OCR and transcript search. Search inside PDFs starts with book search stage 1 (§5C); its possible next stages are noted in [book-search.md](book-search.md) §12.
- **Optional accounts and progress sync, and the first backend:** also the point to add a staging environment with integration tests (tech-architecture.md §10).
- **Native apps, monastic content tools and more curricula.**
- **Classes and Study Groups as mini apps:** turn the Classes and Dhamma Study Groups pages into mini apps (see [meditation-bell.md](meditation-bell.md) §2 and [design-guide.md](design-guide.md) §9), so the header menu shrinks further. Donate is back in the header since 2026-11-26, now that Dhamma Posts and Dhamma Study Groups sit in submenus and the bar has four first-level items. Needs its own plan: the Classes pages have detail pages, a weekly schedule and retreat archive that must keep their addresses.
- **Newsletter and subscriptions:** explore self-hosted listmonk with Amazon SES as a possible Mailchimp replacement (outline below).

#### Newsletter and subscriptions (outline)

**Goal:** let people opt in to bilingual Win Metta updates and let volunteers manage audiences and campaigns without depending on Mailchimp. This is a candidate, not a commitment or an approved deployment. Confirm audience size, sending frequency, volunteer ownership and the full cost before choosing it over a hosted service.

- [ ] Build a local proof of concept using synthetic data: an English and Burmese signup flow, topic and language preferences, double opt-in, confirmation, preference changes and unsubscribe; review Burmese wording with a native reader. Verify the selected listmonk release records adequate consent evidence, including the purpose and wording, or design a minimal record for it.
- [ ] Evaluate listmonk and PostgreSQL in Docker on a separate EC2 instance, following the Umami pattern in [analytics.md](analytics.md): Caddy HTTPS, private database networking, encrypted persistent storage, Session Manager, least-privilege access, backups, restore drills, monitoring and a budget. Test ARM image compatibility, memory, sending capacity and stable versions. Protect administration with MFA while allowing only the required public subscription and feedback routes.
- [ ] Evaluate SES in `us-east-1` with the proposed sender `updates@news.winmetta.org`, Easy DKIM, a custom MAIL FROM subdomain and DMARC; inspect existing DNS and email before making changes. Select a monitored reply address, check SES production access and quotas, and test authentication, inbox delivery and unsubscribe headers. Preserve existing organization mail. DNS and cloud changes need explicit approval.
- [ ] Decide how listmonk authenticates to SES: SMTP over TLS with restricted, securely stored and rotated SMTP credentials, or a tested alternative using an instance role. SES SMTP does not accept credentials derived from temporary role credentials. Wire bounce and complaint notifications through SNS to listmonk, test suppression and monitor sender reputation.
- [ ] Plan migration from Mailchimp: retain subscription status, topic consent, unsubscribe and suppression records; do not treat all contacts as opted in. Define access, retention and deletion, update the bilingual Privacy page, and avoid individual open and click tracking unless explicitly chosen and disclosed. Keep real subscriber data out of this public repo.
- [ ] Estimate EC2, storage, backups, IPv4, monitoring, SES and access-control costs using current prices, plus volunteer maintenance. Test a database and media restore, including any signing keys needed for previously sent links; document operations in the private runbook before launch.

#### Library content pipeline (outline)

**Goal:** make adding books repeatable. Phase 1 indexes everything already in the S3 bucket; a future phase defines how new PDFs get into S3 and into the index and pages without hand-editing HTML. Not started and not scheduled; the detailed workflow and rationale are in [tech-architecture.md](tech-architecture.md) §3 ("Library content pipeline").

- [ ] **Upload helper** (script, write-capable AWS profile, never in CI): uploads into the correct numbered folder and refuses names that need fixing: zero-width characters, non-NFC text, a name that duplicates an indexed file, or a Zawgyi filename (detected with the same two-gate rule the generator uses).
- [ ] **Documented procedure** for maintainers: set up the AWS profile, upload, regenerate, review, open a PR. Versioning (enabled, 90-day noncurrent expiry) is the recovery path for a bad sync; replacing a file also needs a Bunny cache purge for its path.
- [ ] **Regeneration PR:** a manually triggered or scheduled GitHub Actions job using an OIDC role with read-only S3 access (no stored AWS keys) runs `npm run library:manifest` and opens a PR with the manifest diff: added, changed and removed files, the duplicate report, new tags and folders, and `zawgyi-review.json`.
- [ ] **Review checklist in the PR:** Burmese speaker checks new titles, tags and any Zawgyi conversions and records corrections in `overrides.json`; new folders get ids and names in `folders.json`; golden search tests are updated only when a title they name was legitimately removed or renamed.
- [ ] **CI gates:** schema validation, golden queries, and the index size and query-time budgets; merging to `main` deploys.
- [ ] **Separate future work:** transcripts and the unified class archive. Full-text and OCR search inside PDFs is book search (§5C and [book-search.md](book-search.md)).

Acceptance: a maintainer who has never touched the repo adds one new PDF following the written procedure, and it is searchable and downloadable after the PR is merged, with no hand edits to listing files.

### 6.3 Not planned in Phases 0–3

Candidates for future phases, with no date: a staging environment (planned with the first API or backend; static PR previews exist, infra/preview/README.md), new media buckets and the `cdn.app.winmetta.org` hostname (when something needs them), interactive LLB lessons, the repeatable upload-and-reindex pipeline for new library files (§6.2), transcript search (full-text and OCR search inside PDFs starts with book search stage 1, §5C), a unified class archive, additional interface locales beyond English/Burmese, product analytics/metric collection, profile timezone preferences (product analytics is now Phase 4, §5A), a backend API, a database, accounts, offline/PWA, `apps/desktop` and `apps/mobile`. For Dhamma Posts: RSS/Atom feeds, joining posts and library books in one search, and more post languages (§5).

Excluded entirely: automatic feeds of WordPress content, copying the existing site UI and bulk website migration.

---

## 7. Reference: Monorepo Configuration

The root configuration lives in the repo and is the source of truth; this plan no longer copies it, because the copies drifted (workspaces, engines and scripts changed after Phase 0). Read these files instead:

- [`package.json`](../package.json): workspaces (`apps/*`), the `packageManager` and `engines` declarations, and the npm scripts.
- [`turbo.json`](../turbo.json): task graph. The `build` task lists every environment variable that changes the built site (`SITE_URL`, `PUBLIC_ALLOW_INDEXING`, `PUBLIC_LIBRARY_CDN_BASE` and the feature flags, dictionary, analytics and feedback variables) as inputs, so a build with different values is never served from the Turborepo cache. CI saves `.turbo` with `actions/cache`. When a build starts reading a new variable, add it to that list.
- [`mise.toml`](../mise.toml) and [`.nvmrc`](../.nvmrc): Node major version (mise for developers, `.nvmrc` for CI; keep them equal, the setup script checks).

Pin npm consistently in local setup and CI using the root `packageManager` declaration; `engines.npm` alone is not the Turborepo package-manager declaration. Re-verify the npm version at kickoff, commit the generated lockfile and use `npm ci` for repeat installs.

---

## 8. Reference: macOS Setup Script

Shared developer tooling (mise and the tools it manages, git settings, shell, editors, AI CLIs) is installed by `bootstrap.sh` in the [`bootstrap-dev-env` repo](https://github.com/winmetta/bootstrap-dev-env); the org [`.github` repo](https://github.com/winmetta/.github#developer-setup) provides `bootstrap-winmetta-dev.sh`, which runs it together with the workspace links, the repo clones and this repo's setup. This repo's own `scripts/setup-local-dev.sh` then installs Node from `mise.toml` (through mise), the pinned npm, locked dependencies and the Playwright browser.

---

## 9. Agent & Contributor Docs

[AGENTS.md](../AGENTS.md) is the single source of truth for conventions used by contributors and AI coding agents. It is not duplicated here — read that file rather than a copy in this plan.
