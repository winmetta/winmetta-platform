// Rebuilds src/lib/clock/zone-points.generated.json: one [latitude, longitude] point per time zone, for the
// Clock mini app's approximate sunrise and sunset (docs/clock.md §5). It reads the tz database that
// ships with the machine (public domain), so it needs no network:
//
//   node scripts/generate-zone-points.mjs [/usr/share/zoneinfo]
//
// zone.tab gives each zone's point (a city in it) and tzdata.zi lists the old names that point at the
// same zone (Asia/Calcutta for Asia/Kolkata), which some browsers still report. Commit the result.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = process.argv[2] ?? '/usr/share/zoneinfo';
const out = fileURLToPath(
  new URL('../src/lib/clock/zone-points.generated.json', import.meta.url),
);

// "+4230+00131" or "+423012+0013145": sign, degrees, minutes[, seconds], to decimal degrees.
function parse(part, degreeDigits) {
  const sign = part[0] === '-' ? -1 : 1;
  const digits = part.slice(1);
  const degrees = Number(digits.slice(0, degreeDigits));
  const minutes = Number(digits.slice(degreeDigits, degreeDigits + 2));
  const seconds = Number(digits.slice(degreeDigits + 2) || 0);
  return sign * (degrees + minutes / 60 + seconds / 3600);
}

const points = {};
for (const line of readFileSync(`${dir}/zone.tab`, 'utf8').split('\n')) {
  if (!line || line.startsWith('#')) continue;
  const [, coordinates, zone] = line.split('\t');
  const match = /^([+-]\d+)([+-]\d+)$/.exec(coordinates);
  if (!match) throw new Error(`Unreadable coordinates: ${line}`);
  const [, lat, lon] = match;
  const round = (n) => Math.round(n * 100) / 100;
  points[zone] = [round(parse(lat, 2)), round(parse(lon, 3))];
}
// "L Asia/Kolkata Asia/Calcutta": the second name is an alias of the first.
for (const line of readFileSync(`${dir}/tzdata.zi`, 'utf8').split('\n')) {
  const [kind, target, alias] = line.split(' ');
  if (kind === 'L' && points[target] && !points[alias]) {
    points[alias] = points[target];
  }
}
const sorted = Object.fromEntries(
  Object.entries(points).sort(([a], [b]) => a.localeCompare(b)),
);
// One zone per line, written the way Prettier formats JSON, so the file is small and diffs are readable.
const rows = Object.entries(sorted).map(
  ([zone, [lat, lon]]) => `  ${JSON.stringify(zone)}: [${lat}, ${lon}]`,
);
writeFileSync(out, `{\n${rows.join(',\n')}\n}\n`);
console.log(`${Object.keys(sorted).length} zones written to ${out}`);
