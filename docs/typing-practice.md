# MLR Burmese Typing (mini app)

**Status:** built 2026-11-30 as a Beta mini app (`/<locale>/mini-apps/mlr-burmese-typing/`), unlinked and noindex until `PUBLIC_MINI_APPS` is on, like the others. Decided in conversation on 2026-11-30.

A learner sees which ASCII keys type which Burmese letters in **MLR** (Myanmar Lossless Romanization, the [`winmetta/mlr`](https://github.com/winmetta/mlr) standard: `ka` is က, `kha` is ခ, `Hta` is ဌ, `kaa:` is ကား, `aung` is အောင်). An on-screen keyboard shows the Burmese letter on every key. The page opens with a short explanation of MLR (what it is, three examples, why a consonant needs a vowel letter); its first words, "MLR (Myanmar Lossless Romanization)", link to the [`winmetta/mlr`](https://github.com/winmetta/mlr) repository for the full specification. The app was called "Burmese Typing" until 2026-12-01, then "Typing Burmese using MLR" for a day, and is now "MLR Burmese Typing" (Burmese "MLR မြန်မာစာ ရိုက်ခြင်း"); the slug and registry id became `mlr-burmese-typing` on 2026-12-02 (the app was not public yet, so there is no redirect), while the icon design and the analytics names `typing_*` stay as they were, so the analytics data stays comparable. The icon file was renamed to `src/assets/mini-apps/mlr-burmese-typing.svg` on 2026-12-02 to match the slug; the design is the same. The Burmese title and intro are flagged for review. Everything runs in the browser; what the reader types is never sent anywhere.

## 1. Screens

Five views, switched with the joined choice control (design-guide.md §9):

- **Keyboard only** (the tab's label since 2026-12-01; `view` value `keyboard`): the on-screen keyboard (§3) alone. The keyboard is also shown under the Chart and Practice views, so this tab is the one with nothing else on the page. Typing fills "Typed text"; the "Letter details" panel (§6) shows the key and its code point. After a key that can start a two-letter consonant (`k`, `t`, `h`…), the keys that complete it are highlighted (`k` then `h` for ခ). MLR needs a vowel letter after every consonant, so a consonant waits as dimmed Latin (`kh`) until `a` or another vowel key comes (`kha`).
- **Chart:** a reference of how MLR works end to end (§3a). Tapping a cell shows its details and highlights the keys to press on the keyboard below.
- **Practice:** one lesson at a time (§5), chosen from a vertical list of buttons on the left (all six always visible, one selected, `.mini-choices--list`), with the item to type on the right (a single column on a phone). The target letter or word is shown, and "Not that one" or "Got it" appears beside the "Type this" title. The next key is highlighted, a wrong key is refused with "Not that one. Press k.", and a finished item moves on after a short pause. There are no scores, streaks or timers (design-guide.md §7).
- **Convert** (added 2026-12-12): turns Burmese text into MLR and MLR into Burmese (§3c). It has no keyboard, typed-text panel or settings.
- **Layouts** (added 2026-12-16, section 10): practise on the Myanmar keyboard layout Windows or macOS ships. It has its own keyboard and text box, so the other views' keyboard and settings are hidden while it is open.

## 2. Where MLR comes from

The app uses the published npm package [`@winmetta/mlr`](https://www.npmjs.com/package/@winmetta/mlr) (`^2.0.0`, in `apps/web/package.json`): the codec (`encode`, `decode`), the fuzzy IME, the spec JSON, `MlrError` and the four Help guides and the logo (under `docs/` in the package). The spec is MLR **v2.0.0** (2.0.0 changed how the tall `ါ` and short `ာ` are written: the top letter of a stack decides, and `ဒွ ခွ ဝှ` are tall; see §3 of the spec), built from the public repo `winmetta/mlr`; Dependabot proposes updates monthly.

- **Never copy it into this repo.** To change MLR, change `winmetta/mlr`, publish a new version (a maintainer does this from their own terminal), then raise the version here. Before 2026-12-16 this was a vendored copy in `packages/mlr`, kept by `npm run mlr:sync`; both are gone.
- The Help guides are read by the `mlrDocs` content collection and the logo is imported as `@winmetta/mlr/docs/logo.svg` (the package exports `./docs/*`). The collection reads the folder by path, `node_modules/@winmetta/mlr/docs`, because Astro's glob loader needs a directory.
- The package exports the conformance vectors as `@winmetta/mlr/test-vectors.json` (the tests themselves stay in `winmetta/mlr`). The typing tests here check that every lesson and reference item round-trips through the codec and that the curated lists come from the vectors.
- The published declarations must pass this app's strict type-check (`npm run typecheck`).
- The plan and its history are in `winmetta/mlr`: [docs/publishing-plan.md](https://github.com/winmetta/mlr/blob/main/docs/publishing-plan.md).

## 3. Keyboard

A US keyboard layout (`lib/typing-practice/layout.ts`), staggered like the real one (QWERTY half a key in, the home row a key in, a Shift key on the bottom row; 23 half-key CSS grid columns), with a Shift layer, a digit row with `-`, `,` and `.` where a US keyboard has them, Space and Backspace. Two signs sit where a US keyboard puts them: the high tone `:` is Shift + `;` and the separator `|` is Shift + `\`, so a reader who practises here types the same on a physical keyboard. What a key shows is **computed with the codec**: a consonant key shows `decode(key + "a")` and the detail panel says to type `ka`. `c` is the first letter of the onsets `chy` and `chr` (ချ, ခြ), so it is a partial key like `H` and `A` (shown as ချ, press `chya`; `h` is highlighted next). The IME-only consonant keys (`j` ဇ, `v` ဗ, read from the spec's fuzzy table) are shown dimmed with a dashed border. Pressing one types nothing: the detail panel says "MLR spells this `sa`" (or `bha`; kept short so the panel keeps its height and no key moves under the pointer), and the keyboard lights the keys for it (in the keyboard view), so the app never lets a learner finish with a spelling the standard rejects (`jh` is not shown, since it is two presses). Keys with no MLR meaning at all (`q`) stay as blank dashed keys so fingers learn real positions. The vowel and tone signs (`e i o u . : f x M`) are a small table, and `layout.test.ts` decodes a probe for each to prove the sign. `a` shows အ (alone, or the short a after a consonant); long vowels are two presses (`aa`, `ii`, `uu`). `U E I S` show the whole-word letters ဦ ဧ ဤ ဿ, and `H` and `A` show ဌ and ဪ as the first letter of `Hta` and `Aw`. The IME-only spellings (`\`, `+`, `ar`, `c`, `j`, `v`) are not typed here.

**Row of two-letter consonants.** Under the space bar is one more row (`PAIR_KEYS` in `layout.ts`, drawn by `PairRow` in the island) with a key for each consonant MLR writes with more than one letter, so every consonant can be found on the screen: `kh gh ng hs zh ny ht dh ph bh th` on the plain layer, and `T Ht D Dh N Ny L` on the Shift layer (which repeats the single capitals `T D N L` so the retroflex consonants sit together). Pressing a key types all its letters; in Practice they are checked one after another, so the right letters before a wrong one are kept, and the key lights up when the item starts with it. A unit test checks that the two layers hold every two-letter consonant key and every single capital consonant key of the spec, so a key added to MLR fails a test. This row has no equivalent on a real keyboard: a physical keyboard still types one letter at a time.

Keys are drawn by the app and the device keyboard never opens (there is no text field). On a computer the real keyboard types too and lights the matching key. Holding the physical Shift key switches the on-screen keyboard to its Shift layer, and releasing it (or leaving the window) switches back.

## 3a. Chart

The Chart view is a list of nine sections beside (on a narrow screen, above) the section itself. The section list is the shared vertical choice list (`.mini-choices--list`); below 640px the page stacks, with the list in two columns. Every cell shows the Burmese letter with its MLR key under it, and tapping one opens it in the details panel and lights the keys.

| Section                   | Shows                                                                                                                                                                |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Consonants                | the 33 consonants in the traditional grid                                                                                                                            |
| Vowels and endings        | open vowels, nasal endings, stopped endings and the variants, each after `k`                                                                                         |
| Tones                     | one table: each rhyme with its creaky, plain and high form (`ka`, `kaa`, `kaa:`)                                                                                     |
| Medials                   | the medials after a consonant (`kya`, `kra`, `kwa`) and the letters that begin with `h` or `sh`                                                                      |
| Stacked letters           | stacks (`x`), kinzi (`ngx`) and marks (`f`, `M`) in whole words                                                                                                      |
| Letters on their own      | independent vowels and special words                                                                                                                                 |
| Words                     | about 55 real words in three groups (Dhamma, everyday, greetings and phrases), which put the other sections together; each is checked to be the codec's own spelling |
| Digits, spacing and marks | digits, the `-` separator and the space                                                                                                                              |
| Build a syllable          | four choices (consonant, medial, vowel ending, tone) that show the syllable, its glyph and `k + y + aa = kyaa`                                                       |

All of it is computed from the `@winmetta/mlr` spec and checked with the codec (`reference.ts`, `reference.test.ts`); the curated stack, mark, letter and word lists are spellings from the spec's test vectors. Only spellings that can be typed on the layout appear, so IME-only keys such as `hY` and `Yin:` are left out. Some combinations are not offered: the builder shows a note when the codec refuses one (`h` + `wut` reads as `hw` + `ut`).

## 3c. Convert

A fourth view for converting whole texts, built on the codec like everything else here (`components/MlrConverter.tsx`, pure logic in `lib/typing-practice/convert.ts`). A joined choice control picks the direction, **Myanmar → MLR** (`encode`) or **MLR → Myanmar** (`decode`); one box takes the input (Unicode Burmese, or MLR) and a result panel shows the other form live, in the Burmese font or monospace. It handles paragraphs, line breaks and spaces, and the codec's own `{…}` escape for text outside Burmese.

- **Copy** puts the result on the clipboard. **Convert this back** switches the direction and moves the result into the input, so the reader can check the round trip in one tap. **Clear** empties the input. Examples sit under the input as chips (`EXAMPLES`; a test checks that the two lists match each other).
- **Errors are shown in words, not thrown:** MLR the codec refuses (a consonant with no vowel letter) says "not valid MLR near character N"; a Burmese character MLR cannot write says where too. The position is the codec's `MlrError.index`, 1-based.
- The other views are hidden, not removed (`.tp-gate`), so the Convert text survives a tab switch. The on-screen and physical keyboard handlers do nothing in this view, so typing goes to the box only.
- **Privacy and analytics:** nothing typed leaves the browser. `typing_tab` (`view` `convert`), `typing_convert_direction` and `typing_convert_copy` (both with `direction`: `toMlr` or `toBurmese`) are the only events, never the text (analytics.md §3).
- The Burmese strings (`typingConvert*`, `typingTabConvert`) are flagged for review like the rest of the app's Burmese.

## 3b. Help

A Help dialog explains MLR without leaving the app. It has five tabs: four guides that live in `winmetta/mlr` and ship in the `@winmetta/mlr` package under `docs/` (English in `docs/`, Burmese in `docs/my/`): **Text basics** (`text-basics.md`), **How MLR works** (`how-it-works.md`, with a live round-trip "Try it" built on the codec: `MlrRoundTrip.tsx`), **Sentences** (built by the app, not a guide: eight common Burmese sentences in Unicode beside the MLR keys that type them, in `lib/typing-practice/sentences.ts`; the MLR is made by `encode`, and a test checks each sentence round-trips; the English meanings are plain glosses in both languages), **Compare** (`compare.md`: MLR against MLCTS, ALA-LC, Burglish and Google Input, Zawgyi, Win Innwa and Myanmar Unicode) and **Glossary** (`glossary.md`). Edit the guides in `winmetta/mlr`, and keep them self-contained (relative links only, no mention of the app).

- **Build:** `content.config.ts` has an `mlrDocs` collection over the package's `docs` folder. `HelpDialog.astro` renders every guide at build time into a native `<dialog>`, so there is no extra request and the text is in the page. Its script rewrites the guides' relative links: a link to another guide switches tab, a link into the repository opens on GitHub in a new tab, an anchor scrolls inside the dialog, and it hides the guides' `English | မြန်မာ` language line.
- **Opening:** any link to `#help=basics`, `#help=how`, `#help=sentences`, `#help=compare` or `#help=glossary`. The intro's "MLR (Myanmar Lossless Romanization)" link opens How MLR works; a "Learn:" line under the intro links to all four, and the Chart has a "How does MLR work?" link. The address follows the open tab (`replaceState`), so Back closes the dialog and a topic can be shared.
- **Behaviour:** centred on a wide screen, the whole screen on a phone; Esc, the Close button, the backdrop and Back close it; the page behind does not scroll; the tabs are a real tablist with arrow keys. The Try it box hydrates when scrolled into view and shows its starting example without JavaScript.
- **Analytics:** `typing_help_open` with the topic each time a tab is shown (`docs/analytics.md`).

## 4. Typing engine

`lib/typing-practice/engine.ts`: the reader types MLR keys into a buffer, and the shown text is `decode(buffer)`. What the codec refuses (a consonant still waiting for its vowel, a key with nothing to attach to) stays dimmed, one key at a time, and the rest is shown as Burmese. A dimmed run that is a whole consonant key (`k`, `kh`, `ny`) shows that consonant's letter (က, ခ, ည), so the reader sees what the key typed and that it still needs a vowel letter; any other dimmed run (`ky`, a stray `:`) stays Latin. In practice, `step` accepts only the next key of the target, so the buffer is always on the way to it.

## 5. Lessons

`lib/typing-practice/lessons.ts`: `consonants` (all 33 from the spec with `a`, then all 33 with `i`, then with `u`: `ka`, `kha` … `ki` … `ku` …, 99 items), `rhymes`, `tones`, `medials`, `stacking` and `words`. Each item is an MLR string and the asked-for Burmese is `decode(mlr)`. `lessons.test.ts` checks that every item round-trips and that the first stacking items are the spec's own test vectors; later stacking and word items must be the codec's own canonical spelling (`encode(decode(mlr)) === mlr`). New words are appended to the end of the Words lesson, so a saved place keeps its meaning. Lesson ids are analytics values: never rename one.

**Progress is saved** per lesson on this device only (`lib/typing-practice/progress.ts`, key `winmetta.typing-practice.progress`): the lesson last open and, for each lesson, which items were typed (by position, so `ka` and `ga` can be done while `kha` is not) and where to carry on. An item counts as done only when the reader types it: jumping ahead from All examples never marks the ones in between. An older saved count (`4`) still reads as the first four items. Opening Practice or choosing a lesson resumes at the next item not typed yet, looking forward from the saved place and wrapping round, so a skipped item is not lost; when every item is typed the lesson is finished; a finished lesson shows "Lesson finished" with Practice again. **Start over** (beside the count) forgets the open lesson's items and place and sends `typing_lesson_reset`; Practice again does the same from the finished screen. Nothing about what was typed is stored, bad saved data falls back to a fresh start one lesson at a time, and the Privacy paragraph names it. The lesson lists are longer now (21 rhymes, 21 tones, 25 medials, 10 stacked, 19 words), still checked against the codec and, for stacked letters and words, the spec's own vectors.

**All examples.** An "All examples" button under the item opens a dialog (`PracticeList.tsx`, a native `<dialog>` like the Help dialog: the whole screen on a phone, Esc, Close and the backdrop close it) with every item of the open lesson as a cell: the Burmese letter or word over its MLR keys, as in the Chart. The items the reader has typed are dimmed and ticked and the one being practised is outlined (`aria-current`). Tapping a cell starts practice there; it marks nothing done, and only moves the place to carry on from. A lesson that is finished shows every item ticked. Events: `typing_list_open` and `typing_list_jump`, both with the lesson (`docs/analytics.md`).

## 6. Settings

Two On/Off switches (design-guide.md "On/Off settings"), saved on this device only (`winmetta.typing-practice` in localStorage), **on** by default:

- **Show keys** (Practice only): the MLR keys to type under the letter or word (`ka`, `kaung:`), with the part already typed dimmed, so a learner can follow on a physical keyboard. Off, the learner finds the keys from the highlighted on-screen key alone. The keys are the lesson item itself, so they are always valid MLR.
- **Key legend:** the small Latin letter in the corner of each key. With it off the keys show glyphs only.

The Settings panel groups them under their own headings, each with a visible explanation: **Practice** (Show keys) and **Keyboard** (Key legend). Both switches are in a **Settings** button at the end of the page (decided 2026-12-01), built like the Meditation Bell's: the button (gear, word, chevron) opens a panel above it with a Close button, and the page scrolls so the panel is in view. Closing returns focus to the button. A saved `hints` value from the earlier build is ignored. The settings have no rows on `/<locale>/settings/` yet (§8).

## 7. Counting use

Events are in analytics.md §3. All properties are fixed words or buckets; never what was typed, the practice item, or a key. `lib/typing-practice/events.ts` builds them, `events.test.ts` checks every value is from a fixed list, and `tests/burmese-typing.spec.ts` checks that no request to the tracker carries a Myanmar letter. The Privacy page has a paragraph in both languages (`privacyTypingAnalytics`, Burmese flagged for review).

## 8. Open items

- Burmese review of every Burmese string of the app and of the four Help guides: the review package is [typing-practice-burmese-review.md](typing-practice-burmese-review.md).
- The app icon is a simple hand-made SVG; the design guide asks for icons designed in Canva, so replace it when one exists.
- Rows for the key legend and Show keys on `/<locale>/settings/`, and a "Reset" for them.
- The remaining MLR keys (medials such as `hy`/`hY`, special words, literal text) have no lesson yet.

## 9. Future stage: sound hints and audio

**Removed on 2026-12-01, to come back when the app's lessons and wording are final.** The first build had a "Sound hints" switch and a line in the details panel with an approximate English sound for each letter ("k, as in sky"). They were taken out for now because the hints were written for the early-draft keys and need a Burmese reader's review before they are shown, and the app should settle on the current MLR keys, lessons and wording first.

What the later stage should do:

1. **Rewrite the hints for the current MLR keys** as a table keyed by letter (consonants, the independent vowels ဣ ဤ ဥ ဦ ဧ ဪ ဩ, ဿ, and the signs). The earlier table is in git history: `winmetta-platform/apps/web/src/lib/typing-practice/hints.ts` at commit f15f90f. Hints are approximate, in English in both locales (the "language exception" of design-guide.md §9), and a Burmese reader must review them before the app is linked.
2. **Bring back the On/Off switch** ("Sound hints", on by default), its saved value (`hints` in `winmetta.typing-practice`), the `hints` value of `typing_setting_change` in analytics.md, and the Privacy paragraph's mention of it, in both languages.
3. **Add audio** (a Listen button in the details panel) only when there are recordings from a Burmese speaker; until then the panel has no audio control.
4. **Show a hint for the vowel keys too**, since MLR spells long vowels with two presses (`aa`, `ii`, `uu`) and a learner may want the sound beside them.

## 10. Keyboard layouts (decided 2026-12-16, data module built)

**Goal:** besides typing MLR, a learner can practise on the Myanmar keyboard layout their computer already has, so what they learn works in any app. Decided in conversation on 2026-12-16; the data layer is `lib/typing-practice/os-layouts.ts`; the **Layouts view** (added 2026-12-16) is `components/LayoutTyper.tsx`, with the keyboard shape in `layout-board.ts`, what was typed in `layout-session.ts` and the saved choices in `layout-settings.ts`.

**Layouts at launch:** Windows "Myanmar (Visual order)", Windows "Myanmar (Phonetic order)", macOS "Myanmar" and macOS "Myanmar - QWERTY". Desktop keyboards only. Phones get a notice that the app needs a computer keyboard; iPads and Android tablets do not, since they may have a keyboard attached. Phone layouts (Gboard, the iPhone Burmese keyboard) come later, after their key maps are captured from real devices (they are not published). The data module is kept free of lessons, MLR and the screen so a phone layout can sit beside it, and the practice check should compare the text the learner produced, not only the keys pressed.

**Default layout:** macOS Myanmar on macOS and iOS; Windows Visual order on Windows and when the system cannot be told. Detection only picks the default, and the reader can always choose another layout (`detectOs`, `defaultLayout`). A Mac that reports touch points is an iPad in desktop mode.

**What was checked (2026-12-16, US ANSI keys):**

- macOS: both layouts were read from the system with `UCKeyTranslate` for Base, Shift, Option and Option+Shift. Neither has dead keys. "Myanmar" is a typewriter-style layout (Q is ဆ, A is ေ, Shift+F is ္); "Myanmar - QWERTY" is phonetic (K is က, F is ္) and has keys that type several characters (W types ိ+ု, `]` types ေ+ာ+်, Shift+Z types the kinzi sequence).
- Windows: the table for `KBDMYAN.DLL` on [kbdlayout.info](https://kbdlayout.info/KBDMYAN/shiftstates). Both Windows layouts share it, with no dead or ligature keys, and Ctrl+Alt (AltGr) types Latin letters.
- **macOS "Myanmar" and Windows have identical Base and Shift characters on all 47 keys** (94 values compared). The test keeps this true. So there are two key maps, not four. Whatever sets the two Windows layouts apart is not in the key table; it may be only the typing order, which is unverified (below).

**Unverified:** how each layout orders the vowel sign ေ (typed before or after the consonant) and what it stores. Web sources disagree (the old `learn_burmese` app said Visual order types ေ after the consonant; other sources say before), and nothing on a Mac or in the key tables settles it. Every layout carries `typingOrder: 'unverified'`, and the Windows layouts must be marked unverified in the app until someone runs this on Windows: add both layouts in Windows Settings, open Notepad, press A then U for each layout, and note which characters come out and in what order.

**The Layouts view (built 2026-12-16):**

- A picker with the four layouts, grouped under Windows and macOS (the layouts' English names are the operating systems' own, so they are not translated). The default is chosen after the page loads (`detectOs`, `defaultLayout`); a saved choice wins.
- A full-width on-screen keyboard (US ANSI shape, up to 64rem wide so the keys are about the size of a real keyboard's) showing, on each key, the character the layout types in the current state, with the US keycap letter in the corner. A sign on its own is drawn on a dotted circle. Holding Shift shows the Shift layer, and on macOS holding Option shows the Option layer.
- The physical keyboard types: the page reads `event.code` (the physical key), so the layout does not have to be installed, and the pressed key is marked. Clicking a key types it too. Keys with Ctrl or Command, and Alt on Windows, are left to the browser. Backspace removes what the last key typed (one key can type several characters).
- A "Typed text" panel with a Clear button (the keyboard's own delete key, or Backspace, removes the last key press), and the last key's character and code points. The text shows the keys in the order they were pressed; **nothing is reordered**. Under it, an **MLR** line shows the same text as MLR (the real codec, `convert('toMlr', …)`), or says where MLR cannot write it. Keys are white (the shared paper colour) on a sand frame; the dark option swaps them.
- The Windows layouts show a note that they are not yet tested on Windows (see "Unverified" above).
- **Dark keyboard** switch under the keyboard (white by default, saved on this device). The keyboard theme is only this switch's choice, a mini app appearance the design guide allows ("Brand colors"); it does not follow the system appearance.
- On a phone (iPhone, or Android with a mobile browser) the view shows a note asking for a computer keyboard instead of the keyboard.
- Saved on this device only, in `winmetta.typing-layouts`: the chosen layout and the dark keyboard (`layout-settings.ts`). The Privacy paragraph names both. Nothing typed leaves the browser.
- Analytics: the view appears as `layouts` in `typing_tab`; no new events (docs/analytics.md section 3).

**Planned (not built):** a finger guide showing which finger types the next key (hands drawn as our own SVG, never covering key labels); lessons for layout mode (not MLR spellings); an analytics event for the layout chosen, if useful.
