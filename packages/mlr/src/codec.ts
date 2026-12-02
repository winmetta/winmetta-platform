import {
  ASAT,
  DOT_BELOW,
  KINZI_UNICODE,
  MEDIAL_CHARS,
  MlrError,
  SYMBOL_DECODE,
  SYMBOL_ENCODE,
  TONE_MARKS,
  VIRAMA,
  VISARGA,
  VOWEL_CARRIER,
  applyTallAa,
  isMyanmarBlock,
  needsLiteralEscape,
  normalizeTallAaToShort,
  rhymeKeyFor,
  spec,
  type Tone,
} from "./spec.js";

export interface EncodeOptions {
  /**
   * Default `true`: throw an `MlrError` for Myanmar-block characters MLR cannot
   * represent (Shan, Mon, Karen and other extensions, or stray combining marks).
   * `false` passes them through unchanged; the result is then not pure ASCII and
   * is not guaranteed to round-trip.
   */
  strict?: boolean;
}

interface RhymeDecodeEntry {
  key: string;
  unicode: string;
  /**
   * The consonant letters a key ends with (`n` in `an`, `w` in `aw`, `ng` in `aung`), or `null`
   * for a key that ends in a vowel letter or a tone mark. Those letters start the next syllable
   * when a vowel letter follows (spec §1 reading rule).
   */
  tail: string | null;
}

interface RhymeEncodeEntry {
  unicode: string;
  key: string;
}

interface DecodeStep {
  unicode: string;
  nextPos: number;
  /** The syllable's vowel key ends in `a` (`ka`, `kaa`), so a vowel-initial syllable cannot follow it without `-`. */
  endsInA?: boolean;
}

interface EncodeToken {
  mlr: string;
  unicode: string;
  /**
   * A non-Myanmar run. Neither MLR before it nor after it can merge with it, so it
   * never needs a separator and starts a new segment for the separator check.
   */
  boundary?: boolean;
}

const { asat: ASAT_KEYS, virama: VIRAMA_KEY, kinzi: KINZI_KEY } = spec.meta.escapeKeys;
const CREAKY_MARKS = spec.meta.toneModifiers.creaky;
const HIGH_MARKS = spec.meta.toneModifiers.high;

// Canonical explicit consonant key per Unicode consonant (first key in spec wins)
const CONSONANT_TO_EXPLICIT = new Map<string, string>();
for (const [key, ch] of Object.entries(spec.consonants.explicit)) {
  if (!CONSONANT_TO_EXPLICIT.has(ch)) {
    CONSONANT_TO_EXPLICIT.set(ch, key);
  }
}

const byLengthDesc = (a: string, b: string): number => b.length - a.length;

const EXPLICIT_CONSONANT_KEYS = Object.keys(spec.consonants.explicit).sort(byLengthDesc);

const PRE_ONSET_TO_UNICODE = new Map<string, string>();
const UNICODE_TO_PRE_ONSET = new Map<string, string>();
for (const [key, list] of Object.entries(spec.medials.preConsonantOnsets)) {
  if (list.length > 0) {
    PRE_ONSET_TO_UNICODE.set(key, list[0]);
    if (!UNICODE_TO_PRE_ONSET.has(list[0])) {
      UNICODE_TO_PRE_ONSET.set(list[0], key);
    }
  }
}
const PRE_ONSET_KEYS = Array.from(PRE_ONSET_TO_UNICODE.keys()).sort(byLengthDesc);

// Every key a syllable can start with: the longest match is the unit (`kha` is ခ, not က + ဟ).
const ONSET_KEYS = [...PRE_ONSET_KEYS, ...EXPLICIT_CONSONANT_KEYS].sort(byLengthDesc);

