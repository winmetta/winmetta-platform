// The choices of the Layouts view (docs/typing-practice.md section 10), saved on this device only. Missing,
// invalid or unreadable storage means: no saved layout (the page picks one for the computer) and a light keyboard.
import { LAYOUT_ORDER, type LayoutId } from './os-layouts';

export const layoutSettingsKey = 'winmetta.typing-layouts';

export interface LayoutSettings {
  /** The layout the reader chose, or null to use the one picked for their computer. */
  layout: LayoutId | null;
  /** Dark keys instead of white ones. */
  dark: boolean;
}

export const defaultLayoutSettings: LayoutSettings = {
  layout: null,
  dark: false,
};

const isLayoutId = (value: unknown): value is LayoutId =>
  typeof value === 'string' &&
  (LAYOUT_ORDER as readonly string[]).includes(value);

/** Anything that is not a valid saved setting falls back to its default, one value at a time. */
export function parseLayoutSettings(raw: string | null): LayoutSettings {
  if (raw === null) return defaultLayoutSettings;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) {
      return defaultLayoutSettings;
    }
    const record = value as Record<string, unknown>;
    return {
      layout: isLayoutId(record.layout) ? record.layout : null,
      dark: record.dark === true,
    };
  } catch {
    return defaultLayoutSettings;
  }
}

export function loadLayoutSettings(): LayoutSettings {
  try {
    return parseLayoutSettings(localStorage.getItem(layoutSettingsKey));
  } catch {
    return defaultLayoutSettings;
  }
}

export function saveLayoutSettings(settings: LayoutSettings): void {
  try {
    localStorage.setItem(layoutSettingsKey, JSON.stringify(settings));
  } catch {
    /* Storage is optional: the choice then lasts for this page view. */
  }
}
