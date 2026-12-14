// Builds the world clock's list of time zone entries (docs/world-clock.md §3) from the tz database's
// `zonenow.tab` and `zone.tab`. Pure: the script `scripts/generate-world-zones.mjs` reads the files,
// the Intl names and the populations, passes them in, and writes the result. Nothing here ships to the
// browser; the committed `world-zones.generated.json` does.

/** One row of `zonenow.tab`: a zone whose clocks are planned to agree from now on, with the tz database's comment. */
export interface ZoneNowRow {
  zone: string;
  comment: string;
}

/** One row of `zone.tab`: a zone and the country it is in (one country per row). */
export interface ZoneTabRow {
  country: string;
  zone: string;
}

/** One entry of the list the visitor picks from. */
export interface WorldZone {
  /** A zone in the entry, used to read the time (never shown). */
  zone: string;
  /** The friendly name, for example `Central Time`. */
  name: string;
  /** `CST/CDT`, only where Intl has a real abbreviation. */
  abbreviation?: string;
  /** The UTC offset in minutes in January and in July 2026. */
  offsets: [number, number];
  /** Country codes, the largest population first. */
  countries: string[];
  /** Every `zone.tab` zone whose clocks agree with this entry's, so a saved zone can be found. */
  members: string[];
  /** True for entries only Antarctic stations use: left out of the list the visitor sees. */
  hidden?: true;
}

export interface BuildInput {
  zoneNow: ZoneNowRow[];
  zoneTab: ZoneTabRow[];
  /** Old zone names that point at a current one (`Link` lines of the `backward` file): alias to target. */
  links: Map<string, string>;
  /** The UTC offset in minutes of a zone at an instant. */
  offsetAt: (zone: string, ms: number) => number;
  /** The friendly name (`Central Time`) of a zone, from Intl. */
  genericName: (zone: string) => string;
  /** The abbreviation Intl gives a zone in January and in July, for example `['CST', 'CDT']`. */
  abbreviations: (zone: string) => [string, string];
  /** Population of the cities in each zone, by country: zone id to country code to people. */
  population: Map<string, Map<string, number>>;
  /** Countries added to the entry that holds a zone, with no population: country code to zone (Kosovo has no row). */
  extraCountries?: Record<string, string>;
  /** Zones that join an entry but add none of their country to it (a place whose country is disputed). */
  noCountry?: readonly string[];
  /** First and last instants compared to decide that two zones agree. */
  from: number;
  to: number;
}

export interface BuildResult {
  zones: WorldZone[];
  /** Cities whose zone could not be placed in an entry; they only affect the country order. */
  unplacedPopulation: string[];
}

const week = 7 * 86_400_000;

/** Rows of `zonenow.tab`, in file order. */
export function parseZoneNow(text: string): ZoneNowRow[] {
  const rows: ZoneNowRow[] = [];
  for (const line of text.split('\n')) {
    if (!line || line.startsWith('#')) continue;
    const [, , zone, comment = ''] = line.split('\t');
    if (!zone) throw new Error(`Unreadable zonenow.tab row: ${line}`);
    rows.push({ zone, comment });
  }
  return rows;
}

/** Rows of `zone.tab`. */
export function parseZoneTab(text: string): ZoneTabRow[] {
  const rows: ZoneTabRow[] = [];
  for (const line of text.split('\n')) {
    if (!line || line.startsWith('#')) continue;
    const [country, , zone] = line.split('\t');
    if (!country || !zone) throw new Error(`Unreadable zone.tab row: ${line}`);
    rows.push({ country, zone });
  }
  return rows;
}

/** `Link TARGET ALIAS` lines of the `backward` file, as alias to target. */
export function parseLinks(text: string): Map<string, string> {
  const links = new Map<string, string>();
  for (const line of text.split('\n')) {
    const [kind, target, alias] = line.split(/\s+/);
    if (kind === 'Link' && target && alias) links.set(alias, target);
  }
  return links;
}

/** A weekly sample of instants from `from` to `to`, to compare what two zones do over several years. */
export function sampleTimes(from: number, to: number): number[] {
  const times: number[] = [];
  for (let at = from; at <= to; at += week) times.push(at);
  return times;
}

