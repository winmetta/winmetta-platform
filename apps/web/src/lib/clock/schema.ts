// What the Clock keeps in the browser (docs/clock.md §6): one `localStorage` key with a versioned
// JSON object, validated with Zod on read. Every field is optional so an older save still loads.
import { z } from 'zod';
import { defaultClockOptions, zoneFormats } from './format';
import { looks } from './platform';
import { validLatitude, validLongitude } from './sun';

export { backupKey, storageKey } from './keys';
export const stateVersion = 1;

export const lookChoices = ['auto', ...looks] as const;
export const appearances = ['auto', 'light', 'dark'] as const;
export type LookChoice = (typeof lookChoices)[number];
export type Appearance = (typeof appearances)[number];

/** Where the sun times are worked out: a place the visitor typed or the device gave. */
const locationSchema = z.object({
  how: z.enum(['device', 'manual']),
  latitude: z.number().refine(validLatitude),
  longitude: z.number().refine(validLongitude),
});

const stateSchema = z.object({
  version: z.literal(stateVersion),
  look: z.enum(lookChoices).default('auto'),
  appearance: z.enum(appearances).default('auto'),
  hours: z
    .union([z.literal(12), z.literal(24)])
    .default(defaultClockOptions.hours),
  seconds: z.boolean().default(defaultClockOptions.seconds),
  date: z.boolean().default(defaultClockOptions.date),
  zone: z.enum(zoneFormats).default(defaultClockOptions.zone),
  sun: z.boolean().default(true),
  location: locationSchema.optional(),
});

export type ClockState = z.infer<typeof stateSchema>;
export type ClockLocation = z.infer<typeof locationSchema>;

export const defaultState = (): ClockState =>
  stateSchema.parse({ version: stateVersion });

export type ReadResult =
  | { status: 'empty'; state: ClockState }
  | { status: 'ok'; state: ClockState }
  | { status: 'broken'; state: ClockState; raw: string };

export function readState(raw: string | null): ReadResult {
  if (raw === null) return { status: 'empty', state: defaultState() };
  try {
    const parsed = stateSchema.safeParse(JSON.parse(raw));
    if (parsed.success) return { status: 'ok', state: parsed.data };
  } catch {
    /* Not JSON: handled below. */
  }
  return { status: 'broken', state: defaultState(), raw };
}

export const writeState = (state: ClockState): string => JSON.stringify(state);
