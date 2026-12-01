import { decode, encode } from "./codec.js";
import {
  ASAT,
  KINZI_UNICODE,
  MlrError,
  VIRAMA,
  VOWEL_CARRIER,
  applyTallAa,
  spec,
  type Tone,
} from "./spec.js";

export interface Suggestion {
  /** Canonical MLR, or `null` when the candidate has no lossless MLR form (a rare medial combination). */
  mlr: string | null;
  unicode: string;
}

const byLengthDesc = (a: string, b: string): number => b.length - a.length;

const FUZZY_CONSONANT_KEYS = Object.keys(spec.consonants.fuzzy).sort(byLengthDesc);
const EXPLICIT_ONLY_CONSONANT_KEYS = Object.keys(spec.consonants.explicit).sort(byLengthDesc);
const PRE_ONSET_KEYS = Object.keys(spec.medials.preConsonantOnsets).sort(byLengthDesc);
const POST_MEDIAL_KEYS = Object.keys(spec.medials.postConsonant).sort(byLengthDesc);

const { asatFuzzy: ASAT_FUZZY, viramaFuzzy: VIRAMA_FUZZY } = spec.meta.escapeKeys;
const { creakyFuzzy: CREAKY_FUZZY, highFuzzy: HIGH_FUZZY } = spec.meta.toneModifiers;

interface FuzzyRhymeEntry {
  key: string;
  unicodes: string[];
}

const FUZZY_RHYME_ENTRIES: FuzzyRhymeEntry[] = [];
const TONES: Tone[] = ["creaky", "low", "high"];

for (const [rhymeKey, def] of Object.entries(spec.rhymes.openAndNasal)) {
  if (def.keys) {
    // `a`, `i`, `u`: the explicit keys plus the IME-only spellings the spec lists for each tone.
    for (const tone of TONES) {
      if (def[tone].length === 0) continue;
      for (const key of [def.keys[tone], ...(def.fuzzyKeys?.[tone] ?? [])]) {
        FUZZY_RHYME_ENTRIES.push({ key, unicodes: def[tone] });
      }
    }
    continue;
  }
  for (const k of [rhymeKey, ...(def.fuzzyAliases ?? [])]) {
    if (def.creaky.length > 0) {
      for (const mod of CREAKY_FUZZY) FUZZY_RHYME_ENTRIES.push({ key: `${k}${mod}`, unicodes: def.creaky });
    }
    if (def.low.length > 0) FUZZY_RHYME_ENTRIES.push({ key: k, unicodes: def.low });
    if (def.high.length > 0) {
      for (const mod of HIGH_FUZZY) FUZZY_RHYME_ENTRIES.push({ key: `${k}${mod}`, unicodes: def.high });
    }
  }
}

for (const [rhymeKey, def] of Object.entries(spec.rhymes.stopped)) {
  for (const k of [rhymeKey, ...(def.fuzzyAliases ?? [])]) {
    FUZZY_RHYME_ENTRIES.push({ key: k, unicodes: def.finals });
  }
}

FUZZY_RHYME_ENTRIES.sort((a, b) => b.key.length - a.key.length);

function matchPrefix(str: string, pos: number, keys: string[]): string | null {
  for (const key of keys) {
    if (str.startsWith(key, pos)) return key;
  }
  return null;
}

/**
 * The Pāḷi reading of `bh` after a stack key: `ဗ္ဘ` is `bhxba` in explicit MLR, so after `x`
 * the IME offers ဘ (`b`) first and ဗ second.
 */
function consonantCandidates(key: string, afterStack: boolean): string[] {
  const candidates = spec.consonants.fuzzy[key];
  if (afterStack && key === "bh") return ["ဘ", "ဗ"];
  return candidates;
}

function expandEscapeSequence(input: string): string[] | null {
  for (const stackKey of VIRAMA_FUZZY) {
    if (!input.includes(stackKey)) continue;
    const parts = input.split(stackKey);
    if (parts.length !== 2) return null;
    const consonant = expandConsonant(parts[0])[0];
    if (parts[0] !== "ng" && consonant === undefined) return null;
    const left = parts[0] === "ng" ? KINZI_UNICODE : consonant + VIRAMA;
    const rightCandidates = expandSyllable(parts[1], true);
    return rightCandidates.length > 0 ? rightCandidates.map((r) => left + r) : null;
  }
  for (const asatKey of ASAT_FUZZY) {
    if (input.endsWith(asatKey)) {
      const stem = input.slice(0, -asatKey.length);
      return expandConsonant(stem).map((c) => c + ASAT);
    }
  }
  return null;
}

function expandPreOnset(preKey: string, rest: string): string[] {
  const onsets = spec.medials.preConsonantOnsets[preKey];
  const rhymes = matchRhymeCandidates(rest);
  const out: string[] = [];
  for (const onset of onsets) {
    for (const r of rhymes) {
      out.push(onset + applyTallAa(onset[0], onset.length > 1, r));
    }
  }
  return unique(out);
}

/** A vowel letter with no consonant before it is အ plus that vowel; `A` is အ. */
function expandVowelInitial(input: string): string[] {
  if (input === "A") return [VOWEL_CARRIER];
  const out: string[] = [];
  for (const entry of FUZZY_RHYME_ENTRIES) {
    if (entry.key !== input) continue;
    for (const u of entry.unicodes) out.push(VOWEL_CARRIER + u);
  }
  return unique(out);
}

