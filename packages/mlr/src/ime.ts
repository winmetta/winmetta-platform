import { encode } from "./codec.js";
import {
  ASAT,
  KINZI_UNICODE,
  MlrError,
  VIRAMA,
  VOWEL_CARRIER,
  applyTallAa,
  spec,
} from "./spec.js";

export interface Suggestion {
  /** Canonical MLR, or `null` when the candidate has no lossless MLR form (a rare medial combination). */
  mlr: string | null;
  unicode: string;
}

const FUZZY_CONSONANT_KEYS = Object.keys(spec.consonants.fuzzy).sort(
  (a, b) => b.length - a.length,
);
const EXPLICIT_ONLY_CONSONANT_KEYS = Object.keys(spec.consonants.explicit).sort(
  (a, b) => b.length - a.length,
);
const PRE_ONSET_KEYS = Object.keys(spec.medials.preConsonantOnsets).sort(
  (a, b) => b.length - a.length,
);
const POST_MEDIAL_KEYS = Object.keys(spec.medials.postConsonant).sort(
  (a, b) => b.length - a.length,
);

interface FuzzyRhymeEntry {
  key: string;
  unicodes: string[];
  independent?: string[];
}

const FUZZY_RHYME_ENTRIES: FuzzyRhymeEntry[] = [];

for (const [rhymeKey, def] of Object.entries(spec.rhymes.openAndNasal)) {
  const allKeys = [rhymeKey, ...(def.fuzzyAliases ?? [])];
  for (const k of allKeys) {
    if (def.creaky.length > 0) {
      for (const mod of spec.meta.toneModifiers.creakyFuzzy) {
        FUZZY_RHYME_ENTRIES.push({ key: `${k}${mod}`, unicodes: def.creaky, independent: def.independent?.creaky });
      }
    }
    if (def.low.length > 0) {
      FUZZY_RHYME_ENTRIES.push({ key: k, unicodes: def.low, independent: def.independent?.low });
    }
    if (def.high.length > 0) {
      for (const mod of spec.meta.toneModifiers.highFuzzy) {
        FUZZY_RHYME_ENTRIES.push({ key: `${k}${mod}`, unicodes: def.high, independent: def.independent?.high });
      }
    }
  }
  for (const ha of def.fuzzyHighAlias ?? []) {
    if (def.high.length > 0) {
      FUZZY_RHYME_ENTRIES.push({ key: ha, unicodes: def.high, independent: def.independent?.high });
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

function expandEscapeSequence(input: string): string[] | null {
  const virama = spec.meta.escapeKeys.virama;
  if (input.includes(virama)) {
    const parts = input.split(virama);
    if (parts.length !== 2) return null;
    const left = parts[0] === "ng" ? KINZI_UNICODE : `${expandConsonant(parts[0])[0] ?? ""}${VIRAMA}`;
    const rightCandidates = expandSyllable(parts[1]);
    return left && rightCandidates.length > 0 ? rightCandidates.map((r) => left + r) : null;
  }
  for (const asatKey of spec.meta.escapeKeys.asatFuzzy) {
    if (input.endsWith(asatKey)) {
      const stem = input.slice(0, -asatKey.length);
      return expandConsonant(stem).map((c) => c + ASAT);
    }
  }
  return null;
}

function expandPreOnset(preKey: string, rest: string): string[] {
  const onsets = spec.medials.preConsonantOnsets[preKey];
  if (rest.length === 0) return unique(onsets);

  const rhymes = matchRhymeCandidates(rest);
  const out: string[] = [];
  for (const onset of onsets) {
    for (const r of rhymes) {
      out.push(onset + applyTallAa(onset[0], onset.length > 1, r));
    }
  }
  return unique(out);
}

function expandVowelInitial(input: string): string[] {
  const out: string[] = [];
  for (const entry of FUZZY_RHYME_ENTRIES) {
    if (entry.key !== input) continue;
    for (const u of entry.unicodes) out.push(VOWEL_CARRIER + u);
    if (entry.independent) out.push(...entry.independent);
  }
  return unique(out);
}

function expandSyllable(input: string): string[] {
  if (!input) return [];
  if (spec.rhymes.specialWords[input]) return spec.rhymes.specialWords[input];
  // Fuzzy special words add to the normal candidates (`ywe` is both ယွေ and ၍).
  return unique([...expandBase(input), ...(spec.rhymes.fuzzySpecialWords[input] ?? [])]);
}

function expandBase(input: string): string[] {

  const escaped = expandEscapeSequence(input);
  if (escaped) return escaped;

  if (input === "a." || input === "A") return [VOWEL_CARRIER];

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
    return expandAfterConsonants(spec.consonants.fuzzy[consKey], input.slice(consKey.length));
  }
  return expandVowelInitial(input);
}

function expandConsonant(key: string): string[] {
  return spec.consonants.fuzzy[key] ?? (spec.consonants.explicit[key] ? [spec.consonants.explicit[key]] : []);
}

function expandAfterConsonants(bases: string[], rest: string): string[] {
  if (rest.length === 0) return bases;

  const medialKey = matchPrefix(rest, 0, POST_MEDIAL_KEYS);
  if (medialKey) {
    return expandWithMedials(bases, spec.medials.postConsonant[medialKey], rest.slice(medialKey.length));
  }

  const out: string[] = [];
  for (const r of matchRhymeCandidates(rest)) {
    for (const b of bases) out.push(b + applyTallAa(b, false, r));
  }
  return unique(out);
}

function expandWithMedials(bases: string[], medials: string[], afterMedial: string): string[] {
  const out: string[] = [];
  if (afterMedial.length === 0) {
    for (const b of bases) {
      for (const m of medials) out.push(b + m);
    }
    return unique(out);
  }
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

/**
 * Generate ranked Unicode + canonical MLR suggestions for a fuzzy Romanized input.
 */
export function suggest(fuzzyInput: string): Suggestion[] {
  const trimmed = fuzzyInput.trim();
  if (!trimmed) return [];

  const out: Suggestion[] = [];
  for (const unicode of expandSyllable(trimmed)) {
    try {
      out.push({ mlr: encode(unicode), unicode });
    } catch (error) {
      if (!(error instanceof MlrError)) throw error;
      out.push({ mlr: null, unicode });
    }
  }
  return out;
}