/** What a zone does over the sampled instants: two zones with the same signature agree. */
function signature(
  zone: string,
  times: number[],
  offsetAt: BuildInput['offsetAt'],
): string {
  return times.map((at) => offsetAt(zone, at)).join(',');
}

const abbreviationShape = /^[A-Z]{2,5}$/;

/** `CST/CDT`, `GMT`, or nothing when Intl only has an offset (`GMT+8`) for the zone. */
export function pickAbbreviation([winter, summer]: [string, string]):
  string | undefined {
  if (!abbreviationShape.test(winter) || !abbreviationShape.test(summer))
    return undefined;
  return winter === summer ? winter : `${winter}/${summer}`;
}

/** The name and country portion of picker labels, used to check that entries are told apart. */
export const entryLabel = (entry: WorldZone, shown = 3) =>
  `${entry.name}${entry.abbreviation ? ` (${entry.abbreviation})` : ''} · ${entry.countries.slice(0, shown).join(', ')}`;

/**
 * Two entries can share a name (Pacific Time for Los Angeles and for Vancouver, whose clocks part
 * ways when Canada stays on daylight time). The entry with the most zones keeps the plain name; each
 * other gets its representative city, so no two entries read the same in the picker or on a card.
 */
function tellNamesApart(zones: WorldZone[]) {
  const byName = new Map<string, WorldZone[]>();
  for (const entry of zones.filter((z) => !z.hidden))
    byName.set(entry.name, [...(byName.get(entry.name) ?? []), entry]);
  for (const same of byName.values()) {
    if (same.length < 2) continue;
    const keep = same.reduce((best, next) =>
      next.members.length > best.members.length ? next : best,
    );
    for (const entry of same) {
      if (entry === keep) continue;
      const city = (entry.zone.split('/').pop() ?? entry.zone).replaceAll(
        '_',
        ' ',
      );
      entry.name = `${entry.name} (${city})`;
    }
  }
}

type Group = { rows: ZoneNowRow[]; members: Set<string> };

/** Rows of zonenow.tab with the same behaviour from `from` to `to` are one entry. */
function groupRows(input: BuildInput, sig: (zone: string) => string) {
  const groups = new Map<string, Group>();
  for (const row of input.zoneNow) {
    const key = sig(row.zone);
    const group = groups.get(key) ?? { rows: [], members: new Set() };
    group.rows.push(row);
    group.members.add(row.zone);
    groups.set(key, group);
  }
  return groups;
}

/**
 * Every zone of zone.tab joins the entry it agrees with; a zone that agrees with none is an error,
 * which is how a tz database update that adds or changes a zone is noticed.
 */
function joinZoneTab(
  input: BuildInput,
  groups: Map<string, Group>,
  sig: (zone: string) => string,
) {
  const countriesOf = new Map<string, Set<string>>();
  const unmatched: string[] = [];
  for (const { country, zone } of input.zoneTab) {
    const key = sig(zone);
    const group = groups.get(key);
    if (!group) {
      unmatched.push(`${zone} (${country})`);
      continue;
    }
    group.members.add(zone);
    if (input.noCountry?.includes(zone)) continue;
    const set = countriesOf.get(key) ?? new Set<string>();
    set.add(country);
    countriesOf.set(key, set);
  }
  if (unmatched.length) {
    throw new Error(
      `${unmatched.length} zone.tab zone(s) agree with no zonenow.tab row: ${unmatched.join(', ')}`,
    );
  }
  return countriesOf;
}

/** The people in each entry's cities by country, and in each member zone (for naming the entry). */
function countPeople(
  input: BuildInput,
  groups: Map<string, Group>,
  place: (zone: string) => string | undefined,
) {
  const people = new Map<string, Map<string, number>>();
  const zonePeople = new Map<string, number>();
  const unplaced = new Set<string>();
  for (const [zone, byCountry] of input.population) {
    const key = place(zone);
    if (!key) {
      unplaced.add(zone);
      continue;
    }
    const total = people.get(key) ?? new Map<string, number>();
    let sum = 0;
    for (const [country, count] of byCountry) {
      total.set(country, (total.get(country) ?? 0) + count);
      sum += count;
    }
    people.set(key, total);
    const member = groups.get(key)!.members.has(zone)
      ? zone
      : input.links.get(zone)!;
    zonePeople.set(member, (zonePeople.get(member) ?? 0) + sum);
  }
  return { people, zonePeople, unplaced };
}