const POST_MEDIAL_TO_UNICODE = new Map<string, string>();
const UNICODE_TO_POST_MEDIAL = new Map<string, string>();
for (const [key, list] of Object.entries(spec.medials.postConsonant)) {
  if (list.length > 0) {
    POST_MEDIAL_TO_UNICODE.set(key, list[0]);
    if (!UNICODE_TO_POST_MEDIAL.has(list[0])) {
      UNICODE_TO_POST_MEDIAL.set(list[0], key);
    }
  }
}
const POST_MEDIAL_KEYS = Array.from(POST_MEDIAL_TO_UNICODE.keys()).sort(byLengthDesc);

const RHYME_DECODE_ENTRIES: RhymeDecodeEntry[] = [];
const RHYME_ENCODE_MAP = new Map<string, string>();
/** The key of the short `a` (an empty rhyme): a consonant with no other vowel is written with it. */
let BARE_VOWEL_KEY = "a";

function tailOf(key: string): string | null {
  if (TONE_MARKS.has(key.at(-1) ?? "")) return null;
  return /(?:ng|ny|[nmtpkwy])$/.exec(key)?.[0] ?? null;
}

function registerDecodeRhyme(key: string, unicode: string): void {
  RHYME_DECODE_ENTRIES.push({ key, unicode, tail: tailOf(key) });
}

function registerEncodeRhyme(unicode: string | undefined, key: string, explicitOnly: boolean): void {
  if (!unicode) return;
  if (!RHYME_ENCODE_MAP.has(unicode) || explicitOnly) {
    RHYME_ENCODE_MAP.set(unicode, key);
  }
}

function registerOpenAndNasalRhymes(): void {
  for (const [rhymeKey, def] of Object.entries(spec.rhymes.openAndNasal)) {
    for (const tone of ["creaky", "low", "high"] as Tone[]) {
      const unicode = def[tone][0];
      if (unicode === undefined) continue;
      const key = rhymeKeyFor(rhymeKey, def, tone);
      registerDecodeRhyme(key, unicode);
      registerEncodeRhyme(unicode, key, Boolean(def.explicitOnly));
      if (unicode === "") BARE_VOWEL_KEY = key;
    }
  }
}

function registerStoppedRhymes(): void {
  for (const [rhymeKey, def] of Object.entries(spec.rhymes.stopped)) {
    if (def.finals.length > 0) registerDecodeRhyme(rhymeKey, def.finals[0]);
    registerEncodeRhyme(def.finals[0], rhymeKey, Boolean(def.explicitOnly));
  }
}

registerOpenAndNasalRhymes();
registerStoppedRhymes();

const SPECIAL_WORD_DECODE = new Map<string, string>();
const SPECIAL_WORD_ENCODE = new Map<string, string>();
for (const [k, list] of Object.entries(spec.rhymes.specialWords)) {
  if (list.length > 0) {
    SPECIAL_WORD_DECODE.set(k, list[0]);
    SPECIAL_WORD_ENCODE.set(list[0], k);
  }
}

// Special words may be several code points (`၎င်း`, `ဦး`); try the longest first.
const SPECIAL_WORD_ENCODE_LIST = Array.from(SPECIAL_WORD_ENCODE.entries())
  .map(([unicode, key]) => ({ unicode, key }))
  .sort((a, b) => b.unicode.length - a.unicode.length);

const SPECIAL_WORD_KEYS = Array.from(SPECIAL_WORD_DECODE.keys()).sort(byLengthDesc);
RHYME_DECODE_ENTRIES.sort((a, b) => b.key.length - a.key.length);

const RHYME_ENCODE_LIST: RhymeEncodeEntry[] = Array.from(RHYME_ENCODE_MAP.entries())
  .map(([unicode, key]) => ({ unicode, key }))
  .sort((a, b) => b.unicode.length - a.unicode.length);

function matchPrefix(str: string, pos: number, keys: string[]): string | null {
  for (const key of keys) {
    if (str.startsWith(key, pos)) return key;
  }
  return null;
}

const startsRhymeAt = (str: string, pos: number): boolean =>
  RHYME_DECODE_ENTRIES.some((entry) => str.startsWith(entry.key, pos));

const startsWithAny = (str: string, pos: number, keys: string[]): string | undefined =>
  keys.find((k) => str.startsWith(k, pos));

