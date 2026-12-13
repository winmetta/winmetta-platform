// Analytics events of the Clock (docs/clock.md §7, analytics.md §3). Every property comes from a fixed
// list, so no coordinate, time zone, time or typed text can reach the tracker. Pure builders; the
// island passes the result to `track`.
import type { ZoneFormat } from './format';
import type { LookChoice } from './schema';

export type ClockEvent = {
  name: string;
  data: Record<string, string>;
};

export type SettingValue = ZoneFormat | '12' | '24' | 'on' | 'off';
export type SettingName = 'hours' | 'seconds' | 'date' | 'zone' | 'sun';
export type LocationMethod = 'approximate' | 'device' | 'manual';
export type LocationError = 'denied' | 'unavailable' | 'invalid';

export const lookChange = (look: LookChoice): ClockEvent => ({
  name: 'clock_look_change',
  data: { look },
});

export const settingChange = (
  setting: SettingName,
  value: SettingValue,
): ClockEvent => ({
  name: 'clock_setting_change',
  data: { setting, value },
});

export const locationSet = (method: LocationMethod): ClockEvent => ({
  name: 'clock_location_set',
  data: { method },
});

export const locationError = (reason: LocationError): ClockEvent => ({
  name: 'clock_location_error',
  data: { reason },
});

export const settingsReset = (): ClockEvent => ({
  name: 'clock_settings_reset',
  data: {},
});

export type WorldAddHow = 'search' | 'list';
export type WorldRenameTarget = 'home' | 'world';

/** `count` is the number of clocks after adding, counting the current-location clock. */
export const worldAdd = (count: number, how: WorldAddHow): ClockEvent => {
  if (!Number.isInteger(count) || count < 1 || count > 10)
    throw new RangeError(`clock_world_add count out of range: ${count}`);
  return { name: 'clock_world_add', data: { count: String(count), how } };
};

export const worldRemove = (): ClockEvent => ({
  name: 'clock_world_remove',
  data: {},
});

export const worldRename = (target: WorldRenameTarget): ClockEvent => ({
  name: 'clock_world_rename',
  data: { target },
});

/** Only whether anything matched, never the text typed. */
export const worldSearch = (result: 'some' | 'none'): ClockEvent => ({
  name: 'clock_world_search',
  data: { result },
});

export const worldLimit = (): ClockEvent => ({
  name: 'clock_world_limit',
  data: {},
});
