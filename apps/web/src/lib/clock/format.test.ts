import { describe, expect, it } from 'vitest';
import { defaultClockOptions, formatClock, type ClockOptions } from './format';

const winter = Date.UTC(2026, 11, 13, 3, 48, 27); // 7:48:27 PM on Dec 12 in Pacific time
const summer = Date.UTC(2026, 6, 13, 2, 48, 27); // 7:48:27 PM on Jul 12 in Pacific time
const options = (change: Partial<ClockOptions>): ClockOptions => ({
  ...defaultClockOptions,
  ...change,
});

describe('formatClock', () => {
  it('shows the 12-hour time with seconds, the date and the long zone name by default', () => {
    expect(
      formatClock(winter, defaultClockOptions, 'America/Los_Angeles'),
    ).toEqual({
      date: 'Saturday, December 12, 2026',
      time: '7:48:27',
      meridiem: 'PM',
      offset: 'GMT -08:00',
      zone: 'Pacific Standard Time',
    });
  });

  it('follows the daylight change by date', () => {
    expect(
      formatClock(summer, defaultClockOptions, 'America/Los_Angeles').zone,
    ).toBe('Pacific Daylight Time');
    expect(
      formatClock(winter, defaultClockOptions, 'America/New_York').zone,
    ).toBe('Eastern Standard Time');
    expect(
      formatClock(summer, defaultClockOptions, 'America/New_York').zone,
    ).toBe('Eastern Daylight Time');
  });

  it('shortens to an abbreviation only where one exists', () => {
    const short = options({ zone: 'short' });
    expect(formatClock(winter, short, 'America/Los_Angeles').zone).toBe('PST');
    expect(formatClock(summer, short, 'America/New_York').zone).toBe('EDT');
    // No abbreviation: the long name, not "GMT+8", which the offset already shows.
    expect(formatClock(winter, short, 'Asia/Singapore').zone).toBe(
      'Singapore Standard Time',
    );
    expect(formatClock(winter, short, 'Asia/Yangon').zone).toBe('Myanmar Time');
  });

  it('writes the offset as GMT, a space, a sign, hours and minutes', () => {
    const offset = (zone: string, at = winter) =>
      formatClock(at, defaultClockOptions, zone).offset;
    expect(offset('America/Los_Angeles')).toBe('GMT -08:00');
    expect(offset('America/New_York')).toBe('GMT -05:00');
    expect(offset('America/New_York', summer)).toBe('GMT -04:00');
    expect(offset('Asia/Yangon')).toBe('GMT +06:30');
    expect(offset('Asia/Kolkata')).toBe('GMT +05:30');
    expect(offset('Asia/Kathmandu')).toBe('GMT +05:45');
    expect(offset('Europe/London')).toBe('GMT +00:00');
  });

  it('shows no zone line for Offset only, and still the offset', () => {
    const parts = formatClock(
      winter,
      options({ zone: 'offset' }),
      'Asia/Kolkata',
    );
    expect(parts.zone).toBe('');
    expect(parts.offset).toBe('GMT +05:30');
  });

  it('uses the names Intl gives for zones without daylight time', () => {
    expect(formatClock(winter, defaultClockOptions, 'Asia/Yangon').zone).toBe(
      'Myanmar Time',
    );
    expect(formatClock(winter, defaultClockOptions, 'Europe/London').zone).toBe(
      'Greenwich Mean Time',
    );
  });

  it('supports the 24-hour clock without seconds or date', () => {
    expect(
      formatClock(
        winter,
        options({ hours: 24, seconds: false, date: false }),
        'America/Los_Angeles',
      ),
    ).toMatchObject({ date: '', time: '19:48', meridiem: '' });
  });

  it('never writes a zone id', () => {
    for (const zone of [
      'America/Los_Angeles',
      'America/New_York',
      'Asia/Yangon',
      'Pacific/Auckland',
    ]) {
      for (const format of ['long', 'short', 'offset'] as const) {
        const parts = formatClock(winter, options({ zone: format }), zone);
        expect(Object.values(parts).join(' ')).not.toContain('/');
      }
    }
  });
});
