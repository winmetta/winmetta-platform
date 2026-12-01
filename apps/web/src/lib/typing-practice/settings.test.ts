import { describe, expect, it } from 'vitest';
import { defaultSettings, parseSettings } from './settings';

describe('typing settings', () => {
  it('is on by default', () => {
    expect(parseSettings(null)).toEqual({ hints: true, legend: true });
    expect(defaultSettings).toEqual({ hints: true, legend: true });
  });

  it('keeps a valid saved choice', () => {
    expect(parseSettings('{"hints":false,"legend":true}')).toEqual({
      hints: false,
      legend: true,
    });
  });

  it('falls back one value at a time and on bad data', () => {
    expect(parseSettings('{"hints":"no"}')).toEqual(defaultSettings);
    expect(parseSettings('{"legend":false}')).toEqual({
      hints: true,
      legend: false,
    });
    expect(parseSettings('not json')).toEqual(defaultSettings);
    expect(parseSettings('42')).toEqual(defaultSettings);
  });
});
