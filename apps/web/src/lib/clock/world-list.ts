// The world clock's list of entries as the picker needs it (docs/world-clock.md §2 and §3): the committed
// zone data, the label of each entry, finding the entry a saved zone belongs to, and the search.
import data from './world-zones.generated.json';
import type { WorldZone } from './world-zones-build';
import { sortByOffset, zoneOffset } from './world';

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

/** `-08:00 Pacific Time (PST/PDT) · US, MX`: current offset, then the name and countries. */
export function pickerLabel(entry: WorldZone, ms = Date.now()): string {
  const shown = entry.countries.slice(0, 3).join(', ');
  const more = entry.countries.length - 3;
  const name = `${entry.name}${entry.abbreviation ? ` (${entry.abbreviation})` : ''}`;
  const offset = zoneOffset(ms, entry.zone) ?? entry.offsets[0];
  const absolute = Math.abs(offset);
  const hours = Math.floor(absolute / 60)
    .toString()
    .padStart(2, '0');
  const minutes = (absolute % 60).toString().padStart(2, '0');
  const formatted = `${offset < 0 ? '-' : '+'}${hours}:${minutes}`;
  return `${formatted} ${name} · ${shown}${more > 0 ? ` +${more}` : ''}`;
}

const fold = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** `_`, `/` and `-` count as a space, so `America/Mexico_City` and `mexico city` read the same. */
const words = (text: string) =>
  fold(text)
    .split(/[\s_/-]+/u)
    .filter(Boolean);

/**
 * Old names of zones people still know (Asia/Calcutta, Asia/Rangoon): alias to the current id. Only for
 * search, so a hand-kept list of the common renames is enough; the full list is the tz `backward` file.
 */
const legacyIds: Record<string, string> = {
  'Asia/Calcutta': 'Asia/Kolkata',
  'Asia/Rangoon': 'Asia/Yangon',
  'Asia/Katmandu': 'Asia/Kathmandu',
  'Asia/Saigon': 'Asia/Ho_Chi_Minh',
  'Asia/Dacca': 'Asia/Dhaka',
  'Europe/Kiev': 'Europe/Kyiv',
  'America/Buenos_Aires': 'America/Argentina/Buenos_Aires',
  'Atlantic/Faeroe': 'Atlantic/Faroe',
};

/**
 * Places people search for by name, not by zone: a zone id to the cities and old city names that use it.
 * Search only, never shown. Myanmar first, since most visitors know their city, not "Myanmar Time".
 */
const places: Record<string, string[]> = {
  'Asia/Yangon': [
    'Yangon',
    'Rangoon',
    'Mandalay',
    'Naypyidaw',
    'Nay Pyi Taw',
    'Naypyitaw',
    'Mawlamyine',
    'Moulmein',
    'Bago',
    'Pegu',
    'Pathein',
    'Bassein',
    'Monywa',
    'Meiktila',
    'Taunggyi',
    'Myitkyina',
    'Sittwe',
    'Akyab',
    'Lashio',
    'Pyay',
    'Prome',
    'Magway',
    'Myeik',
    'Mergui',
    'Hpa-An',
    'Dawei',
    'Tavoy',
  ],
};

/**
 * Abbreviations people type that the list does not show: a zone id to its common abbreviations. The label
 * shows an abbreviation only where Intl has a real one (docs/world-clock.md §3), and IST, MMT and JST are
 * not in Intl's English names. IST also means Irish and Israel Standard Time; here it finds India Standard
 * Time, the common reading. Search only, never shown.
 */
const abbreviations: Record<string, string[]> = {
  'Asia/Kolkata': ['IST'],
  'Asia/Yangon': ['MMT'],
  'Asia/Tokyo': ['JST'],
  'Asia/Seoul': ['KST'],
  'Asia/Singapore': ['SGT'],
  'Asia/Karachi': ['PKT'],
  'Asia/Kathmandu': ['NPT'],
  'Asia/Bangkok': ['ICT'],
};

/** The ids a visitor may type for an entry: every zone that behaves the same, and old names of those. */
function idsOf(entry: WorldZone): string[] {
  const old = Object.entries(legacyIds)
    .filter(([, current]) => entry.members.includes(current))
    .map(([alias]) => alias);
  return [...entry.members, ...old];
}

/** The place names that go with an entry's zones. */
const placesOf = (entry: WorldZone): string[] =>
  entry.members.flatMap((id) => places[id] ?? []);

/** The abbreviations people type for an entry that the label does not show. */
const abbreviationsOf = (entry: WorldZone): string[] =>
  entry.members.flatMap((id) => abbreviations[id] ?? []);

/** An id as words and again with no separators, so `mexicocity` and `mexico city` both find Mexico_City. */
const idText = (id: string) => `${words(id).join(' ')} ${words(id).join('')}`;

/**
 * The entries that match what was typed, in list order but with names that start with it first.
 * Words are matched against the name, the abbreviation and the names of all its countries, so `india`,
 * `pst` and `myanmar` all find something. Entries that only match through a zone id (`Los_Angeles`,
 * `asia/yangon`, `mexicocity`) or a place name (`mandalay`) come after those. An empty search gives the whole list.
 */
export function searchEntries(query: string, ms = Date.now()): WorldZone[] {
  const typed = words(query);
  if (!typed.length) return sortByCurrentOffset(pickableEntries, ms);
  const starts: WorldZone[] = [];
  const rest: WorldZone[] = [];
  const byId: WorldZone[] = [];
  for (const entry of pickableEntries) {
    const haystack = fold(
      [
        entry.name,
        entry.abbreviation ?? '',
        ...entry.countries.map((code) => countryNames[code] ?? code),
      ].join(' '),
    );
    // `ist` alone is a whole abbreviation, so India comes first; other entries only contain it in a word.
    if (
      typed.length === 1 &&
      abbreviationsOf(entry).some((abbr) => fold(abbr) === typed[0])
    ) {
      starts.unshift(entry);
      continue;
    }
    if (typed.every((word) => haystack.includes(word))) {
      (fold(entry.name).startsWith(typed[0]!) ? starts : rest).push(entry);
      continue;
    }
    const withIds = `${haystack} ${[...idsOf(entry), ...placesOf(entry)].map(idText).join(' ')}`;
    if (typed.every((word) => withIds.includes(word))) byId.push(entry);
  }
  return [
    ...sortByCurrentOffset(starts, ms),
    ...sortByCurrentOffset(rest, ms),
    ...sortByCurrentOffset(byId, ms),
  ];
}

/** Sort a match group from the earliest current offset to the latest, keeping ties in list order. */
function sortByCurrentOffset(entries: readonly WorldZone[], ms: number) {
  return sortByOffset(
    ms,
    entries.map((entry) => ({ entry, zone: entry.zone })),
  ).map(({ entry }) => entry);
}
