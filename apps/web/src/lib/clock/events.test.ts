import { describe, expect, it } from 'vitest';
import {
  locationError,
  locationSet,
  lookChange,
  settingChange,
  settingsReset,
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
});
