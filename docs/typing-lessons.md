# Myanmar Typing Practice (mini app, planned)

**Status:** plan written 2026-12-17. Stage 1 of section 11 (the core library, no UI) is built in `apps/web/src/lib/myanmar-typing/`; nothing else is. When the app shell is merged it is live as a Beta mini app: the mini-apps switch is already on in production, so merging publishes it (AGENTS.md, "A merged mini app is published"). Stage 3 is therefore merged only with the Tech Lead's go-ahead, and only `verified` lessons are shown (section 5), so the Tech Lead's check of the lessons comes first. This is **not** the [MLR Burmese Typing](typing-practice.md) app: it has nothing to do with MLR and learners never see MLR in it.

**Working name and slug:** Myanmar Typing Practice, `myanmar-typing-practice` (`/<locale>/mini-apps/myanmar-typing-practice/`). The name is a proposal and can change before the registry entry is added.

## 1. Purpose and decisions

A free practice tool for ordinary desktop users who type Myanmar Unicode with a keyboard layout their computer already has: Windows **Myanmar (Visual order)**, Windows **Myanmar (Phonetic order)**, macOS **Myanmar** and macOS **Myanmar – QWERTY**. It teaches the keys through graded lessons, from the Win Metta Let's Learn Burmese class order, and records what the learner has completed on their own device.

Decided with the Tech Lead on 2026-12-17:

- A separate mini app, not another view of the MLR app. Desktop only first; phones get the same notice as the Layouts view (`needsComputerKeyboard`).
- Lessons are grouped in **categories**. Every lesson is open: the learner can pick any lesson, **skip** one, **continue** to the next, or **repeat** one. The app suggests where to go next but never locks anything. **Completed lessons are shown.**
- A lesson is **complete only when the final text is 100% correct and the typing speed reaches that category's pass mark** (section 3). Backspace is allowed, so the 100% is about the final text, never about a first attempt.
- A lesson can repeat its letters or words several times (section 3.4) to build fluency.
- Progress is saved **on the device only**, with no account (section 6).
- Lesson content is based on the class order, the class PDFs and the MLR chart (section 4), written as our own data. MyanTyper was read for ideas only (section 9). The PDFs are credited in a Credits section at the bottom of the app (section 8). The government textbook was approved for copying with credit, 2026-12-17.
- No streaks, scores against other people, badges or any engagement pattern (AGENTS.md section 6). Completed lessons and a best speed are progress records, not rewards.

## 2. Layouts, keys and the ေ order

The key tables already exist in `apps/web/src/lib/typing-practice/os-layouts.ts` (four layouts, four states each: Base, Shift, Option, Option+Shift) with the on-screen board in `layout-board.ts`. Both are reused as they are, and the Layouts view's phone notice and OS detection too.

**The practice judges physical keys**, as the Layouts view reads them (`KeyboardEvent.code` plus Shift and Option), not the text the operating system would insert. The learner does not need the layout installed, and the app does not depend on how Windows or macOS store the text.

**Key plan.** A lesson target is canonical Unicode text. For each layout the app turns it into the sequence of key presses that types it:

1. At each position, take the longest prefix of the rest of the target that one key state of this layout types (some macOS QWERTY keys type several code points).
2. Where a layout types the vowel sign ေ (U+1031) **before** its consonant, move ေ in front of the consonant's keys. That is one data field per layout, `vowelEOrder: 'before' | 'after'`.
3. If a target cannot be planned on a layout, that lesson is not offered on it. A unit test plans every lesson on every layout, so this cannot ship by accident.

