import {
  ANUSVARA,
  ASAT,
  DOT_BELOW,
  MEDIAL_CHARS,
  TALL_AA_CONSONANTS,
  VIRAMA,
  VISARGA,
  VOWEL_AA,
  VOWEL_E,
  VOWEL_TALL_AA,
  isMyanmarBlock,
} from "./spec.js";

/** What kind of problem an issue is. */
export type ValidationCode =
  /** A Myanmar-block character MLR does not cover (Shan, Mon, Karen and other extensions). */
  | "unsupported"
  /** A mark with nothing valid to attach to, repeated, or out of canonical order. */
  | "unexpected"
  /** Vowel signs that never occur together. */
  | "vowel-combination"
  /** The tall `ါ` where `ာ` is needed, or the other way round. */
  | "tall-aa";

export interface ValidationIssue {
  /** UTF-16 offset of the first character of the problem. */
  index: number;
  /** Length in UTF-16 code units; the problem is `text.slice(index, index + length)`. */
  length: number;
  code: ValidationCode;
  message: string;
}

const MEDIAL_Y = new Set(["ျ", "ြ"]); // ျ ြ
const MEDIAL_W = "ွ"; // ွ
const MEDIAL_H = "ှ"; // ှ
const SS = "ဿ"; // ဿ: a letter on its own that takes no vowel
const AFORESAID = "၎င်း"; // ၎င်း
const INDEPENDENT_VOWELS = new Set([..."ဣဤဥဦဧဩဪ"]);
const SINGLE_WORDS = new Set([..."၌၍၏"]);

const code = (ch: string): number => ch.codePointAt(0)!;
/** A consonant letter, အ included (U+1000–U+1021). */
const isConsonant = (ch: string | undefined): boolean =>
  ch !== undefined && code(ch) >= 0x1000 && code(ch) <= 0x1021;
const isDigitOrPunct = (ch: string): boolean => code(ch) >= 0x1040 && code(ch) <= 0x104b;
const isSupported = (ch: string): boolean => {
  const cp = code(ch);
  // Not Shan, Mon or Karen: ဢ ဨ ဳ ဴ ဵ and everything from U+1050.
  return cp <= 0x104f && cp !== 0x1022 && cp !== 0x1028 && !(cp >= 0x1033 && cp <= 0x1035);
};

/**
 * The vowel signs in canonical order, one rank each: ေ, ိ ီ, ု ူ, ဲ, ံ, ာ ါ. A sign is read only
 * when its rank is higher than the one before, so a repeat or a sign out of order is left over.
 */
const VOWEL_RANK = new Map<string, number>([
  [VOWEL_E, 1],
  ["ိ", 2],
  ["ီ", 2],
  ["ု", 3],
  ["ူ", 3],
  ["ဲ", 4],
  [ANUSVARA, 5],
  [VOWEL_AA, 6],
  [VOWEL_TALL_AA, 6],
]);

/** Vowel sign sequences that occur in Burmese and Pāḷi, with ါ written as ာ. */
const VOWEL_SEQUENCES = new Set(["", "ေ", "ော", "ိ", "ီ", "ု", "ူ", "ို", "ဲ", "ံ", "ိံ", "ုံ", "ာ"]);

const describe = (ch: string): string => {
  const cp = code(ch);
  let kind = "character";
  if (ch === ASAT) kind = "asat";
  else if (ch === VIRAMA) kind = "stack mark";
  else if (ch === DOT_BELOW || ch === VISARGA) kind = "tone mark";
  else if (cp >= 0x103b && cp <= 0x103e) kind = "medial";
  else if (cp >= 0x102b && cp <= 0x1036) kind = "vowel sign";
  const hex = cp.toString(16).toUpperCase().padStart(4, "0");
  return `${kind} ${ch} (U+${hex})`;
};

/** Collects issues and merges neighbouring `unexpected` characters into one. */
class Issues {
  readonly list: ValidationIssue[] = [];

  add(index: number, length: number, kind: ValidationCode, message: string): void {
    const last = this.list.at(-1);
    if (kind === "unexpected" && last?.code === "unexpected" && last.index + last.length === index) {
      last.length += length;
      return;
    }
    this.list.push({ index, length, code: kind, message });
  }
}

/**
 * Scans Myanmar text one token at a time: a syllable, an independent vowel, a digit and so on.
 * A syllable is `[kinzi] C [stack C]… [medials] [vowel signs] [tone] [final]… [tone]`, read left
 * to right with no backtracking, in canonical storage order (spec §11).
 */
class Scanner {
  private pos = 0;

  constructor(
    private readonly text: string,
    private readonly issues: Issues,
  ) {}

  run(): void {
    while (this.pos < this.text.length) {
      const ch = this.text[this.pos];
      if (!isMyanmarBlock(ch)) this.pos += 1;
      else if (!isSupported(ch)) this.skip("unsupported", `${describe(ch)} is outside Burmese and Pāḷi`);
      else this.token(ch);
    }
  }

  private peek(offset = 0): string | undefined {
    return this.text[this.pos + offset];
  }

  private skip(kind: ValidationCode, message: string): void {
    this.issues.add(this.pos, 1, kind, message);
    this.pos += 1;
  }

  private token(ch: string): void {
    if (isDigitOrPunct(ch) || SINGLE_WORDS.has(ch) || ch === SS) {
      this.pos += 1;
    } else if (this.text.startsWith(AFORESAID, this.pos)) {
      this.pos += AFORESAID.length;
    } else if (INDEPENDENT_VOWELS.has(ch)) {
      this.pos += 1;
      this.tone();
    } else if (isConsonant(ch) || this.startsKinzi()) {
      this.syllable();
    } else {
      this.skip("unexpected", `${describe(ch)} has no consonant or vowel to follow`);
    }
  }

