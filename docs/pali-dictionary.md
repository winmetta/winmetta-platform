# Pāḷi Dictionary (mini app)

**Status:** proposed 2026-11-27. Stages 2, 3 and 4 of the plan (section 10) are built (stage 4 swapped the key for `@winmetta/pali-text`, not the canonicalizer): contract, mock, client, key and the pure logic under `apps/web/src/lib/pali-dictionary/`, and the page (`PaliDictionaryIsland.tsx`, `beta`, answered by the real shards since 2026-11-30, see step 5). This is the design for a Pāḷi → Burmese dictionary mini app that starts with a **mock lookup**, so the interface can be settled before the data and the service exist. The data comes from [`winmetta/pali-myanmar-dictionaries`](https://github.com/winmetta/pali-myanmar-dictionaries) (its [implementation plan](https://github.com/winmetta/pali-myanmar-dictionaries/blob/main/docs/implementation-plan.md) is complete: **release [v0.2.0](https://github.com/winmetta/pali-myanmar-dictionaries/releases/tag/v0.2.0), published 2026-11-29**; [v0.2.1](https://github.com/winmetta/pali-myanmar-dictionaries/releases/tag/v0.2.1), published 2026-12-04, only adds the author's name to the titles of the two U Hoke Sein dictionaries, carries the databases, the lookup shards and the `@winmetta/pali-text` package; the page has been answered by its shards since 2026-11-30). Typing is handled by the generic input package in [myanmar-input.md](myanmar-input.md). It follows the mini-app rules in [design-guide.md](design-guide.md) §9 and the foundation in [meditation-bell.md](meditation-bell.md) §2.

**Why:** learners and teachers meet Pāḷi words in Burmese script (ဓမ္မ, သတ္တ, ပါဠိ) and want the meaning in Burmese from the standard printed dictionaries, with the book, volume and page each meaning comes from. Today that means a PDF or an app with an English keyboard that cannot type stacked letters. A free lookup that accepts Unicode, Zawgyi or Win Innwa typing, and always says which dictionary an answer comes from, serves the monastic community and costs little to host.

---

## 1. Decisions (proposed 2026-11-27)

| Decision                  | Choice                                                                                                                                       | Notes                                                                                                                                                                                                                                      |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Scope for now             | **Pāḷi terms in Burmese script → Burmese meanings; Burmese words → English and Pāḷi (from release v0.3.0 of the data)**                      | No Roman (IAST) typing yet. The Burmese–English–Pāḷi dictionary `u-hoke-sein-mep` is looked up by its Burmese headword and shows an English gloss and the Pāḷi words (section 4, "English gloss"); `headword_iast` is not used for lookup. |
| Name                      | **Pāḷi Dictionary** (Title Case); slug `pali-dictionary`; message key `miniAppPaliDictionaryName`                                            | The Burmese name (for example ပါဠိ-မြန်မာ အဘိဓာန်) needs a reader's review.                                                                                                                                                                    |
| Typing                    | **The shared field** from [myanmar-input.md](myanmar-input.md): Auto-correct, Unicode, Win Innwa, site-wide setting, optional Pāḷi keys tray | The page asks for Unicode and applies its own search key to it.                                                                                                                                                                            |
| First version of the data | **A mock** behind one `lookup()` function                                                                                                    | Same request and response as the real service, so only that function changes later.                                                                                                                                                        |
| Real backend              | **Static files on the CDN first, an API as fallback** (proposed, not decided)                                                                | Section 6.                                                                                                                                                                                                                                 |
| Provenance                | **One card per dictionary, never merged**                                                                                                    | Rule from the dataset's `AGENTS.md`: every definition keeps its `source_id`, volume and page.                                                                                                                                              |
| Content                   | **Shown exactly as stored**                                                                                                                  | No summarising, rewording or "improving": dictionary text comes from the books, as teachings come from the teachers ([AGENTS.md](../AGENTS.md) §7, "Content").                                                                             |
| Language                  | **Fully translated** (`en`, `my`); Burmese flagged for review                                                                                | Its readers are mostly Burmese readers. Confirm (section 11).                                                                                                                                                                              |
| Where it runs             | **Browser plus the lookup backend**                                                                                                          | The typed text goes only to the lookup, never to the analytics tracker (section 9).                                                                                                                                                        |

Out of scope for now: Roman Pāḷi lookup, inflected forms (the Stage 6 lemmatizer), searching inside definitions (section 6), accounts, saved words, history, "word of the day" and anything that counts or rewards use ([design-guide.md](design-guide.md) §7).

---

## 2. Screens

Mobile first, designed at 375 px, then wider ([design-guide.md](design-guide.md) §9). A wireframe was reviewed in conversation on 2026-11-27; the page is built from the shared `mini-*` classes, not a new look.

**Title bar:** back link ("Mini Apps"), icon, name, language menu, like the other mini apps. The title bar is the page heading. A "Pāḷi → Burmese" line under it says what the tool does.

**Typing view (the first screen):**

- the shared field with its method choice, the caption ("Shown in Win Innwa · keys `"r®`") and the "Using ဓမ္မ (Unicode)" line; the Pāḷi keys tray is on;
- the main button **Look up** (`.mini-button--primary`, one per panel) and a small **Clear** (`.mini-button--small .mini-button--danger`, disabled when empty);
- with an empty box, three **example words** as small buttons that fill the box in the current method's encoding (so a Win Innwa typist sees Win Innwa glyph codes);
- notices (Auto-correct fixes, a query that is too long) in one `role="status"` area under the method choice.

**Results view** (same page, below the field on a phone, beside it from 900 px with `wide`):

- a notice at the top while the data is a mock: "Sample entries. The real dictionary is not connected yet.";
- the **matched word** (large) and a read-only match label with a symbol: "Exact match", or "Matches ignoring spelling differences" (ါ/ာ, stacked or not, ဥ/ဉ, ှ/ဟ);
- a count ("3 dictionaries") and an optional filter by dictionary (a native `<select>` once there are more than three; section 11);
- **one card per dictionary**, ordered by the dataset's `priority_rank`: the part of speech, the etymology line and the definition text exactly as stored, followed by a "Read by OCR" notice when `quality` is `ocr` and a source reference with the book title and volume and page when known ("Volume 10 · page 124");
- a muted **"Also matches"** row of near words (prefix matches and spelling variants), each a small button that fills the box and looks it up;
- a **Share** standard button that copies the address with `?q=` (the query is Unicode, so it works whatever method typed it; the site's analytics reports page views without the query string).

**About all available sources** (a list under the results, shown always, even before a lookup, and the same in English and Burmese): every dictionary in `lib/pali-dictionary/sources-info.ts`, in display order (answers use the same order, the Tipiṭaka Abhidhāna last), each with Burmese title, author, source ID and scope; a source that is in the Dhamma Library also gets a PDF link: a single-file edition (`u-hoke-sein`, `sutethana-thayokpya`, `pitaka-thayokson`) one "Book (PDF)" link, a multi-volume book (`tipitaka-abhidhana`, `pitaka-lamnyun`) a row of volume links that open each volume's PDF at its first page (`lib/pali-dictionary/books.ts`); a source with no PDF in the library (such as `u-hoke-sein-mep`) shows none; the dictionaries in the current answer add the licence line each needs. Rows that come from the CC BY-SA 4.0 OCR fill (`license_id`) must show the required attribution (the dictionary's `AGENTS.md`).

**Wide screens** add columns, never new features: the field on the start side, results on the end side, sharing grid rows so labels and buttons line up.

### 2.1 States (every control that waits has all of them)

| State     | What the reader sees                                                                                                                             |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Empty     | The examples, a one-line help, nothing else.                                                                                                     |
| Typing    | The live "Using … (Unicode)" line updates on every change; no request is sent.                                                                   |
| Loading   | The button shows busy; results already on screen stay until the new ones arrive.                                                                 |
| Found     | The results view above.                                                                                                                          |
| No result | "No entry for ဓမ္မာ…" with what to try: check the spelling, switch method, or the "Did you mean …?" offer when the other reading finds something. |
| Error     | A message with **Try again**; earlier results are kept ([design-guide.md](design-guide.md) §5).                                                  |
| Too long  | A query over 256 characters is refused with a message; a word, not a text, is expected.                                                          |

Searching runs on the button or Enter. There is no search as you type, so a real backend is not asked on every key.

---

## 3. Input

Settled in [myanmar-input.md](myanmar-input.md). What this app decides:

- it offers all three methods and shows the Pāḷi keys tray (a feedback box would not);
- it sends **only** the `unicode` value to `lookup()`;
- when Auto-correct cannot tell Unicode from Zawgyi it says nothing and uses Unicode (decided 2026-11-28; the **Search as Zawgyi** button was removed);
- when a lookup finds nothing, it tries the other reading of the same input once and, if that finds entries, offers "Did you mean …?" instead of showing nothing;
- if the box holds Latin letters in Auto-correct or Unicode, it suggests Win Innwa mode.

---

## 4. The lookup contract

The page calls one function. The mock and the real service return the same shape.

```ts
interface LookupRequest {
  q: string; // canonical Myanmar Unicode, from the input package
  sources?: string[]; // restrict to some source_id values
  limit?: number;
  cursor?: string;
}

interface LookupResponse {
  v: 1;
  q: string;
  keyVersion: number; // HEADWORD_KEY_VERSION of the data answering
  via: 'cdn' | 'api' | 'mock';
  matchKind: 'exact' | 'loose' | 'prefix' | 'none';
  groups: {
    headword: string;
    headwordIast?: string;
    entries: Entry[];
  }[];
  related: string[]; // near words for "Also matches"
  sources: SourceMeta[]; // for attribution and the filter
  mock: boolean;
}

interface Entry {
  sourceId: string;
  pos?: string;
  etymology?: string;
  definitionText: string;
  volumeCode?: string;
  printedPage?: number;
  quality: 'proofed' | 'ocr' | 'incomplete';
  licenseId: string;
}
```

- **Field names follow the dataset's `entries` and `sources` tables** (dictionary plan §3), so real rows can be returned unchanged. The schema's `senses`, `citations` and `extra` are not shown yet.
- **English gloss.** `Entry.english` (shard field `x`, dataset `english_gloss`, added in dataset v0.3.0) is set only for `u-hoke-sein-mep`, where `definitionText` then holds the Pāḷi equivalents in Myanmar script, with gender marks such as (ပ). The page shows the English first (`lang="en"`), then a line "Pāḷi: …" with the Pāḷi words (`lang="my"`); the footer gives the source and page. Shards from before v0.3.0 contain no entries of this source, so the page simply shows none. The text is shown as stored (some English glosses start with a subject label such as `Bot.`).
- **The shard files use short names** (`s`, `d`, `t`, `e`, `x`, `v`, `g`, `q`, `l` for source, definition, part of speech, etymology, English gloss, volume, printed page, quality and licence; see the dataset's `docs/shards.md`). The real client maps them to the fields above. Two differences from the contract are handled in `shards.ts`: the dataset's `quality` also has `incomplete` (30 entries whose source text was masked; the page shows no badge for them yet, only for `ocr`), and an entry's licence is present only when it differs from its dictionary's, so the client fills it from `sources.json`.
- **The key stays on the lookup side.** The client sends Unicode; whoever answers applies the headword key (`@winmetta/pali-text`). This keeps the key rules out of the page and lets one key version serve all clients. The page still checks `keyVersion` against the version it was built for and shows a clear error on a mismatch instead of "no result".
- **Matching tiers**, in order: exact headword, then loose key match (`headword_norm`), then prefix suggestions for two or more syllables. Inflected forms wait for the lemmatizer (Stage 6).
- **Ordering:** groups by relevance, entries inside a group by the dataset's `priority_rank`; entries from different dictionaries are never combined.
- **Parsing:** like book search, the client checks only what it uses and treats an unexpected answer as an error (`lib/book-search.ts` `parseResponse` is the model).

### 4.1 The mock

- Lives in `apps/web/src/lib/pali-dictionary/` (`contract.ts`, `fixtures.ts`, `mock.ts`, `client.ts`, `events.ts`), with `client.ts` exporting the one `lookup()` the page imports.
- About 12 sample headwords covering one source, several sources, a loose match, a prefix match, no match, an OCR row, an error and a slow answer, plus a delay of 300–600 ms. A dev-only switch (for example `?mock=error`) forces a scenario for browser tests; it is absent from the production build.
- The key: the mock and the client use `toHeadwordNorm` and `HEADWORD_KEY_VERSION` from `@winmetta/pali-text` (0.1.0, key version 1, from dataset release v0.2.1), so the page and the data share one key. The golden vectors generated from the Python `to_headword_norm` (`key.vectors.json`) are the acceptance test. The canonicalizer in `@winmetta/myanmar-input` is still its own interim file ([myanmar-input.md](myanmar-input.md) §7).
- **Definition text.** Doctrinal and dictionary content must come from the sources, not from us. Until real, reviewed entries exist, fixture definitions are visibly placeholder text under the "Sample entries" notice. Once the dictionary's Stage 2 output is reviewed, the fixtures become real excerpts from the sources the dictionary treats as publishable, with their attribution.

---

## 5. Data and licences

The page ships only datasets the dictionary repository marks publishable. Its `pm3` enrichment, whose upstream rights are unverified, is left out of the default `u-hoke-sein` and of both master databases in v0.2.0. Two masters exist: `pali-myanmar-master-pd.db` (public-domain decision and CC0 only, 387,137 entries) and `pali-myanmar-master.db` (adds 39,243 OCR rows under CC BY-SA 4.0). The shards in v0.2.0 are built from the **full** master, so they include those OCR rows (`l: "CC-BY-SA-4.0"`). A page that shows them must show the attribution text in the shards' `sources.json` and the share-alike terms. **Decided 2026-11-29: ship the full set with the CC BY-SA 4.0 attribution.** The page shows the attribution text from `sources.json` and the share-alike terms wherever it shows an OCR row, and a row's licence in the "About all available sources" list. The `pndaza` digitizations are treated as public domain by a documented Win Metta decision (2026-11-26) and credited as the dataset says.

---

## 6. Where lookup runs (CDN files built; hosting not decided)

The whole dictionary (about 350,000 entries) is far too large to load in a browser, especially on a phone. Two realistic options, behind the same `lookup()`:

|          | CDN files                                                                        | API                                                                        |
| -------- | -------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| How      | The page computes the key, fetches the file for its prefix and finds the entries | A small service (a Lambda over SQLite, like [book search](book-search.md)) |
| Server   | None                                                                             | A little to run and watch                                                  |
| Cost     | Lowest                                                                           | Low, not zero                                                              |
| Matching | Exact, loose, prefix; not inside definitions                                     | Everything, including full-text and, later, inflected forms                |

**Proposal:** start with the CDN for headword lookup and add the API later as a fallback for what files cannot do. A router behind `lookup()` tries the CDN first and asks the API, if switched on, when the CDN returns nothing or fails. Both return the same `LookupResponse`, with `via` saying which answered. "Search inside definitions" would be a separate action after the first lookup, hidden behind a flag until the API exists, so the common case stays fast and API cost stays predictable. Constraints:

- shards are keyed by the **loose key**, so ဓမ္မ, ဓမမ and ဓမ္မာ share a file. The key is frozen at version 1 and the shards exist: the first three key characters pick a file, and five crowded prefixes (ပဋိ, ပရိ, ဝိသ, အနု, အဘိ) are split by one more character;
- **shard sizes are now measured** (v0.2.0): 8,844 files, about 148 MB as JSON and 16 MB compressed; the largest file is 0.96 MB (about 170 KB gzipped), small enough for a phone. Reverse-dictionary rows (`myanmar_term`, only `u-hoke-sein-mep`) are in the shards from dataset v0.3.0 (measured on a local build: 11,188 files, largest 0.998 MB; v0.2.x had none of them);
- the client finds a file by the rule in the dataset's `docs/shards.md` (`startPrefix`, `split`, exact-key files ending `_`); a missing file means no entry;
- the shards ship as one archive release asset, so they must be **unpacked and hosted as individual files** on a CDN we run (a release asset cannot serve one file at a time). they go under `dict-data/<tag>/` in the site bucket (decided 2026-11-29);
- the browser client must refuse a dataset whose `keyVersion` differs from the one it was built for.

Downloading the whole SQLite file into the browser was considered and rejected (hundreds of megabytes).

---

## 7. Files

New: `apps/web/src/components/PaliDictionaryIsland.tsx`; `apps/web/src/lib/pali-dictionary/*` (section 4.1, plus `state.ts` for the pure view logic); `apps/web/src/pages/[locale]/mini-apps/pali-dictionary/index.astro`; the icon in `src/assets/mini-apps/` (designed in Canva, [meditation-bell.md](meditation-bell.md) §2.1); `en` and `my` messages. Changed: `lib/mini-apps.ts` (a `coming` entry until the page exists, then `beta`), the settings page (rows from [myanmar-input.md](myanmar-input.md) §6), the Privacy page, [analytics.md](analytics.md) and the unit and browser tests. The page is unlinked and `noindex` until `PUBLIC_MINI_APPS` is on, like the other mini apps.

---

## 8. Tests

- **Pure logic** (`state.ts`, `client.ts`): view states, the router (CDN, then API), retry keeping old results, the key-version check.
- **Contract:** the mock's answers parse with the same parser as the real service; fixtures have no HTML and no Zawgyi.
- **Key vectors:** the shared vectors from the Python function (`ဓမ္မ` / `ဓမမ` and the other cases in dictionary plan §4.1).
- **Events:** a unit test that every event carries only fixed values and buckets (like `text-converter-events.test.ts`).
- **Browser (Playwright):** each input method end to end (Unicode, Zawgyi, Win Innwa with the dead key), the example buttons, the states above, and that **no request to the tracker contains the typed text**. Screenshots at desktop and 375 px, English and Burmese; compare the title bar, a dropdown and a button with the Meditation Bell.

---

## 9. Analytics

Added to [analytics.md](analytics.md) §3 and §3.1 (questions 39–46) on 2026-11-27, ahead of any code. Every feature is counted without personal information ([AGENTS.md](../AGENTS.md), "New mini apps"). Properties are fixed words or buckets; never the typed text, the matched word, a definition, the sources an answer came from, an exact length, or the detector's verdict on a particular text. Events are built by pure functions in `lib/pali-dictionary/events.ts` and tested for fixed values only.

| Event          | Properties                                                                                                                                                                                                                | Question it answers                                                                     |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `pali_lookup`  | `method` (`auto-correct`, `unicode`, `win-innwa`), `length` bucket (1–5, 6–15, 16+ characters), `match` (`exact`, `loose`, `prefix`, `none`), `results` bucket (0, 1, 2–3, 4+ dictionaries), `via` (`cdn`, `api`, `mock`) | Is the dictionary used, how often is nothing found, which typing methods are used       |
| `pali_example` | none                                                                                                                                                                                                                      | Do the example words help new visitors                                                  |
| `pali_retry`   | `kind` (`other-reading`)                                                                                                                                                                                                  | Do the recovery offers rescue searches                                                  |
| `pali_related` | none                                                                                                                                                                                                                      | Are the "Also matches" words used                                                       |
| `pali_filter`  | `scope` (`all`, `one`)                                                                                                                                                                                                    | Is the by-dictionary filter used                                                        |
| `pali_share`   | none                                                                                                                                                                                                                      | Do people share a word                                                                  |
| `pali_issue`   | `kind` (`error`, `too-long`, `key-mismatch`)                                                                                                                                                                              | What goes wrong (a word with no entry is `pali_lookup` with `match=none`, not an issue) |

The shared field's own events, `input_method_change`, `input_stack_key_change`, `input_keys_use` and `input_auto_fix` (each with the app's registry id where it applies), are described in [myanmar-input.md](myanmar-input.md) §10, so every app with a Burmese field counts them the same way.

**Privacy.** The Privacy page gets a paragraph in both languages (Burmese flagged for review): the typed word is sent to the dictionary service to be looked up and is not stored, and the analytics count only the events above; the typing method is saved on this device only. The service must not log the query (no request logging of it, no CDN access logging). With the CDN option (section 6) a request carries only the key's shard, its first syllables, not the word; the paragraph changes accordingly. Add the events to the end-to-end check that no request to the tracker contains the typed text.

---

## 10. Staged plan

0. **Docs** (this file, [myanmar-input.md](myanmar-input.md), the dictionary plan's §4.1 requirements) and the analytics entries in [analytics.md](analytics.md). Wireframe reviewed 2026-11-27.
1. **`@winmetta/myanmar-input` core** and its tests ([myanmar-input.md](myanmar-input.md) §8, stage 1).
2. **Contract, mock and `client.ts`** with the interim key and vectors; pure state, event and reading builders with their tests. **Done.** `?mock=error|slow|key-mismatch` is honoured only in dev builds or when `PUBLIC_PALI_MOCK_SCENARIOS=true` (set it for the Playwright preview build, never in production). `@winmetta/myanmar-input` exports `canonicalize`, so `canonical.ts` stays the one seam to replace in stage 4.
3. **DOM adapter, shared field and Settings rows**, then **the page**, the registry entry, icon, messages and Privacy paragraph; browser tests. **Done.** The icon is a first draft to replace with the Canva design, and the Burmese messages need a reader's review. CI sets `PUBLIC_PALI_MOCK_SCENARIOS` for its analytics build, where the `?mock=error` test runs.
4. **Swap the interim key for `@winmetta/pali-text`.** **Done (2026-11-29).** `apps/web` depends on the package by its release URL (dataset release v0.2.1, `winmetta-pali-text-0.1.0.tgz`), and the lockfile pins the integrity hash from the release's `manifest.json`. `key.ts` is deleted; the client and the mock use `toHeadwordNorm` and `HEADWORD_KEY_VERSION` from the package, and the golden vectors pass unchanged. **Not swapped:** the canonicalizer in `@winmetta/myanmar-input` ([myanmar-input.md](myanmar-input.md) §7). `pali-text` exports only `canonicalizeMyanmarSyllables`, which returns text and no list of fixes, so it cannot replace `canonicalize` until it reports fixes (requirement R3 in the dictionary plan).
5. **Real data, behind a flag.** **Done: code 2026-11-29, live in production since 2026-11-30.** `lib/pali-dictionary/shards.ts` (pure: find the file, read it, build the answer) and `cdn.ts` (fetching, caching) are the real `lookup()` backend; `client.ts` uses it when `PUBLIC_PALI_DATA_URL` names the folder of the shard files, and the mock otherwise. It was checked against the real v0.2.0 shards (exact, loose and missing words, all dictionaries, attribution). The `production` environment variable `PUBLIC_PALI_DATA_URL` was set to the v0.2.0 folder on 2026-11-30; on 2026-12-04 it moved to the v0.2.1 folder (the release only adds the author's name to two source titles), and the v0.2.0 folder stays in the bucket for an easy rollback. The files live in the site's own bucket under `dict-data/<release tag>/`, so they come from the same origin as the page (no CORS), a new release gets a new folder and the site deploy leaves the folder alone. `scripts/publish-dictionary-shards.sh <tag>` downloads the release archive, checks its checksum and uploads it (`--dry-run` first); running it for real changes production and needs approval. To use a new release: run the script for its tag, set the `production` environment variable `PUBLIC_PALI_DATA_URL` to `https://app.winmetta.org/dict-data/<tag>` and deploy (re-run `deploy-web`); the "Sample entries" notice stays away because real answers are not marked `mock`. Without the variable the page falls back to the mock. To roll back, set the variable to the older folder and deploy.
6. **Go live as Beta** with `PUBLIC_MINI_APPS`, after a Burmese reader has reviewed the interface text and a Pāḷi-literate reader has checked sample lookups.

## 11. Open questions

1. ~~Where do the shard files live?~~ **Settled 2026-11-29:** the site's S3 bucket and CloudFront distribution, under `dict-data/<release tag>/`, uploaded by a script planned for stage 5, no infrastructure change. Whether an API fallback is built at all is still open.
2. **Is searching inside definitions a v1 feature?** If yes, the API is needed from the start.
3. **The by-dictionary filter in v1,** or later once more dictionaries are in the data?
4. **Query length limit** (256 characters, enough for the longest headword in the data, 213) and whether to allow several words.
5. **Fully translated or English labels** like the bell? Proposed: fully translated.
6. **Burmese name, icon and messages** need a reader's review.
7. ~~When the key is frozen~~ **Settled:** key version 1, `@winmetta/pali-text` 0.1.0 (dataset release v0.2.1). A later key change raises `HEADWORD_KEY_VERSION`, and the page's mismatch error covers it.
8. **Real fixture data:** moot once stage 5 serves the real shards; keep a few fixtures only for tests.

## Local lookup in `just dev`

`just dictionary-build` downloads the pinned release's lookup shards (the release named in `apps/web/package.json`, or a tag you give), checks them against `SHA256SUMS` and unpacks them into `.cache/pali-dictionary/<tag>/` (git-ignored; `--force` rebuilds). It uploads nothing and needs no cloud account, only `gh` and `zstd`. When that cache exists, `just dev` also starts `scripts/dictionary-stub.mjs` (port 6004, read-only, CORS open) and sets `PUBLIC_PALI_DATA_URL` to it, so the page does real lookups offline. Without the cache the page keeps its sample entries and `just dev` says so; `just dev --no-dictionary` forces the samples. Restart `just dev` after building the cache.

## Recent lookups

The page keeps the last 100 words, three lines at first with a button to show them all or fewer that found something, newest first, under the box as chips (`lib/pali-dictionary/history.ts`; key `winmetta.pali-dictionary.history`, a JSON list of strings in this browser's storage, never sent anywhere and never given to analytics). A chip fills the box and looks the word up again; "Clear history" empties the list. Blocked storage keeps the list for the page view only. The Privacy page paragraph (`privacyDictionaryAnalytics`) says the list stays on the device. The Burmese labels need a reader's review.

## Picking a word in an answer

A reader can select any word in an answer (Burmese-script text only, at most 256 characters, punctuation at the ends trimmed: `lib/pali-dictionary/selection.ts`). A small bar (`PaliSelectionBar.tsx`) appears just under the selection, below it so a phone's own copy menu above it stays clear, with the word and three buttons: **Look up** (fills the box and looks it up) and **Add to box** (adds the word right after what is in the box and focuses it, to combine words) and **Replace** (puts the word in the box in place of what is there and focuses it, to edit before looking up). It closes after either, when the selection is cleared or when it leaves the answers. A line under each answer says how. Nothing is sent anywhere and no analytics event is added. The Burmese labels need a reader's review.

## Index-only entries

Some sources give no definition, only the place in a book. `pitaka-lamnyun` (ပိဋကလမ်းညွှန်, a guide to the Piṭaka) is one: all 18,398 of its entries have an empty definition and only a volume and page. An entry with no text shows a note saying so, in place of a blank line. When the book is in the Dhamma Library (`lib/pali-dictionary/books.ts`; the guide and the Abhidhāna volumes listed below), the note holds a link that opens the PDF at that page in a new tab, and on every entry of such a book the "Volume 03 · page 374" line is a link to the same page (`<library CDN>/<key>#page=<page>`; the address is `libraryCdnBase`, the same one the library uses). Every entry of a book in the library links to its page, not only the empty ones: the "Volume 11 · page 43" line is the link. The scans have front matter, so the PDF page is the printed page plus a per-volume offset (`books.ts`, with the PDF's page count so a link never points past its end). Offsets were read off the scans on 2026-11-30: the printed page number in each header was read by OCR on about every second PDF page, and checked by eye where printed pages 100, 200, 500 and so on fall. Most volumes have one steady offset; in `tipitaka-abhidhana` volumes 4b, 07, 08, 17, 18, 20 and 21 it changes by two pages once or a few times, so `books.ts` lists the stretches (`spans`) and the few printed pages around each change get no link until someone pins down the exact page. **Linked:** `pitaka-lamnyun` volumes 1 (offset 20), 2 (14) and 3 (0), and `tipitaka-abhidhana` volumes 01, 02, 03, 4a, 4b, 4c, 05 to 21 except 14b and 14c; the last pages of volume 21 have no link because its PDF has fewer pages than the dictionary names. **Not linked:** printed pages in the change zones, the last pages of volumes 08 (past 775) and some others the sampling did not reach, and volumes with no PDF in the library (14b, 14c and 22 to 25). Re-check by finding the PDF page whose number goes from 99 to 100 before adding or changing a volume. The sample data has one index-only entry (ပိဋက) for the tests. The Burmese labels need a reader's review.

Each definition is followed by a quieter source reference. For `sutethana-thayokpya`, `pitaka-thayokson` and `u-hoke-sein`, the source name links to the library's single-file edition; no page is guessed when an offset has not been verified. For the multi-volume books above, the volume and page link opens the verified page.

**Missing volumes (findings, 2026-11-30).** The library has 21 numbered Abhidhāna files (`၀၁` to `၂၃`: volumes 1 to 21, with volume 4 split into three and volume 14 given as "၁၄ (၁)" only), but the dictionary data has 31 `tipitaka-abhidhana` volumes. Six have no PDF in the library: `14b` and `14c` (the second and third parts of volume 14; the library has only "၁၄ (၁)"), and `22`, `23`, `24` and `25` (the library stops at volume 21). Together they hold 40,973 of the 217,502 Abhidhāna entries with a page (18.8%): 6,854 (14b), 9,606 (14c), 7,287 (22), 6,463 (23), 6,872 (24) and 3,891 (25). Of the rest, 175,088 (80.5%) link and 1,441 (0.7%) have no link because their printed page falls in a change zone or at the start or end of a volume (largest: volume 08 with 419, volume 17 with 275). Volume 21's PDF has 923 pages but the dictionary names printed page 962, so it may be missing pages. All 18,398 guide entries link. How the mapping was made and checked, with the per-volume table, is on the wiki page [Pāḷi dictionary: library page mapping](https://github.com/winmetta/winmetta-platform/wiki/Pali-Dictionary-Library-Page-Mapping).

**TODO:**

- [ ] **Upload the missing volumes to the Dhamma Library** (needs the scanned PDFs from the book's owners; the library then needs them in the manifest): `tipitaka-abhidhana` volumes 14b, 14c, 22, 23, 24 and 25. After each upload, map its offset by the method on the wiki page, add it to `books.ts` with a test, and move it from "Not linked" to "Linked" above.
- [ ] Pin down the exact page where the offset changes in volumes 4b, 07, 08, 17, 18, 20 and 21 (read the numbers on the PDF pages in each gap) and close the gaps in `spans`.
- [ ] Volume 21: ask whether the library PDF is missing pages (it has 923; the dictionary names printed page 962).

## The word in the address

Every lookup puts the word in the page address (`?q=<word>`, `lib/pali-dictionary/url.ts`), so a refresh, a bookmark or a shared link opens the same answer. A lookup adds a history entry (the address is only changed when it differs, so opening a link adds none) and Back and Forward step through earlier lookups, which are shown again without a new entry. Clear removes the word from the address without a history entry. Other parameters are kept. The word is in the address bar, so it can be seen by anyone who sees the address or the browser history on this device; it is still never sent to analytics.