/**
 * Does a syllable (or a consonant with a stack or asat mark) start at `pos`? A final consonant
 * that is the first letter of the next unit is that unit's, not the previous syllable's final.
 */
function startsUnitAt(str: string, pos: number): boolean {
  const key = matchPrefix(str, pos, ONSET_KEYS);
  if (!key) return false;
  const after = pos + key.length;
  if (str.startsWith(VIRAMA_KEY, after) || startsWithAny(str, after, ASAT_KEYS)) return true;
  if (startsRhymeAt(str, after)) return true;
  if (PRE_ONSET_TO_UNICODE.has(key)) return false;
  const medial = matchPrefix(str, after, POST_MEDIAL_KEYS);
  return medial !== null && startsRhymeAt(str, after + medial.length);
}

/** The longest rhyme key at `pos`, skipping one whose final consonant starts the next unit. */
function matchRhymeAt(str: string, pos: number): RhymeDecodeEntry | null {
  for (const entry of RHYME_DECODE_ENTRIES) {
    if (!str.startsWith(entry.key, pos)) continue;
    if (entry.tail !== null && startsUnitAt(str, pos + entry.key.length - entry.tail.length)) {
      continue;
    }
    return entry;
  }
  return null;
}

function decodeConsonantOnsetAt(mlr: string, pos: number): DecodeStep | null {
  const preOnset = matchPrefix(mlr, pos, PRE_ONSET_KEYS);
  const expCons = matchPrefix(mlr, pos, EXPLICIT_CONSONANT_KEYS);

  if (preOnset && (!expCons || preOnset.length >= expCons.length)) {
    const onsetUnicode = PRE_ONSET_TO_UNICODE.get(preOnset)!;
    return finishSyllableDecode(mlr, pos, onsetUnicode, onsetUnicode[0], onsetUnicode.length > 1, pos + preOnset.length);
  }
  if (!expCons) return null;

  const base = spec.consonants.explicit[expCons];
  const nextPos = pos + expCons.length;

  // A consonant before a stack or asat key is a final: it needs no vowel letter.
  if (mlr.startsWith(VIRAMA_KEY, nextPos)) {
    return { unicode: base + VIRAMA, nextPos: nextPos + VIRAMA_KEY.length };
  }
  const asatKey = startsWithAny(mlr, nextPos, ASAT_KEYS);
  if (asatKey) {
    return decodeExplicitAsat(mlr, base, nextPos + asatKey.length);
  }

  let onsetUnicode = base;
  let hasMedial = false;
  let rhymePos = nextPos;
  const postMedial = matchPrefix(mlr, nextPos, POST_MEDIAL_KEYS);
  if (postMedial) {
    const directRhyme = matchRhymeAt(mlr, nextPos);
    if (!(postMedial === "w" && directRhyme?.key.startsWith("w"))) {
      onsetUnicode += POST_MEDIAL_TO_UNICODE.get(postMedial)!;
      hasMedial = true;
      rhymePos += postMedial.length;
    }
  }

  return finishSyllableDecode(mlr, pos, onsetUnicode, base, hasMedial, rhymePos);
}

function decodeExplicitAsat(mlr: string, base: string, pos: number): DecodeStep {
  if (CREAKY_MARKS.includes(mlr[pos])) {
    // Canonical (NFC) order puts the dot below before the asat.
    return { unicode: base + DOT_BELOW + ASAT, nextPos: pos + 1 };
  }
  if (HIGH_MARKS.includes(mlr[pos])) {
    return { unicode: base + ASAT + VISARGA, nextPos: pos + 1 };
  }
  return { unicode: base + ASAT, nextPos: pos };
}

