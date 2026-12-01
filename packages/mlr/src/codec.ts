import {
  ASAT,
  DOT_BELOW,
  KINZI_UNICODE,
  MEDIAL_CHARS,
  MlrError,
  SYMBOL_DECODE,
  SYMBOL_ENCODE,
  VIRAMA,
  VISARGA,
  VOWEL_CARRIER,
  applyTallAa,
  isMyanmarBlock,
  needsLiteralEscape,
  normalizeTallAaToShort,
  spec,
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
  endsInConsonant: boolean;
}

interface RhymeEncodeEntry {
  unicode: string;
  key: string;
}

interface DecodeStep {
  unicode: string;
  nextPos: number;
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

// Canonical explicit consonant key per Unicode consonant (first key in spec wins)
const CONSONANT_TO_EXPLICIT = new Map<string, string>();
for (const [key, ch] of Object.entries(spec.consonants.explicit)) {
  if (!CONSONANT_TO_EXPLICIT.has(ch)) {
    CONSONANT_TO_EXPLICIT.set(ch, key);
  }
}

const EXPLICIT_CONSONANT_KEYS = Object.keys(spec.consonants.explicit).sort(
  (a, b) => b.length - a.length,
);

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
const PRE_ONSET_KEYS = Array.from(PRE_ONSET_TO_UNICODE.keys()).sort(
  (a, b) => b.length - a.length,
);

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
const POST_MEDIAL_KEYS = Array.from(POST_MEDIAL_TO_UNICODE.keys()).sort(
  (a, b) => b.length - a.length,
);

const RHYME_DECODE_ENTRIES: RhymeDecodeEntry[] = [];
const RHYME_ENCODE_MAP = new Map<string, string>();
const INDEPENDENT_DECODE_MAP = new Map<string, string>();
const INDEPENDENT_ENCODE_MAP = new Map<string, string>();

const isVowelOrMedialStart = (ch: string | undefined): boolean =>
  ch !== undefined && /[aeiouywAEIOU]/.test(ch);

function registerOpenAndNasalRhymes(): void {
  for (const [rhymeKey, def] of Object.entries(spec.rhymes.openAndNasal)) {
    for (const k of [rhymeKey]) {
      if (def.creaky.length > 0) {
        for (const mod of spec.meta.toneModifiers.creaky) {
          RHYME_DECODE_ENTRIES.push({ key: `${k}${mod}`, unicode: def.creaky[0], endsInConsonant: false });
        }
      }
      if (def.low.length > 0) {
        RHYME_DECODE_ENTRIES.push({
          key: k,
          unicode: def.low[0],
          endsInConsonant: /[mnlg]$|ny$/.test(k),
        });
      }
      if (def.high.length > 0) {
        for (const mod of spec.meta.toneModifiers.high) {
          RHYME_DECODE_ENTRIES.push({ key: `${k}${mod}`, unicode: def.high[0], endsInConsonant: false });
        }
      }
    }
    registerEncodeRhyme(def.creaky[0], `${rhymeKey}.`, Boolean(def.explicitOnly));
    registerEncodeRhyme(def.low[0], rhymeKey, Boolean(def.explicitOnly));
    registerEncodeRhyme(def.high[0], `${rhymeKey}:`, Boolean(def.explicitOnly));

    if (def.independent) {
      registerIndependentVowel(rhymeKey, def.independent);
    }
  }
}

function registerEncodeRhyme(unicode: string | undefined, key: string, explicitOnly: boolean): void {
  if (!unicode) return;
  if (!RHYME_ENCODE_MAP.has(unicode) || explicitOnly) {
    RHYME_ENCODE_MAP.set(unicode, key);
  }
}

function registerIndependentVowel(
  rhymeKey: string,
  indep: { creaky?: string[]; low?: string[]; high?: string[] },
): void {
  if (indep.creaky?.[0]) {
    INDEPENDENT_DECODE_MAP.set(`${rhymeKey}.`, indep.creaky[0]);
    INDEPENDENT_ENCODE_MAP.set(indep.creaky[0], `${rhymeKey}.`);
  }
  if (indep.low?.[0]) {
    INDEPENDENT_DECODE_MAP.set(rhymeKey, indep.low[0]);
    INDEPENDENT_ENCODE_MAP.set(indep.low[0], rhymeKey);
  }
  if (indep.high?.[0]) {
    for (const mod of spec.meta.toneModifiers.high) {
      INDEPENDENT_DECODE_MAP.set(`${rhymeKey}${mod}`, indep.high[0]);
    }
    INDEPENDENT_ENCODE_MAP.set(indep.high[0], `${rhymeKey}:`);
  }
}

function registerStoppedRhymes(): void {
  for (const [rhymeKey, def] of Object.entries(spec.rhymes.stopped)) {
    for (const k of [rhymeKey]) {
      if (def.finals.length > 0) {
        RHYME_DECODE_ENTRIES.push({ key: k, unicode: def.finals[0], endsInConsonant: true });
      }
    }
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

// Special words may be several code points (`၎င်း`); try the longest first.
const SPECIAL_WORD_ENCODE_LIST = Array.from(SPECIAL_WORD_ENCODE.entries())
  .map(([unicode, key]) => ({ unicode, key }))
  .sort((a, b) => b.unicode.length - a.unicode.length);

const SPECIAL_WORD_KEYS = Array.from(SPECIAL_WORD_DECODE.keys()).sort((a, b) => b.length - a.length);
const INDEPENDENT_DECODE_KEYS = Array.from(INDEPENDENT_DECODE_MAP.keys()).sort((a, b) => b.length - a.length);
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

function matchRhymeAt(str: string, pos: number): RhymeDecodeEntry | null {
  for (const entry of RHYME_DECODE_ENTRIES) {
    if (!str.startsWith(entry.key, pos)) continue;
    if (entry.endsInConsonant && isVowelOrMedialStart(str[pos + entry.key.length])) {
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
    return finishSyllableDecode(mlr, onsetUnicode, onsetUnicode[0], onsetUnicode.length > 1, pos + preOnset.length);
  }
  if (!expCons) return null;

  const base = spec.consonants.explicit[expCons];
  let nextPos = pos + expCons.length;

  if (mlr.startsWith(spec.meta.escapeKeys.virama, nextPos)) {
    return { unicode: base + VIRAMA, nextPos: nextPos + spec.meta.escapeKeys.virama.length };
  }

  const asatKey = spec.meta.escapeKeys.asat.find((k) => mlr.startsWith(k, nextPos));
  if (asatKey) {
    return decodeExplicitAsat(mlr, base, nextPos + asatKey.length);
  }

  let onsetUnicode = base;
  let hasMedial = false;
  const postMedial = matchPrefix(mlr, nextPos, POST_MEDIAL_KEYS);
  if (postMedial) {
    const directRhyme = matchRhymeAt(mlr, nextPos);
    if (!(postMedial === "w" && directRhyme?.key.startsWith("w"))) {
      onsetUnicode += POST_MEDIAL_TO_UNICODE.get(postMedial)!;
      hasMedial = true;
      nextPos += postMedial.length;
    }
  }

  return finishSyllableDecode(mlr, onsetUnicode, base, hasMedial, nextPos);
}

function decodeExplicitAsat(mlr: string, base: string, pos: number): DecodeStep {
  if (spec.meta.toneModifiers.creaky.includes(mlr[pos])) {
    // Canonical (NFC) order puts the dot below before the asat.
    return { unicode: base + DOT_BELOW + ASAT, nextPos: pos + 1 };
  }
  if (spec.meta.toneModifiers.high.includes(mlr[pos])) {
    return { unicode: base + ASAT + VISARGA, nextPos: pos + 1 };
  }
  return { unicode: base + ASAT, nextPos: pos };
}

function finishSyllableDecode(
  mlr: string,
  onsetUnicode: string,
  baseConsonant: string,
  hasMedial: boolean,
  rhymePos: number,
): DecodeStep {
  const matchedRhyme = matchRhymeAt(mlr, rhymePos);
  if (!matchedRhyme) {
    return { unicode: onsetUnicode, nextPos: rhymePos };
  }
  const rhymeUnicode = applyTallAa(baseConsonant, hasMedial, matchedRhyme.unicode);
  return { unicode: onsetUnicode + rhymeUnicode, nextPos: rhymePos + matchedRhyme.key.length };
}

function decodeVowelInitialAt(mlr: string, pos: number): DecodeStep | null {
  const indepKey = matchPrefix(mlr, pos, INDEPENDENT_DECODE_KEYS);
  if (indepKey) {
    return { unicode: INDEPENDENT_DECODE_MAP.get(indepKey)!, nextPos: pos + indepKey.length };
  }
  const bareRhyme = matchRhymeAt(mlr, pos);
  if (bareRhyme) {
    return { unicode: VOWEL_CARRIER + bareRhyme.unicode, nextPos: pos + bareRhyme.key.length };
  }
  return null;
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

/**
 * Decode an explicit MLR ASCII string into canonical Myanmar Unicode.
 * Throws `MlrError` on an unclosed `{` or a stray `}`.
 */
export function decode(mlr: string): string {
  const sep = spec.meta.syllableSeparator;
  const kinziKey = spec.meta.escapeKeys.kinzi;
  const { literalOpen, literalClose } = spec.meta.escapeKeys;
  let out = "";
  let i = 0;

  while (i < mlr.length) {
    if (mlr.startsWith(literalOpen, i)) {
      const literal = decodeLiteralAt(mlr, i);
      out += literal.unicode;
      i = literal.nextPos;
      continue;
    }
    if (mlr.startsWith(literalClose, i)) {
      throw new MlrError(`Unmatched "${literalClose}" at index ${i}`, i);
    }
    const symbol = SYMBOL_DECODE.get(mlr[i]);
    if (symbol) {
      out += symbol;
      i += 1;
      continue;
    }
    if (mlr.startsWith(sep, i)) {
      i += sep.length;
      continue;
    }
    const specialKey = matchPrefix(mlr, i, SPECIAL_WORD_KEYS);
    if (specialKey) {
      out += SPECIAL_WORD_DECODE.get(specialKey)!;
      i += specialKey.length;
      continue;
    }
    if (mlr.startsWith(kinziKey, i)) {
      out += KINZI_UNICODE;
      i += kinziKey.length;
      continue;
    }
    const step = decodeConsonantOnsetAt(mlr, i) ?? decodeVowelInitialAt(mlr, i);
    if (step) {
      out += step.unicode;
      i = step.nextPos;
      continue;
    }
    out += mlr[i];
    i += 1;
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

/** Consonant + explicit asat (`k\\`), with an optional creaky or high tone. */
function encodeAsatAt(text: string, pos: number, consKey: string): EncodeStep | null {
  const creakyAsat = text[pos + 1] === DOT_BELOW && text[pos + 2] === ASAT;
  if (text[pos + 1] !== ASAT && !creakyAsat) return null;
  const toneMlr = creakyAsat ? "." : text[pos + 2] === VISARGA ? ":" : "";
  const len = creakyAsat || toneMlr ? 3 : 2;
  return {
    token: { mlr: `${consKey}${spec.meta.escapeKeys.asat[0]}${toneMlr}`, unicode: text.slice(pos, pos + len) },
    nextPos: pos + len,
  };
}

function collectMedials(text: string, start: number): { medials: string; endPos: number } {
  let endPos = start;
  while (endPos < text.length && MEDIAL_CHARS.has(text[endPos])) endPos += 1;
  return { medials: text.slice(start, endPos), endPos };
}

function encodeConsonantAt(text: string, pos: number, strict: boolean): EncodeStep {
  const baseConsonant = text[pos];
  const consKey = baseConsonant === VOWEL_CARRIER ? "A" : CONSONANT_TO_EXPLICIT.get(baseConsonant)!;

  if (text[pos + 1] === VIRAMA) {
    return {
      token: { mlr: `${consKey}${spec.meta.escapeKeys.virama}`, unicode: baseConsonant + VIRAMA },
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

  const bareMlr = baseConsonant === VOWEL_CARRIER && medials === "" ? "a." : onsetMlr;
  return { token: { mlr: bareMlr, unicode: onsetUnicode }, nextPos: endPos };
}

// MLR keys are a few characters long, so a token can only merge with the few tokens
// before it. This many preceding tokens are re-decoded when checking a new one.
const SEPARATOR_CHECK_WINDOW = 4;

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
    if (recent.length > 0 && decode(candidate) !== expected) {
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

/** One symbol, special word, independent vowel, kinzi or syllable starting at `pos`. */
function encodeMyanmarTokenAt(text: string, pos: number, strict: boolean): EncodeStep {
  const ch = text[pos];
  const symbol = SYMBOL_ENCODE.get(ch);
  if (symbol) return { token: { mlr: symbol, unicode: ch }, nextPos: pos + 1 };
  const special = SPECIAL_WORD_ENCODE_LIST.find((w) => text.startsWith(w.unicode, pos));
  if (special) {
    return { token: { mlr: special.key, unicode: special.unicode }, nextPos: pos + special.unicode.length };
  }

  if (ch === "\u1026" && text[pos + 1] === "\u1038") {
    const u = text.slice(pos, pos + 2);
    return { token: { mlr: INDEPENDENT_ENCODE_MAP.get(u)!, unicode: u }, nextPos: pos + 2 };
  }
  const indepMlr = INDEPENDENT_ENCODE_MAP.get(ch);
  if (indepMlr) return { token: { mlr: indepMlr, unicode: ch }, nextPos: pos + 1 };

  if (text.startsWith(KINZI_UNICODE, pos)) {
    const token = { mlr: spec.meta.escapeKeys.kinzi, unicode: KINZI_UNICODE };
    return { token, nextPos: pos + KINZI_UNICODE.length };
  }
  if (CONSONANT_TO_EXPLICIT.has(ch)) return encodeConsonantAt(text, pos, strict);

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
  const decoded = decode(mlr);
  if (decoded === text) return;
  let index = 0;
  while (index < text.length && text[index] === decoded[index]) index += 1;
  throw new MlrError(
    `Cannot encode losslessly near index ${index}: input is not canonical or has no unambiguous MLR form`,
    index,
  );
}
