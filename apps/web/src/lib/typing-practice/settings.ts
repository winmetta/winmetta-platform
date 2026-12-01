// The two choices of the Typing Burmese using MLR mini app (docs/typing-practice.md §6), saved on this device only.
// Missing, invalid or unreadable storage means both are on.
export const settingsKey = 'winmetta.typing-practice';

export interface Settings {
  /** Sound hints in the detail panel. */
  hints: boolean;
  /** The Latin letter in the corner of each key. */
  legend: boolean;
}

export const defaultSettings: Settings = { hints: true, legend: true };

/** Anything that is not a valid saved setting falls back to on, one value at a time. */
export function parseSettings(raw: string | null): Settings {
  if (raw === null) return defaultSettings;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) return defaultSettings;
    const record = value as Record<string, unknown>;
    return {
      hints:
        typeof record.hints === 'boolean'
          ? record.hints
          : defaultSettings.hints,
      legend:
        typeof record.legend === 'boolean'
          ? record.legend
          : defaultSettings.legend,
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
