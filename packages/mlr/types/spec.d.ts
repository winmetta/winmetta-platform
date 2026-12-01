export type Tone = "creaky" | "low" | "high";
export interface OpenNasalRhyme {
    /**
     * Explicit spellings, when they are not the rhyme key plus a tone mark (`a`, `i`, `u` double
     * the vowel letter for the plain and high tones: `kaa`, `kii:`).
     */
    keys?: Record<Tone, string>;
    /** IME-only spellings of the keys above (`ka.`, `kar`, `ka:`). */
    fuzzyKeys?: Record<Tone, string[]>;
    /** IME-only roots; each takes the tone marks like the rhyme key does (`kay` for `ke`). */
    fuzzyAliases?: string[];
    explicitOnly?: boolean;
    creaky: string[];
    low: string[];
    high: string[];
}
export interface StoppedRhyme {
    /** IME-only spellings; explicit MLR has one spelling per character. */
    fuzzyAliases?: string[];
    explicitOnly?: boolean;
    finals: string[];
}
export interface MlrSpec {
    meta: {
        name: string;
        fullName: string;
        version: string;
        vowelCarrier: string;
        syllableSeparator: string;
        /** Explicit tone marks (codec) and the extra spellings the IME accepts. */
        toneModifiers: {
            creaky: string[];
            high: string[];
            creakyFuzzy: string[];
            highFuzzy: string[];
        };
        escapeKeys: {
            asat: string[];
            asatFuzzy: string[];
            virama: string;
            viramaFuzzy: string[];
            kinzi: string;
            kinziFuzzy: string[];
            anusvara: string;
            literalOpen: string;
            literalClose: string;
        };
    };
    symbols: Record<string, string>;
    consonants: {
        explicit: Record<string, string>;
        fuzzy: Record<string, string[]>;
    };
    medials: {
        postConsonant: Record<string, string[]>;
        preConsonantOnsets: Record<string, string[]>;
    };
    rhymes: {
        openAndNasal: Record<string, OpenNasalRhyme>;
        stopped: Record<string, StoppedRhyme>;
        specialWords: Record<string, string[]>;
        /** IME-only spellings for special words; merged with the normal suggestions. */
        fuzzySpecialWords: Record<string, string[]>;
    };
    roundTrip: {
        separator: string;
        insertSeparatorWhen: Array<{
            rule: string;
            description: string;
            examples: Array<{
                unicode: string;
                explicit: string;
                withoutSeparator: string;
            }>;
        }>;
        stripSeparatorOnDecode: boolean;
    };
    normalization: {
        tallAaConsonants: string[];
        tallAaBlockedByMedials: string[];
        tallAaMap: Record<string, string>;
        canonicalCodepointOrder: string[];
    };
}
export declare const spec: MlrSpec;
/** Error for input MLR cannot represent or parse; `index` is a UTF-16 offset. */
export declare class MlrError extends Error {
    readonly index: number;
    constructor(message: string, index: number);
}
export declare const ASAT = "\u103A";
export declare const VIRAMA = "\u1039";
export declare const ANUSVARA = "\u1036";
export declare const DOT_BELOW = "\u1037";
export declare const VISARGA = "\u1038";
export declare const VOWEL_E = "\u1031";
export declare const VOWEL_AA = "\u102C";
export declare const VOWEL_TALL_AA = "\u102B";
export declare const VOWEL_CARRIER: string;
export declare const KINZI_UNICODE = "\u1004\u103A\u1039";
export declare const TALL_AA_CONSONANTS: Set<string>;
export declare const MEDIAL_CHARS: Set<string>;
/**
 * Apply tall-aa (`ါ` / `ေါ`) normalization when the base consonant is round
 * and no medial interferes.
 */
export declare function applyTallAa(baseConsonant: string, hasMedial: boolean, rhymeUnicode: string): string;
/**
 * Normalize tall `ါ` / `ေါ` back to standard `ာ` / `ော` for reverse lookup.
 */
export declare function normalizeTallAaToShort(rhymeUnicode: string): string;
/** Myanmar block characters (Burmese, Pāḷi and the Shan/Mon/Karen extensions). */
export declare const isMyanmarBlock: (ch: string) => boolean;
export declare const SYMBOL_DECODE: Map<string, string>;
export declare const SYMBOL_ENCODE: Map<string, string>;
/** The explicit tone marks and escape keys, which are never part of a consonant or vowel key. */
export declare const TONE_MARKS: Set<string>;
/**
 * The explicit key of a rhyme in a tone. Most rhymes add the tone mark to the rhyme key; a rhyme
 * with `keys` spells the tones out.
 */
export declare function rhymeKeyFor(rhymeKey: string, def: OpenNasalRhyme, tone: Tone): string;
/** True if `run` (non-Myanmar text) could be misread as MLR when decoded. */
export declare const needsLiteralEscape: (run: string) => boolean;
