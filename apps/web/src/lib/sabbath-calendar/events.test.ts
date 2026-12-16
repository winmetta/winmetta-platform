import { describe, expect, it } from 'vitest';
import {
  HELP_TOPICS,
  helpOpen,
  monthChange,
  rangeEdge,
  ruleChange,
  sourceClick,
} from './events';

describe('sabbath calendar events', () => {
  const events = [
    monthChange('previous'),
    monthChange('next'),
    monthChange('today'),
    monthChange('jump'),
    ruleChange('four'),
    ruleChange('six'),
    rangeEdge('first'),
    rangeEdge('last'),
    rangeEdge('outside'),
    ...HELP_TOPICS.map(helpOpen),
    sourceClick('algorithm'),
    sourceClick('code'),
  ];

  it('carries only fixed words: no date, year, month or number', () => {
    for (const event of events) {
      expect(event.name).toMatch(/^sabbath_[a-z_]+$/);
      for (const value of Object.values(event.data))
        expect(value, event.name).toMatch(/^[a-z]+(-[a-z]+)?$/);
    }
  });

  it('names the five questions the app answers', () => {
    expect(events.map((e) => e.name)).toEqual([
      ...Array(4).fill('sabbath_month_change'),
      ...Array(2).fill('sabbath_rule_change'),
      ...Array(3).fill('sabbath_range_edge'),
      ...Array(HELP_TOPICS.length).fill('sabbath_help_open'),
      ...Array(2).fill('sabbath_source_click'),
    ]);
  });
});
