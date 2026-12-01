import { describe, expect, it } from 'vitest';
import { defaultSettings, parseSettings } from './settings';

describe('typing settings', () => {
  it('is on by default', () => {
    expect(parseSettings(null)).toEqual({ legend: true });
    expect(defaultSettings).toEqual({ legend: true });
  });

  it('keeps a valid saved choice and ignores the removed hints value', () => {
    expect(parseSettings('{"legend":false}')).toEqual({ legend: false });
    expect(parseSettings('{"hints":false,"legend":true}')).toEqual({
      legend: true,
    });
  });

  it('falls back on bad data', () => {
    expect(parseSettings('{"legend":"no"}')).toEqual(defaultSettings);
    expect(parseSettings('not json')).toEqual(defaultSettings);
    expect(parseSettings('42')).toEqual(defaultSettings);
  });
});
