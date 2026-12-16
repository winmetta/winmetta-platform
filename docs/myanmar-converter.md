# Burmese font converter (Unicode, Zawgyi, Win Innwa)

**Status:** proposed 2026-11-25. The package (stage 2) was built on 2026-11-25 in `packages/myanmar-convert` ([its README](../packages/myanmar-convert/README.md)); the mini app (stage 3) was built on 2026-11-25 at `/<locale>/mini-apps/burmese-text-converter/` and goes live as Beta with stage 4 (section 6). Research and decisions are below; the staged plan is in [implementation-plan.md](implementation-plan.md) §5F. It is the second mini app planned in [meditation-bell.md](meditation-bell.md) (its tile shows Beta).

**Why:** much Burmese text that Win Metta's community works with is not Unicode. Older Dhamma books, class handouts and newsletters were typed in **Win Innwa** (1990s–2000s desktop publishing) or **Zawgyi** (phones and the web until about 2019), and some print layouts are still made in Win Innwa. Such text shows as gibberish, cannot be searched and cannot be pasted into the site, a Dhamma Post or most modern apps. Teachers and volunteers today use ad-supported converter websites that each handle only some directions. A free converter that runs in the browser, sends nothing anywhere and handles all three encodings in every direction serves the monastic community and costs almost nothing to host.

This adds two things:

1. **`@winmetta/myanmar-convert`:** a small TypeScript package in this repository (`packages/myanmar-convert`) that converts between Unicode, Zawgyi and Win Innwa. The site, book search and later other projects use it. It can be published to npm once it is stable (section 9).
2. **The font converter mini app** at `/<locale>/mini-apps/font-converter/`: paste or type text, choose what it is and what you want, copy the result.

---

## 1. Decisions (proposed 2026-11-25)

| Decision             | Choice                                                                 | Notes                                                                                                                                                                                                                        |
| -------------------- | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Where the code lives | **A workspace package in this repository**, `packages/myanmar-convert` | Two users here already (the mini app, book search); one PR can change the package and the page. A separate repository adds releases and a second CI for no gain yet. It can be split out with its history later (section 9). |
| Libraries            | **One library per direction**, not several mixed                       | Mixing libraries makes the same text convert differently depending on the path. Section 4.                                                                                                                                   |
| Conversion path      | **Always through Unicode:** source → Unicode → target                  | Win Innwa ↔ Zawgyi needs no table of its own, and only four converters need testing.                                                                                                                                         |
| Fixes                | **In the wrapper, never inside a library**                             | Pre- and post-processing steps in the package, each with a test that shows the input it fixes. No edits under `node_modules`, no patch files. Real library bugs go upstream.                                                 |
| Detection            | **Zawgyi is detected; Win Innwa is chosen by the user**                | Win Innwa text is plain ASCII (`jrefrm` shows as မြန်မာ only in the font), so no detector can tell it from English. Section 5.3.                                                                                              |
| Where it runs        | **In the browser only**                                                | No server, no upload, no storage of the text. The converters load only on the converter page.                                                                                                                                |
| npm                  | **Later**, after the mini app has been used and the tests have settled | Section 9.                                                                                                                                                                                                                   |

Out of scope: converting whole files (Word, PDF, Excel), other legacy fonts (Ayar, CE, Matrix, Myanmar1) unless the libraries already cover them, Shan, Mon and Karen text, transliteration (Burmese ↔ Latin), spelling correction, and changing what the site itself accepts: site content stays Unicode-only ([tech-architecture.md](tech-architecture.md) §5).

---

## 2. The three encodings

| Encoding             | What it is                                                                                                                                                                                          | Where it is found                                                                                                                        | Can it be detected?                                                                                                                      |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| **Unicode**          | The standard Myanmar block U+1000–U+109F, in the order the syllable is spoken. Fonts: Noto Sans Myanmar, Pyidaungsu, Myanmar Text.                                                                  | Everything modern, this site                                                                                                             | Yes (it is the default)                                                                                                                  |
| **Zawgyi**           | Uses Myanmar code points but in visual order and with its own glyph code points (U+1060–U+1097 reused). Needs the Zawgyi-One font.                                                                  | Phones, Facebook and web text from about 2007 to 2019; filenames and text layers in the library                                          | Yes, mostly: Google's detector plus the impossible-in-Unicode markers in `zawgyi.ts`. Pāḷi with stacked consonants can look like Zawgyi. |
| **Win Innwa** family | ASCII and Latin-1 bytes drawn as Burmese glyphs by the font. The family (WinMyanmar Systems, 1992–2005) includes Win Innwa, Win Researcher, Win Kalaw and others, which share one keyboard mapping. | Word documents, PDFs and print layouts from government offices, publishers and monasteries; the "legacy font" pages found by book search | **No.** Without the font name the text is just Latin letters.                                                                            |