  /** `င်္` before a consonant: the kinzi sits on the previous syllable's final. */
  private startsKinzi(): boolean {
    return this.text.startsWith(`င${ASAT}${VIRAMA}`, this.pos) && isConsonant(this.peek(3));
  }

  private syllable(): void {
    if (this.startsKinzi()) this.pos += 3;
    let base = this.text[this.pos];
    let stacked = false;
    this.pos += 1;
    while (this.peek() === VIRAMA && isConsonant(this.peek(1))) {
      stacked = true;
      base = this.text[this.pos + 1];
      this.pos += 2;
    }
    const hasMedial = this.medials();
    this.vowel(base, hasMedial, stacked);
    this.coda();
  }

  private medials(): boolean {
    const start = this.pos;
    if (MEDIAL_Y.has(this.peek() ?? "")) this.pos += 1;
    if (this.peek() === MEDIAL_W) this.pos += 1;
    if (this.peek() === MEDIAL_H) this.pos += 1;
    const read = this.text.slice(start, this.pos);
    return [...read].some((m) => MEDIAL_CHARS.has(m));
  }

  private vowel(base: string, hasMedial: boolean, stacked: boolean): void {
    const start = this.pos;
    let rank = 0;
    let signs = "";
    for (;;) {
      const next = VOWEL_RANK.get(this.peek() ?? "");
      if (next === undefined || next <= rank) break;
      rank = next;
      signs += this.peek();
      this.pos += 1;
    }
    if (!stacked) this.checkAa(base, hasMedial);
    const plain = signs.replace(VOWEL_TALL_AA, VOWEL_AA);
    if (!VOWEL_SEQUENCES.has(plain)) {
      this.issues.add(start, signs.length, "vowel-combination", `The vowel signs ${signs} do not occur together`);
    }
    // ော် and ေါ်: the asat sits on the vowel, with no final consonant.
    if (plain === "ော" && this.peek() === ASAT) this.pos += 1;
  }

  /**
   * ါ after a round consonant with no medial, ာ everywhere else (spec §3). Not checked after a
   * stack: the standard spelling depends on the word (`သဒ္ဒါ` is tall, `အဓိပ္ပာယ်` short).
   */
  private checkAa(base: string, hasMedial: boolean): void {
    const aa = this.text[this.pos - 1];
    if (aa !== VOWEL_AA && aa !== VOWEL_TALL_AA) return;
    const wantTall = TALL_AA_CONSONANTS.has(base) && !hasMedial;
    if (wantTall && aa === VOWEL_AA) {
      this.issues.add(this.pos - 1, 1, "tall-aa", `After ${base} write the tall ${VOWEL_TALL_AA}, not ${VOWEL_AA}`);
    } else if (!wantTall && aa === VOWEL_TALL_AA) {
      const why = hasMedial ? "a medial" : `${base}`;
      this.issues.add(this.pos - 1, 1, "tall-aa", `After ${why} write ${VOWEL_AA}, not the tall ${VOWEL_TALL_AA}`);
    }
  }

  /**
   * Final consonants and the tone. A final is a consonant with its asat, a dot below before the
   * asat and a visarga after it (`ကန့်`, `ကန်း`). Loanwords put a second final after the first
   * (`အက်ပ်`) or after a tone (`ဘေ့စ်`), and `ကျွန်ုပ်` has ု between two finals.
   */
  private coda(): void {
    let last = this.finals();
    if (last === undefined) {
      this.tone();
      last = this.finals();
    }
    if (last === "န" && this.peek() === "ု" && this.isFinalAt(1)) {
      this.pos += 1;
      this.finals();
    }
  }

  /** Reads every final that follows; returns the consonant of the last one. */
  private finals(): string | undefined {
    let last: string | undefined;
    for (let length = this.finalLength(0); length > 0; length = this.finalLength(0)) {
      last = this.peek();
      this.pos += length;
      if (this.peek() === VISARGA) this.pos += 1;
    }
    return last;
  }

  private isFinalAt(offset: number): boolean {
    return this.finalLength(offset) > 0;
  }

  /**
   * The length of a final at `offset`, or 0: a consonant, a medial in loanwords (`ချ်`), a dot
   * below and the asat. Not a final when a stack mark follows: `င်္` before a consonant is a kinzi.
   */
  private finalLength(offset: number): number {
    if (!isConsonant(this.peek(offset))) return 0;
    let n = offset + 1;
    while (MEDIAL_CHARS.has(this.peek(n) ?? "")) n += 1;
    if (this.peek(n) === DOT_BELOW) n += 1;
    if (this.peek(n) !== ASAT || this.peek(n + 1) === VIRAMA) return 0;
    return n + 1 - offset;
  }

  private tone(): void {
    if (this.peek() === DOT_BELOW || this.peek() === VISARGA) this.pos += 1;
  }
}

/**
 * Check Burmese and Pāḷi text for syllable-structure errors and return every problem found, or
 * an empty array when the text is well formed. Only the Myanmar block is read; Latin letters,
 * spaces and other text are ignored.
 *
 * This is a structure check, not a spell check: `မန်မာ` is well formed, so it passes even
 * though it is a misspelling of `မြန်မာ`. It reports a mark with nothing to attach to (an asat
 * or a second vowel sign on its own), signs out of canonical order, vowel signs that never
 * occur together, a wrong tall or short aa, and characters MLR does not cover.
 */
export function validate(text: string): ValidationIssue[] {
  const issues = new Issues();
  new Scanner(text, issues).run();
  return issues.list;
}
