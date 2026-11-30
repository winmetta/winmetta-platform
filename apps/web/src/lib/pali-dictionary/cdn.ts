// The CDN backend (docs/pali-dictionary.md §6): fetches `index.json` and `sources.json` once, then the
// one shard file for the typed word. A request carries only the shard's first letters, never the word.
// A missing file (404) means no entry has that key; any other failure is an error the router handles.
import { toHeadwordNorm } from '@winmetta/pali-text';
import { LookupError, type LookupRequest } from './contract';
import {
  answerFromShard,
  indexSchema,
  shardFor,
  shardSchema,
  sourcesSchema,
  type Shard,
  type ShardIndex,
  type SourcesFile,
} from './shards';

export type Fetcher = (url: string) => Promise<Response>;

async function json<T>(
  fetcher: Fetcher,
  url: string,
  parse: (data: unknown) => T,
): Promise<T | null> {
  const response = await fetcher(url);
  if (response.status === 404) return null;
  if (!response.ok) throw new LookupError('error');
  try {
    return parse(await response.json());
  } catch {
    throw new LookupError('error');
  }
}

/** `base` is the folder holding `index.json`, `sources.json` and `s/` (no trailing slash needed). */
export function cdnBackend(
  base: string,
  fetcher: Fetcher = (url) => fetch(url),
) {
  const root = base.replace(/\/+$/, '');
  let meta: Promise<{ index: ShardIndex; sources: SourcesFile }> | null = null;
  const shards = new Map<string, Promise<Shard | null>>();

  const loadMeta = () => {
    meta ??= Promise.all([
      json(fetcher, `${root}/index.json`, (d) => indexSchema.parse(d)),
      json(fetcher, `${root}/sources.json`, (d) => sourcesSchema.parse(d)),
    ]).then(([index, sources]) => {
      if (!index || !sources) throw new LookupError('error');
      return { index, sources };
    });
    // A failed load is tried again on the next lookup.
    meta.catch(() => {
      meta = null;
    });
    return meta;
  };

  const loadShard = (stem: string) => {
    let pending = shards.get(stem);
    if (!pending) {
      pending = json(fetcher, `${root}/s/${stem}.json`, (d) =>
        shardSchema.parse(d),
      );
      shards.set(stem, pending);
      pending.catch(() => shards.delete(stem));
    }
    return pending;
  };

  return async (request: LookupRequest): Promise<unknown> => {
    const { index, sources } = await loadMeta();
    const { stem } = shardFor(toHeadwordNorm(request.q), index);
    const shard = await loadShard(stem);
    return answerFromShard(
      request,
      shard,
      sources,
      shard?.k ?? index.keyVersion,
    );
  };
}
