// Analytics events of the English–Myanmar Dictionary (docs/english-myanmar-dictionary.md §9,
// analytics.md §3). Every property is a fixed word or a bucket: never the typed text, a headword, a sense
// ID, a suggestion, the contributor code or an exact length. Pure builders; the island passes the result
// to `track`.
import type { MatchKind } from './match';
import type { ReverseMatchKind } from './reverse/match';
import type { ReviewErrorKind } from './reviews-client';
import type { Verdict } from './store';

export type DictionaryEvent = {
  name: string;
  data: Record<string, string | boolean>;
};

export type QueryLengthBucket = '1-5' | '6-15' | '16+';
export type ResultsBucket = '0' | '1' | '2-3' | '4+';

export function bucketQueryLength(chars: number): QueryLengthBucket {
  if (chars <= 5) return '1-5';
  if (chars <= 15) return '6-15';
  return '16+';
}

/** Senses shown by a lookup. */
export function bucketResults(senses: number): ResultsBucket {
  if (senses <= 0) return '0';
  if (senses === 1) return '1';
  if (senses <= 3) return '2-3';
  return '4+';
}

/** Which way a lookup or a review went (docs/english-myanmar-dictionary.md §13). */
export type Direction = 'en-my' | 'my-en';
export type ReverseMatchEvent = ReverseMatchKind;
export type InputMethodEvent = 'auto-correct' | 'unicode' | 'win-innwa';
export type RetryState = 'none' | 'offered' | 'used';

export const lookup = (
  match: MatchKind,
  queryChars: number,
  sensesShown: number,
): DictionaryEvent => ({
  name: 'dict_lookup',
  data: {
    dir: 'en-my',
    match,
    length: bucketQueryLength(queryChars),
    results: bucketResults(sensesShown),
  },
});

/** A Burmese → English lookup: the tier it matched at, the typing method (a fixed word) and the Zawgyi retry. */
export const reverseLookup = (
  match: ReverseMatchKind,
  queryChars: number,
  sensesShown: number,
  method: InputMethodEvent,
  retry: RetryState,
): DictionaryEvent => ({
  name: 'dict_lookup',
  data: {
    dir: 'my-en',
    match,
    length: bucketQueryLength(queryChars),
    results: bucketResults(sensesShown),
    method,
    retry,
  },
});

export const direction = (
  to: Direction,
  via: 'switch' | 'hint',
): DictionaryEvent => ({ name: 'dict_direction', data: { to, via } });

export const showMore = (): DictionaryEvent => ({
  name: 'dict_show_more',
  data: {},
});

export const openForward = (): DictionaryEvent => ({
  name: 'dict_open_forward',
  data: {},
});

export const browse = (kind: 'letter' | 'page'): DictionaryEvent => ({
  name: 'dict_browse',
  data: { kind },
});

export const reviewPrompt = (
  choice: 'accept' | 'decline' | 'later',
): DictionaryEvent => ({ name: 'dict_review_prompt', data: { choice } });

export const reviewSetting = (
  to: 'on' | 'off',
  via: 'prompt' | 'settings',
): DictionaryEvent => ({ name: 'dict_review_setting', data: { to, via } });

export const rateOpen = (from: Direction = 'en-my'): DictionaryEvent => ({
  name: 'dict_rate_open',
  data: { from },
});

export const rateSubmit = (
  verdict: Verdict,
  ok: boolean,
  from: Direction = 'en-my',
): DictionaryEvent => ({
  name: 'dict_rate_submit',
  data: { verdict, ok, from },
});

export const reviewError = (kind: ReviewErrorKind): DictionaryEvent => ({
  name: 'dict_review_error',
  data: { kind },
});

export const dataClear = (): DictionaryEvent => ({
  name: 'dict_data_clear',
  data: {},
});