function finishSyllableDecode(
  mlr: string,
  start: number,
  onsetUnicode: string,
  baseConsonant: string,
  hasMedial: boolean,
  rhymePos: number,
): DecodeStep {
  const matchedRhyme = matchRhymeAt(mlr, rhymePos);
  if (!matchedRhyme) {
    throw new MlrError(`A consonant needs a vowel letter at index ${start}`, start);
  }
  const rhymeUnicode = applyTallAa(baseConsonant, hasMedial, matchedRhyme.unicode);
  return {
    unicode: onsetUnicode + rhymeUnicode,
    nextPos: rhymePos + matchedRhyme.key.length,
    endsInA: matchedRhyme.key.endsWith("a"),
  };
}

/** A syllable that starts with a vowel letter is အ plus that vowel. */
function decodeVowelInitialAt(mlr: string, pos: number, afterA: boolean): DecodeStep | null {
  const rhyme = matchRhymeAt(mlr, pos);
  if (!rhyme) return null;
  if (afterA) {
    throw new MlrError(`A vowel-initial syllable inside a word needs "-" at index ${pos}`, pos);
  }
  return {
    unicode: VOWEL_CARRIER + rhyme.unicode,
    nextPos: pos + rhyme.key.length,
    endsInA: rhyme.key.endsWith("a"),
  };
}

/**
 * Read a `{...}` literal run starting at `start` (the opening brace).
 * Inside it, `}}` is a literal `}` and a single `}` closes the run.
 */
function decodeLiteralAt(mlr: string, start: number): DecodeStep {
  const { literalOpen: open, literalClose: close } = spec.meta.escapeKeys;
  let text = "";
  let i = start + open.length;
  while (i < mlr.length) {
    if (mlr.startsWith(close + close, i)) {
      text += close;
      i += close.length * 2;
    } else if (mlr.startsWith(close, i)) {
      return { unicode: text, nextPos: i + close.length };
    } else {
      text += mlr[i];
      i += 1;
    }
  }
  throw new MlrError(`Unclosed "${open}" at index ${start}`, start);
}

/** A key that only means something after a consonant or a vowel: it cannot stand alone. */
function strayMarkAt(mlr: string, pos: number): string | null {
  const ch = mlr[pos];
  if (TONE_MARKS.has(ch)) return `tone mark "${ch}"`;
  if (ch === VIRAMA_KEY) return `stack key "${ch}"`;
  if (ASAT_KEYS.includes(ch)) return `asat key "${ch}"`;
  return null;
}

/**
 * Decode an explicit MLR ASCII string into canonical Myanmar Unicode.
 * Throws `MlrError` on an unclosed `{` or a stray `}`, on a consonant with no vowel letter that
 * is not a final, on a tone, asat or stack key with nothing to attach to, and on a
 * vowel-initial syllable that follows `a` or `aa` inside a word without `-`.
 */
export function decode(mlr: string): string {
  const sep = spec.meta.syllableSeparator;
  const { literalOpen, literalClose } = spec.meta.escapeKeys;
  let out = "";
  let i = 0;
  // The previous syllable's vowel key ended in `a` and nothing came between it and `i`.
  let afterA = false;

  while (i < mlr.length) {
    if (mlr.startsWith(literalOpen, i)) {
      const literal = decodeLiteralAt(mlr, i);
      out += literal.unicode;
      i = literal.nextPos;
      afterA = false;
      continue;
    }
    if (mlr.startsWith(literalClose, i)) {
      throw new MlrError(`Unmatched "${literalClose}" at index ${i}`, i);
    }
    const symbol = SYMBOL_DECODE.get(mlr[i]);
    if (symbol) {
      out += symbol;
      i += 1;
      afterA = false;
      continue;
    }
    if (mlr.startsWith(sep, i)) {
      i += sep.length;
      afterA = false;
      continue;
    }
    const specialKey = matchPrefix(mlr, i, SPECIAL_WORD_KEYS);
    if (specialKey) {
      out += SPECIAL_WORD_DECODE.get(specialKey)!;
      i += specialKey.length;
      afterA = false;
      continue;
    }
    if (mlr.startsWith(KINZI_KEY, i)) {
      out += KINZI_UNICODE;
      i += KINZI_KEY.length;
      afterA = false;
      continue;
    }
    const step: DecodeStep | null =
      decodeConsonantOnsetAt(mlr, i) ?? decodeVowelInitialAt(mlr, i, afterA);
    if (step) {
      out += step.unicode;
      i = step.nextPos;
      afterA = step.endsInA === true;
      continue;
    }
    const stray = strayMarkAt(mlr, i);
    if (stray) throw new MlrError(`Stray ${stray} at index ${i}`, i);
    out += mlr[i];
    i += 1;
    afterA = false;
  }

  return out;
}

