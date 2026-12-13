import { describe, expect, it } from 'vitest';
import { defaultState, readState, writeState } from './schema';

describe('clock state', () => {
  it('starts with the documented defaults', () => {
    expect(readState(null)).toEqual({ status: 'empty', state: defaultState() });
    expect(defaultState()).toEqual({
      version: 1,
      look: 'auto',
      hours: 12,
      seconds: true,
      date: true,
      zone: 'long',
      sun: true,
    });
  });

  it('round-trips a saved state, with a location', () => {
    const state = {
      ...defaultState(),
      look: 'soft' as const,
      hours: 24 as const,
      sun: false,
      location: { how: 'manual' as const, latitude: 16.78, longitude: 96.17 },
    };
    expect(readState(writeState(state))).toEqual({ status: 'ok', state });
  });

  it('drops the old appearance setting and keeps the rest', () => {
    const saved = JSON.stringify({
      version: 1,
      look: 'tonal',
      appearance: 'dark',
      hours: 24,
    });
    const result = readState(saved);
    expect(result.status).toBe('ok');
    expect(result.state).toEqual({
      ...defaultState(),
      look: 'tonal',
      hours: 24,
    });
    expect(writeState(result.state)).not.toContain('appearance');
  });

  it('fills in the fields an older save lacks', () => {
    expect(readState('{"version":1,"look":"tonal"}')).toMatchObject({
      status: 'ok',
      state: { look: 'tonal', seconds: true, sun: true },
    });
  });

  it('keeps an unreadable value to be put aside, and starts from the defaults', () => {
    for (const raw of [
      'nope',
      '{"version":2}',
      '{"version":1,"look":"neon"}',
      '{"version":1,"location":{"how":"manual","latitude":99,"longitude":0}}',
    ]) {
      expect(readState(raw)).toEqual({
        status: 'broken',
        state: defaultState(),
        raw,
      });
    }
  });
});