Unicode → Zawgyi and Unicode → Win Innwa cannot be exact for every text: both are glyph encodings and some Unicode sequences have no single correct glyph form. The app says so (section 6).

---

## 3. Existing tools (researched 2026-11-25)

**Libraries:**

| Library                                                                             | Language                          | Directions                                                                                                                             | License    | Activity on 2026-11-25                                                                                                                              |
| ----------------------------------------------------------------------------------- | --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| [google/myanmar-tools](https://github.com/google/myanmar-tools)                     | JS, Java, C++, PHP, Ruby, Python  | Zawgyi ↔ Unicode (CLDR rules), Zawgyi detector                                                                                         | Apache-2.0 | 269 stars; last push 2025-03. Already used here at **1.1.3**: 1.2.0 on npm ships unbuilt sources ([tech-architecture.md](tech-architecture.md) §5). |
| [greenlikeorange/knayi-myscript](https://github.com/greenlikeorange/knayi-myscript) | JS with TypeScript types          | Zawgyi ↔ Unicode, **Win Innwa family → Unicode** (since 2.10.0, PR #68 merged 2026-10-03), detection, syllable breaking, normalization | MIT        | 82 stars; last push 2026-11-07; npm 2.10.0. Peer dependency `myanmar-tools >=1.1.2 <1.2.0`, which matches our pin.                                  |
| [trhura/python-myanmar](https://github.com/trhura/python-myanmar)                   | Python                            | Every direction between Unicode, Zawgyi and Win Innwa                                                                                  | MIT        | 75 stars; last push 2025-08                                                                                                                         |
| [kanaung/converter](https://github.com/kanaung/converter)                           | PHP                               | Rule files for Win Innwa, Ayar, Zawgyi, Myanmar3                                                                                       | MIT        | 18 stars; last push 2019                                                                                                                            |
| [Rabbit-Converter/Rabbit](https://github.com/Rabbit-Converter/Rabbit)               | JS (also Node, PHP, Java, Python) | Zawgyi ↔ Unicode                                                                                                                       | WTFPL      | 188 stars; simple regular-expression rules                                                                                                          |
| [aungkkmo/mm-converter](https://github.com/aungkkmo/mm-converter)                   | Python                            | Win Innwa and Zawgyi → Unicode                                                                                                         | MIT        | A small wrapper around myanmar-tools and python-myanmar                                                                                             |

Older or unmaintained, for reference only: [mapmeld/my-winresearcher](https://github.com/mapmeld/my-winresearcher) (Win Researcher → Unicode, 2017), [scriptive/burglish](https://github.com/scriptive/burglish) (MIT, 2018), [Zwenexsys/parabaik](https://github.com/Zwenexsys/parabaik) (LGPL, 2014), [thanlwinsoft/firefoxmyext](https://github.com/thanlwinsoft/firefoxmyext) (2011). Outside JavaScript, ICU's `Zawgyi-my` transform (CLDR) converts Zawgyi to Unicode; browsers do not include it.

**No JavaScript library converts Unicode → Win Innwa.** That direction has to be built (section 4).

**Websites and apps:** Zawgyi ↔ Unicode converters such as [Myanmar House](https://www.myanmarhouse.com.mm/en/tools/myanmar-font-converter), [zawgyiunicodeconverter.com](https://zawgyiunicodeconverter.com/), [myanmartools.org](https://myanmartools.org/zawgyi-unicode-converter/) and [Pyidaungsu Institute](https://pyidaungsuinstitute.org/fontconverter/); [Pixelfun](https://pixelfun.art/font-converter) (Unicode → Win Innwa for Photoshop) and [iloveunicode](https://iloveunicode.com/tools/zawgyi-to-unicode) (Win Innwa → Unicode); the Windows tools KaNaung Converter and NLP Converter V2, listed at [mmunicode.org.mm](http://mmunicode.org.mm/converters/). Most are ad-supported, it is often not clear whether the text is sent to a server, and none we found covers all six directions.

---

## 4. How each direction is done

| Direction           | Done by                                                                                            | Notes                                                              |
| ------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| Zawgyi → Unicode    | `myanmar-tools` 1.1.3 `zawgyiToUnicode`                                                            | Already a dependency; the same converter the library manifest uses |
| Unicode → Zawgyi    | `myanmar-tools` 1.1.3 `unicodeToZawgyi`                                                            | Same library, so the two directions agree                          |
| Win Innwa → Unicode | `knayi-myscript` 2.10.0 `fontConvert(text, 'unicode', 'win')`                                      | The only maintained JavaScript option                              |
| Unicode → Win Innwa | **Our own table**, ported from `trhura/python-myanmar` (MIT), checked against kanaung's rule files | Credited in the package's `NOTICE` (section 8)                     |
| Win Innwa ↔ Zawgyi  | Through Unicode                                                                                    | No separate table                                                  |

**knayi-myscript was compared with python-myanmar** for Win Innwa → Unicode on 2026-11-25. The 1,860 Burmese library titles without Latin letters were converted to Win Innwa with this package, then read back by each. knayi gave back 1,848 unchanged, python-myanmar 1,143: python-myanmar reads Win Innwa's `0` as the digit, not wa, misreads tall aa (`g`) and leaves some marks as Latin letters, and its table has gaps (empty entries, a zero-width space in one stacked letter). knayi stays for this direction. For Unicode → Win Innwa, knayi's table (which covers every Win Innwa 4 code point) is read in reverse, and python-myanmar's rules choose the glyph variants.

Library choices are pinned to exact versions and updated through Dependabot PRs that must pass the test set.

---

## 5. The package: `@winmetta/myanmar-convert`

### 5.1 Interface

```ts
type Encoding = 'unicode' | 'zawgyi' | 'win-innwa';

convert(text: string, from: Encoding, to: Encoding): ConvertResult;
detect(text: string): Detected; // 'unicode' | 'zawgyi' | 'unsure' | 'no-myanmar'
```

- `ConvertResult` holds the text and notes for the caller to show: for example "this text looks like Unicode already", or "some characters have no Win Innwa form and were left as they are".
- `convert` with `from === to` returns the text unchanged. Text with no Myanmar letters is returned unchanged unless the source is Win Innwa (which is ASCII by nature).
- Win Innwa → Unicode is converted line by line, because knayi trims the text it converts; each line's leading and trailing spaces are put back, so indentation and blank lines survive.

### 5.2 Layout

- `src/convert.ts`: routing through Unicode and the pre- and post-processing steps.
- `src/zawgyi.ts`: the Zawgyi markers, detector thresholds and `fixZawgyiTitle`, **moved from `apps/web/src/lib/zawgyi.ts`** (deleted), plus `classifyZawgyi`, the same two-gate rule without converting. Its importers use the dependency-free subpath `@winmetta/myanmar-convert/zawgyi`, so library search and the Dhamma Post checks do not load the converters: `apps/book-search/src/quality.ts`, `scripts/generate-library-manifest.mjs`, `scripts/import-teachers.mjs`, `apps/web/src/components/LibrarySearchIsland.tsx`, `apps/web/src/lib/posts/validate.ts` and `apps/web/src/lib/posts/tags.ts`. Behaviour did not change; `zawgyi.test.ts` moved with it.
- `src/google.ts` and `src/zawgyi-fixes.ts`: myanmar-tools, created on first use, and the two fixes around it (section 5.4).
- `src/win-innwa/`: `glyphs.ts` (the Unicode → Win Innwa table), `from-unicode.ts` (reads each Unicode syllable and writes it in Win Innwa typing order) and `to-unicode.ts` (knayi).
- Unicode output is NFC. knayi already writes each syllable in Unicode storage order, and myanmar-tools follows the CLDR rules, so no further normalization step was needed.
- No imports from `apps/*`, no DOM, no Node-only APIs, so it runs in the browser, in Node scripts and on Lambda, and can be moved to its own repository or published unchanged.

### 5.3 Detection rules

- **Zawgyi:** the existing two-gate rule from `zawgyi.ts` (detector probability at least 0.9 **and** a marker impossible in Unicode). A high score without a marker, which is usually Pāḷi, gives `unsure`, never an automatic conversion.
- **Win Innwa:** never detected. In the app the user picks it. A later improvement could offer a hint ("this looks like Win Innwa text") when a mostly-Latin text is pasted into a page whose source is set to Unicode, but it never converts by itself.

### 5.4 Adjustments

Each fix is a small named step with a comment saying what it fixes and a test with the failing input. Fixes that belong in a library are also reported upstream with the test case. Found while building the package (2026-11-25), both in myanmar-tools 1.1.3, in `src/zawgyi-fixes.ts`:

- **Unicode → Zawgyi puts ေ after a stacked consonant** (`ဒၵေ` for ဒ္ဒေ, where Zawgyi needs `ေဒၵ`), so a Zawgyi font draws it on the next letter and converting back gives နိဒ္ဒသေ for နိဒ္ဒေသ. Correct Zawgyi looks the same when the ေ belongs to the next letter (ဓမ္မစေ), so the output cannot be repaired afterwards: each such syllable is converted on its own and its ေ moved to the front.
- **Zawgyi → Unicode reads a lone ၄ before a space as ၎**, so "အပိုင္း ၄" (part 4) became "အပိုင်း ၎". A lone ၄ is hidden from the converter and put back; ၄ followed by င (how Zawgyi typists write ၎င်း) still converts.

Reporting both to google/myanmar-tools is a follow-up.

---

## 6. The mini app

**Built 2026-11-25** (`apps/web/src/components/TextConverterIsland.tsx`, logic in `apps/web/src/lib/text-converter.ts`, page `apps/web/src/pages/[locale]/mini-apps/burmese-text-converter/index.astro`). It follows the list below. Decisions taken while building, to confirm at go-live (section 11): the address keeps the registry's slug `burmese-text-converter` and the name "Burmese Text Converter" (Title Case, [design-guide.md](design-guide.md) §9 "Names"); the page is fully translated (`en`, `my`; the Burmese is a draft for reader review); analytics events added 2026-11-26 (section 6). Go-live (2026-11-26, after the reader review) makes the tile Beta; the page is then linked and indexable only when `PUBLIC_MINI_APPS` is on, like the bell. The converters load as a separate chunk when the page opens. myanmar-tools is a Node build that needs `Buffer`, so the package adds a tiny stand-in in browsers (`src/buffer-shim.ts`). Long text is shown with `word-break: break-all`, because the browser's Burmese line breaking made a 200,000-character paste freeze the page.

**Fonts (2026-11-26).** The Converter shows both boxes in the right font: the result in the font of the "To" encoding, the input in the font of "From" (or the reader's pick from a joined three-button "Font" choice under the "Text to convert" label, which only changes the font, never the text). The fonts are `apps/web/public/fonts/zawgyi-one.woff2` (subset to Myanmar and basic Latin, 38 KB) and `win-innwa.woff2` (all 176 glyphs, 24 KB), made from the TTF files in the `dafontfree.net/` folder of the [winmetta/myanmar-burmese-legacy-fonts](https://github.com/winmetta/myanmar-burmese-legacy-fonts) collection (`zawgyione20071204.ttf`, Zawgyi-One 3.0, and `wininnwa.ttf`, Win Innwa 1.00; switched to these on 2026-11-26 from copies of Zawgyi-One 3.14 (2005) and the identical Win Innwa that the maintainer had supplied, so every bundled font can be traced to the collection), loaded by `src/styles/burmese-fonts.css` only when a text area that uses them is on the page (Win Innwa uses an installed copy first; Zawgyi-One never does, because the bundled file is patched and a stock installed copy would show `တွင်` and `ထည့်` wrongly). A separate Editor pane (plain text with copy) was built and removed the same day: the Converter's font choice does the job. **Making `zawgyi-one.woff2`:** `pyftsubset Zawgyi-One.ttf --unicodes=U+0020-007E,U+00A0-00FF,U+2000-206F,U+25CC,U+1000-109F,U+A9E0-A9FF,U+AA60-AA7F --layout-features='*' --glyph-names --flavor=woff2`, then replace its layout tables with empty ones (fontTools; `apps/web/scripts/make-zawgyi-font.py`): a `GSUB` with a `DFLT` script and no features, and a `GPOS` with a `DFLT` script and empty `mark` and `mkmk` features. Without them the browser's Myanmar shaper treats the text as Unicode and moves Zawgyi's wa-hswe (U+103C) in front of its consonant, so `တွင်` shows wrongly (the original font only has an Arabic script table, which does not stop that). With only the `DFLT` script the browser stops reordering but then moves the dot-below and asat marks by its own rules, so `ထည့်` (written `ထၫ့္`) shows wrongly; the empty `mark` feature stops that too. Checked in Chromium on 2026-11-26 against both words, again after the switch to the collection's file. The page credits the collection and links to it (message `converterFontsSource`) so readers can find other legacy fonts. It also links to the plain-language guide to ASCII, Unicode and encoding, "Text basics" (messages `converterLearnMore` and `converterLearnMoreLink`), kept in the public [winmetta/mlr](https://github.com/winmetta/mlr) repository: the English page for `en` and the Burmese page for `my` (`docs/text-basics.md`, `docs/my/text-basics.md`). The Burmese message is a draft for reader review, like the rest of the page. The link is not counted as an analytics event, like the page's other outbound links. Also, the placeholder of the input box is converted to the font's encoding (Zawgyi or Win Innwa) so it reads correctly in that font. The CSS adds `?v=5` to the file name to bypass caches: raise it when the file changes.

Built on the mini apps foundation ([meditation-bell.md](meditation-bell.md) §2): registry entry, `MiniAppShell.astro`, footer Feedback button, `PUBLIC_MINI_APPS` flag.

- **Layout:** a "From" choice (Auto: Unicode or Zawgyi, Unicode, Zawgyi, Win Innwa), a swap button, a "To" choice (Unicode, Zawgyi, Win Innwa), the input box and the output box side by side on desktop and stacked on phones, and Copy and Clear as text actions. Converts as you type, with a short delay for long text.
- **Auto** detects Unicode or Zawgyi and says what it found ("Looks like Zawgyi"). When it is unsure, it says so and asks the user to choose.
- **Showing the text:** the result box is shown in the font of the "To" encoding (Zawgyi-One, Win Innwa, or Noto Sans Myanmar for Unicode), so it reads correctly. Each box also says which font it uses ("Shown in Zawgyi-One") under the text area, so the link between the setting and the text is visible. The input box follows the "From" encoding (for Auto, the detected one) and has a "Show the text in the font" choice (Unicode, Zawgyi, Win Innwa), so the reader can preview pasted text in any font. That choice only changes the font, never the text, and resets when From changes or the boxes are swapped.
- **Notices:** when converting to Zawgyi or Win Innwa, a short note that these encodings cannot show every Unicode text exactly; when text already looks like the target encoding, a note before converting it again.
- **Size limit:** about 200,000 characters, with a message, so a mistaken paste does not freeze the page.
- **Privacy:** the text never leaves the browser and is not stored. The page says so.
- **Language:** fully translated like other site pages; unlike the meditation bell, its users are mostly Burmese readers working with Burmese text. To be confirmed (section 11).
- **Analytics (decided 2026-11-26):** cookieless Umami events, listed in [analytics.md](analytics.md) §3: the first conversion in a page view, copying the input or the result, Swap, Clear, a font or encoding change, and conversions that could not run (Auto unsure, too long, converters not loaded). Properties are the reader's choices (`from` may be `auto`), a length bucket and fixed words. Never the text, the result, the exact length or the detector's verdict on a text (`src/lib/text-converter-events.ts`, tested). The Privacy page says so in both languages.

---

## 7. Tests and the quality set

- **Reference pairs:** Google's Zawgyi/Unicode pairs from myanmar-tools, and knayi-myscript's published test sets where their licence allows copying them into the repository.
- **Win Innwa samples:** text typed in Win Innwa with known Unicode equivalents, made by a volunteer who has the font (for example a page typed in Word with Win Innwa, then retyped or checked in Unicode). Pages from library books with "legacy font" text layers ([book-search.md](book-search.md) §4) are a second source, checked by a Burmese reader.
- **Pāḷi:** words with stacked consonants and kinzi (ဓမ္မ, ပတ္တိ, မင်္ဂလာ, ဗုဒ္ဓ, သင်္ဃ) in every direction, and the about 140 library titles that the Zawgyi detector scores high but are Unicode: they must come back unchanged from Auto.
- **Round trips:** Unicode → Zawgyi → Unicode and Unicode → Win Innwa → Unicode return the original for the whole set, with any known exception listed by name.
- **Golden file:** the expected output of every sample is committed, so a library update that changes any result fails CI and is reviewed.
- **Browser tests (Playwright):** the page in both locales, Auto with Zawgyi and with Pāḷi Unicode, swap, copy, the size limit, and a check that no request carries the text.
- **Reader review:** a Burmese speaker who knows Pāḷi checks a sample of every direction before go-live. The sheet for it, with the draft interface text and 63 generated samples, is [myanmar-converter-review.md](myanmar-converter-review.md).

---

## 8. Licences and credits

- `myanmar-tools` (Apache-2.0) and `knayi-myscript` (MIT) are dependencies and keep their own licence files.
- The Unicode → Win Innwa table ported from `trhura/python-myanmar` (MIT), and anything taken from kanaung's rule files (MIT), keep their copyright and licence text in the package's `NOTICE`, with the source commit.
- The converter page has a short "Built with" note naming the libraries, with links.
- The Zawgyi-One and Win Innwa fonts are bundled for the Converter (§6, "Fonts"). Their licence terms are not documented here: the maintainer decided on 2026-11-26 to ship them as the fonts every Burmese website used for years, and no licence text is shown on the page.

---

## 9. Publishing to npm (later)

Publishing a single workspace package from this repository works the same as from its own repository; only the package folder is published. It is done once the mini app has been in use for a while and the test set has settled, and each release is a public release that needs the maintainer's approval.

- **Package changes:** remove `"private": true`; build to `dist/` (JavaScript plus `.d.ts` types) and point `exports` there; `files` limited to `dist`, `README.md`, `LICENSE` and `NOTICE`; real versions starting at 0.1.0; `repository` with `directory: "packages/myanmar-convert"`; `publishConfig.access: "public"`. Inside the repository, the apps keep using the workspace copy, never the npm one.
- **Releasing:** a GitHub Actions workflow publishes on a tag such as `myanmar-convert-v0.1.0`, using npm **trusted publishing** (the workflow signs in through GitHub's OIDC token, so no npm token is stored) with provenance. Versions are bumped by hand at first.
- **Name:** `@winmetta/myanmar-convert` needs a free npm organization named `winmetta`, owned through an organization group address (details in the private repository, not here). Whether the name is free was not confirmed on 2026-11-25. If it is taken, an unscoped name is used instead.
- **Moving it to its own repository** later, if outside projects need it, is a `git subtree split` (or `git filter-repo`) of `packages/myanmar-convert`, which keeps its history.
- **Giving back:** the Unicode → Win Innwa direction could be offered to knayi-myscript upstream instead of, or as well as, publishing our own package.

---

## 10. Book search (later, optional)

Book search sends "legacy font" pages to OCR today ([book-search.md](book-search.md) §4), which is slow (about 6 seconds a page). If many of those pages turn out to be Win Innwa, converting their text layer with this package would be faster and could be more accurate. That needs its own measurement on the pilot books (text layer converted vs OCR) and its own plan; it is not part of this one. Zawgyi text layers could be handled the same way.

---

## 11. Open questions

- **Name and address:** "Burmese font converter" and `/mini-apps/font-converter/` (Myanmar users usually call this a "font converter"), or another name; and its Burmese name.
- **Language rule:** fully translated (proposed), or the meditation bell's English-buttons rule ([meditation-bell.md](meditation-bell.md) §7).
- **Win Innwa samples:** who can type or provide Win Innwa text with checked Unicode versions.
- **npm organization:** whether to create the `winmetta` npm organization, and who owns it, before publishing (section 9).
