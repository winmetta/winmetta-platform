export interface Suggestion {
    /** Canonical MLR, or `null` when the candidate has no lossless MLR form (a rare medial combination). */
    mlr: string | null;
    unicode: string;
}
/**
 * Generate ranked Unicode + canonical MLR suggestions for a fuzzy Romanized input.
 */
export declare function suggest(fuzzyInput: string): Suggestion[];
