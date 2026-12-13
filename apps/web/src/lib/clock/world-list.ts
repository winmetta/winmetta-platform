// The world clock's list of entries as the picker needs it (docs/world-clock.md §2 and §3): the committed
// zone data, the label of each entry, finding the entry a saved zone belongs to, and the search.
import data from './world-zones.generated.json';
import type { WorldZone } from './world-zones-build';

const countryNames = data.countries as Record<string, string>;
const entries = data.zones as WorldZone[];

/** The entries the visitor can pick from: Antarctic stations are left out. */
export const pickableEntries: readonly WorldZone[] = entries.filter(
  (entry) => !entry.hidden,
);

/** The entry that holds a saved zone: its representative or any zone that behaves the same. */
export function entryForZone(zone: string): WorldZone | undefined {
  return entries.find((entry) => entry.members.includes(zone));
}

/** `Pacific Time (PST/PDT) · US, MX`: up to three countries, then `+N` for the rest. */
export function pickerLabel(entry: WorldZone): string {
  const shown = entry.countries.slice(0, 3).join(', ');
  const more = entry.countries.length - 3;
  const name = `${entry.name}${entry.abbreviation ? ` (${entry.abbreviation})` : ''}`;
  return `${name} · ${shown}${more > 0 ? ` +${more}` : ''}`;
}

const fold = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/**
 * The entries that match what was typed, in list order but with names that start with it first.
 * Words are matched against the name, the abbreviation and the names of all its countries, so `india`,
 * `pst` and `myanmar` all find something. An empty search gives the whole list.
 */
export function searchEntries(query: string): WorldZone[] {
  const words = fold(query).split(/\s+/u).filter(Boolean);
  if (!words.length) return [...pickableEntries];
  const starts: WorldZone[] = [];
  const rest: WorldZone[] = [];
  for (const entry of pickableEntries) {
    const haystack = fold(
      [
        entry.name,
        entry.abbreviation ?? '',
        ...entry.countries.map((code) => countryNames[code] ?? code),
      ].join(' '),
    );
    if (!words.every((word) => haystack.includes(word))) continue;
    (fold(entry.name).startsWith(words[0]!) ? starts : rest).push(entry);
  }
  return [...starts, ...rest];
}
