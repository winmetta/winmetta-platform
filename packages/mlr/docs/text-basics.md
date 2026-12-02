# Text basics: ASCII, Unicode and encoding for beginners

English | [မြန်မာ](my/text-basics.md)

This page explains, without jargon, how a computer stores the words you type
and why MLR exists. No technical background is needed. Look up any unfamiliar
word in the [Glossary](glossary.md).

## 1. A computer only knows numbers

A computer cannot store a letter. It can only store numbers. To store the word
"Hello", people agreed on a list that gives every letter a number, and the
computer stores the numbers instead.

Think of a **locker room**: every locker has a number, and inside each locker
is one letter. The computer remembers "locker 72, locker 101, ..." and looks
the letters up when it must show them on the screen.

That list of numbered letters is called a **character set**. Writing a letter
down as a number is called **encoding**. Turning the number back into a letter
is called **decoding**.

## 2. ASCII: the first small list

**ASCII** (say "ASK-ee") is the oldest and most famous list. It was agreed
upon in the 1960s for English. It has only **128 entries**:

- the letters `A`–`Z` and `a`–`z`,
- the digits `0`–`9`,
- punctuation such as `. , ! ? - +`,
- a few invisible controls, such as "new line".

| Character | ASCII number |
| --- | --- |
| `A` | 65 |
| `B` | 66 |
| `a` | 97 |
| `0` | 48 |
| space | 32 |

So "Hi" is stored as the numbers 72 and 105.

ASCII is simple and works on every computer in the world. Its problem is that
128 entries are enough for English but **not** for French (`é`), Greek (`λ`),
Chinese, Arabic or **Burmese** (`က`). Each of those needed its own list.

> **Why this matters for MLR:** MLR output is "pure ASCII". That means it uses
> only the 128 simple characters that every keyboard, program, file name, URL
> and database already accepts.

## 3. The trouble with many lists

Before the 1990s every country and every company made its own list. The same
number meant a different letter in each one.

Imagine a **library where every shelf uses a different numbering system**.
"Book 233" is a French novel on one shelf and a Greek poem on the next. If you
read the number with the wrong shelf's system, you get nonsense.

That is exactly what happened with text. Open a file with the wrong list and
you see garbage, called **mojibake** (Japanese for "character change"). For
example, the word `café` can show up as `cafÃ©`.

Burmese had the same problem. Several fonts such as **Zawgyi** and **Win
Innwa** (see the [Glossary](glossary.md)) stored Burmese with their own number
choices, different from Unicode's. A message typed in Zawgyi looked broken on a
phone that expected Unicode, and the other way around.

## 4. Unicode: one list for everyone

**Unicode** is a single worldwide list, with room for well over a million
characters. It gives **every letter of every writing system its own unique
number**, called a **code point**. It is the "one big library with one
numbering system" that fixes the mess above.

Code points are written as `U+` followed by a number in a counting system
called hexadecimal (digits `0`–`9` then `A`–`F`). You do not need to calculate
anything; just read `U+1000` as "Unicode number 1000".

| Character | Name | Code point |
| --- | --- | --- |
| `A` | Latin capital A | `U+0041` |
| `é` | Latin e with acute | `U+00E9` |
| `က` | Myanmar letter KA | `U+1000` |
| `မ` | Myanmar letter MA | `U+1019` |
| `၁` | Myanmar digit ONE | `U+1041` |

Two helpful facts:

- The **first 128** Unicode numbers are the same as ASCII. `A` is 65 in ASCII
  and `U+0041` in Unicode (hexadecimal 41 is 65). Old ASCII text is therefore
  also valid Unicode.
- Burmese letters live in the **Myanmar block**, the range `U+1000` to
  `U+109F`. MLR covers the part of it used for Burmese and Pāḷi, `U+1000` to
  `U+104F`.

**Unicode is not a font and not a file format.** It only says "number 4096
means the Burmese letter က". A **font** decides what that letter looks like.

## 5. Encoding: how the numbers become bytes

A code point is still just a number. To save it in a file, or send it over the
internet, the computer must write it in **bytes** (small units of storage). The
recipe for doing that is called an **encoding**.

