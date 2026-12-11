// The review request (docs/english-myanmar-dictionary.md §4): the fields, the rules the service will
// also check, and the body the proof of work is computed over. Pure, so it is unit tested.
import { isUuidV4, VERDICTS, type Verdict } from './store.ts';

export const MAX_SHOWN_CHARS = 200;
export const MAX_TEXT_CHARS = 300;
export const MAX_BODY_BYTES = 8 * 1024;

export interface ReviewDraft {
  /** A random UUID for this review; a retry sends the same one. */
  id: string;
  contributor: string;
  /** The release tag the reader saw. */
  dict: string;
  sense: string;
  headword: string;
  /** The Burmese translation the reader saw ('' when the sense has none). */
  shown: string;
  verdict: Verdict;
  /** Only for `fix`. */
  text?: string;
}

/** What is wrong with a draft, as the fixed words the page turns into messages. */
export type DraftProblem =
  | 'contributor'
  | 'verdict'
  | 'too-long'
  | 'text-required'
  | 'text-not-allowed'
  | 'text-not-myanmar'
  | 'text-too-long'
  | 'text-same';

// Myanmar Unicode (U+1000–U+109F), spaces and the usual punctuation, with at least one letter or vowel.
const MYANMAR_TEXT = /^[က-႟\s.,;:!?'"()\-–—…/]+$/u;
const HAS_LETTER = /[က-ဪဿၐ-ၕ]/u;

/** The problem with the suggested text for a verdict, or null. `shown` is what the reader saw. */
export function textProblem(
  verdict: Verdict,
  text: string | undefined,
  shown: string,
): DraftProblem | null {
  if (verdict !== 'fix') return text === undefined ? null : 'text-not-allowed';
  const value = (text ?? '').trim();
  if (value === '') return 'text-required';
  if (value.length > MAX_TEXT_CHARS) return 'text-too-long';
  if (!MYANMAR_TEXT.test(value) || !HAS_LETTER.test(value))
    return 'text-not-myanmar';
  if (value.normalize('NFC') === shown.trim().normalize('NFC'))
    return 'text-same';
  return null;
}

export function draftProblem(draft: ReviewDraft): DraftProblem | null {
  if (!isUuidV4(draft.contributor)) return 'contributor';
  if (!(VERDICTS as readonly string[]).includes(draft.verdict))
    return 'verdict';
  if (
    draft.headword.length > MAX_SHOWN_CHARS ||
    draft.shown.length > MAX_SHOWN_CHARS
  )
    return 'too-long';
  return textProblem(draft.verdict, draft.text, draft.shown);
}

export class ReviewInvalid extends Error {
  readonly problem: DraftProblem;
  // No parameter property: the reviews Lambda's tests load this file with Node's type stripping.
  constructor(problem: DraftProblem) {
    super(`review not valid: ${problem}`);
    this.problem = problem;
  }
}

/** The fields in the order the proof of work hashes them. `text` is left out unless the verdict is `fix`. */
export interface ReviewFields {
  id: string;
  contributor: string;
  dict: string;
  sense: string;
  headword: string;
  shown: string;
  verdict: Verdict;
  text?: string;
}

export function buildReview(draft: ReviewDraft): ReviewFields {
  const problem = draftProblem(draft);
  if (problem) throw new ReviewInvalid(problem);
  const fields: ReviewFields = {
    id: draft.id,
    contributor: draft.contributor,
    dict: draft.dict,
    sense: draft.sense,
    headword: draft.headword,
    shown: draft.shown,
    verdict: draft.verdict,
  };
  if (draft.verdict === 'fix') fields.text = (draft.text ?? '').trim();
  return fields;
}

/**
 * The text the body hash is computed over: the fields in the fixed order above, as JSON, without
 * `pow`. The service rebuilds the same text from the fields it read, so the order is part of the contract.
 */
export const canonicalBody = (fields: ReviewFields): string =>
  JSON.stringify(fields);

/** The request body: the fields and the proof of work. */
export const requestBody = (
  fields: ReviewFields,
  pow: { token: string; nonce: number },
): string => JSON.stringify({ ...fields, pow });

export const bodySize = (body: string): number =>
  new TextEncoder().encode(body).length;
