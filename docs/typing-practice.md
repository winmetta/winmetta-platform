# Burmese Typing mini app

**Status:** built 2026-11-30 as a Beta mini app (`/<locale>/mini-apps/burmese-typing/`), unlinked and noindex until `PUBLIC_MINI_APPS` is on, like the others. Decided in conversation on 2026-11-30.

A learner sees which ASCII keys type which Burmese letters in **MLR** (Myanmar Lossless Romanization, the [`winmetta/mlr`](https://github.com/winmetta/mlr) standard: `k` is က, `kh` is ခ, `Ht` is ဌ, `ka:` is ကား). An on-screen keyboard shows the Burmese letter on every key. Everything runs in the browser; what the reader types is never sent anywhere.

## 1. Screens

Three views, switched with the joined choice control (design-guide.md §9):

- **Keyboard:** the on-screen keyboard (§3). Typing fills "Typed text"; the "Letter details" panel (§6) shows the key, its code point and, if on, a sound hint. After a key that can start a two-letter consonant (`k`, `t`, `h`…), the keys that complete it are highlighted (`k` then `h` for ခ).
- **Chart:** the traditional consonant grid, five groups and the rest, built from the spec. Tapping a letter shows its details and highlights the keys to press on the keyboard below.
- **Practice:** one lesson at a time (§5). The target letter or word is shown, the next key is highlighted, a wrong key is refused with "Not that one. Press k.", and a finished item moves on after a short pause. There are no scores, streaks or timers (design-guide.md §7).

## 2. Where MLR comes from

`@winmetta/mlr` is not on npm yet, so `packages/mlr` is a **vendored copy** of the source repo: the codec (`encode`, `decode`), the fuzzy IME, the spec JSON and the conformance tests with their vectors (210 tests run here too).

- **Never edit it by hand.** Change `winmetta/mlr`, then run `npm run mlr:sync` (copies from `../mlr`, or `-- --from <dir>`, and records the source commit and a SHA-256 of every file in `packages/mlr/VENDORED.json`).
- `npm run mlr:check` (and `packages/mlr/tests/vendored.test.ts`, so CI) fails if a vendored file no longer matches `VENDORED.json`.
- The web app type-checks more strictly than `winmetta/mlr` does, so `exports` points types at generated declarations (`packages/mlr/types/`, made by the sync) and code at the source.
- Prettier and ESLint skip `packages/mlr` so the files stay identical to the source.
- When `@winmetta/mlr` is published, replace `packages/mlr` with the npm dependency and delete the sync script.

## 3. Keyboard

A QWERTY layout (`lib/typing-practice/layout.ts`) with a Shift layer, a digit row, a row of the signs `. : \ + - , |`, Space and Backspace. What a key shows is **computed with the codec**: a consonant key shows `decode(key)`. Keys that do nothing in explicit MLR (`q x c f j`) stay as blank dashed keys so fingers learn real positions. The vowel and tone signs (`a e i o u . : \ + M`) are a small table, and `layout.test.ts` decodes a probe for each to prove the sign. `b` and `H` show ဘ and ဌ as the first letter of `bh` and `Ht`.

Keys are drawn by the app and the device keyboard never opens (there is no text field). On a computer the real keyboard types too and lights the matching key.

## 4. Typing engine

`lib/typing-practice/engine.ts`: the reader types MLR keys into a buffer, and the shown text is `decode(buffer)`. A letter still waiting for its partner (`b` before `h`) stays Latin and dimmed. In practice, `step` accepts only the next key of the target, so the buffer is always on the way to it.

## 5. Lessons

`lib/typing-practice/lessons.ts`: `consonants` (all 33 and the carrier, from the spec), `rhymes`, `tones`, `medials`, `stacking` and `words`. Each item is an MLR string and the asked-for Burmese is `decode(mlr)`. `lessons.test.ts` checks that every item round-trips and that every stacking and word item is one of the spec's own test vectors, so a lesson never teaches a spelling the standard does not have. Lesson ids are analytics values: never rename one.

## 6. Settings and hints

Two on/off switches (design-guide.md "On/Off settings"), saved on this device only (`winmetta.typing-practice` in localStorage), both **on** by default:

- **Sound hints:** an English sound hint in the details panel (`hints.ts`, for example "k, as in sky"). Hints are approximate, in English in both locales (the "language exception" of design-guide.md §9, since they are English sound words), and **need a Burmese reader's review** before the app is linked.
- **Key legend:** the small Latin letter in the corner of each key. With it off the keys show glyphs only.

Audio is not built yet: the panel has no Listen button until there are recordings.

## 7. Counting use

Events are in analytics.md §3. All properties are fixed words or buckets; never what was typed, the practice item, or a key. `lib/typing-practice/events.ts` builds them, `events.test.ts` checks every value is from a fixed list, and `tests/burmese-typing.spec.ts` checks that no request to the tracker carries a Myanmar letter. The Privacy page has a paragraph in both languages (`privacyTypingAnalytics`, Burmese flagged for review).

## 8. Open items

- Burmese review of the interface strings, the six group names and the sound hints.
- Audio for the sound hints.
- The app icon is a simple hand-made SVG; the design guide asks for icons designed in Canva, so replace it when one exists.
- Rows for these two choices on `/<locale>/settings/`, and a "Reset" for them.
- The remaining MLR keys (medials such as `hy`/`hY`, special words, literal text) have no lesson yet.
