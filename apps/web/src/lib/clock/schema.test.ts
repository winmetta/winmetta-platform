import { describe, expect, it } from 'vitest';
import { defaultState, readState, writeState } from './schema';

describe('clock state', () => {
  it('starts with the documented defaults', () => {
    expect(readState(null)).toEqual({ status: 'empty', state: defaultState() });
    expect(defaultState()).toEqual({
      version: 2,
      look: 'auto',
      hours: 12,
      seconds: true,
      date: true,
      zone: 'long',
      sun: true,
      clocks: [],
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
      '{"version":3}',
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

  it('loads a version 1 save as version 2 without clocks', () => {
    const result = readState('{"version":1,"look":"soft"}');
    expect(result.state).toMatchObject({
      version: 2,
      look: 'soft',
      clocks: [],
    });
  });

  it('round-trips added clocks and the current-location name', () => {
    const state = {
      ...defaultState(),
      homeName: 'Home',
      clocks: [
        { id: 'a1', zone: 'Asia/Yangon', name: 'ရန်ကုန်' },
        { id: 'b2', zone: 'America/Los_Angeles' },
      ],
    };
    expect(readState(writeState(state))).toEqual({ status: 'ok', state });
  });

  it('cleans names again on read, dropping empty clock names but preserving a cleared home name', () => {
    const raw = JSON.stringify({
      version: 2,
      homeName: '  \u200b ',
      clocks: [
        { id: 'a', zone: 'Asia/Yangon', name: '  Yangon \u202e  office ' },
      ],
    });
    const { state } = readState(raw);
    expect(state.homeName).toBe('');
    expect(state.clocks[0]!.name).toBe('Yangon office');
  });

  it('keeps a saved zone it cannot check, so the row can say it is gone', () => {
    const raw = '{"version":2,"clocks":[{"id":"a","zone":"Old/Place"}]}';
    expect(readState(raw).status).toBe('ok');
  });

  it('refuses too many clocks, repeated ids and a bad id', () => {
    const clock = (id: string) => ({ id, zone: 'Asia/Yangon' });
    const nine = Array.from({ length: 9 }, (_, i) => clock(`c${i}`));
    expect(readState(JSON.stringify({ version: 2, clocks: nine })).status).toBe(
      'ok',
    );
    for (const clocks of [
      [...nine, clock('c9')],
      [clock('x'), clock('x')],
      [clock('bad id!')],
    ])
      expect(readState(JSON.stringify({ version: 2, clocks })).status).toBe(
        'broken',
      );
  });
});
