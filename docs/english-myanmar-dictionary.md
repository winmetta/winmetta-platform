# English–Myanmar Dictionary (mini app)

**Status:** proposed 2026-12-08, updated 2026-12-09 (contributor code, Parameter Store key, retention, manual export). Implementation started 2026-12-09 (staged plan in §11). Stages 2 to 4 (contract, mock, read-only page, review UI against a mock endpoint) merged on 2026-12-09, stage 1 (the data repository's letter files) on 2026-12-10, the stage 5 code (the review Lambda in `infra/reviews` and `infra/pulumi/reviews.ts`) on 2026-12-10, and the stage 6 export script on 2026-12-11. The review service was applied to production by hand on 2026-12-11 (`reviewsEnabled`, the key parameter created separately); the kill-switch and alarm drill and one live test review passed the same day (the test review uses the contributor code of all zeros and is for `bad`; reviewers ignore it), and the letter files of `v0.1.0` are on the CDN. The production build sets `PUBLIC_DICTIONARY_REVIEWS` and `PUBLIC_ENGLISH_DICT_DATA_URL` (see `.github/workflows/deploy-web.yml`). This is the design for an English → Myanmar (Burmese) dictionary mini app, with an optional, opt-in way for readers to review the Burmese meanings. The data comes from [`winmetta/english-myanmar-dictionary-data`](https://github.com/winmetta/english-myanmar-dictionary-data), whose first release, `v0.1.0`, is a pre-release. The app follows the mini-app rules in [design-guide.md](design-guide.md) §9 and the foundation in [meditation-bell.md](meditation-bell.md) §2. Its sibling is the [Pāḷi Dictionary](pali-dictionary.md); the review endpoint copies the pattern of the [feedback form](feedback.md).

**Why:** Burmese-speaking learners of English, and English speakers learning Burmese, need everyday word meanings in both scripts. Win Metta's data repository drafts about 28,000 senses of common English words with Google Gemini. A person has not yet checked any of them. Readers who know Burmese are the best reviewers, so the app lets them say, word by word, whether a meaning is good and what it should be, without an account.

---

## 1. Decisions (proposed 2026-12-08, updated 2026-12-09)

| Decision                 | Choice                                                                                                                                                                                     | Notes                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Scope for now            | **English headwords → Burmese meanings**                                                                                                                                                   | One card per sense: part of speech, English sense, Burmese translation, Burmese explanation, usage note. No pronunciation, no examples (the data has none). The reverse direction (Burmese → English) is designed in section 13.                                                                                                                                                     |
| Name                     | **English–Myanmar Dictionary**; slug `english-myanmar-dictionary`; message key `miniAppEnglishDictionaryName`                                                                              | "Myanmar" in the name, as the language rule in [AGENTS.md](../AGENTS.md) prefers. The Burmese name needs a reader's review.                                                                                                                                                                                                                                                          |
| Lookup                   | **Static files on the CDN**, no server                                                                                                                                                     | Same approach as the Pāḷi shards (section 6). The page address and same-origin referrer can carry full search terms; the Privacy notice explains how Win Metta may use them.                                                                                                                                                                                                         |
| Browsing                 | **A–Z index, then pages of senses**, like a book                                                                                                                                           | Same files as lookup (section 2.2).                                                                                                                                                                                                                                                                                                                                                  |
| Wording about the source | The page-level notice says the meanings were translated with Google Gemini.                                                                      | Names the tool, does not say "AI". The "About this data" disclosure and the feedback prompt carry the draft status; unchecked sense cards do not repeat it. Never remove the status from the disclosure: the data repository forbids presenting unreviewed machine output as verified (section 5).                                                                                                                     |
| Reviewing                | **Opt-in**, off until the reader says yes                                                                                                                                                  | A card at the top on the first visit, then a switch on the Settings page (section 3.1).                                                                                                                                                                                                                                                                                              |
| Where a rating is made   | **Inline, on each sense card**, never in a popup                                                                                                                                           | The reader sees the current meaning while writing the correction (section 3.2).                                                                                                                                                                                                                                                                                                      |
| Review store             | **A small Lambda that writes one JSON object per review to a private S3 bucket**, no database                                                                                              | Chosen over DynamoDB on 2026-12-08: an authorized person exports whole days of files, so a table's queries are not needed (section 7).                                                                                                                                                                                                                                               |
| Identity                 | **No account. A random contributor code**, made in the browser when the reader opts in (decided 2026-12-09)                                                                                | It groups one browser's reviews, so a replaced review counts once, lets reviewers check that a contributor's reviews agree, and leaves room for later features (section 8.2). Sent with every review; never sent to analytics and never copied into the public data repository. No name, no address. Bots can make new codes, so it is not an abuse control by itself (section 7.3). |
| Abuse control            | **Proof-of-work token, reserved concurrency and a kill switch.** No WAF, no CAPTCHA                                                                                                        | Decided 2026-12-08 (section 7.3). The token's HMAC key lives in **AWS Systems Manager Parameter Store as a SecureString** (decided 2026-12-09).                                                                                                                                                                                                                                      |
| Retention                | **Raw reviews are deleted 90 days after the day they were exported**, with a backstop for a lapsed export                                                                                  | Decided 2026-12-09; mechanism and backstop in section 8.3.                                                                                                                                                                                                                                                                                                                           |
| Export                   | **Manual**                                                                                                                                                                                 | Automate only when the volume or the number of reviewers makes the manual run a real burden (section 8).                                                                                                                                                                                                                                                                             |
| Local data               | **The reader's own reviews and contributor code stay in this browser** (reviews up to a cap); the dictionary files are kept in the browser's Cache Storage, which Settings > Clear removes | Section 3.3.                                                                                                                                                                                                                                                                                                                                                                         |
| Language                 | **Fully translated** (`en`, `my`); Burmese flagged for review                                                                                                                              | Its readers are Burmese and English speakers.                                                                                                                                                                                                                                                                                                                                        |

Out of scope for now: inflected forms ("running" does not find "run"), search inside meanings, audio, a public list or count of reviews, accounts, contributor rankings, streaks, badges and progress percentages ([design-guide.md](design-guide.md) §7).

---

## 2. Screens

Mobile first, designed at 375 px, then wider, from the shared `mini-*` classes. Notices and errors that concern the whole app go in one `role="status"` area at the top, under the title bar ([design-guide.md](design-guide.md) §9).

### 2.1 Lookup

- **Title bar:** back link ("Mini Apps"), icon, name, language menu. A line under it says "English → Burmese".
- **A notice at the top, always shown:** "Burmese meanings were translated with Google Gemini." A **Learn more** text action opens the "About this data" disclosure (section 5).
- **The field:** a plain English text field, the main button **Look up** (one primary per panel) and a small **Clear**. Searching runs on the button or Enter, not on every key.
- **Results:** the matched headword, then **one card per sense**, in the data's `sense_index` order. A muted **"Also matches"** row offers headwords that start with the typed letters, each a small button that fills the box and looks it up. A **Share** action copies the address with `?q=`.
- **Matching:** exact on the headword, ignoring case; then headwords that start with the typed text. Inflected forms are not found (out of scope).

### 2.2 Browsing

- An **A–Z index** (26 small buttons, plus one for headwords that do not start with a letter).
- Choosing a letter shows its senses in **pages of 50**, with Previous, Next and "Page 3 of 21". The page and letter are in the address (`?letter=s&page=3`), so Back works.
- Each card shows whether the reader **already rated** it: a check mark and the word "Rated" (never colour alone). An optional **Not yet rated** filter hides the rest. This is personal bookkeeping in this browser, not a score ([design-guide.md](design-guide.md) §7).
- Lookup and browsing share files: a typed word picks its letter file, and the A–Z index walks the same files (section 6).

### 2.3 States (every control that waits has all of them)

| State          | What the reader sees                                                                                                    |
| -------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Empty          | Three example words as small buttons, a one-line help, the Google Gemini notice.                                        |
| Loading        | The button shows busy; the previous results stay until the new ones arrive. A letter file is fetched once, then cached. |
| Found          | The cards.                                                                                                              |
| No result      | "No entry for …" with what to try: check the spelling, or browse by letter.                                             |
| Error          | A message with **Try again**; earlier results are kept ([design-guide.md](design-guide.md) §5).                         |
| Too long       | A query over 64 characters is refused (a word is expected; the data's headwords are short). The limit is a proposal.    |
| Reviews paused | The endpoint answered `429`. Section 3.2.                                                                               |

---

## 3. Reviewing

### 3.1 Opt-in and the Settings page

On the **first visit**, a card at the top of the page (not a modal, because nothing blocks the reader: [design-guide.md](design-guide.md) §9, "Must-answer prompts") asks whether the reader would like to help review the dictionary. Draft English text, Burmese to be reviewed by a reader in the pull request:

> The Burmese meanings here were translated with Google Gemini and have not yet been checked by a person. If you read Burmese, you can help. When you see a meaning that is wrong or could be better, tell us what it should be. Honest reviews help every learner who uses this dictionary.
>
> Your reviews are sent with a random code that your browser makes, not with your name. The code keeps your reviews together and lets us check that they agree; it is not used anywhere else on this site. Your suggestions may be used to improve the dictionary, which is shared under the CC BY-SA 4.0 licence. Please write your own translation, and do not copy one from another dictionary.

Three buttons: **Yes, I'll help** (the one primary), **No thanks**, **Ask me later**. "Later" asks again on the next visit; "No thanks" does not ask again. The choice is saved in this browser only. The contributor code is made when the reader says yes, not before, so a reader who declines never gets one.

The **Settings page** (`/<locale>/settings/`) gets two rows, in the row layout of [design-guide.md](design-guide.md) §6, above the Reset row:

- **Help review the English–Myanmar Dictionary** (an On/Off switch). Turning it on from Settings shows the same explanation; turning it off is immediate and hides the rate buttons (the contributor code stays, so turning it on again continues as the same contributor). Covered by **Reset my settings**, which returns the choice to "not asked yet" and leaves the saved reviews and code alone.
- **English–Myanmar Dictionary data on this device** with a **Clear** button (destructive style). It opens a centred `alertdialog` that says what is removed: the reviews saved in this browser, the contributor code and the cached dictionary files. It also says that reviews already sent are not removed: they carry the old code, which this device no longer has, so they cannot be changed or found again from here. If the reader reviews again later, the browser makes a new code.

### 3.2 Rating a sense

With reviewing on, each card has a **Rate** text action. It opens a panel **inside the card**, below the current meaning, so the reader keeps the English sense and the Burmese translation in view while writing.

- A joined choice control with three verdicts: **Good** (thumb up), **Needs a fix**, **Not sure how to fix**.
- Choosing **Needs a fix** shows a text box for the corrected Burmese translation. It uses the shared Myanmar field ([myanmar-input.md](myanmar-input.md)), so Zawgyi and Win Innwa typing arrive as Unicode. The text is optional for "Not sure how to fix" and not offered for "Good".
- One small primary button, **Send**. A sent rating collapses to "Rated: Good" (or the verdict), with an **Edit** text action that sends a new review with the same contributor code and replaces the local one. The earlier review stays on the server and is marked superseded when the reviews are exported (section 8.2).
- One request per rating. While it runs the button is busy; an error keeps what the reader typed and offers **Try again**.
- When the endpoint answers `429` (the kill switch, or the concurrency cap), the app shows "Reviews are paused for now", hides the rate buttons, and leaves the reader's saved ratings alone. Everything else keeps working.
- The page asks for the minimum: it never shows other readers' reviews, counts or rankings.

### 3.3 What stays in this browser

Only small things go in `localStorage`; the dictionary does not (it is about 7 MB, which does not fit the usual quota; the quota figure is general knowledge, not checked here). The dictionary files are kept in the browser's Cache Storage (cache `winmetta-english-myanmar-dictionary`) under versioned URLs, so Settings > Clear can remove them; a file is cached only after it parses as JSON.

| Key                                                 | Holds                                                      | Notes                                                                                                                                                                                          |
| --------------------------------------------------- | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `winmetta.english-myanmar-dictionary.review-choice` | `on`, `off` or absent                                      | Absent means "not asked yet".                                                                                                                                                                  |
| `winmetta.english-myanmar-dictionary.contributor`   | A random UUID (version 4), made with `crypto.randomUUID()` | Made when the reader first says yes. Never shown, never sent anywhere but the review endpoint, never sent to analytics. It does not move between browsers: a new browser is a new contributor. |
| `winmetta.english-myanmar-dictionary.reviews`       | A JSON map: sense ID → `{ verdict, at, text? }`            | Every rated sense keeps its ID and verdict, so "Rated" stays correct. The suggested **text** is kept for the latest **X** senses only (proposal: 200). The oldest text is dropped first.       |

"Clear" in Settings removes all three keys and the cached files. Nothing here is sent to the analytics tracker (the privacy rules in [analytics.md](analytics.md)).

---

## 4. The review request

Two routes, both behind the same Lambda (section 7):

1. `GET /api/reviews/challenge` returns `{ token, bits }`.
2. `POST /api/reviews`, a JSON body of at most 8 KB. Nothing but these fields is read; unknown fields are dropped.

| Field               | Rule                                                                                                                                     |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                | A random UUID the browser makes for this review; also makes a retry idempotent                                                           |
| `contributor`       | The contributor code from section 3.3; must be a UUID version 4                                                                          |
| `dict`              | The dictionary release tag the reader saw, for example `v0.1.0`; must be a tag the service knows                                         |
| `sense`             | The data's sense ID (for example `626164-0`); must exist in that release                                                                 |
| `headword`, `shown` | The headword and the Burmese translation the reader saw, copied for readability; each at most 200 characters                             |
| `verdict`           | `good`, `fix` or `fix_unsure`                                                                                                            |
| `text`              | Required for `fix`, 1 to 300 characters of Myanmar Unicode (U+1000–U+109F and the usual punctuation); not allowed for the other verdicts |
| `pow`               | `{ token, nonce }`, the proof of work (section 7.3)                                                                                      |

The Lambda adds the **server time** (UTC); the browser's clock is never trusted. It does not store the request's IP address or headers.

**Re-submissions.** The service cannot refuse a second review of the same sense from the same contributor: S3 cannot count or check what it holds, and an honest reader may change their mind. It stores every review. The export (section 8.2) keeps the latest one per contributor, sense and release as the current review and marks the earlier ones superseded, so a changed mind counts once and nobody's repeated clicks outweigh others.

A sense ID is the lowercase hexadecimal of the headword's UTF-8 bytes, a dash and the sense index (`626164` is "bad"). This is true of the records checked on 2026-12-08; the build step in section 6 must verify it for the whole release.

---

## 5. Data and licences

- **Source:** the JSONL records in the data repository (28,106 lines across 29 files on 2026-12-08, about 1,000 headwords per batch file). Each carries the original model response, request and checksums, so the files total about 440 MB. The page needs only the headword, part of speech, English sense, Burmese translation, Burmese explanation, usage note, sense ID and review status: about 250 bytes per sense in the batch file checked (an estimate of about 7 MB in all).
- **Licence:** the data is CC BY-SA 4.0, the code MIT. Headwords come from English Wiktionary and the New General Service List, both CC BY-SA 4.0. The "About this data" disclosure shows the attribution, the licence link and a notice of changes as `DATA-LICENSES.md` requires, and says which model drafted the Burmese.
- **Review status:** every record is `unreviewed`. The disclosure and the feedback prompt say the meanings have not yet been checked by a person; the page-level notice only names the tool. Sense cards show a source line only for records marked as reviewed, and never write "verified", "correct" or "reviewed" unless a record's `review_status` says so.
- **No private definitions:** the data repository bars definitions from other dictionaries. Contributors are asked to write their own translation (section 3.1), and the Privacy page repeats it.
- **Gemini terms:** the data repository records the terms it checked. This page's wording ("translated with Google Gemini") is only a source note; the Gemini terms are not restated here.
- **Contributions:** a review that is used to change the data becomes part of a CC BY-SA 4.0 dataset. The opt-in card says so (section 3.1). The data repository is public, so a correction recorded there carries its **review ID** as provenance and **never the contributor code**.

---

## 6. Where lookup runs

**Static files on the CDN, no API.** The data repository publishes the English files and reverse shards for the same release. Updated English manifests should declare `reverse: true` or `reverse: false`. The existing `v0.1.0` manifest has no field, so the client probes for a matching reverse manifest; a missing manifest or CDN error is unknown, not proof that reverse files are absent.

- **One file per first letter** (`a.json` … `z.json`, and `other.json`). A letter whose file is too large (estimate: `s`, `c` and `p` at about 700 KB; not measured) is split by its second letter, with a rule like the Pāḷi `shards.md`. A manifest lists the files, the sense counts and the release tag.
- **Lookup and browsing use the same files:** the first letter of the typed word picks the file; the A–Z index fetches the same file and pages it in the browser (50 senses a page).
- **Hosting:** unpacked individual files under `dict-data/english-myanmar/<release tag>/` in the site bucket, behind the existing CloudFront distribution, like the Pāḷi files. Upload is a script, with no infrastructure change.
- **Versioning:** every review carries the release tag. The client refuses a manifest whose key or format version it was not built for.
- **What the CDN sees:** the request path names a letter file. The page address and same-origin referrer can carry the full search term; the Privacy notice covers both directions.
- **Rejected:** a lookup API (not needed for headword lookup) and loading the dictionary into `localStorage` (too large).

---

## 7. The review service

This is a new, small, stateful exception to "no backend" ([tech-architecture.md](tech-architecture.md) §0). It stores user-written text and a random contributor code, but no name, address or account, and it needs its own decision entry there before it is built.

### 7.1 Shape

A copy of the feedback endpoint ([feedback.md](feedback.md), its decisions and Lambda sections):

- **Lambda:** Node (the repo's version), arm64, 128 MB, 5 second timeout, behind an **IAM-authenticated Function URL** reached through the site's CloudFront distribution at `/api/reviews`, with **origin access control** and the SHA-256 body hash the feedback endpoint uses for `POST`. Same origin, no CORS, no API Gateway, no Clerk.
- **Storage:** a **private S3 bucket**, Block Public Access on. The Lambda's role allows `s3:PutObject` on the reviews prefix only, so even a compromised endpoint cannot read what was written.
- **One object per review**, because S3 objects cannot be appended to: `reviews/<release tag>/<yyyy>/<mm>/<dd>/<hhmmssSSS>-<review id>.json`, with the date from the server's UTC clock. A retry with the same review ID writes a second object (the key holds the server time); the export dedupes it (section 8.2). The object holds the fields of section 4 (including the contributor code) and the server time.
- **Proof-of-work key:** one Parameter Store `SecureString` parameter (section 7.3). The Lambda's role may read that single parameter (`ssm:GetParameter` on its ARN) and nothing else in Parameter Store. The Lambda reads it once per instance and keeps it in memory. If it cannot be read, the endpoint fails closed: it writes nothing.
- **Logging:** a 14-day log group; the code never logs a request body or header.
- **Infrastructure:** Pulumi, behind a flag like the feedback endpoint, with no resource created until an approved apply (AWS writes need explicit approval under the workspace rules). Pulumi refers to the parameter by name only; the value never enters code, config or Pulumi state.

### 7.2 Why S3 and not DynamoDB

|                           | S3 objects                                                         | DynamoDB                          |
| ------------------------- | ------------------------------------------------------------------ | --------------------------------- |
| Write permission          | `PutObject` only; cannot read                                      | Needs read for conditional writes |
| Reviewer workflow         | Export whole days of files                                         | Queries and scans                 |
| Per-sense caps and dedupe | Not enforced by the service; deduped at export by contributor code | Possible                          |
| Retention                 | Export markers and a lifecycle backstop (section 8.3)              | TTL or a job                      |
| Operational surface       | A bucket                                                           | A table, capacity, backups        |

S3 was chosen because the exports are whole days, so queries are not needed. The cost is that **no per-sense cap** can be enforced; abuse is handled in section 7.3 and by triage after export (section 8).

### 7.3 Abuse control

The endpoint is public and anonymous, so it cannot be made flood-proof. The aim is to make flooding costly, to cap the damage and to make cleanup cheap. **No WAF and no hosted CAPTCHA** (decided 2026-12-08; a CAPTCHA would send visitor data to a third party, and the feedback design left them out).

1. **Validation first.** Reject unknown releases and sense IDs, a `contributor` that is not a UUID version 4, bodies over 8 KB, verdicts outside the list, text that is not Myanmar Unicode or is over 300 characters, and `fix` text identical to the shown translation. A hidden honeypot field catches naive bots.
2. **Proof-of-work token (design, not yet tested).**
   - `GET /api/reviews/challenge` returns a token the Lambda signs with an HMAC: a random salt, an issue time and the number of leading zero bits required. The server keeps nothing.
   - The browser finds a nonce such that `SHA-256(token | SHA-256(body) | nonce)` has that many leading zero bits, and sends `pow` with the review. The Lambda checks the signature, that the token is fresh (minutes) and the hash.
   - Because the puzzle includes the body's hash (which includes the contributor code and the review ID), one solved token cannot be replayed on a different review: each review needs its own work.
   - The difficulty should cost a phone about a second or two. **That figure is unmeasured:** tune it on real phones.
   - **The HMAC key is a Parameter Store SecureString** (decided 2026-12-09), so every Lambda instance shares it and the key stays out of Pulumi state, as the feedback design requires. The value is set once, outside Pulumi, by an authorized person; the steps are in the private runbook, not here. Rotating the key means overwriting the parameter: tokens issued before that fail and the page asks for a new challenge. The tier and the encryption key (the AWS-managed key is the default) affect cost; check both before the first apply, since this page has not.
3. **The contributor code is not an abuse control.** A bot can mint a new code for every request. Its use is the export-time dedupe and consistency checks (section 8.2), which make a flood easier to spot and discard, not impossible.
4. **Reserved concurrency.** Like the feedback Lambda, `reviewsConcurrency` of **2**; extra requests get `429`. At about 100 ms a call that allows tens of requests a second, far above 1,000 reviews a day.
5. **Kill switch.** `reviewsConcurrency=0` stops the endpoint; the page then shows "Reviews are paused" (section 3.2). A drill must confirm that it works and that the alarm reaches the admin group. Timing is not part of the drill.
6. **Alarms**, copied from the feedback Lambda's pattern (CloudWatch, `Sum`, a 86,400 second period, one evaluation, notifying the shared alert topic). The goal is to hear about a sustained flood within a day.
   - **Invocations** at or above **5,000 a day**. Expect about 1,000 reviews, and each review is two invocations (challenge and submit), so about 2,000 on a normal day. The number is an estimate: set it from real traffic after the first month.
   - **Throttles** at or above **about 100 a day** (a guess to tune). Normal traffic stays far below the cap, so sustained throttling means a flood or a misconfiguration. The kill switch also trips it; the runbook says so, so it is not mistaken for an attack. Throttled requests may not count as invocations (general knowledge, not verified), which is why this second alarm exists.
   - Treat missing data as not breaching.
7. **Cost of a flood.** If every request passed validation, the cap would allow roughly 1.7 million requests a day at 100 ms a call, which would be about $9 a day in S3 PUTs. Both figures are assumptions (handler time and the usual S3 price), not measured. In practice the proof-of-work makes this extreme unlikely, so a one-day delay before the alarm costs at most single-digit dollars and some junk objects.
8. **Cleanup.** The date-partitioned keys let a bad day or release be deleted by prefix.

---

## 8. Getting the reviews out

The export is **manual** for now. Automate it (for example a scheduled job that exports and compacts each finished day) only when the volume or the number of reviewers makes the manual run a real burden. Reviewers never need AWS access: an authorized person runs the script and passes on the files.

### 8.1 Incremental by day

For each **completed** UTC day not already exported, the script (`infra/reviews/scripts/export-reviews.mjs`, usage in `infra/reviews/README.md`) lists the release's objects, downloads those days and writes **one file per run**, `exports/reviews/<release tag>/<first day>_<last day>.jsonl` and `.csv`, so the latest-review rule can see all the days of the run together. A day is closed only after midnight UTC plus a small margin, because a request just before midnight can land seconds later. Cached days are never exported again. Only after both local files are written, the script writes a small **export marker** object, `exported/<release tag>/<yyyy-mm-dd>`, in the same bucket. The marker's own modification time is the export time. The Lambda's role cannot read or write the marker prefix. The script is a dry run unless `--apply` (export) or `--delete` (section 8.3) is given, and stops unless the caller's AWS account is the Win Metta account.

### 8.2 Re-submissions and consistency checks

- **Current review.** The rows are grouped by contributor code, sense and release. The latest review by server time is the current one; earlier ones stay in the file, marked `superseded`. Only the days of one run are compared: a review that revises one exported earlier does not mark the old row, so reviewers merge runs by contributor, sense and release and take the latest server time.
- **Consistency checks** (prompts to read, not verdicts; nothing is dropped automatically):
  - one contributor giving the same verdict to a long run of senses, or the same text to several senses;
  - many reviews in a very short time, or bursts in the same second;
  - contributors who disagree on one sense, listed together for a person to decide;
  - unusual shapes (very short text, text that equals the shown translation).
- **Later features this makes possible,** not built now: a reader's own history on another device (needs a way to carry the code), "delete my reviews" by code (needs a delete path and wider permissions, and the code would then work like a password), weighting by how well a contributor's reviews agree with others, and thanking active contributors without rankings or counts. Each would need its own design and Privacy wording.
- **Match back to the data:** a row has the release tag and sense ID, so a reviewer can open the record in the data repository.

### 8.3 Retention

**Raw review objects are deleted 90 days after the day they were exported** (decided 2026-12-09). S3 lifecycle rules count from an object's creation, not from an export, so the script does it:

1. It lists the export markers older than 90 days (by the marker's modification time).
2. For each, it prints the review objects of that day it would delete and the marker, and deletes them (objects first, the marker last) **only when run with `--delete`**. A marker older than its own day is refused. Deleting production objects is a confirmed action: the run is never silent.
3. A day without a marker is never deleted by the script.

**Backstop (proposal, to confirm):** a lifecycle rule expires any review object **180 days after it was created**, so a lapsed export cannot keep reviews forever. With the 90-day rule this means a review is kept at most 90 days after export and at most 180 days in all. If an export is overdue by more than 180 days, the unexported reviews are lost.

The exported files hold the contributors' text and codes. The folder is ignored by git, never committed to a public repository and never placed at the workspace root. Who receives exports and how long the exported files themselves are kept are decided in the private repository. Scripts that call `aws` stay public; the steps for running them against the production account are in the private runbook ([AGENTS.md](../AGENTS.md) §2).

---

## 9. Analytics

Every feature is counted without personal information ([AGENTS.md](../AGENTS.md), "New mini apps"). Before the code, these events and the questions they answer are added to [analytics.md](analytics.md) §3 and §3.1.

**Decided 2026-12-08: no headwords and no sense IDs are sent to analytics. Decided 2026-12-09: the contributor code is never sent either.** Rated words and the code are stored in the review objects, not in Umami, so analytics only counts fixed values and buckets. A "which words do people look up" count would need a change to the analytics rules and the Privacy page, and is not part of this design (section 12).

| Event                 | Properties                                                                                              | Question it answers                    |
| --------------------- | ------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| `dict_lookup`         | `match` (`exact`, `prefix`, `none`), `length` bucket (1–5, 6–15, 16+), `results` bucket (0, 1, 2–3, 4+) | Is it used; how often is nothing found |
| `dict_browse`         | `kind` (`letter`, `page`)                                                                               | Do people browse or search             |
| `dict_review_prompt`  | `choice` (`accept`, `decline`, `later`)                                                                 | Do readers want to help                |
| `dict_review_setting` | `to` (`on`, `off`), `via` (`prompt`, `settings`)                                                        | Is the switch used                     |
| `dict_rate_open`      | none                                                                                                    | Do readers start a review              |
| `dict_rate_submit`    | `verdict` (`good`, `fix`, `fix_unsure`), `ok` (true, false)                                             | What verdicts come in; do sends fail   |
| `dict_review_error`   | `kind` (`paused`, `rejected`, `network`, `challenge`)                                                   | What goes wrong                        |
| `dict_data_clear`     | none                                                                                                    | Is the clear button used               |

Events are built by pure functions in `lib/english-dictionary/events.ts` and tested for fixed values only. The end-to-end check asserts that no request to the tracker contains the typed text, a headword, a sense ID, the contributor code or a suggestion.

**Privacy.** The Privacy page gets a paragraph in both languages (Burmese for review in the pull request). Draft English:

> **English–Myanmar Dictionary reviews.** You can choose to help check the dictionary's Burmese meanings. If you say yes, your browser makes a random code. It is not your name and is not linked to your name, your email address or any account. When you send a review, we receive and keep: the code, the word and meaning you were looking at, your rating, any Burmese text you wrote, the dictionary version and the time we received it. We do not keep your IP address, and the code is never sent to the visit counter. We use the code to keep your reviews together, to count a review you changed only once and to check that reviews agree with each other. A person reads the reviews. Reviews are deleted 90 days after they have been copied for checking, and in any case within about six months. Copies made for checking are kept only as long as they are needed. Corrections that are used become part of the dictionary, which is shared under the CC BY-SA 4.0 licence, without your code. Please write your own translation and do not copy one from another dictionary. If you clear the dictionary data in Settings, your browser forgets its code and its saved reviews. Reviews you already sent are kept under the old code, which you can no longer use to find or change them.

The "within about six months" and the copy retention follow the decisions in section 8.3 and the private repository, and are confirmed before the text is published. The current wording of the Privacy page and of [tech-architecture.md](tech-architecture.md) that says there is no database or stored form text is updated in the same change.

---

## 10. Files

New (names are proposals):

- `apps/web/src/lib/english-dictionary/*`: contract and manifest types, letter-file reading, lookup and paging logic, local review and contributor-code store, PoW solver, `client.ts` (a mock until the data exists), `events.ts`.
- `apps/web/src/components/EnglishDictionaryIsland.tsx`; `apps/web/src/pages/[locale]/mini-apps/english-myanmar-dictionary/index.astro`; the icon; messages in `en` and `my`.
- A row component for the Settings page, like the typing-method row.
- `infra/reviews/` (the Lambda, with tests) and `infra/pulumi/reviews.ts` (bucket, lifecycle backstop, Lambda and its role, the reference to the Parameter Store parameter by name, CloudFront origin and behaviour, alarms, flag), next to `infra/feedback/`.
- An export script (download, markers, the 90-day deletion with its explicit flag) and the `.gitignore` entry for its folder.
- Registry entry in `apps/web/src/lib/mini-apps.ts` (`status: 'beta'`, behind `PUBLIC_MINI_APPS`).

Changed: [analytics.md](analytics.md), the Privacy page, [tech-architecture.md](tech-architecture.md) (a new exception, and the cost line), [AGENTS.md](../AGENTS.md) (the docs table), [implementation-plan.md](implementation-plan.md).

In the data repository (a separate change): the build step for the slim letter files, a manifest and a release.

---

## 11. Tests and staged plan

**Tests:**

- **Unit:** letter-file reading and paging; matching; the local store, including the cap on kept text and a new code after Clear; the verdict and text rules; the PoW solver and verifier with fixed vectors; every event carries only fixed values.
- **Lambda:** every field rule, a missing or malformed contributor code, an unknown sense, an oversized body, a replayed token on a different body, a stale token, a valid review, a repeat of the same review ID, an unreadable key parameter (nothing written), and that nothing is logged.
- **Export script:** day closing, skipping exported days, the current and superseded marking, each consistency flag, and that deletion needs the flag and never touches a day without a marker.
- **Browser (Playwright):** opt in, rate a sense inline, see "Rated", reload, clear data (and that the next opt-in makes a new code), turn reviewing off in Settings, a `429` response, and that no request to the tracker carries text or the contributor code. Screenshots at 320 px, 375 px and desktop, in `en` and `my`.

**Staged plan:**

0. **Docs** (this file) and the analytics entries.
1. **Data repository:** slim letter files, manifest and a first release (reviewed under that repository's rules).
2. **Contract, mock and pure logic** with tests.
3. **The page, read-only,** with lookup and A–Z browsing, the notice and the "About this data" disclosure, behind `PUBLIC_MINI_APPS`.
4. **Review UI** against a mock endpoint: opt-in card, Settings rows, inline rating, local store and contributor code.
5. **Infrastructure,** behind a flag, with an approved apply, the kill-switch and alarm drill and one test review. Steps that change AWS, including setting the key parameter, are in the private runbook.
6. **Export script** (built, tests use an in-memory bucket; no AWS call has been made) and a first dry run on test objects after stage 5's apply, including the deletion step on test markers.
7. **Go live as Beta** after a Burmese reader has reviewed the interface text, the opt-in card and the Privacy paragraph, and the private decisions on recipients and the retention of exported files are made.

---

## 12. Open questions

1. **Backstop age.** Confirm 180 days after creation for the lifecycle backstop, and the Privacy wording ("within about six months") that follows from it.
2. **Contributor code details.** It does not move between devices and is lost on Clear. Whether to offer a way to carry it over, and the later features in section 8.2, are decided if readers ask.
3. **Parameter Store details to check before stage 5:** the tier, whether the default AWS-managed encryption key is enough, and the exact permissions the Lambda needs to read the parameter. The key's rotation steps go in the private runbook.
4. **The number X of kept suggestion texts** (proposal: 200) and whether the local store should offer **Export my reviews**.
5. **PoW difficulty and token lifetime,** to be measured on real phones.
6. **Alarm numbers:** 5,000 invocations and about 100 throttles a day are estimates until there is traffic.
7. **Per-sense cap with S3 conditional writes.** It would give a hard limit, but an attacker could fill a sense's slots and block real reviews. Not planned; revisit only if abuse appears.
8. **Recipients of exports and the retention of exported files** (private repository).
9. **When does the export stop being manual?** Proposed signal: the manual run takes real effort, or reviews or reviewers grow past what one person can triage.
10. **Which words are looked up?** Not collected. Collecting it would change the analytics rules (section 9).
11. **Inflected forms** ("running" → "run") and lookup of multi-word headwords: later, if readers ask. The reverse direction is section 13.
12. **Burmese name, interface text, the opt-in card and the Privacy paragraph** are reviewed by a Burmese reader in the pull request. The Gemini notice wording needs a reader's check too.
13. **Does the data repository's release carry the slim files,** or does this repository build them from a release database? Proposed: the data repository builds them, so the rules about licence and review status stay in one place.
14. **How a corrected translation re-enters the data:** as an editorial change in the data repository with the review ID as provenance and never the contributor code, keeping the original model response ([english-myanmar-dictionary-data](https://github.com/winmetta/english-myanmar-dictionary-data) rules). The process is that repository's decision.
15. **Retry key (resolved 2026-12-11).** The key holds the server's time, so a retry with the same review ID writes a second object, not the same key as §7.1 once said. Accepted: the export keeps the latest review per contributor, sense and release (§8.2), which also dedupes a retry, so it costs only a duplicate object until deletion.
16. **Honeypot.** §7.3 lists a hidden honeypot field; the page does not send one and the service does not check one. Add both or drop the line.

---

## 13. Reverse direction: Myanmar → English (built 2026-12-11, behind `PUBLIC_DICTIONARY_REVERSE`)

The same senses, looked up by their Burmese meaning. A reader chooses "Burmese → English", types a Burmese word with the shared Burmese field and sees the English headwords whose Burmese meaning (the **gloss**) matches. Decided 2026-12-11: the switch is explicit (it never changes by itself; when a lookup finds nothing and the text is in the other script, a one-line hint offers to switch), there is no Burmese browse in the first version, the files live in the same release folder, and text inside explanations is not searched. The build is behind `PUBLIC_DICTIONARY_REVERSE` (default off). Built in stages: the data repository first, then the page.

**Matching.** The typed text and every gloss become a _match key_: the canonical mark order of `canonicalize` (`packages/myanmar-input`), then `normalizeSearch` (`packages/search-text`: NFC, zero-width removal, ဥ folded to ဉ, Burmese digits to ASCII, Latin diacritics folded, lower case), then all spaces removed. ၀ (digit) and ဝ (letter) stay different. The data repository computes the same key (`src/match_key.py`); both sides are tested against one vector file, and the manifest carries `keyVersion`, which the page checks. A gloss written as several alternatives (`/`, `၊`, `;`, a trailing note in brackets dropped) is indexed once per alternative. A word is found in four tiers, best first:

1. **exact**: the same key as an alternative;
2. **stem**: the same key after one trailing `သည်`, `သော`, `ခြင်း` or `များ` is removed from both (at least two code points stay), so `ပြေး` finds `ပြေးသည်` and the reverse;
3. **prefix**: an alternative starts with the typed key;
4. **word start**: the typed key starts a space-separated word after the first of an alternative (the data's spacing is uneven, so this tier is cheap and last).

Not found in this version: a word in the middle of a gloss with no space, colloquial forms (`တယ်` for `သည်`; 26 glosses of 28,085 use them), and text inside explanations. A query needs at least 2 code points and at most 64; a short or empty query shows a hint.

**Results.** Matching senses are grouped by headword (ignoring case) and ordered by best tier, then single-word headwords before phrases, then sense order, then alphabet. Only the matching senses are shown (a headword's other senses sit in other shards), with a **See all meanings** text action that opens the headword in the English → Burmese view. The first 8 headwords show, **Show more** up to 40; a muted "Also matches" row offers other glosses that start with the typed text. Cards, the status line and Rate are the English view's, with the same sense IDs and release tag, so the review service and the saved "Rated" marks need no change.

**Typing.** The box is the shared Burmese field with the site-wide typing method. When nothing is found, the page tries the other reading of the same input once (Zawgyi to Unicode) and offers "Did you mean …?", as the Pāḷi page does.

**Files.** The data repository builds `reverse/manifest.json` and shards from the same release (`python3 -m src.reverse_files`), published at `dict-data/english-myanmar/<release>/reverse/`. Updated English manifests should declare `reverse: true` or `reverse: false`; the existing `v0.1.0` manifest has no field. Unmarked manifests are probed for a matching reverse manifest; an absent manifest or CDN error stays retryable because a rewritten 403 cannot prove absence. Only `reverse: false` hides the switch and opens the English view for a shared reverse link. A shard is named by the hexadecimal code points of a prefix of the key and splits by the next code point while it is over 300 KB. Measured on `v0.1.0` (2026-12-11): 430 files, 14.8 MB unpacked, 2.4 MB as `.tar.gz`, the largest file 295 KB, at most three code points deep. A short query can span several shards. The client reads every matching shard, with up to four shard downloads at a time, and merges entries for the same sense before ranking and applying the display limit. Errors fetching either manifest keep the shared reverse lookup and its address so the reader can choose Try again. **What the CDN sees:** the shard name encodes a prefix of the lookup key. The page address carries the full search term, and same-origin shard requests can include it in the referrer. The Privacy notice explains that Win Metta and its hosting provider may receive full search terms and that Win Metta may use them to improve dictionary results. No analytics event carries the search term. The browser caches shards with the English files, so Clear in Settings removes them too.

**Analytics** (fixed values only; added to [analytics.md](analytics.md) §3 before the code). `dict_lookup` gains `dir` (`en-my`, `my-en`); for `my-en` its `match` is `exact`, `stem`, `prefix`, `word` or `none`, and it adds `method` (`auto-correct`, `unicode`, `win-innwa`) and `retry` (`none`, `offered`, `used`). New: `dict_direction` (`to`, `via`: `switch`, `hint`), `dict_show_more`, `dict_open_forward`. `dict_rate_open` and `dict_rate_submit` gain `from` (`en-my`, `my-en`). Never the typed text, a headword, a gloss, a sense ID or a prefix.

**Wording and licence.** The Gemini notice is unchanged and the empty state says that matches are found in those meanings. The files are a re-ordering of the same CC BY-SA 4.0 data and carry its licence file. English labels say "Burmese → English" (the language's English name); Burmese labels name the language မြန်မာ. New Burmese strings are flagged for a native reader's review in the pull request, and the feature goes live only after that review.

**Unverified, and how each is checked.** (1) The canonical order of `ယောက်ျား`: the shared canonicalizer rewrites it to `ယောကျာ်း`; matching stays consistent because both sides use it, and the display is never altered, but a native reader and Unicode UTN #11 must confirm it. (2) Zawgyi detection on short words: measure on about 300 glosses converted to Zawgyi. (3) Whether glosses use the words readers type, and how consistently spaces separate words: a native reader tries about 100 everyday words. (4) Transfer size: the gzip size of the shards and what the CDN sends.

**Local data.** Without `PUBLIC_ENGLISH_DICT_DATA_URL` the page answers from a few sample senses (the mock builds its reverse shards from them). To try the real files, put the English letter files and the reverse build in one folder, serve it with the existing stub, and point the page at it:

```sh
mkdir -p .cache/english-dictionary/v0.1.0
cp ../english-myanmar-dictionary-data/dist/web-v0.1.0/*.json .cache/english-dictionary/v0.1.0/
cp -R ../english-myanmar-dictionary-data/dist/web-reverse-v0.1.0 .cache/english-dictionary/v0.1.0/reverse
node scripts/dictionary-stub.mjs .cache/english-dictionary
PUBLIC_ENGLISH_DICT_DATA_URL=http://127.0.0.1:6004/v0.1.0 npm run dev
```

(`.cache/` is ignored by git; start the stub in its own terminal and stop it afterwards. The stub's port is `DICTIONARY_STUB_PORT`.)
