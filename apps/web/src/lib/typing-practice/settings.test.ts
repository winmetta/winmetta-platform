import { describe, expect, it } from 'vitest';
import { defaultSettings, parseSettings } from './settings';

describe('typing settings', () => {
  it('is on by default', () => {
    expect(parseSettings(null)).toEqual({ legend: true, keys: true });
    expect(defaultSettings).toEqual({ legend: true, keys: true });
  });

  it('keeps a valid saved choice and ignores the removed hints value', () => {
    expect(parseSettings('{"legend":false,"keys":false}')).toEqual({
      legend: false,
      keys: false,
    });
    expect(parseSettings('{"hints":false,"legend":true}')).toEqual(
      defaultSettings,
    );
  });

  it('falls back one value at a time and on bad data', () => {
    expect(parseSettings('{"legend":"no"}')).toEqual(defaultSettings);
    expect(parseSettings('{"keys":false}')).toEqual({
      legend: true,
      keys: false,
    });
    expect(parseSettings('not json')).toEqual(defaultSettings);
    expect(parseSettings('42')).toEqual(defaultSettings);
  });
});