function matchEncodeRhyme(text: string, pos: number, prefixFilter?: string): RhymeEncodeEntry | null {
  const normalized = normalizeTallAaToShort(text.slice(pos, pos + 6));
  for (const entry of RHYME_ENCODE_LIST) {
    if (prefixFilter && !entry.key.startsWith(prefixFilter)) continue;
    if (!normalized.startsWith(entry.unicode)) continue;
    if (entry.unicode.endsWith(ASAT) && text[pos + entry.unicode.length] === VIRAMA) continue;
    return entry;
  }
  return null;
}

function unsupportedOnset(
  onsetUnicode: string,
  pos: number,
  endPos: number,
  strict: boolean,
): { token: EncodeToken; nextPos: number } {
  if (strict) {
    throw new MlrError(`Unsupported medial combination "${onsetUnicode}" at index ${pos}`, pos);
  }
  return { token: { mlr: onsetUnicode, unicode: onsetUnicode }, nextPos: endPos };
}

type EncodeStep = { token: EncodeToken; nextPos: number };

/** Consonant + explicit asat (`kf`), with an optional creaky or high tone. */
function encodeAsatAt(text: string, pos: number, consKey: string): EncodeStep | null {
  const creakyAsat = text[pos + 1] === DOT_BELOW && text[pos + 2] === ASAT;
  if (text[pos + 1] !== ASAT && !creakyAsat) return null;
  const toneMlr = creakyAsat ? CREAKY_MARKS[0] : text[pos + 2] === VISARGA ? HIGH_MARKS[0] : "";
  const len = creakyAsat || toneMlr ? 3 : 2;
  return {
    token: { mlr: `${consKey}${ASAT_KEYS[0]}${toneMlr}`, unicode: text.slice(pos, pos + len) },
    nextPos: pos + len,
  };
}

function collectMedials(text: string, start: number): { medials: string; endPos: number } {
  let endPos = start;
  while (endPos < text.length && MEDIAL_CHARS.has(text[endPos])) endPos += 1;
  return { medials: text.slice(start, endPos), endPos };
}

/** `အ` has no key: it is what a vowel letter means when no consonant comes before it. */
function encodeCarrierAt(text: string, pos: number, strict: boolean): EncodeStep {
  const next = text[pos + 1];
  const rhyme = matchEncodeRhyme(text, pos + 1);
  if (!rhyme && (next === VIRAMA || next === ASAT || MEDIAL_CHARS.has(next))) {
    if (strict) {
      throw new MlrError(`Unsupported sequence after ${VOWEL_CARRIER} at index ${pos}`, pos);
    }
    return { token: { mlr: VOWEL_CARRIER, unicode: VOWEL_CARRIER }, nextPos: pos + 1 };
  }
  if (!rhyme) return { token: { mlr: BARE_VOWEL_KEY, unicode: VOWEL_CARRIER }, nextPos: pos + 1 };
  const nextPos = pos + 1 + rhyme.unicode.length;
  return { token: { mlr: rhyme.key, unicode: text.slice(pos, nextPos) }, nextPos };
}

