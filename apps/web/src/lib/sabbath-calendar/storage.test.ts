import { describe, expect, it } from 'vitest';
import { parseRule, serializeRule, storageKey } from './storage';

describe('stored rule', () => {
  it('round-trips both choices', () => {
    expect(parseRule(serializeRule('four'))).toBe('four');
    expect(parseRule(serializeRule('six'))).toBe('six');
  });

  it('falls back to the four-day default for anything unreadable or unknown', () => {
    for (const raw of [
      null,
      '',
      'not json',
      '{}',
      '[]',
      'null',
      '{"rule":"seven"}',
      '{"rule":6}',
    ])
      expect(parseRule(raw), String(raw)).toBe('four');
  });

  it('keeps one namespaced key and stores nothing but the version and the rule', () => {
    expect(storageKey).toBe('winmetta.sabbath-calendar');
    expect(JSON.parse(serializeRule('six'))).toEqual({
      version: 1,
      rule: 'six',
    });
  });
});
