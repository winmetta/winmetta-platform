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
      date: 'Sat Dec 12 2026',
      time: '7:48:27',
      meridiem: 'PM',
      zone: 'GMT-0800 (Pacific Standard Time)',
    });
  });

  it('follows the daylight change by date', () => {
    expect(
      formatClock(summer, defaultClockOptions, 'America/Los_Angeles').zone,
    ).toBe('GMT-0700 (Pacific Daylight Time)');
    expect(
      formatClock(winter, defaultClockOptions, 'America/New_York').zone,
    ).toBe('GMT-0500 (Eastern Standard Time)');
    expect(
      formatClock(summer, defaultClockOptions, 'America/New_York').zone,
    ).toBe('GMT-0400 (Eastern Daylight Time)');
  });

  it('shortens to an abbreviation only where one exists', () => {
    const short = options({ zone: 'short' });
    expect(formatClock(winter, short, 'America/Los_Angeles').zone).toBe(
      'GMT-0800 (PST)',
    );
    expect(formatClock(summer, short, 'America/New_York').zone).toBe(
      'GMT-0400 (EDT)',
    );
    // No abbreviation: the offset alone, not "GMT+0800 (GMT+8)".
    expect(formatClock(winter, short, 'Asia/Singapore').zone).toBe('GMT+0800');
    expect(formatClock(winter, short, 'Asia/Yangon').zone).toBe('GMT+0630');
  });

  it('can show the offset alone', () => {
    expect(
      formatClock(winter, options({ zone: 'offset' }), 'Asia/Kolkata').zone,
    ).toBe('GMT+0530');
    expect(
      formatClock(winter, options({ zone: 'offset' }), 'Asia/Kathmandu').zone,
    ).toBe('GMT+0545');
  });

  it('uses the names Intl gives for zones without daylight time', () => {
    expect(formatClock(winter, defaultClockOptions, 'Asia/Yangon').zone).toBe(
      'GMT+0630 (Myanmar Time)',
    );
    expect(formatClock(winter, defaultClockOptions, 'Europe/London').zone).toBe(
      'GMT+0000 (Greenwich Mean Time)',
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
