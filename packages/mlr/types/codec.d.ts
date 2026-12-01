export interface EncodeOptions {
    /**
     * Default `true`: throw an `MlrError` for Myanmar-block characters MLR cannot
     * represent (Shan, Mon, Karen and other extensions, or stray combining marks).
     * `false` passes them through unchanged; the result is then not pure ASCII and
     * is not guaranteed to round-trip.
     */
    strict?: boolean;
}
/**
 * Decode an explicit MLR ASCII string into canonical Myanmar Unicode.
 * Throws `MlrError` on an unclosed `{` or a stray `}`, on a consonant with no vowel letter that
 * is not a final, on a tone, asat or stack key with nothing to attach to, and on a
 * vowel-initial syllable that follows `a` or `aa` inside a word without `-`.
 */
export declare function decode(mlr: string): string;
/**
 * Encode Myanmar Unicode text into lossless explicit MLR ASCII.
 * Only the Myanmar parts are NFC-normalized; other text is encoded as given.
 * Guarantees `decode(encode(unicode)) === unicode` for canonical Myanmar Unicode,
 * including mixed text: non-Myanmar runs that MLR could misread (letters, digits,
 * `- \\ + . : , | { }`) are wrapped in `{...}`; other runs pass through.
 * Strict by default: throws `MlrError` for characters MLR cannot represent.
 */
export declare function encode(unicode: string, options?: EncodeOptions): string;