function encodeConsonantAt(text: string, pos: number, strict: boolean): EncodeStep {
  const baseConsonant = text[pos];
  if (baseConsonant === VOWEL_CARRIER) return encodeCarrierAt(text, pos, strict);
  const consKey = CONSONANT_TO_EXPLICIT.get(baseConsonant)!;

  // A consonant before a stack or asat key is a final: it needs no vowel letter.
  if (text[pos + 1] === VIRAMA) {
    return {
      token: { mlr: `${consKey}${VIRAMA_KEY}`, unicode: baseConsonant + VIRAMA },
      nextPos: pos + 2,
    };
  }

  const asat = encodeAsatAt(text, pos, consKey);
  if (asat) return asat;

  const { medials, endPos } = collectMedials(text, pos + 1);

  // `ဟွ` has its own onset key (`hW`), so the `w` rhymes (`hwan` is `ဝှန်`) must not claim it.
  if (medials === "\u103D" && !UNICODE_TO_PRE_ONSET.has(baseConsonant + medials)) {
    const wRhyme = matchEncodeRhyme(text, pos + 1, "w");
    if (wRhyme) {
      const nextPos = pos + 1 + wRhyme.unicode.length;
      return { token: { mlr: consKey + wRhyme.key, unicode: text.slice(pos, nextPos) }, nextPos };
    }
  }

  const onsetUnicode = baseConsonant + medials;
  if (medials && !UNICODE_TO_PRE_ONSET.has(onsetUnicode) && !UNICODE_TO_POST_MEDIAL.has(medials)) {
    // No MLR key for this medial combination: never drop it silently.
    return unsupportedOnset(onsetUnicode, pos, endPos, strict);
  }
  const onsetMlr =
    UNICODE_TO_PRE_ONSET.get(onsetUnicode) ??
    consKey + (medials ? UNICODE_TO_POST_MEDIAL.get(medials) ?? "" : "");

  const matchedRhyme = matchEncodeRhyme(text, endPos);
  if (matchedRhyme) {
    const nextPos = endPos + matchedRhyme.unicode.length;
    return { token: { mlr: onsetMlr + matchedRhyme.key, unicode: text.slice(pos, nextPos) }, nextPos };
  }

  // No vowel sign: the short `a` (a creaky tone with no mark) is the vowel.
  return { token: { mlr: onsetMlr + BARE_VOWEL_KEY, unicode: onsetUnicode }, nextPos: endPos };
}

// MLR keys are a few characters long, so a token can only merge with the few tokens
// before it. This many preceding tokens are re-decoded when checking a new one.
const SEPARATOR_CHECK_WINDOW = 4;

/** `decode`, but an error counts as a different reading. */
function decodesTo(mlr: string, unicode: string): boolean {
  try {
    return decode(mlr) === unicode;
  } catch (error) {
    if (error instanceof MlrError) return false;
    throw error;
  }
}

/**
 * Join tokens, inserting the separator only where decoding would otherwise merge them.
 *
 * `decode` keeps no state across a separator or a non-Myanmar run, and keys are short,
 * so each token is checked against the last few tokens of the current segment only.
 * That keeps `encode` linear in the input length. Strict `encode` still verifies the
 * whole result at the end, so a wrong decision here can never return corrupt output.
 */
function joinTokensWithSeparator(tokens: EncodeToken[], sep: string): string {
  let result = "";
  let segment: EncodeToken[] = [];
  for (const token of tokens) {
    if (token.boundary) {
      result += token.mlr;
      segment = [];
      continue;
    }
    const recent = segment.slice(-SEPARATOR_CHECK_WINDOW);
    const expected = recent.map((t) => t.unicode).join("") + token.unicode;
    const candidate = recent.map((t) => t.mlr).join("") + token.mlr;
    if (recent.length > 0 && !decodesTo(candidate, expected)) {
      result += sep;
      segment = [];
    }
    result += token.mlr;
    segment.push(token);
  }
  return result;
}

/** Wrap a non-Myanmar run in `{...}`, doubling any `}` inside it. */
function escapeLiteral(run: string): string {
  const { literalOpen: open, literalClose: close } = spec.meta.escapeKeys;
  return open + run.split(close).join(close + close) + close;
}

