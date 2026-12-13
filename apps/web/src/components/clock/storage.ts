// Reading and writing the Clock's one localStorage value (docs/clock.md §6). The parsing and schema
// are in lib/clock/schema.ts; this is the browser side.
import {
  backupKey,
  readState,
  storageKey,
  writeState,
  type ClockState,
} from '../../lib/clock/schema';

export type LoadResult = {
  state: ClockState;
  /** `broken`: an unreadable value was kept under the backup key. `blocked`: storage is unavailable. */
  problem?: 'broken' | 'blocked';
};

export function loadState(): LoadResult {
  try {
    const result = readState(window.localStorage.getItem(storageKey));
    if (result.status === 'broken') {
      // Never delete an unreadable value: keep it aside for a person to look at.
      window.localStorage.setItem(backupKey, result.raw);
      return { state: result.state, problem: 'broken' };
    }
    return { state: result.state };
  } catch {
    return { state: readState(null).state, problem: 'blocked' };
  }
}

/** False when the browser would not store it. */
export function saveState(state: ClockState): boolean {
  try {
    window.localStorage.setItem(storageKey, writeState(state));
    return true;
  } catch {
    return false;
  }
}
