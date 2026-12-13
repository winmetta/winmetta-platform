// Whether the Clock has data on this device, and clearing it, for the Settings page's "Clock data" row
// (docs/clock.md §6). It imports only the keys, so that page does not load the schema, luxon or the
// zone table.
import { backupKey, storageKey } from '../../lib/clock/keys';

export type StoredClockData = 'present' | 'empty' | 'blocked';

/** Whether the Clock has anything saved on this device (its settings, or an unreadable value kept aside). */
export function storedClockData(): StoredClockData {
  try {
    const storage = window.localStorage;
    return storage.getItem(storageKey) !== null ||
      storage.getItem(backupKey) !== null
      ? 'present'
      : 'empty';
  } catch {
    return 'blocked';
  }
}

export function clearClockData(): boolean {
  try {
    const storage = window.localStorage;
    storage.removeItem(backupKey);
    storage.removeItem(storageKey);
    return storedClockData() === 'empty';
  } catch {
    return false;
  }
}