/** NFC-normalize only the Myanmar-block runs; other text is left exactly as given. */
function normalizeMyanmarRuns(unicode: string): string {
  return unicode.replace(/[\u1000-\u109F]+/g, (run) => run.normalize("NFC"));
}

/**
 * Encode Myanmar Unicode text into lossless explicit MLR ASCII.
 * Only the Myanmar parts are NFC-normalized; other text is encoded as given.
 * Guarantees `decode(encode(unicode)) === unicode` for canonical Myanmar Unicode,
 * including mixed text: non-Myanmar runs that MLR could misread (letters, digits,
 * `- \\ + . : , | { }`) are wrapped in `{...}`; other runs pass through.
 * Strict by default: throws `MlrError` for characters MLR cannot represent.
 */
export function encode(unicode: string, options: EncodeOptions = {}): string {
  const strict = options.strict ?? true;
  const text = normalizeMyanmarRuns(unicode);
  const tokens: EncodeToken[] = [];
  let i = 0;

  while (i < text.length) {
    const step = isMyanmarBlock(text[i])
      ? encodeMyanmarTokenAt(text, i, strict)
      : encodeNonMyanmarRunAt(text, i);
    tokens.push(step.token);
    i = step.nextPos;
  }

  const result = joinTokensWithSeparator(tokens, spec.meta.syllableSeparator);
  if (strict) assertRoundTrips(text, result);
  return result;
}

/** A maximal run of non-Myanmar text: escaped in `{...}` only if MLR could misread it. */
function encodeNonMyanmarRunAt(text: string, pos: number): EncodeStep {
  let end = pos + 1;
  while (end < text.length && !isMyanmarBlock(text[end])) end += 1;
  const run = text.slice(pos, end);
  const token: EncodeToken = needsLiteralEscape(run)
    ? { mlr: escapeLiteral(run), unicode: run, boundary: true }
    : { mlr: run, unicode: run, boundary: true };
  return { token, nextPos: end };
}

/** One symbol, special word, kinzi or syllable starting at `pos`. */
function encodeMyanmarTokenAt(text: string, pos: number, strict: boolean): EncodeStep {
  const ch = text[pos];
  const symbol = SYMBOL_ENCODE.get(ch);
  if (symbol) return { token: { mlr: symbol, unicode: ch }, nextPos: pos + 1 };
  const special = SPECIAL_WORD_ENCODE_LIST.find((w) => text.startsWith(w.unicode, pos));
  if (special) {
    return { token: { mlr: special.key, unicode: special.unicode }, nextPos: pos + special.unicode.length };
  }

  if (text.startsWith(KINZI_UNICODE, pos)) {
    const token = { mlr: KINZI_KEY, unicode: KINZI_UNICODE };
    return { token, nextPos: pos + KINZI_UNICODE.length };
  }
  if (CONSONANT_TO_EXPLICIT.has(ch) || ch === VOWEL_CARRIER) return encodeConsonantAt(text, pos, strict);

  if (strict) {
    const hex = text.codePointAt(pos)!.toString(16).toUpperCase().padStart(4, "0");
    throw new MlrError(`Unsupported character U+${hex} at index ${pos}`, pos);
  }
  return { token: { mlr: ch, unicode: ch }, nextPos: pos + 1 };
}

/**
 * Last line of defence for the lossless guarantee: refuse to return MLR that
 * decodes to something else (non-canonical input such as a non-tall `ာ` after
 * `ဒ`, or onsets whose MLR key is shared with another letter such as `နျ`).
 */
function assertRoundTrips(text: string, mlr: string): void {
  const decoded = decodeOrNull(mlr);
  if (decoded === text) return;
  let index = 0;
  while (decoded !== null && index < text.length && text[index] === decoded[index]) index += 1;
  throw new MlrError(
    `Cannot encode losslessly near index ${index}: input is not canonical or has no unambiguous MLR form`,
    index,
  );
}

function decodeOrNull(mlr: string): string | null {
  try {
    return decode(mlr);
  } catch (error) {
    if (error instanceof MlrError) return null;
    throw error;
  }
}
