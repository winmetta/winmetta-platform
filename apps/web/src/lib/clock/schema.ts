// What the Clock keeps in the browser (docs/clock.md §6): one `localStorage` key with a versioned
// JSON object, validated with Zod on read. Every field is optional so an older save still loads; a
// field that no longer exists (the old `appearance`) is dropped on read.
import { z } from 'zod';
import { defaultClockOptions, zoneFormats } from './format';
import { looks } from './platform';
import { validLatitude, validLongitude } from './sun';
import { cleanName, maxClocks } from './world';

export { backupKey, storageKey } from './keys';
export const stateVersion = 2;

export const lookChoices = ['auto', ...looks] as const;
export type LookChoice = (typeof lookChoices)[number];

/** Where the sun times are worked out: a place the visitor typed or the device gave. */
const locationSchema = z.object({
  how: z.enum(['device', 'manual']),
  latitude: z.number().refine(validLatitude),
  longitude: z.number().refine(validLongitude),
});

/** A clock the visitor added: `zone` is the entry's representative zone id (stored, never shown). */
const worldClockSchema = z.object({
  id: z.string().regex(/^[\w-]{1,40}$/),
  zone: z.string().min(1).max(64),
  // Cleaned again on read, so a hand-edited value cannot bring back what clean-up removes.
  name: z
    .string()
    .transform(cleanName)
    .transform((name) => name || undefined)
    .optional(),
});

const stateSchema = z.object({
  // Version 1 saves have no clocks and load as version 2.
  version: z.union([z.literal(1), z.literal(2)]).transform(() => stateVersion),
  look: z.enum(lookChoices).default('auto'),
  hours: z
    .union([z.literal(12), z.literal(24)])
    .default(defaultClockOptions.hours),
  seconds: z.boolean().default(defaultClockOptions.seconds),
  date: z.boolean().default(defaultClockOptions.date),
  zone: z.enum(zoneFormats).default(defaultClockOptions.zone),
  sun: z.boolean().default(true),
  location: locationSchema.optional(),
  clocks: z
    .array(worldClockSchema)
    .max(maxClocks - 1)
    .refine((list) => new Set(list.map((c) => c.id)).size === list.length)
    .default([]),
  /** The visitor's name for the current-location clock. */
  homeName: z
    .string()
    .transform(cleanName)
    .transform((name) => name || undefined)
    .optional(),
});

export type ClockState = z.infer<typeof stateSchema>;
export type WorldClock = z.infer<typeof worldClockSchema>;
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
