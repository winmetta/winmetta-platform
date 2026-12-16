// The shard files of the dictionary dataset (docs/pali-dictionary.md §6; the format is in
// winmetta/pali-myanmar-dictionaries docs/shards.md). Pure: finding a file, reading it and building
// the answer. Fetching is in `cdn.ts`. Parsing is strict: anything unexpected is an error.
import { toHeadwordNorm } from '@winmetta/pali-text';
import { z } from 'zod';
import type { LookupRequest, LookupResponse } from './contract';
import { compareSources } from './sources-info';

const CONSONANT = /[က-အ]/g;
/** A prefix suggestion needs two or more consonants (docs/pali-dictionary.md §4). */
const MIN_PREFIX_CONSONANTS = 2;
const MAX_RELATED = 8;

export const indexSchema = z.object({
  v: z.literal(1),
  keyVersion: z.number().int(),
  startPrefix: z.number().int().positive(),
  split: z.array(z.string()),
});

export const sourcesSchema = z.object({
  sources: z.array(
    z.object({
      id: z.string().min(1),
      title: z.string().min(1),
      author: z.string().nullish(),
      year: z.string().nullish(),
      license: z.string().min(1),
      rank: z.number().int(),
    }),
  ),
  licenses: z.record(
    z.string(),
    z.object({ name: z.string(), attribution: z.string().optional() }),
  ),
});

const entrySchema = z.object({
  s: z.string().min(1),
  d: z.string(),
  t: z.string().optional(),
  e: z.string().optional(),
  x: z.string().optional(),
  v: z.string().optional(),
  g: z.number().int().positive().optional(),
  q: z.enum(['ocr', 'incomplete']).optional(),
  l: z.string().optional(),
});

export const shardSchema = z.object({
  v: z.literal(1),
  k: z.number().int(),
  p: z.string(),
  w: z.array(
    z.tuple([
      z.string(),
      z.string(),
      z.string().nullable(),
      z.array(entrySchema).min(1),
    ]),
  ),
});

export type ShardIndex = z.infer<typeof indexSchema>;
export type SourcesFile = z.infer<typeof sourcesSchema>;
export type Shard = z.infer<typeof shardSchema>;

/** The file stem of a prefix: its code points in hex joined by `-`, `_` for an exact-key shard. */
export function shardStem(prefix: string, exact: boolean): string {
  const stem = Array.from(prefix, (ch) => ch.codePointAt(0)!.toString(16)).join(
    '-',
  );
  return exact ? `${stem}_` : stem;
}

/** The shard that can hold `key` (the rule in the dataset's docs/shards.md, step 1 to 4). */
export function shardFor(
  key: string,
  index: Pick<ShardIndex, 'startPrefix' | 'split'>,
): { prefix: string; stem: string } {
  const split = new Set(index.split);
  let prefix = key.slice(0, index.startPrefix);
  let exact = false;
  while (split.has(prefix)) {
    if (key.length === prefix.length) {
      exact = true;
      break;
    }
    prefix = key.slice(0, prefix.length + 1);
  }
  return { prefix, stem: shardStem(prefix, exact) };
}

const consonants = (key: string) => key.match(CONSONANT)?.length ?? 0;

type Group = Shard['w'][number];

function find(shard: Shard | null, q: string, key: string, only?: string[]) {
  // Filter first, so a word found only in other dictionaries cannot hide a looser match in a chosen one.
  const words = (shard?.w ?? [])
    .map(([wordKey, headword, iast, entries]): Group => [
      wordKey,
      headword,
      iast,
      entries.filter((entry) => !only || only.includes(entry.s)),
    ])
    .filter(([, , , entries]) => entries.length > 0);
  const canonical = q.normalize('NFC');
  const exact = words.filter(([, headword]) => headword === canonical);
  if (exact.length > 0) return { kind: 'exact' as const, hits: exact };
  const loose = words.filter(([wordKey]) => wordKey === key);
  if (loose.length > 0) return { kind: 'loose' as const, hits: loose };
  // The shard holds only keys that start with its prefix, so a shorter key sees too little.
  if (
    shard &&
    key.length >= shard.p.length &&
    consonants(key) >= MIN_PREFIX_CONSONANTS
  ) {
    const prefix = words.filter(([wordKey]) => wordKey.startsWith(key));
    if (prefix.length > 0) return { kind: 'prefix' as const, hits: prefix };
  }
  return { kind: 'none' as const, hits: [] as Group[] };
}

