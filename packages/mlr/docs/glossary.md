# Glossary

English | [မြန်မာ](my/glossary.md)

Terms used in the MLR specification, code and documentation. New to this
topic? Read [Text basics](text-basics.md) first.

Entries are grouped by topic, then alphabetical. Hexadecimal code points are
written as `U+XXXX`.

## 1. Organizations and short forms

| Short form | Full name | What it is, in plain words |
| --- | --- | --- |
| **Win Metta** | Win Metta, a California nonprofit | The nonprofit that publishes MLR (`@winmetta/mlr`). |
| **MLR** | Myanmar Lossless Romanization | This project: a pure-ASCII, lossless way to write Burmese and Pāḷi. |
| **MLC** | Myanmar Language Commission | The Myanmar government body for the Burmese language. It published the MLCTS. |
| **PTS** | Pāḷi Text Society | A UK charity that publishes Pāḷi texts. Its romanized Pāḷi, with `ā`, `ṭ`, `ṇ`, is the usual Western convention. |
| **Unicode Consortium** | Unicode Consortium | The nonprofit that maintains the Unicode standard. |
| **ISO** | International Organization for Standardization | Publishes international standards. Unicode's character list is kept in sync with ISO/IEC 10646. |
| **IEC** | International Electrotechnical Commission | Works with ISO on computing standards, so you see "ISO/IEC". |
| **IETF** | Internet Engineering Task Force | Writes the internet's technical documents, called RFCs. |
| **ANSI** | American National Standards Institute | The US body that standardized ASCII. |
| **ALA** | American Library Association | Co-authors the ALA-LC romanization tables. |
| **LC** | Library of Congress | Co-authors the ALA-LC romanization tables. |
| **BGN/PCGN** | US Board on Geographic Names / UK Permanent Committee on Geographical Names | Publish a romanization of Burmese used mostly for place names. |
| **W3C** | World Wide Web Consortium | Sets web standards such as HTML. |
| **mise** | (a tool name, not an acronym) | The tool and version manager the Win Metta repos use. |

## 2. Standards and systems

