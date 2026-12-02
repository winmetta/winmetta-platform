# MLR compared with other systems

English | [မြန်မာ](my/compare.md)

People write Burmese on computers in several ways. Some are ways of writing
Burmese with Latin letters (_romanizations_), and some are ways of storing
Burmese letters in a file (_encodings_). This page compares them with MLR.
Look up any unfamiliar word in the [Glossary](glossary.md).

## 1. Writing Burmese with Latin letters

| System | Pure ASCII? | Lossless round-trip? | Main difference |
| --- | --- | --- | --- |
| **MLCTS** | Yes | No (mostly) | Writes `ဋ`/`တ` both as `t` and `ဏ`/`န` both as `n`, and writes `-မ်` and `-ံ` both as `-am`. |
| **ALA-LC** | No | Nearly | Needs letters with marks (`ṭ`, `ṇ`, `ā`), so it cannot be used where only plain ASCII is accepted. |
| **Burglish / Google Input** | Yes | No (one-way) | Typed by sound. You pick the Burmese, and the Latin spelling you typed is thrown away. |
| **MLR** | **Yes** | **Yes** | One spelling for every letter, so nothing is lost either way. |

The same two letters in each system:

| Burmese | MLCTS | ALA-LC | Burglish | MLR |
| --- | --- | --- | --- | --- |
| `န` | `n` | `n` | `na` | `na` |
| `ဏ` | `n` | `ṇ` | `na` | `Na` |

- **MLCTS** (the Myanmar Language Commission Transcription System) is a
  transcription: it follows sound, so letters that sound alike merge.
- **ALA-LC** keeps the spelling, but its accented letters are not ASCII, and
  they are hard to type on an ordinary keyboard.
- **Burglish** is easy because you type what you hear. The price is that
  `na` could be `န` or `ဏ`, so a tool has to guess, and the spelling is gone
  once you choose.
- **MLR** keeps every spelling, uses only the keys on any keyboard, and can
  be decoded without guessing. It is meant for places that need exact
  spelling, such as search, file names, URLs and databases.

## 2. Storing Burmese letters

These are not romanizations: they decide which numbers a computer stores for
the Burmese letters themselves.

| System | What it is | Reads correctly in Unicode apps? |
| --- | --- | --- |
| **Myanmar Unicode** | The world standard. Each letter has a number in the Myanmar block (`U+1000` to `U+109F`). Fonts such as Pyidaungsu and Myanmar3 follow it. | Yes. MLR reads and writes this. |
| **Zawgyi** | An older font and encoding that uses the same block, but with a different order and some letters mapped differently. | No. The same text shows as garbled letters where Unicode is expected, and the reverse. |
| **Win Innwa** | An older font encoding that puts Burmese shapes on Latin code points. | No. Without its font the text looks like Latin letters. |

MLR always works on Myanmar Unicode. If a text is in Zawgyi or Win Innwa,
convert it to Unicode first with a converter, then use MLR. Because MLR output is plain ASCII, it is also the same
in every encoding: it can never turn into garbled text.

## 3. Which one to use

- To **type Burmese** on a phone or computer: use a Burmese keyboard or an
  input method that gives Myanmar Unicode.
- To **write a name for a library or a paper**: follow the system the
  publisher asks for, often ALA-LC.
- To **store, search or exchange exact Burmese or Pāḷi spelling** as plain
  text: use MLR.
