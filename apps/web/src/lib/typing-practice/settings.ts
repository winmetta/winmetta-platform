// The two choices of the MLR Burmese Typing mini app (docs/typing-practice.md §6), saved on this device only.
// Missing, invalid or unreadable storage means both are on. An older saved `hints` value is ignored.
export const settingsKey = 'winmetta.typing-practice';

export interface Settings {
  /** The Latin letter in the corner of each key. */
  legend: boolean;
  /** In Practice, the MLR keys to type, shown under the letter or word. */
  keys: boolean;
}

export const defaultSettings: Settings = { legend: true, keys: true };

/** Anything that is not a valid saved setting falls back to on, one value at a time. */
export function parseSettings(raw: string | null): Settings {
  if (raw === null) return defaultSettings;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) return defaultSettings;
    const record = value as Record<string, unknown>;
    return {
      legend:
        typeof record.legend === 'boolean'
          ? record.legend
          : defaultSettings.legend,
      keys:
        typeof record.keys === 'boolean' ? record.keys : defaultSettings.keys,
    };
  } catch {
    return defaultSettings;
  }
}

export function loadSettings(): Settings {
  try {
    return parseSettings(localStorage.getItem(settingsKey));
  } catch {
    return defaultSettings;
  }
}

export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(settingsKey, JSON.stringify(settings));
  } catch {
    /* Storage is optional: the choice then lasts for this page view. */
  }
}