function makeEntry(
  input: BuildInput,
  group: Group,
  countryList: Set<string> | undefined,
  count: Map<string, number> | undefined,
  zonePeople: Map<string, number>,
): WorldZone {
  const members = [...group.members].sort();
  // The most populous member; ties (and no cities at all) keep zonenow.tab's order.
  const zone = [...group.rows.map((row) => row.zone), ...members].reduce(
    (best, next) =>
      (zonePeople.get(next) ?? 0) > (zonePeople.get(best) ?? 0) ? next : best,
  );
  const countries = [...(countryList ?? [])].sort(
    (a, b) => (count?.get(b) ?? 0) - (count?.get(a) ?? 0) || a.localeCompare(b),
  );
  const abbreviation = pickAbbreviation(input.abbreviations(zone));
  return {
    zone,
    name: input.genericName(zone),
    ...(abbreviation ? { abbreviation } : {}),
    offsets: [
      input.offsetAt(zone, Date.UTC(2026, 0, 15, 12)),
      input.offsetAt(zone, Date.UTC(2026, 6, 15, 12)),
    ],
    countries,
    members,
    ...(countries.every((country) => country === 'AQ')
      ? { hidden: true as const }
      : {}),
  };
}

/** Two visible entries with the same label could not be told apart in the picker. */
function checkLabels(zones: WorldZone[]) {
  const seen = new Map<string, string>();
  const clashes: string[] = [];
  for (const entry of zones) {
    if (entry.hidden) continue;
    const label = entryLabel(entry);
    const other = seen.get(label);
    if (other) clashes.push(`"${label}" for ${other} and ${entry.zone}`);
    else seen.set(label, entry.zone);
  }
  if (clashes.length) {
    throw new Error(`Entries with the same label: ${clashes.join('; ')}`);
  }
}

export function buildWorldZones(input: BuildInput): BuildResult {
  const times = sampleTimes(input.from, input.to);
  const sig = (zone: string) => signature(zone, times, input.offsetAt);
  const groups = groupRows(input, sig);
  const countriesOf = joinZoneTab(input, groups, sig);

  // Which entry holds each zone, so cities can be placed (through a link for an old name).
  const entryOfZone = new Map<string, string>();
  for (const [key, group] of groups)
    for (const member of group.members) entryOfZone.set(member, key);
  const place = (zone: string) =>
    entryOfZone.get(zone) ?? entryOfZone.get(input.links.get(zone) ?? '');

  // Rank each entry's countries by the people in its cities, and name the entry after the zone
  // where most of them live (Eastern Time, not whichever zone zonenow.tab lists first).
  const { people, zonePeople, unplaced } = countPeople(input, groups, place);
  for (const [country, zone] of Object.entries(input.extraCountries ?? {})) {
    const key = place(zone);
    if (!key) throw new Error(`Extra country ${country}: unknown zone ${zone}`);
    const set = countriesOf.get(key) ?? new Set<string>();
    set.add(country);
    countriesOf.set(key, set);
  }

  const zones = [...groups].map(([key, group]) =>
    makeEntry(input, group, countriesOf.get(key), people.get(key), zonePeople),
  );
  tellNamesApart(zones);
  // Standard time first, as zonenow.tab does: by the smaller offset, then the larger, then the name.
  zones.sort(
    (a, b) =>
      Math.min(...a.offsets) - Math.min(...b.offsets) ||
      Math.max(...a.offsets) - Math.max(...b.offsets) ||
      a.name.localeCompare(b.name) ||
      a.zone.localeCompare(b.zone),
  );
  checkLabels(zones);
  return { zones, unplacedPopulation: [...unplaced].sort() };
}