/** The answer for `request` from its shard (`null` when no file exists: no entry has that key). */
export function answerFromShard(
  request: LookupRequest,
  shard: Shard | null,
  sourcesFile: SourcesFile,
  keyVersion: number,
): LookupResponse {
  const key = toHeadwordNorm(request.q);
  const found = find(shard, request.q, key, request.sources);
  const only = request.sources;
  const info = new Map(sourcesFile.sources.map((s) => [s.id, s]));
  const rank = (id: string) => info.get(id)?.rank ?? Number.MAX_SAFE_INTEGER;

  const groups = found.hits
    .map(([, headword, iast, entries]) => ({
      headword,
      headwordIast: iast || undefined,
      entries: entries
        .filter((entry) => !only || only.includes(entry.s))
        .map((entry) => ({
          sourceId: entry.s,
          pos: entry.t,
          etymology: entry.e,
          definitionText: entry.d,
          english: entry.x || undefined,
          volumeCode: entry.v,
          printedPage: entry.g,
          quality: entry.q ?? ('proofed' as const),
          licenseId: entry.l ?? info.get(entry.s)?.license ?? 'unknown',
        }))
        .sort((a, b) => compareSources(a.sourceId, b.sourceId, rank)),
    }))
    .filter((group) => group.entries.length > 0)
    .slice(0, request.limit ?? 20);

  const shown = new Set(groups.map((group) => group.headword));
  const related =
    found.kind === 'none' || !shard
      ? []
      : shard.w
          .filter(
            ([wordKey, headword]) =>
              !shown.has(headword) && wordKey.startsWith(key.slice(0, 2)),
          )
          .slice(0, MAX_RELATED)
          .map(([, headword]) => headword);

  return {
    v: 1,
    q: request.q,
    keyVersion,
    via: 'cdn',
    matchKind: groups.length > 0 ? found.kind : 'none',
    groups,
    related,
    sources: sourcesUsed(groups, info, sourcesFile.licenses),
    mock: false,
  };
}

function sourcesUsed(
  groups: LookupResponse['groups'],
  info: Map<string, SourcesFile['sources'][number]>,
  licenses: SourcesFile['licenses'],
): LookupResponse['sources'] {
  const used = new Map<string, Set<string>>();
  for (const group of groups)
    for (const entry of group.entries) {
      const set = used.get(entry.sourceId) ?? new Set<string>();
      set.add(entry.licenseId);
      used.set(entry.sourceId, set);
    }
  const rankOf = (id: string) => info.get(id)?.rank ?? Number.MAX_SAFE_INTEGER;
  return [...used.entries()]
    .sort(([a], [b]) => compareSources(a, b, rankOf))
    .map(([id, ids]) => {
      const source = info.get(id);
      if (!source) return null;
      // Every licence an answer shows must show its attribution (docs/pali-dictionary.md §5).
      const attribution = [
        ...new Set(
          [source.license, ...ids]
            .map((licenseId) => licenses[licenseId]?.attribution)
            .filter((text): text is string => Boolean(text)),
        ),
      ].join(' · ');
      const year = Number.parseInt(source.year ?? '', 10);
      return {
        sourceId: source.id,
        title: source.title,
        author: source.author ?? undefined,
        year: Number.isFinite(year) ? year : undefined,
        licenseId: [...new Set([source.license, ...ids])].join(', '),
        attribution: attribution || undefined,
      };
    })
    .filter((s): s is NonNullable<typeof s> => s !== null);
}
