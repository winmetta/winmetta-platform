import { describe, expect, it } from 'vitest';
import { messages, t, type MessageKey } from '../../i18n/messages';
import { listDateText } from './list-date';

const labelsFor = (locale: 'en' | 'my') =>
  Object.fromEntries(
    (Object.keys(messages.en) as MessageKey[])
      .filter((key) => key.startsWith('sabbath'))
      .map((key) => [key, t(locale, key)]),
  );

describe('listDateText', () => {
  // Sunday used to look up weekday 7 in Burmese, get undefined and crash the page blank.
  it('writes a Sunday in Burmese', () => {
    expect(
      listDateText({ year: 2026, month: 12, day: 20 }, 'my', labelsFor('my')),
    ).toBe('တနင်္ဂနွေ၊ ၂၀ ဒီဇင်ဘာ ၂၀၂၆');
  });

  it('writes a Thursday in Burmese', () => {
    expect(
      listDateText({ year: 2026, month: 12, day: 17 }, 'my', labelsFor('my')),
    ).toBe('ကြာသပတေး၊ ၁၇ ဒီဇင်ဘာ ၂၀၂၆');
  });

  it('writes every weekday of a week in both languages', () => {
    for (const locale of ['en', 'my'] as const)
      for (let day = 14; day <= 20; day++)
        expect(() =>
          listDateText(
            { year: 2026, month: 12, day },
            locale,
            labelsFor(locale),
          ),
        ).not.toThrow();
  });

  it('keeps English short with Latin digits', () => {
    expect(
      listDateText({ year: 2026, month: 12, day: 1 }, 'en', labelsFor('en')),
    ).toBe('Tue, 1 December 2026');
    expect(
      listDateText({ year: 2026, month: 12, day: 20 }, 'en', labelsFor('en')),
    ).toBe('Sun, 20 December 2026');
  });
});
