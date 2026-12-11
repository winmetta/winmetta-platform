// The data contract of the Burmese → English direction (docs/english-myanmar-dictionary.md §13): a manifest
// and prefix shards built by the data repository (`src/reverse_files.py`). A shard holds complete sense
// records, the English letter files' own, each with `m`: its match-key entries in that shard. The client
// checks what it uses and treats anything unexpected as an error, never as "no result".
import { z } from 'zod';
import { DictionaryError, senseSchema } from '../contract';

/** The match key rule this page was built for (`match-key.ts`, `src/match_key.py` in the data repository). */
export const KEY_VERSION = 1;
/** Fewest code points of a typed key that pick one shard. */
export const MIN_QUERY = 2;
/** Most shards one lookup reads (a key shorter than a shard's prefix could span several). */
export const MAX_FILES = 4;
/** Headwords shown first, and the most after "Show more" (docs §13). */
export const FIRST_GROUPS = 8;
export const MAX_GROUPS = 40;

/** An entry of a sense: its key, its key without a trailing particle, and 0 (a gloss alternative) or 1 (a word inside it). */
const entrySchema = z.tuple([
  z.string().min(1),
  z.string().min(1),
  z.union([z.literal(0), z.literal(1)]),
]);

const reverseSenseSchema = senseSchema.extend({
  m: z.array(entrySchema).min(1),
});

const reverseFileSchema = z.object({
  v: z.literal(1),
  keyVersion: z.literal(KEY_VERSION),
  release: z.string().min(1),
  prefix: z.string().min(1),
  senses: z.array(reverseSenseSchema),
});

const reverseManifestSchema = z.object({
  v: z.literal(1),
  keyVersion: z.literal(KEY_VERSION),
  /** The release tag, the same as the English manifest's (checked by the client). */
  release: z.string().min(1),
  mock: z.boolean().default(false),
  minQuery: z.number().int().min(1),
  files: z
    .array(
      z.object({
        /** What the keys of this shard start with. */
        prefix: z.string().min(1),
        /** Keys exactly as long as `prefix`, in a split prefix; a lookup never needs it. */
        rest: z.boolean().optional(),
        file: z.string().regex(/^[0-9a-z_]+\.json$/),
        senses: z.number().int().min(0),
      }),
    )
    .min(1),
});

export type ReverseSense = z.infer<typeof reverseSenseSchema>;
export type ReverseFile = z.infer<typeof reverseFileSchema>;
export type ReverseManifest = z.infer<typeof reverseManifestSchema>;
export type ReverseManifestFile = ReverseManifest['files'][number];

export function parseReverseManifest(data: unknown): ReverseManifest {
  const parsed = reverseManifestSchema.safeParse(data);
  if (!parsed.success) throw new DictionaryError('error');
  return parsed.data;
}

export function parseReverseFile(data: unknown): ReverseFile {
  const parsed = reverseFileSchema.safeParse(data);
  if (!parsed.success) throw new DictionaryError('error');
  return parsed.data;
}