function expandSyllable(input: string, afterStack = false): string[] {
  if (!input) return [];
  if (spec.rhymes.specialWords[input]) return spec.rhymes.specialWords[input];
  // Fuzzy special words add to the normal candidates (`ywe` is both ယွေ and ၍).
  return unique([...expandBase(input, afterStack), ...(spec.rhymes.fuzzySpecialWords[input] ?? [])]);
}

function expandBase(input: string, afterStack: boolean): string[] {
  const escaped = expandEscapeSequence(input);
  if (escaped) return escaped;

  const preKey = matchPrefix(input, 0, PRE_ONSET_KEYS);
  const consKey = matchPrefix(input, 0, FUZZY_CONSONANT_KEYS);
  if (preKey && (!consKey || preKey.length >= consKey.length)) {
    return expandPreOnset(preKey, input.slice(preKey.length));
  }

  const expKey = matchPrefix(input, 0, EXPLICIT_ONLY_CONSONANT_KEYS);
  if (
    expKey &&
    (!consKey ||
      expKey.length > consKey.length ||
      (expKey.length === consKey.length && /^[A-Z]/.test(expKey)))
  ) {
    return expandAfterConsonants([spec.consonants.explicit[expKey]], input.slice(expKey.length));
  }
  if (consKey) {
    return expandAfterConsonants(consonantCandidates(consKey, afterStack), input.slice(consKey.length));
  }
  return expandVowelInitial(input);
}

function expandConsonant(key: string): string[] {
  return spec.consonants.fuzzy[key] ?? (spec.consonants.explicit[key] ? [spec.consonants.explicit[key]] : []);
}

/** A consonant needs a vowel letter, so a consonant alone has no candidates (`k` is not က). */
function expandAfterConsonants(bases: string[], rest: string): string[] {
  if (rest.length === 0) return [];

  const medialKey = matchPrefix(rest, 0, POST_MEDIAL_KEYS);
  const out: string[] = [];
  if (medialKey) {
    out.push(...expandWithMedials(bases, spec.medials.postConsonant[medialKey], rest.slice(medialKey.length)));
  }
  for (const r of matchRhymeCandidates(rest)) {
    for (const b of bases) out.push(b + applyTallAa(b, false, r));
  }
  return unique(out);
}

function expandWithMedials(bases: string[], medials: string[], afterMedial: string): string[] {
  const out: string[] = [];
  for (const r of matchRhymeCandidates(afterMedial)) {
    for (const b of bases) {
      for (const m of medials) out.push(b + m + applyTallAa(b, true, r));
    }
  }
  return unique(out);
}

function matchRhymeCandidates(rhymeInput: string): string[] {
  const out: string[] = [];
  for (const entry of FUZZY_RHYME_ENTRIES) {
    if (entry.key === rhymeInput) out.push(...entry.unicodes);
  }
  return unique(out);
}

function unique(items: string[]): string[] {
  return Array.from(new Set(items));
}

// A letter's aspirate partner, for the alias that writes a stack as the letter and its aspirate
// (`kkha` is က္ခ, `ddha` is ဒ္ဓ).
const ASPIRATES: Record<string, string> = { k: "kh", g: "gh", z: "zh", T: "Ht", D: "Dh", t: "ht", d: "dh", p: "ph" };

const VOWEL_START = /[aeiouwyAEIOU]/;

/**
 * Rewrite the IME-only stack spelling to explicit MLR: a consonant written twice (`mm`, `tt`)
 * or followed by its own aspirate (`kkha`, `ddha`) is a stack, `mxm` and `kxkha`. The second
 * consonant must be followed by a vowel letter, so `kann` is left alone.
 */
function expandStackAliases(input: string): string {
  let out = "";
  let i = 0;
  while (i < input.length) {
    const key = matchPrefix(input, i, EXPLICIT_ONLY_CONSONANT_KEYS);
    if (!key) {
      out += input[i];
      i += 1;
      continue;
    }
    const after = i + key.length;
    const partners = [key, ASPIRATES[key]].filter((p): p is string => p !== undefined);
    const partner = partners.find((p) => input.startsWith(p, after) && VOWEL_START.test(input[after + p.length] ?? ""));
    out += partner ? key + VIRAMA_FUZZY[0] : key;
    i = after;
  }
  return out;
}

/**
 * A whole word or phrase read with the IME-only stack spellings turned into explicit MLR. The
 * stack reading comes first: `dhamma` is ဓမ္မ, though `dham` + `ma` (ဓမ်မ) is also valid MLR.
 */
function expandWord(input: string): string[] {
  const out: string[] = [];
  for (const candidate of unique([expandStackAliases(input), input])) {
    try {
      const unicode = decode(candidate);
      if (unicode !== "") out.push(unicode);
    } catch (error) {
      if (!(error instanceof MlrError)) throw error;
    }
  }
  return unique(out);
}

/**
 * Generate ranked Unicode + canonical MLR suggestions for a fuzzy Romanized input.
 * One syllable is expanded with every reading the fuzzy keys allow (`kat` is ကတ် and ကပ်); a
 * longer input that is not one syllable is read as explicit MLR with the IME-only spellings.
 */
export function suggest(fuzzyInput: string): Suggestion[] {
  const trimmed = fuzzyInput.trim();
  if (!trimmed) return [];

  let candidates = expandSyllable(trimmed);
  if (candidates.length === 0) candidates = expandWord(trimmed);

  const out: Suggestion[] = [];
  for (const unicode of candidates) {
    try {
      out.push({ mlr: encode(unicode), unicode });
    } catch (error) {
      if (!(error instanceof MlrError)) throw error;
      out.push({ mlr: null, unicode });
    }
  }
  return out;
}
