import { describe, expect, it } from 'vitest';
import {
  buildWorldZones,
  parseLinks,
  parseZoneNow,
  parseZoneTab,
  pickAbbreviation,
  type BuildInput,
} from './world-zones-build';

const hour = 60;
// Fixed offsets in minutes, standing in for luxon: a zone, or [winter, summer] switching in April.
const offsets: Record<string, number | [number, number]> = {
  'A/East': -300,
  'A/East2': -300,
  'A/Summer': [-360, -300],
  'B/Summer': [-360, -300],
  'C/Odd': 90,
  'Antarctica/Base': 0,
  'Africa/Plain': 0,
};
const offsetAt: BuildInput['offsetAt'] = (zone, ms) => {
  const value = offsets[zone];
  if (value === undefined) throw new Error(`no fixture for ${zone}`);
  if (typeof value === 'number') return value;
  return new Date(ms).getUTCMonth() >= 3 ? value[1] : value[0];
};

const base: BuildInput = {
  zoneNow: parseZoneNow(
    '# comment\nUS\t+40-074\tA/East\tEastern\nCA\t+45-075\tA/Summer\tCentral\nCA\t+45-075\tB/Summer\tCentral Canada\n',
  ),
  zoneTab: parseZoneTab(
    '#\nUS\t+40-074\tA/East\nCU\t+23-082\tA/East2\tCuba\nCA\t+45-075\tA/Summer\nMX\t+19-099\tB/Summer\n',
  ),
  links: new Map(),
  offsetAt,
  genericName: (zone) => `Name of ${zone}`,
  abbreviations: () => ['GMT+1', 'GMT+2'],
  population: new Map(),
  from: Date.UTC(2026, 0, 1),
  to: Date.UTC(2027, 0, 1),
};

describe('parsers', () => {
  it('reads zonenow.tab rows and skips comments', () => {
    expect(parseZoneNow('# x\n\nXX\t+1+1\tA/B\tNote\n')).toEqual([
      { zone: 'A/B', comment: 'Note' },
    ]);
  });
  it('reads zone.tab rows', () => {
    expect(parseZoneTab('# x\nAQ\t-1-1\tAntarctica/Troll\tNote\n')).toEqual([
      { country: 'AQ', zone: 'Antarctica/Troll' },
    ]);
  });
  it('reads Link lines as alias to target', () => {
    expect(
      parseLinks('# x\nLink\tAsia/Kolkata\tAsia/Calcutta\nZone x\n'),
    ).toEqual(new Map([['Asia/Calcutta', 'Asia/Kolkata']]));
  });
  it('rejects an unreadable row', () => {
    expect(() => parseZoneTab('US\n')).toThrow(/Unreadable/);
  });
});

describe('pickAbbreviation', () => {
  it('keeps real abbreviations, joined when they differ', () => {
    expect(pickAbbreviation(['PST', 'PDT'])).toBe('PST/PDT');
    expect(pickAbbreviation(['GMT', 'GMT'])).toBe('GMT');
  });
  it('drops offset forms', () => {
    expect(pickAbbreviation(['GMT+8', 'GMT+8'])).toBeUndefined();
    expect(pickAbbreviation(['PST', 'GMT-7'])).toBeUndefined();
  });
});

describe('buildWorldZones', () => {
  it('merges rows that agree and places zone.tab zones and countries', () => {
    // A/Summer and B/Summer behave alike, so one entry.
    const { zones } = buildWorldZones(base);
    expect(zones.map((z) => z.zone)).toEqual(['A/Summer', 'A/East']);
    const east = zones.find((z) => z.zone === 'A/East')!;
    expect(east.members).toEqual(['A/East', 'A/East2']);
    expect(east.countries).toEqual(['CU', 'US']);
    expect(east.offsets).toEqual([-5 * hour, -5 * hour]);
    const summer = zones.find((z) => z.zone === 'A/Summer')!;
    expect(summer.members).toEqual(['A/Summer', 'B/Summer']);
    expect(summer.offsets).toEqual([-6 * hour, -5 * hour]);
  });

  it('orders countries by people, then names the entry after its biggest zone', () => {
    const { zones } = buildWorldZones({
      ...base,
      population: new Map([
        ['A/East2', new Map([['CU', 900]])],
        ['A/East', new Map([['US', 100]])],
      ]),
    });
    const east = zones.find((z) => z.members.includes('A/East'))!;
    expect(east.countries).toEqual(['CU', 'US']);
    expect(east.zone).toBe('A/East2');
    expect(east.name).toBe('Name of A/East2');
  });

  it('places a city by its old name through a link', () => {
    const { zones, unplacedPopulation } = buildWorldZones({
      ...base,
      links: new Map([['Old/East', 'A/East']]),
      population: new Map([
        ['Old/East', new Map([['CU', 5]])],
        ['Nowhere/Zone', new Map([['US', 5]])],
      ]),
    });
    expect(zones.find((z) => z.members.includes('A/East'))!.countries[0]).toBe(
      'CU',
    );
    expect(unplacedPopulation).toEqual(['Nowhere/Zone']);
  });

  it('adds a country that has no zone.tab row', () => {
    const { zones } = buildWorldZones({
      ...base,
      extraCountries: { XK: 'A/East' },
    });
    expect(zones.find((z) => z.zone === 'A/East')!.countries).toContain('XK');
    expect(() =>
      buildWorldZones({ ...base, extraCountries: { XK: 'No/Where' } }),
    ).toThrow(/unknown zone/);
  });

  it('lets a zone join an entry without adding its country', () => {
    const { zones } = buildWorldZones({ ...base, noCountry: ['A/East2'] });
    const east = zones.find((z) => z.zone === 'A/East')!;
    expect(east.members).toContain('A/East2');
    expect(east.countries).toEqual(['US']);
  });

  it('hides entries only Antarctic stations use', () => {
    const { zones } = buildWorldZones({
      ...base,
      zoneNow: [...base.zoneNow, { zone: 'Antarctica/Base', comment: '' }],
      zoneTab: [...base.zoneTab, { country: 'AQ', zone: 'Antarctica/Base' }],
    });
    expect(zones.find((z) => z.zone === 'Antarctica/Base')!.hidden).toBe(true);
    expect(zones.filter((z) => z.hidden)).toHaveLength(1);
  });

  it('keeps an abbreviation only when Intl has one', () => {
    const { zones } = buildWorldZones({
      ...base,
      abbreviations: () => ['EST', 'EDT'],
    });
    expect(zones[0]!.abbreviation).toBe('EST/EDT');
    expect(buildWorldZones(base).zones[0]!.abbreviation).toBeUndefined();
  });

  it('fails when a zone.tab zone agrees with no zonenow.tab row', () => {
    expect(() =>
      buildWorldZones({
        ...base,
        zoneTab: [...base.zoneTab, { country: 'XX', zone: 'C/Odd' }],
      }),
    ).toThrow(/C\/Odd \(XX\)/);
  });

  it('gives the smaller of two entries with one name its city, so none read the same', () => {
    const { zones } = buildWorldZones({
      ...base,
      zoneNow: [
        { zone: 'A/East', comment: '' },
        { zone: 'Africa/Plain', comment: '' },
      ],
      zoneTab: [
        { country: 'US', zone: 'A/East' },
        { country: 'US', zone: 'A/East2' },
        { country: 'US', zone: 'Africa/Plain' },
      ],
      genericName: () => 'Same Time',
    });
    expect(zones.map((z) => z.name).sort()).toEqual([
      'Same Time',
      'Same Time (Plain)',
    ]);
  });
});
