// The data contract of the English–Myanmar Dictionary (docs/english-myanmar-dictionary.md §6): a manifest
// and one file per first letter, with senses in alphabetical order. The shapes are this page's proposal
// for the data repository's build step (stage 1, not done yet); the client checks what it uses and treats
// anything unexpected as an error, never as "no result".
import { z } from 'zod';

/** A word is expected; the data's headwords are short (docs §2.3). */
export const MAX_QUERY_CHARS = 64;
/** Senses on one page of the A–Z browser (docs §2.2). */
export const PAGE_SIZE = 50;
/** The most "Also matches" headwords offered. */
export const MAX_RELATED = 12;

/** `a` to `z`, and `other` for a headword that does not start with a letter. */
export const LETTERS = [
  ...'abcdefghijklmnopqrstuvwxyz'.split(''),
  'other',
] as const;
export type Letter = (typeof LETTERS)[number];

export const isLetter = (value: string): value is Letter =>
  (LETTERS as readonly string[]).includes(value);

export const senseSchema = z.object({
  /** The lowercase hexadecimal of the headword's UTF-8 bytes, a dash and the sense index (docs §4). */
  id: z.string().regex(/^[0-9a-f]+-\d+$/),
  headword: z.string().min(1),
  index: z.number().int().min(0),
  pos: z.string().min(1),
  english: z.string().min(1),
  /** The Burmese translation. Null when the model was unsure. */
  burmese: z.string().nullable(),
  /** The Burmese explanation. */
  explanation: z.string().nullable(),
  note: z.string().nullable(),
  /** The record's `review_status`. Only `reviewed` is ever shown as checked. */
  status: z.string().min(1),
});

const letterFileSchema = z.object({
  v: z.literal(1),
  release: z.string().min(1),
  letter: z.enum(LETTERS),
  senses: z.array(senseSchema),
});

const manifestSchema = z.object({
  v: z.literal(1),
  /** The release tag, for example `v0.1.0`. Sent with every review. */
  release: z.string().min(1),
  /** True for the sample data of the mock; the page says so. */
  mock: z.boolean().default(false),
  /** Present in releases that declare whether the reverse index is published. */
  reverse: z.boolean().optional(),
  files: z
    .array(
      z.object({
        letter: z.enum(LETTERS),
        /** A letter split by its second letter lists several files; `prefix` is what its headwords start with. */
        prefix: z.string().optional(),
        file: z.string().min(1),
        senses: z.number().int().min(0),
      }),
    )
    .min(1),
});

export type Sense = z.infer<typeof senseSchema>;
export type LetterFile = z.infer<typeof letterFileSchema>;
export type Manifest = z.infer<typeof manifestSchema>;
export type ManifestFile = Manifest['files'][number];

/** What can go wrong, as the fixed words the page and the events use. */
export type IssueKind = 'error' | 'too-long';

export class DictionaryError extends Error {
  readonly kind: IssueKind;
  // No parameter property: the reviews Lambda's tests load this file with Node's type stripping.
  constructor(kind: IssueKind) {
    super(`dictionary failed: ${kind}`);
    this.kind = kind;
  }
}

export function parseManifest(data: unknown): Manifest {
  const parsed = manifestSchema.safeParse(data);
  if (!parsed.success) throw new DictionaryError('error');
  return parsed.data;
}

export function parseLetterFile(data: unknown): LetterFile {
  const parsed = letterFileSchema.safeParse(data);
  if (!parsed.success) throw new DictionaryError('error');
  return parsed.data;
}

/** The data's sense ID: the lowercase hexadecimal of the headword's UTF-8 bytes, a dash and the index. */
export function senseId(headword: string, index: number): string {
  const hex = [...new TextEncoder().encode(headword)]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
  return `${hex}-${index}`;
}
