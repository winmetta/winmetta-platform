export interface Suggestion {
    /** Canonical MLR, or `null` when the candidate has no lossless MLR form (a rare medial combination). */
    mlr: string | null;
    unicode: string;
}
/**
 * Generate ranked Unicode + canonical MLR suggestions for a fuzzy Romanized input.
 * One syllable is expanded with every reading the fuzzy keys allow (`kat` is ကတ် and ကပ်); a
 * longer input that is not one syllable is read as explicit MLR with the IME-only spellings.
 */
export declare function suggest(fuzzyInput: string): Suggestion[];