**ေ order is unverified.** Working assumptions, all to be confirmed: Windows Visual order, `before` (MyanTyper's docs say the ေ key, `A`, is pressed before the consonant on KBDMYAN; its source never reads inserted text and its docs name no Windows testing); Windows Phonetic order, `after`; macOS Myanmar and macOS Myanmar – QWERTY, unverified. The field is data, so the Notepad result changes one value, never lesson text.

**Todo (not yet done):** run the Windows Notepad test on a Windows machine: add each layout, press `A` then `U`, and record the code points and their order. Remind the Tech Lead when Windows layouts come up.

## 3. Lesson model

### 3.1 Data

A lesson is plain data in the repo (`apps/web/src/content/typing-lessons/*.json` or a TypeScript module; decided when building):

```ts
interface Lesson {
  id: string; // stable, never renamed: "vowels-03"
  category: CategoryId;
  title: MessageKey | { en: string; my: string };
  units: string[]; // what the lesson drills, in Unicode
  keys?: { codes: KeyCode[]; shift: boolean }; // key-position lesson: drills the same physical keys on every layout
  rounds?: number; // how many times the units repeat (section 3.4); chosen from the length when missing
  source: SourceId; // where the content comes from (section 4, section 8)
  verified: boolean; // spelling checked (section 5); only verified lessons ship
}
```

The practice text is **built from `units`, `rounds` and the lesson's pattern** (section 3.4), so a lesson has one definition and every layout gets its own key plan.

### 3.2 What counts as typed, accuracy and speed

- The learner sees the target text and the next key on the on-screen board. Every key goes into the typed text, right or wrong, and a wrong key is marked as it appears. Backspace removes the last key, so the learner fixes a mistake by backing up and typing again.
- **Accuracy:** the lesson can only be finished while the typed text equals the target exactly, so a finished lesson is always 100% correct in its final text. The result also shows how many wrong keys were pressed on the way (including ones later fixed), for the learner, never as a score.
- **Speed (WPM):** `(code points of the target ÷ 5) ÷ minutes`, from the first key to the last, with corrections and pauses included. The same 5-per-word convention typing tutors use ([Monkeytype guide](https://themonkeytype.org/guide/)), applied to Unicode code points so the figure does not depend on which layout types them. A 40-code-point lesson typed in one minute is 8 WPM.
- **Complete** = the target typed through **and** WPM at or above the category pass mark. Finishing slower is recorded as "typed, below the pass speed" so the learner sees progress, but the lesson stays not complete.

### 3.3 Pass marks

Starting values, kept in one table so they are easy to tune. They are an engineering guess: TypingClub's early lessons ask for [2 to 11 WPM](https://static.typingclub.com/m/edclubdocs/media/pdf/Grade3_Typing_Handbook.pdf), the large [CHI 2018 study](https://dl.acm.org/doi/pdf/10.1145/3173574.3174220) found a 52 WPM average among people who chose to take a test, and the only Burmese figures found are [vendor claims of 25 to 35 WPM](https://www.typingtesttool.com/burmese-typing-test) for office work. No Burmese research was found.

| Category | Pass WPM |
| --- | --- |
| Keyboard basics | 5 |
| Consonants | 8 |
| Vowels, Medials | 10 |
| Endings, Numbers | 12 |
| Stacking | 10 |
| Words | 15 |
| Sentences | 18 |
| Reading | 20 |

### 3.4 Repeats

`rounds` repeats the lesson's units in a fixed pattern until the target is about 40 to 70 code points: `unit unit unit` blocks for the first round, then units in changing order, then pairs. A lesson with more units (the review lessons) needs fewer rounds. Short lessons stay short: a learner who wants more presses Repeat.

## 4. Categories and lessons

Lesson counts come from the sources. Titles in English are working titles; Burmese titles are written and reviewed with the Gemini language review when the lesson data is built.

| # | Category | Lessons | Source |
| --- | --- | --- | --- |
| 1 | Keyboard basics | None (dropped 2026-12-18): three lessons (home row, home row with Shift, space bar) were built and removed the same day, because they repeated the key-position lessons of category 2, which already teach the home row, Shift and every finger. Space is typed in every lesson | n/a |
| 2 | Consonants | 37: the 9 chart lessons first (one per row, then mixed reviews), then 28 key-position lessons (each row and finger, without and with Shift) | Grade 1 consonant chart; key tables of the layouts |
| 3 | Vowels | 81: every consonant of the chart with each vowel group of Grade 1 lessons 1 to 8 (11 groups, a few consonants per lesson), plus the independent vowels | Class page, Grade 1 book |
| 4 | Medials | 9: Grade 1 lessons 9 to 14 plus the attested combinations the titles leave out | Class page, Grade 1 book |
| 5 | Endings | 91: every consonant of the chart with each final-consonant group of Grade 2 lessons 1 to 14 (13 groups); lesson 15 is the stacked Pāḷi letters, in category 6 | Class page, Grade 2 book |
| 6 | Stacking and kinzi | 3 | Grade 2 lesson 15; MLR stacking items |
| 7 | Numbers and time | 7: Burmese digits, number words, ordinals, days of the week | Reading Practice 3 and 4 |
| 8 | Words | 61 (built 2026-12-18): 231 words of the Practice booklet in 11 themes (four sets of reading words, nouns, pronouns, adjectives, verbs, adverbs, prepositions, and school and everyday words), up to 8 words and about 36 code points a lesson | Practice booklet vocabulary pages 1, 4, 8, 11, 18 to 30 and 42 |
| 9 | Sentences, spoken | about 10 | Practice PDF; dialogues in Reading Practice 6, 12, 13, 14 |
| 10 | Sentences, formal | about 10 | Reading Practice 1 to 10 |
| 11 | Reading | about 12 short passages | Reader stories and poems; Ghost Story text |

Total: 289 lessons in categories 2 to 8 (counted from the data: 228 in categories 2 to 7 and 61 Words), plus the estimates for categories 9 to 11; the Sentences lessons are cut when the lists are extracted.

### 4.0 Key positions (after the chart lessons in category 2)

Added 2026-12-17 at the Tech Lead's request, borrowing the way US typing courses teach finger positions: the six half-rows (QWERT, YUIOP, ASDFG, HJKL;, ZXCVB, NM,./) and the eight fingers (left index R T F G V B, right index Y U H J N M, middle E D C and I K ",", ring W S X and O L ".", little Q A Z and P ; /), each without and with Shift. A lesson names **physical keys**; its items are whatever those keys type on the chosen layout (`unitsFor` in `lessons.ts`): a letter as itself, a vowel sign, medial, asat or dot below on the base letter က, so the drill is real text. Other outputs are left out. A layout where a group has fewer than two items does not offer that lesson (macOS Myanmar – QWERTY has a different key plan, so its lessons differ).

### 4.1 Consonants (2)

Rows from the Grade 1 chart (the standard order; matches the MLR groups). The chart lessons come after the 28 key-position lessons: seven drill one row each, and two mix letters from every row:

- C1 က ခ ဂ ဃ င; C2 စ ဆ ဇ ဈ ည; C3 ဋ ဌ ဍ ဎ ဏ; C4 တ ထ ဒ ဓ န; C5 ပ ဖ ဗ ဘ မ; C6 ယ ရ လ ဝ သ; C7 ဟ ဠ အ.

### 4.2 Vowels, Medials and Endings (3 to 5)

The syllable sets are the class's own lesson titles (https://winmetta.org/sayadaw-u-garudhamma-burmese-class/). Since 2026-12-17 every vowel and ending group is typed with **all 33 consonants** of the chart (က ကာ ကား, ခ ခါ ခါး, … အ အာ အား), a few consonants per lesson so one pass stays under about 100 code points, as a `sweep` drill (the items once in order, and once more backwards when that is short). The round letters ခ ဂ င ဒ ပ ဝ take the tall ါ where the others take ာ (ခါ, ခေါ်, ပေါက်; ကာ, ကော်, ကောက်). These are drills: a combination may be rare or not a word, but it is always a consonant plus the sign group. Medials use the class titles plus the combinations they leave out that the library's OCR text shows in use (ဂြ ဂွ ညွ သျှ); invalid pairs such as ဃျ are not drilled. The tables below give the class titles as printed, on အ.

| Lesson | Class title (Grade 1, Vowels) |
| --- | --- |
| V1 | အ အာ အား ာ ား ါ ါး |
| V2 | အိ အီ အီး ိ ီ ီး |
| V3 | အု အူ အူး ု ူ ူး ဥ ဦ ဦး |
| V4 | အေ အေ့ အေး ေ ေ့ ေး ဧ ၍ (the ေ order matters from here) |
| V5 | အဲ အဲ့ (အယ့်) အယ် ဲ ဲ့ ယ် |
| V6 | အော အော့ အော် ော ော့ ော် သြ ဪ |
| V7 | အန် အန့် အန်း အမ် အမ့် အမ်း အံ အံ့ ံ ံ့ |
| V8 | အို အို့ အိုး ို ို့ ိုး အိုယ် အိုယ့် |
| V9 | Single letters: ဣ ဤ ဥ ဦ ဧ ဩ ဪ ၍ (Grade 1 reference sheet) |

| Lesson | Class title (Grade 1, Medials) |
| --- | --- |
| M1 | ကျ ချ ဂျ ပျ ဖျ ဗျ မျ လျ ကြ ခြ ပြ ဖြ ဗြ မြ ငြ |
| M2 | ကွ ခွ ငွ စွ ဆွ ဇွ တွ ထွ ဒွ နွ ပွ ဖွ ဗွ ဘွ မွ ယွ ရွ လွ သွ |
| M3 | ငှ ညှ နှ မှ ယှ ရှ လှ ဝှ |
| M4 | ကျွ ချွ ကြွ ခြွ မြွ |
| M5 | မျှ လျှ မြှ ငြှ |
| M6 | မွှ နွှ ရွှ လွှ ညွှ မြွှ |

Grade 2 (Endings), titles from the class page plus the book's lesson 15: E1 အင် အင့် အင်း and ည် forms; E2 အောင် forms; E3 အိုင် forms; E4 အိန် and အိမ် forms; E5 အုံ and ုန် forms; E6 အွန် and ွမ် forms; E7 အက်; E8 အောက်; E9 အိုက်; E10 အစ်; E11 အတ် အပ်; E12 အွတ် အွပ်; E13 အိတ် အိပ်; E14 အုတ် အုပ်; E15 the stacked Pāḷi letters (shared with category 6).

A check of every character in these titles found them typeable on all four layouts (2026-12-17).

### 4.3 Numbers and time (7)

From Reading Practice 4, lesson 10 (a numbers table 1 to 199, 1,000, 10,000, ordinals 1st to 21st) and Reading Practice 3 lesson 4 (days of the week). N1 the digits ၀ to ၉; N2 number words (တစ်, နှစ်, … ဆယ်); N3 ordinals (ပထမ ဒုတိယ တတိယ …); N4 days and seasons (တနင်္လာ အင်္ဂါ ဗုဒ္ဓဟူး ကြာသပတေး သောကြာ စနေ တနင်္ဂနွေ; နွေရာသီ မိုးရာသီ ဆောင်းရာသီ).

### 4.4 Words, Sentences and Reading (8 to 11)

- **Words:** themed lists from the Practice PDF's vocabulary pages (nouns, adjectives, verbs, pronouns, prepositions; the file has an English gloss for each, so the app can show the meaning) and the picture word lists at the end of each Grade 1 and 2 lesson. The Readers' vocabulary tables list English words with Burmese glosses; only the Burmese glosses are used.
- **Sentences, spoken:** Practice PDF example sentences; the spoken dialogues in Reading Practice 6 (lessons 2 and 3), 12 (lessons 10 and 11), 13 and 14. Lines end -တယ်, -ပါတယ်, -လား.
- **Sentences, formal:** Reading Practice 1 to 10 sentence pairs (-သည်, -ပါသည်). The English half is never used as target text.
- **Reading:** short passages cut from the readers' stories and poems (Cinderella, Ali Baba, The Hare and the Tortoise, The Lion and the Mouse, The King's Nightingale, Tom Thumb, Gulliver, The Foolish Man, The Moon in the Well and others) and from the Ghost Story PDF. The Ghost Story text is Dhamma content from the teacher: keep it word for word (AGENTS.md section 7, "Content") and release it only after the teacher's wording is checked.

## 5. Where the lesson data comes from

The class PDFs are **not committed**. They are downloaded to the git-ignored `.cache/typing-lessons-source/` for extraction, and only the extracted, checked lesson data is committed, each item tagged with its source (section 8).

| File (class page) | Pages | What it is | How it is read |
| --- | --- | --- | --- |
| Burmese Grade 1 Book (မြန်မာဖတ်စာ သူငယ်တန်း) | 18 | Ministry of Education textbook; 14 drill lessons, consonant and vowel sheets | Scanned images; read visually |
| Burmese Grade 2 Book (မြန်မာဖတ်စာ ပထမတန်း) | 18 | 15 drill lessons (the class page lists 14) | Scanned images; read visually |
| Burmese Practice (two files, 2023-06-03 and 2026-12-10) | 46 | Vocabulary with English gloss, poems, word categories, example sentences | **Has a text layer in the Win Innwa font**: `pdftotext`, then `@winmetta/myanmar-convert` (Win Innwa to Unicode). The two files have identical text |
| Burmese Reading Practice 1 to 3 | 16, 21, 31 | English-grammar reader ("Reader Four"): grammar notes, Reader Four lessons 1 to 8; formal Burmese | Scanned images |
| Burmese Reading Practice 4 and 5 | 33, 27 | Reader Four lessons 9 to 19 (the file names do not match the contents); numbers, ordinals, picture sentences, a fable | Scanned images |
| Burmese Reading Practice 6 to 9 | 28, 21, 30, 19 | Reader Five lessons 1 to 12 and the start of Reader Six; stories, dialogues, poems | Scanned images |
| Burmese Reading Practice 10, 12, 13, 14 | 20, 27, 18, 22 | Reader Six lessons 2 to 13, Reader Seven lessons 1 to 4; spoken dialogues (12, 13, 14) | Scanned images |
| Ghost Story | 131 | Dhamma story text in mixed encodings | Text layer; per-line encoding detection, then conversion |

There is no Reading Practice 11 on the class page. The readers are English-for-Burmese-speakers courses; their page headers read ဆရာဦးညဏ်လင်း (to be confirmed with the Tech Lead before it is printed in the Credits).

**Verification of every item before it ships** (nothing from an image is trusted on its first read):

1. The text is normalised to canonical Unicode order and fails the build on a Zawgyi marker or a Unicode-order problem (`burmese-pali-orthography` rules).
2. The key planner types it on all four layouts (section 2).
3. The Burmese is reviewed with the `gemini-language-review` skill, and each finding is checked by a person.
4. Items taken from images are flagged `verified: false` until the Tech Lead has looked at them against the page. Only `verified: true` lessons are built into the app.
5. Wording of Dhamma texts is never changed (AGENTS.md section 7, "Content").

## 6. Progress

Saved only in this browser, never sent anywhere (`localStorage`, key `winmetta.myanmar-typing-practice`).

```ts
interface Progress {
  version: 1;
  layout: LayoutId | null; // the learner's choice; null = detected default
  dark: boolean; // keyboard appearance, same as the Layouts view
  hints: boolean; // show the next key on the board
  done: Record<LayoutId, Record<LessonId, { bestWpm: number; at: string }>>;
  last: { layout: LayoutId; lesson: LessonId } | null;
}
```

- **Per layout.** A lesson done on macOS Myanmar is not done on Windows Visual order, because the keys differ. The list shows the current layout's check marks only.
- **Stable ids.** Lessons are keyed by id and never renumbered; a removed lesson's record is ignored, never an error.
- **Safe reading.** Corrupt or unknown-version JSON falls back to an empty record, never a crash. The app works with storage unavailable (private mode), and says so.
- **Two tabs.** Each write reads the stored record first and merges, so one tab never erases the other's progress.
- **Export and import** a JSON file (a plain text action). Cleared site data loses progress, so the app says progress is kept only on this device and offers the export.
- **Reset** lives in the app's settings and in the shared Settings page's Reset (design-guide.md "Settings pages").

## 7. Screens

All in the shared `mini-*` look (design-guide.md section 9), white keyboard by default and dark as the learner's choice, as in the Layouts view.

1. **Lessons.** The layout picker (grouped Windows and macOS) and the categories as sections, each lesson a row with its title, its units, a check mark when done and the best speed. A line "Continue" opens the next lesson the learner has not completed; every row opens its lesson directly. A count such as "5 of 8 done" sits on each category heading.
2. **Practice.** The target text with the typed part marked, the on-screen board with the next key highlighted (hints can be switched off), a **Skip** button (to the next lesson, without marking this one) and **Back to lessons**. Wrong keys are marked in the text and counted; Backspace removes the last key.
3. **Result (changed 2026-12-18).** A modal over the finished lesson (Esc leaves for the list): time, speed, wrong keys, and whether the lesson is complete, with **Next lesson** as the main button when complete and **Repeat** as the main button below the pass speed (Enter presses it). The other of the two is the standard button. There is no Back button: the list is one Esc away, and the breadcrumb is behind the modal. Below the pass speed the text says what speed is needed, with no penalty.
4. **Credits** at the end of the app (section 8), then the **Settings** button, always last (design-guide.md §9): the next-key hint, the dark keyboard and, on the Lessons screen, export, import and reset of progress (reset asks in a modal with Cancel focused).

**Language names (decided 2026-12-18):** the MLR app says "Burmese" and this app says "Myanmar" in their names; both show the same short note (`languageNameNote`) that the two words name one language, officially Myanmar, so English readers see they are the same.

**Addresses (2026-12-18):** every lesson has its own address, `/<locale>/mini-apps/myanmar-typing-practice/#lesson=<id>`. Opening a lesson adds a history step, so Back returns to the list; a shared link or a reload opens the lesson; and the language switch keeps the fragment, so a learner stays on the same lesson. An unknown or not-offered id shows the list.

Phones see the Layouts view's notice instead of the practice. The page needs a keyboard-first focus model: the practice listens on `window` like the Layouts view, and never traps Tab or Escape.

## 8. Credits

An "About the sources" section at the bottom of the app, in English and Burmese, naming:

- the class and its teacher (Let's Learn Burmese, Sayadaw U Garudhamma) for the lesson order and syllable sets;
- the Grade 1 and Grade 2 Burmese reading books (Myanmar Ministry of Education textbooks, as printed on their covers) and the Burmese Practice and Reading Practice booklets (exact titles and author names as printed, to be confirmed before release);
- the MLR chart, for the consonant groups.

Today (2026-12-18) the app credits only the class, for the lesson order, because no wording or text from the books is used yet. The books are named here once text from them is added.

Credit is not a licence. If a rights holder asks us to remove content, each lesson's `source` tag lets us remove exactly that content. MyanTyper is not a source and is not credited as one (section 9).

## 9. MyanTyper

[MyanTyper](https://myantyper.com) (AGPL-3.0 code, CC BY-SA 4.0 lesson content) was read for **ideas only**: its category order, and the fact that its docs place ေ before the consonant on the Visual order layout. **No code or lesson text is copied or ported.** Our matching, key planning and lessons are written from scratch from the sources in section 4, so the AGPL and share-alike terms do not apply.

## 10. Counting use

Per AGENTS.md section 6 ("New mini apps"), every feature is counted with a cookieless Umami event and fixed properties only; never the text, a key or a word. The events are in `docs/analytics.md` sections 3 and 3.1 and built in `apps/web/src/lib/myanmar-typing/events.ts` (2026-12-18):

| Event | Properties |
| --- | --- |
| `mtp_open` | `layout` (the layout shown: the saved one or the guessed default) |
| `mtp_layout_change` | `layout` |
| `mtp_lesson_start` | `category`, `lesson` (the stable id), `via` (`list`, `continue`, `repeat`, `next`, `link`) |
| `mtp_lesson_finish` | `category`, `lesson`, `result` (`complete`, `below-speed`), `wpm` (bucket: under 5, 5-9, 10-14, 15-19, 20 or more), `wrong` (bucket: 0, 1-2, 3-5, 6 or more) |
| `mtp_lesson_leave` | `category`, `lesson`, `how` (`back`, `skip`), `done` (quarter of the text typed: 0-24, 25-49, 50-74, 75-99) |
| `mtp_setting_change` | `setting` (`dark`, `hints`), `on` |
| `mtp_progress` | `action` (`export`, `import`, `import-failed`, `reset`) |

Questions they answer: which categories learners reach and leave, which lessons are hard (below-speed and wrong-key buckets), whether skip and repeat are used, and which layouts are used. The Privacy page gets a paragraph in both languages (the storage key, the layout and the completed lessons, all kept on the device).

## 11. Build order

Each step is its own pull request through `github-pr-workflow`.

1. **Core library, with tests, no UI (built 2026-12-17):** the lesson model, the key planner (all four layouts, `vowelEOrder` as data), scoring and speed, progress storage with merge and export, and unit tests of those. The lesson-data checks (ids unique and stable, every lesson plannable on every layout, canonical order) arrive with the lesson data in step 2.
2. **The first lesson data (built 2026-12-17, all set `verified: true` by the Tech Lead the same day, to be fixed later as needed):** `apps/web/src/lib/myanmar-typing/lesson-data.ts` has 228 lessons in categories 2 to 7 (consonants, vowels, medials, endings, stacking, numbers), with tests (unique stable ids, Myanmar Unicode in canonical order, no Zawgyi marker, every lesson typeable on all four layouts, sensible length). These categories need no PDF extraction: the vowel and medial sets are the class lesson titles, and the rest is standard orthography to be checked against the books. The PDF extraction tooling moves to step 4, where words, sentences and reading need it. Keyboard basics (category 1) are dropped (section 4).
3. **The app shell (built 2026-12-18, Beta):** registry entry, a hand-made SVG icon (until a Canva icon exists), the page and island `apps/web/src/components/MyanmarTypingIsland.tsx` (Lessons, Practice and Result screens, settings, export, import and reset of progress, Credits), `catalog.ts` (what a layout offers, and which lesson Continue opens), messages in both languages, the Privacy paragraph and the events. Keyboard basics (category 1) were tried and removed the same day as duplicates of the key-position lessons (section 4).
4. **Extraction tooling, then words, sentences and reading data.**
   - **Tooling (built 2026-12-18):** `scripts/typing-lessons/pdf-lines.py` reads a PDF with a text layer and tags each piece of text by the real family of its embedded font (Win Innwa or other), because the PDFs hide the font names and Win Innwa is made of ASCII letters, so English and Burmese cannot be told apart from the text alone. `scripts/typing-lessons/extract-pdf.mjs` (`just typing-extract FILE`) converts the Win Innwa pieces to Unicode with `@winmetta/myanmar-convert` and writes every line, with its page and position, to `.cache/typing-lessons-source/<name>.extracted.json`, flagging lines with no Myanmar letters, Latin letters or a Zawgyi marker. Nothing from it is committed. It needs `uv` (it installs PyMuPDF and fontTools on first run).
   - **Result on the Burmese Practice PDF (2026-12-10 file, 46 pages):** 1,809 lines, 1,132 with Burmese, none flagged. The conversion reads cleanly (checked by eye on the vocabulary, poem, sentence and story pages). Page map: 1 to 17 picture vocabulary, poems and example sentences; 18 to 31 and 41 to 46 vocabulary tables with their quiz pages (noun, pronoun, adjective, verb, preposition, subject) where the English gloss is on a row of its own, so words are paired with their gloss by position (`bbox`), not by line order; 32 to 40 paragraphs, example sentences with translations and a story of the Buddha's birth (Dhamma content: wording is kept, section 4.4).
   - **Words (built 2026-12-18):** `scripts/typing-lessons/pair-vocabulary.mjs` pairs each word with its English gloss by row (the gloss is on its own line, usually right of the word), and `scripts/typing-lessons/build-words.mjs` writes `apps/web/src/lib/myanmar-typing/words-data.ts` (word, gloss, page) and a report: alternatives such as `ကျွန်ုပ် / ငါ` become separate words, repeats across pages are kept once (48 skipped), and the converter's dot-below-before-asat order is put in canonical order. `lesson-data.ts` cuts the themes into the 61 Words lessons; the gloss is kept for a later "show the meaning" feature and is not shown yet. Page 28 and 29 (a pronoun table in cells) are not used; the pronouns come from page 20. Gemini compared each word with its gloss; the findings are in section 13.
   - **Next, category by category:** cut the example sentences into the Sentences lessons, each with its verification report and Gemini review. The scanned Readers need a visual read and the Ghost Story PDF a per-line encoding check, so they come after.
5. **Polish:** the e2e specs, finger guide and Windows verification when available.

## 12. Future: audio for reading (todo, not scheduled)

Later, learners should be able to **listen** to each letter, each word and each sentence, so they learn to read Burmese while they learn to type it. Nothing in the first builds depends on it.

- **Source of the audio:** recordings made by volunteers with the [audio-recording-service](https://github.com/winmetta/audio-recording-service) app, once that app is finished. Until then there is no audio and no placeholder voice (no machine speech).
- **Unit of audio:** one clip per letter, word or sentence, keyed by the lesson item, so a lesson item can show a listen button when its clip exists and nothing when it does not.
- **To decide then:** how clips are stored and served (cost and offline use), who approves a volunteer recording before it ships, the wording of the volunteers' consent and credit, and whether the Credits section names the speakers.
- **Keep ready now:** give every lesson item a stable id (section 3.1) so clips can be attached later without renumbering.

## 13. Open items

- **Windows Notepad test** for the ေ order, both Windows layouts (todo, section 2). The macOS layouts' ေ order is also unchecked.
- **Pass marks** (section 3.3) need real learners; tune them from the `mtp_lesson_finish` buckets once the app is live.
- Exact book titles and author names for the Credits (the Credits now name the class's Burmese Practice booklet in general terms).
- **Possible typos in the Practice booklet's Words**, kept as printed because a teacher's wording is not changed on Gemini's word (AGENTS.md section 7): `ခြေအိပ်` (sock, Gemini: ခြေအိတ်), `မျက်နှာချက်` (ceiling, Gemini: မျက်နှာကြက်), `ဖြေးနှေးစွာ` (slowly, Gemini: ဖြည်းနှေးစွာ), and the English gloss `easily` next to the adjective `လွယ်ကူသော` (the booklet's Adjective list, where `easy` is meant; the gloss is not shown). The Tech Lead decides; a correction is one change in the builder's input.
- A Canva icon, per the design guide.
- Burmese review of every lesson title and message with Gemini, then reader feedback on the live app.
- Audio for reading (section 12) waits for the audio-recording-service and its volunteer recordings.
- Whether the Ghost Story text belongs in the Reading category at all, since it is Dhamma content and may need the teacher's approval.
