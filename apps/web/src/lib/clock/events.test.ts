import { describe, expect, it } from 'vitest';
import {
  locationError,
  locationSet,
  lookChange,
  settingChange,
  settingsReset,
  worldAdd,
  worldLimit,
  worldRemove,
  worldRename,
  worldSearch,
} from './events';

describe('clock events', () => {
  const events = [
    lookChange('auto'),
    lookChange('tonal'),
    settingChange('hours', '24'),
    settingChange('zone', 'offset'),
    settingChange('sun', 'off'),
    locationSet('approximate'),
    locationSet('device'),
    locationError('denied'),
    settingsReset(),
    worldAdd(1, 'search'),
    worldAdd(10, 'list'),
    worldRemove(),
    worldRename('home'),
    worldRename('world'),
    worldSearch('some'),
    worldSearch('none'),
    worldLimit(),
  ];

  it('names every event with the clock_ prefix', () => {
    for (const event of events) expect(event.name).toMatch(/^clock_[a-z_]+$/);
  });

  it('carries only short lower-case words, never a number, coordinate or free text', () => {
    for (const event of events) {
      for (const value of Object.values(event.data)) {
        expect(value).toMatch(/^[a-z0-9]{1,12}$/);
        expect(value).not.toMatch(/\./);
      }
    }
  });

  it('builds the world clock events from the documented values', () => {
    expect(worldAdd(3, 'list')).toEqual({
      name: 'clock_world_add',
      data: { count: '3', how: 'list' },
    });
    expect(worldRename('world').data).toEqual({ target: 'world' });
    expect(worldSearch('none').data).toEqual({ result: 'none' });
  });

  it('rejects a clock count outside 1 to 10', () => {
    for (const count of [0, 11, 1.5, Number.NaN])
      expect(() => worldAdd(count, 'search')).toThrow(RangeError);
  });
});
