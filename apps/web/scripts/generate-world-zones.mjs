// Rebuilds src/lib/clock/world-zones.generated.json: the time zone entries of the world clock's picker
// (docs/world-clock.md §3). Needs two downloads, so it is run by hand and the result committed:
//
//   node scripts/generate-world-zones.mjs --tzdb DIR --geonames DIR [--check]
//
// --tzdb      the tz database source release (https://data.iana.org/time-zones/releases/): zonenow.tab,
//             zone.tab, backward and version (public domain).
// --geonames  GeoNames dumps (https://download.geonames.org/export/dump/, CC BY 4.0): cities15000.txt,
//             used only to order each entry's countries by the people living in its cities.
// --check     write nothing; exit 1 if the committed file differs (for a new tz database release).
//
// The grouping logic is in src/lib/clock/world-zones-build.ts, which has unit tests.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { DateTime } from 'luxon';
import {
  buildWorldZones,
  parseLinks,
  parseZoneNow,
  parseZoneTab,
} from '../src/lib/clock/world-zones-build.ts';

const args = process.argv.slice(2);
const option = (name) => {
  const at = args.indexOf(name);
  return at === -1 ? undefined : args[at + 1];
};
const tzdb = option('--tzdb');
const geonames = option('--geonames');
if (!tzdb || !geonames) {
  console.error(
    'Usage: generate-world-zones.mjs --tzdb DIR --geonames DIR [--check]',
  );
  process.exit(2);
}
const out = fileURLToPath(
  new URL('../src/lib/clock/world-zones.generated.json', import.meta.url),
);

const read = (dir, file) => readFileSync(`${dir}/${file}`, 'utf8');

// Cities by zone and country (columns: 8 country, 14 population, 17 time zone).
const population = new Map();
for (const line of read(geonames, 'cities15000.txt').split('\n')) {
  if (!line) continue;
  const cols = line.split('\t');
  const [country, people, zone] = [cols[8], Number(cols[14]), cols[17]];
  if (!country || !zone) continue;
  const byCountry = population.get(zone) ?? new Map();
  byCountry.set(country, (byCountry.get(country) ?? 0) + people);
  population.set(zone, byCountry);
}

const offsetAt = (zone, ms) => DateTime.fromMillis(ms, { zone }).offset;
const format = (zone, options) =>
  new Intl.DateTimeFormat('en-US', { timeZone: zone, ...options });
const part = (formatter, instant) =>
  formatter.formatToParts(instant).find((p) => p.type === 'timeZoneName')
    ?.value ?? '';
const january = new Date(Date.UTC(2026, 0, 15, 12));
const july = new Date(Date.UTC(2026, 6, 15, 12));

const { zones, unplacedPopulation } = buildWorldZones({
  zoneNow: parseZoneNow(read(tzdb, 'zonenow.tab')),
  zoneTab: parseZoneTab(read(tzdb, 'zone.tab')),
  links: parseLinks(read(tzdb, 'backward')),
  offsetAt,
  genericName: (zone) =>
    part(format(zone, { timeZoneName: 'longGeneric' }), january),
  abbreviations: (zone) => {
    const short = format(zone, { timeZoneName: 'short' });
    return [part(short, january), part(short, july)];
  },
  population,
  // Crimea is in the entry its clocks follow, but no country is named for it (decided 2026-12-13), and
  // Kosovo, which has no row in the tz database, is not added: the entry shows only the zone name there.
  noCountry: ['Europe/Simferopol'],
  from: Date.UTC(2026, 0, 1),
  to: Date.UTC(2030, 11, 31),
});

// Country names from Intl, except where its wording is unwanted (AGENTS.md: say "Myanmar", not "Burma").
const names = new Intl.DisplayNames('en', { type: 'region' });
const overrides = { MM: 'Myanmar', HK: 'Hong Kong', MO: 'Macao' };
const countries = {};
for (const code of new Set(zones.flatMap((z) => z.countries)))
  countries[code] = overrides[code] ?? names.of(code);

const sortedCountries = Object.fromEntries(
  Object.entries(countries).sort(([a], [b]) => a.localeCompare(b)),
);
// One zone per line, like zone-points.generated.json, so a new release shows as a small diff.
const text =
  '{\n' +
  `  "tzdb": ${JSON.stringify(read(tzdb, 'version').trim())},\n` +
  `  "countries": ${JSON.stringify(sortedCountries)},\n` +
  '  "zones": [\n' +
  zones.map((z) => `    ${JSON.stringify(z)}`).join(',\n') +
  '\n  ]\n}\n';

if (unplacedPopulation.length)
  console.warn(
    `Cities in zones outside every entry (ignored): ${unplacedPopulation.join(', ')}`,
  );

if (args.includes('--check')) {
  if (readFileSync(out, 'utf8') !== text) {
    console.error('world-zones.generated.json is out of date');
    process.exit(1);
  }
  console.log('world-zones.generated.json is up to date');
} else {
  writeFileSync(out, text);
  console.log(
    `Wrote ${zones.length} entries (${zones.filter((z) => z.hidden).length} hidden)`,
  );
}