| Name | What it is |
| --- | --- |
| **ASCII** | American Standard Code for Information Interchange. A 1960s list of 128 characters (English letters, digits, punctuation, controls), each with a number from 0 to 127. See [Text basics](text-basics.md#2-ascii-the-first-small-list). |
| **Unicode** | The worldwide list that gives every character of every writing system its own number (code point). Covers Burmese, Pāḷi and more. |
| **ISO/IEC 10646** | The "Universal Coded Character Set" (UCS). The ISO twin of Unicode: they list the same characters. |
| **UTF-8** | The most common way to save Unicode as bytes (see Encoding below). Defined in [RFC 3629](https://www.rfc-editor.org/rfc/rfc3629). Identical to ASCII for the first 128 characters. |
| **UTF-16** | Another way to save Unicode as bytes, used inside Windows, Java and JavaScript strings. Uses 2 or 4 bytes per character. |
| **NFC** | "Normalization Form C", one of the forms in [Unicode Standard Annex #15](https://www.unicode.org/reports/tr15/). A fixed way to write text so equal-looking text has equal code points. MLR requires NFC Myanmar text. |
| **MLCTS** | Myanmar Language Commission Transcription System. A romanization system that is pure ASCII but **not** lossless: it merges letters such as `ဋ`/`တ` and `ဏ`/`န`. |
| **ALA-LC** | American Library Association–Library of Congress romanization. It is nearly lossless but needs accented characters (`ṭ`, `ṇ`, `ā`), so it is **not** pure ASCII. |
| **Burglish** | Informal name for typing Burmese with English letters. Phonetic and one-way: the Latin spelling is thrown away after you pick the Burmese. |
| **Zawgyi** | A popular pre-Unicode Burmese font and encoding. It uses Myanmar-block code points, but in a different order and with some letters mapped differently from Unicode, so it is **not Unicode**: the same stored text shows as garbled letters where Unicode is expected, and the other way around. Never used in MLR. |
| **Win Innwa** | An older, non-Unicode Burmese font encoding that places Burmese glyphs on Latin code points. Never used in MLR. |
| **Pyidaungsu**, **Myanmar3** | Burmese fonts that follow Unicode. |
| **Myanmar block** | The part of Unicode reserved for the Myanmar script: `U+1000` to `U+109F`. MLR covers `U+1000` to `U+104F`. |
| **RFC** | "Request for Comments". The name of an IETF internet standard document, such as RFC 3629. |
| **Semantic versioning (SemVer)** | A version-number scheme (`MAJOR.MINOR.PATCH`) where a change that breaks users bumps the major number. MLR's spec is `v2.0.0`. |

## 3. Text and encoding terms

| Term | Meaning |
| --- | --- |
| **Bit** | The smallest unit of storage: a 0 or a 1. |
| **Byte** | 8 bits. Can hold a number from 0 to 255. |
| **Character** | Something a person reads as one letter, digit or sign, such as `က`. A visible "character" can be made of several code points. |
| **Character set** | A list that gives each character a number. ASCII and Unicode are character sets. |
| **Code point** | A character's number in Unicode, written `U+1000`. The Burmese letter `က` is `U+1000`. |
| **Hexadecimal (hex)** | A counting system using 16 digits (`0`–`9`, `A`–`F`). Code points and bytes are usually written in it because it is shorter. `U+1000` in hex is 4096 in everyday numbers. |
| **Encoding** | (1) A recipe for turning code points into bytes, such as UTF-8. (2) Loosely, turning text from one form into another, as `encode()` does in MLR. The context tells you which. |
| **Decoding** | The reverse of encoding. In MLR, `decode()` turns MLR back into Burmese Unicode. |
| **Round-trip** | Going from A to B and back to A. A round-trip is **lossless** when you get back exactly what you started with. |
| **Lossless / lossy** | Lossless: nothing is lost on the way. Lossy: some detail is gone for good, as when MLCTS turns both `ဏ` and `န` into `n`. |
| **Bijective** | A strict "one-to-one" match: each item on one side has exactly one partner on the other. MLR is bijective for canonical Burmese and Pāḷi. |
| **Pure ASCII** | Uses only the 128 ASCII characters. |
| **Mojibake** | Garbled text caused by reading text with the wrong encoding, such as `cafÃ©` for `café`. |
| **Glyph** | One drawn shape in a font. One code point can need several glyphs and the reverse. |
| **Font** | A file that decides what each character looks like. A font does not change which characters you have. |
| **Shaping** | The step where the system joins code points into the right shapes, for example turning `ဓ`, `မ`, `္` and `မ` into `ဓမ္မ`. |
| **Combining mark** | A code point that attaches to the letter before it rather than standing alone, such as the asat `်` or the dot below `့`. |
| **Canonical order** | The one agreed order in which a syllable's code points are stored, for example consonant, then medials, then vowel signs. MLR requires it. See [SPEC.md](../spec/SPEC.md) §4. |
| **Normalization** | Rewriting text into a standard form so that equal-looking text uses the same code points. |
| **Literal text** | Text MLR does not convert, such as English words or digits inside Burmese text. In MLR it is wrapped in `{…}` when it could be misread. |
| **Strict mode** | The default for `encode()`: it throws an error for a character MLR cannot represent instead of silently passing it through. |

## 4. Keyboard and input terms

| Term | Meaning |
| --- | --- |
| **Key press** | What a keyboard sends: "this physical key was pressed". It is not yet a character. |
| **Keyboard layout** | The map from physical keys to characters, such as QWERTY for English or a Myanmar layout where one key gives `က`. |
| **QWERTY** | The usual English keyboard layout, named after the first six letters of the top row. |
| **IME** | Input Method Editor. Software that turns key presses into characters that have no key of their own. Used for Chinese, Japanese, Korean and phonetic Burmese typing. |
| **Fuzzy input** | Loose typing that the IME accepts even if it is not exact, such as `kay` for `ကေ`. MLR's `suggest()` turns fuzzy input into exact candidates. |
| **Candidate / suggestion** | One possible answer an IME offers for what you typed. You pick the right one. |
| **Explicit mode** | MLR's strict spelling: one key per character, no guessing. `decode()` accepts only this form. |
| **Fuzzy key** | An extra spelling only the IME accepts, such as `c` for `စ` (`ca` is `စ`). |
| **Phonetic typing** | Typing by sound. Easy to learn but ambiguous, because different Burmese letters can sound alike. |
| **Romanization** | Writing a language in the Latin alphabet. |
| **Transliteration** | Converting text letter by letter between scripts, keeping the spelling. MLR is a transliteration (spelling-preserving). |
| **Transcription** | Writing a language by **sound** in another script. Not spelling-preserving. |

## 5. Burmese and Pāḷi script terms

| Term | Meaning | MLR example |
| --- | --- | --- |
| **Burmese / Myanmar** | The language and its script. Official name: Myanmar. "Burmese" is the common English name for the language. | |
| **Pāḷi** | The scriptural language of Theravāda Buddhism, written in Myanmar script in Myanmar. | |
| **Consonant** | A base letter, such as `က`. It carries the inherent vowel _a_. | `ka` = `က` |
| **Medial** | A sign added after a consonant to modify its sound: `ျ`, `ြ`, `ွ`, `ှ`. | `kywa` = `ကျွ` |
| **Vowel sign** | A mark that sets the vowel. `ေ` is stored after its consonant but displayed before it. | |
| **Tone mark** | Marks that set the tone: dot below `့` (creaky) and visarga `း` (high). | `ke.` = `ကေ့`, `kaa:` = `ကား` |
| **Asat (`်`)** | `U+103A`. The "killer" sign that silences a consonant's vowel. | `kf` = `က်` |
| **Virama (`္`)** | `U+1039`. An invisible-looking sign that stacks the next consonant under the previous one. | `dhamxma` = `ဓမ္မ` |
| **Kinzi (`င်္`)** | A special stacked form of `င` written above a following consonant. | `mangxgalaapaa` = `မင်္ဂလာပါ` |
| **Anusvara (`ံ`)** | `U+1036`. A nasal sign. MLR writes it `M` to tell `ကံ` from `ကမ်`. | `kaM` = `ကံ` |
| **Visarga (`း`)** | `U+1038`. The sign for high tone. | |
| **Tall aa (`ါ`)** | `U+102B`. The "tall" form of `ာ` (`U+102C`) used after `ခ ဂ င ဒ ပ ဝ` when there is no medial. MLR enforces it when encoding. | |
| **Ha-hto (`ှ`)** | `U+103E`. A medial that adds breathiness. Typed before the consonant in MLR, stored after it in Unicode. | `hma` = `မှ` |
| **Retroflex** | A group of Pāḷi consonants pronounced with the tongue curled back: `ဋ ဌ ဍ ဎ ဏ`. In MLR they use uppercase letters. | `Ta`, `Na` |
| **Dental** | Consonants pronounced with the tongue at the teeth: `တ ထ ဒ ဓ န`. In MLR these use lowercase letters. | `ta`, `na` |
| **Aspirated** | Pronounced with a puff of air. In MLR the consonant is followed by `h`. | `kha` = `ခ` |
| **Syllable** | A single beat of sound. MLR syllables follow `[Initial] + [Medial] + [Rhyme] + [Tone]`. | |
| **Vowel carrier (`အ`)** | A letter used to carry a vowel when a syllable has no consonant. | `a` = `အ`, `aung` = `အောင်` |
| **Syllable separator (`-`)** | Inserted by `encode()` only when needed so `decode()` cannot misread two syllables as one. | `kan-aung` = `ကန်အောင်` |

## 6. Project terms

| Term | Meaning |
| --- | --- |
| **Codec** | "Coder-decoder". Software that does both directions, `encode()` and `decode()`. |
| **`encode()`** | Turns Burmese or Pāḷi Unicode into MLR. |
| **`decode()`** | Turns MLR back into Burmese or Pāḷi Unicode. |
| **`suggest()`** | The fuzzy IME: turns loose typing into a list of candidates. |
| **Spec** | The written standard, [SPEC.md](../spec/SPEC.md), and its machine-readable table, [mlr-spec.json](../spec/mlr-spec.json). |
| **Test vectors** | A list of input and expected-output pairs (`spec/test-vectors.json`) that any implementation can use to prove it follows the standard. |
| **Conformance** | Following the standard exactly, shown by passing the test vectors. |
| **Single source of truth** | One place that holds the facts, so nothing can drift. Here that is `spec/mlr-spec.json`. |
| **Conventional Commits** | The commit message style used in Win Metta repos, such as `feat(spec): add key`. |