The most common recipe is **UTF-8**. It is clever and economical:

- Simple English letters take **1 byte** (identical to ASCII).
- Accented letters like `é` take **2 bytes**.
- Burmese letters like `က` take **3 bytes**.

| Text | Code points | Bytes in UTF-8 |
| --- | --- | --- |
| `A` | `U+0041` | 1 |
| `é` | `U+00E9` | 2 |
| `က` | `U+1000` | 3 |
| `ဓမ္မ` | `U+1013 U+1019 U+1039 U+1019` | 12 |
| `dhamxma` | (plain ASCII) | 7 |

Think of it as **packing a suitcase**: small, common things take little space,
rarer things take more. Both sides must know the packing method, otherwise the
suitcase cannot be unpacked correctly. That is why a file saved as UTF-8 but
read as something else shows mojibake.

**Rule of thumb:** use Unicode for your text and UTF-8 for your files. Nearly
every modern website, phone and program already does.

## 6. Characters, code points and what you see

One thing you see on screen is not always one code point. Look at `ဓမ္မ`
("Dhamma"). It looks like two or three shapes, but it is stored as **four**
code points:

1. `ဓ` (`U+1013`) the letter DHA
2. `မ` (`U+1019`) the letter MA
3. `္` (`U+1039`) the **virama**, an invisible-looking mark that says "stack the next letter underneath"
4. `မ` (`U+1019`) a second MA, which appears as the small stacked letter

The computer draws all four as one tidy word. This is called **shaping**, and
it is done by the font and the operating system.

Because of this, Burmese needs a fixed **order** for its code points. A
vowel sign like `ေ` is **stored after** its consonant even though it is
**displayed before** it. Zawgyi stored it the other way round, which is one
reason Zawgyi text cannot be read as Unicode. Keeping a fixed order is also
what makes it possible for two programs to agree that two strings are "the
same". See **canonical order** and **NFC** in the [Glossary](glossary.md).

## 7. Keyboards and typing

A keyboard has about 100 keys, but Unicode has over a million characters. So a
keyboard does not type "characters" directly. It sends a **key press**, and
software turns key presses into characters.

There are two ways to type Burmese:

1. **A Burmese keyboard layout.** The operating system maps each physical key to
   a Burmese letter (for example one key gives `က`). This is what phones and
   computers include when you "add the Myanmar keyboard".
2. **An IME (Input Method Editor)** that lets you type with Latin letters and
   suggests Burmese words. You type `kat` and the IME suggests `ကတ်` and `ကပ်`
   so you can pick the right one. This is also called **Romanized** or
   **phonetic** typing.

The weakness of the second way is that Burmese has more sounds and spellings
than English has letters. `ဏ` and `န` sound the same; `ဋ` and `တ` sound the
same. A phonetic IME must guess, and once you pick the Burmese word, the
Latin letters you typed are thrown away. You cannot get the exact spelling back
from the Latin letters.

## 8. Where MLR fits

**MLR (Myanmar Lossless Romanization)** is a way to write Burmese and Pāḷi
using only the 128 ASCII characters, **in a way that never loses information**.

"Lossless" means you can go forward and back and get exactly what you started
with, like zipping and unzipping a file:

```text
ဓမ္မ   --encode-->   dhamxma   --decode-->   ဓမ္မ
```

Each Burmese letter has its own MLR spelling, so `ဏ` is `Na` and `န` is
`na`. They are never confused.

This is useful when:

- a system only accepts plain ASCII (file names, URLs, old databases, some
  email systems),
- you want to **search or sort** Burmese text in a tool that does not support
  Burmese,
- you must **store an exact spelling** and be sure nothing is lost,
- you want an IME that also tells you the exact spelling, not just a guess.

The MLR codec does the converting; the `suggest()` function is the IME that
offers suggestions when you type loosely (see the
[README](../README.md#quick-start-winmettamlr)).

Next: look up any term in the [Glossary](glossary.md), or read the full
standard in [SPEC.md](../spec/SPEC.md).
