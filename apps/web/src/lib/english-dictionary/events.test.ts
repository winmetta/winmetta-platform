import { describe, expect, it } from 'vitest';
import * as events from './events';

// Every property is a fixed word, a boolean or a bucket (docs/english-myanmar-dictionary.md §9).
const FIXED: Record<string, readonly (string | boolean)[]> = {
  dir: ['en-my', 'my-en'],
  from: ['en-my', 'my-en'],
  match: ['exact', 'stem', 'prefix', 'word', 'none'],
  method: ['auto-correct', 'unicode', 'win-innwa'],
  retry: ['none', 'offered', 'used'],
  length: ['1-5', '6-15', '16+'],
  results: ['0', '1', '2-3', '4+'],
  kind: ['letter', 'page', 'paused', 'rejected', 'network', 'challenge'],
  choice: ['accept', 'decline', 'later'],
  to: ['on', 'off', 'en-my', 'my-en'],
  via: ['prompt', 'settings', 'switch', 'hint'],
  verdict: ['good', 'fix', 'fix_unsure'],
  ok: [true, false],
};

const all: events.DictionaryEvent[] = [
  events.lookup('exact', 3, 2),
  events.lookup('prefix', 12, 0),
  events.lookup('none', 40, 9),
  events.reverseLookup('exact', 3, 2, 'auto-correct', 'none'),
  events.reverseLookup('stem', 6, 1, 'unicode', 'offered'),
  events.reverseLookup('prefix', 12, 4, 'win-innwa', 'used'),
  events.reverseLookup('word', 12, 4, 'unicode', 'none'),
  events.reverseLookup('none', 40, 0, 'auto-correct', 'none'),
  events.direction('my-en', 'switch'),
  events.direction('en-my', 'hint'),
  events.showMore(),
  events.openForward(),
  events.rateOpen('my-en'),
  events.rateSubmit('good', true, 'my-en'),
  events.browse('letter'),
  events.browse('page'),
  events.reviewPrompt('accept'),
  events.reviewPrompt('decline'),
  events.reviewPrompt('later'),
  events.reviewSetting('on', 'prompt'),
  events.reviewSetting('off', 'settings'),
  events.rateOpen(),
  events.rateSubmit('good', true),
  events.rateSubmit('fix', false),
  events.rateSubmit('fix_unsure', true),
  events.reviewError('paused'),
  events.reviewError('rejected'),
  events.reviewError('network'),
  events.reviewError('challenge'),
  events.dataClear(),
];

describe('events carry only fixed values', () => {
  it('names every event dict_*', () => {
    expect(new Set(all.map((e) => e.name))).toEqual(
      new Set([
        'dict_lookup',
        'dict_browse',
        'dict_review_prompt',
        'dict_review_setting',
        'dict_rate_open',
        'dict_rate_submit',
        'dict_review_error',
        'dict_data_clear',
        'dict_direction',
        'dict_show_more',
        'dict_open_forward',
      ]),
    );
  });

  it('allows only listed values for every property', () => {
    for (const event of all)
      for (const [key, value] of Object.entries(event.data)) {
        expect(
          FIXED[key],
          `${event.name}.${key} is not a known property`,
        ).toBeDefined();
        expect(FIXED[key]).toContain(value);
      }
  });

  it('has no property for text, a word, an id or a code', () => {
    const keys = new Set(all.flatMap((e) => Object.keys(e.data)));
    for (const forbidden of [
      'q',
      'query',
      'word',
      'headword',
      'sense',
      'id',
      'text',
      'contributor',
      'code',
      'suggestion',
    ])
      expect(keys.has(forbidden)).toBe(false);
  });

  it('buckets lengths and results, never exact numbers', () => {
    expect(events.bucketQueryLength(5)).toBe('1-5');
    expect(events.bucketQueryLength(6)).toBe('6-15');
    expect(events.bucketQueryLength(16)).toBe('16+');
    expect(events.bucketResults(0)).toBe('0');
    expect(events.bucketResults(1)).toBe('1');
    expect(events.bucketResults(3)).toBe('2-3');
    expect(events.bucketResults(4)).toBe('4+');
    expect(events.lookup('exact', 7, 2).data).toEqual({
      dir: 'en-my',
      match: 'exact',
      length: '6-15',
      results: '2-3',
    });
  });
});
