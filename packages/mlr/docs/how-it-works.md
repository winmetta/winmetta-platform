# How MLR works

English | [မြန်မာ](my/how-it-works.md)

This page explains how MLR spells Burmese with plain keyboard letters, and why
the spelling can always be turned back into the same Burmese. New to computer
text? Read [Text basics](text-basics.md) first. Look up any unfamiliar word in
the [Glossary](glossary.md).

## 1. One spelling for each letter

Every Burmese letter has its own MLR spelling, and no two letters share one.

| Burmese | MLR | Burmese | MLR |
| --- | --- | --- | --- |
| `က` | `ka` | `ခ` | `kha` |
| `တ` | `ta` | `ဋ` | `Ta` |
| `န` | `na` | `ဏ` | `Na` |

Letters that sound alike but are written differently stay different. The
Pāḷi letters that are pronounced with the tongue curled back use a capital
letter (`Ta`, `Na`), and the ordinary ones use a small letter (`ta`, `na`).
A consonant is always written with a vowel letter after it (`ka`, not `k`),
so every spelling can be read one way only.

## 2. A syllable has parts

An MLR syllable is built from up to four parts, always in the same order:

```text
initial + medial + rhyme + tone
```

| MLR | Initial | Medial | Rhyme | Tone | Burmese |
| --- | --- | --- | --- | --- | --- |
| `ka` | `k` | | `a` | | `က` |
| `kaa:` | `k` | | `aa` | high `:` | `ကား` |
| `kyaung:` | `k` | `y` | `aung` | high `:` | `ကျောင်း` |
| `shwe` | `sh` | `w` | `e` | | `ရွှေ` |

A long vowel is written twice (`kaa`), a creaky tone adds a dot (`ke.`) and a
high tone adds a colon (`kaa:`). Only the keys on a plain keyboard are used.

## 3. Signs and stacked letters

Some marks have their own key:

| Key | What it writes | Example |
| --- | --- | --- |
| `f` | the asat `်`, which silences a letter's vowel | `kf` = `က်` |
| `x` | the virama `္`, which stacks the next letter underneath | `dhamxma` = `ဓမ္မ` |
| `ngx` | the kinzi, a stacked `င` written above the next letter | `mangxgalaapaa` = `မင်္ဂလာပါ` |
| `M` | the anusvara `ံ` | `kaM` = `ကံ` |

## 4. Why it works in both directions

Going from Burmese to MLR and back gives exactly the same Burmese. MLR
makes three promises to guarantee that.

1. **Different letters never share a spelling.** `ဏ` is `Na` and `န` is
   `na`, so the spelling tells you which one it was. Systems such as MLCTS
   write both as `n` and cannot tell them apart afterwards (see
   [MLR compared with other systems](compare.md)).
2. **The same Burmese is always stored the same way.** Burmese letters and
   signs have to follow one fixed order in Unicode (the _canonical order_),
   and the tall `ါ` is used after certain letters. MLR writes and reads text
   in that one order, so two spellings of the same word cannot exist.
3. **Anything that could be misread gets a mark.** If two syllables could be
   read as one, `encode()` puts a `-` between them: `kan-aung` is
   `ကန်အောင်` and `kanaung` is `ကနောင်`. Latin text and other literal text
   is wrapped in `{…}`.

If a character cannot be written in MLR, the codec stops with an error
instead of guessing. More than two hundred test cases (the _test vectors_)
check every rule, and any program that passes them follows the standard.

```text
ဓမ္မ   --encode-->   dhamxma   --decode-->   ဓမ္မ
```

## 5. Typing with MLR

`decode()` accepts only the strict, one-key-per-letter spelling described
above, so there is nothing to guess. An input method (IME) can also accept
looser typing, for example `c` for `စ`, and `suggest()` turns it into a list
of strict candidates. Pick one and you also see its exact MLR spelling, so
typing practice teaches the real spelling instead of throwing it away.

The full rules are in the standard, [SPEC.md](../spec/SPEC.md).
