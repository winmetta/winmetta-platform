/** What kind of problem an issue is. */
export type ValidationCode = 
/** A Myanmar-block character MLR does not cover (Shan, Mon, Karen and other extensions). */
"unsupported"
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
export declare function validate(text: string): ValidationIssue[];
