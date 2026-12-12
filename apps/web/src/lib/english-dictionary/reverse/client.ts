// The Burmese → English data source and client (docs/english-myanmar-dictionary.md §13), the counterpart of
// `../client.ts`. A backend gives the raw manifest and shard files; everything is parsed here. Only an
// explicit `reverse: false` in the English manifest confirms absence; other manifest failures can be retried.
import { DictionaryError, MAX_QUERY_CHARS } from '../contract';
import { reverseCdnBackend } from '../cdn';
import { mockReverseBackend } from './mock';
import { dictionary, scenarioFromSearch } from '../client';
import {
  MIN_QUERY,
  parseReverseFile,
  parseReverseManifest,
  type ReverseManifest,
  type ReverseManifestFile,
  type ReverseSense,
} from './contract';
import { matchKey, keyLength } from './match-key';
import { filesForKey, matchReverse, type ReverseMatch } from './match';

const MAX_PARALLEL_DOWNLOADS = 4;

export interface ReverseBackend {
  /** An undefined response is unconfirmed and stays retryable; only the release flag confirms absence. */
  manifest(): Promise<unknown>;
  shard(file: ReverseManifestFile): Promise<unknown>;
}

export interface ReverseAnswer {
  release: string;
  mock: boolean;
  match: ReverseMatch;
}

export type ReverseAvailability = 'available' | 'missing' | 'error';

export interface ReverseClient {
  availability(): Promise<ReverseAvailability>;
  lookup(query: string): Promise<ReverseAnswer>;
}

/**
 * `release` says which release the English files are, so a reverse manifest of another release is an
 * error, not an answer (reviews name the release, and the sense IDs must be the English view's).
 */
export function createReverseClient(
  backend: ReverseBackend,
  release: () => Promise<{ release: string; reverse?: boolean }>,
): ReverseClient {
  let manifestPromise: Promise<ReverseManifest | null> | null = null;
  const files = new Map<string, Promise<ReverseSense[]>>();
  let activeDownloads = 0;
  const waiting: Array<() => void> = [];

  // All lookups on this client share the limit, including lookups started before an earlier one finishes.
  const download = async (file: ReverseManifestFile) => {
    if (activeDownloads === MAX_PARALLEL_DOWNLOADS)
      await new Promise<void>((resume) => waiting.push(resume));
    else activeDownloads++;
    try {
      return await backend.shard(file);
    } finally {
      const next = waiting.shift();
      if (next)
        next(); // Pass this slot directly to the next queued download.
      else activeDownloads--;
    }
  };

  const manifest = () => {
    manifestPromise ??= release()
      .then((published) => {
        if (published.reverse === false) return null;
        return backend.manifest().then((raw) => {
          // Older releases do not declare reverse availability. Probe them so
          // an already-published index remains usable, but never infer absence
          // from a missing manifest response (CDN 403s may be rewritten to 404).
          if (raw === undefined) throw new DictionaryError('error');
          const parsed = parseReverseManifest(raw);
          if (parsed.release !== published.release)
            throw new DictionaryError('error');
          return parsed;
        });
      })
      .catch((error: unknown) => {
        manifestPromise = null;
        throw error instanceof DictionaryError
          ? error
          : new DictionaryError('error');
      });
    return manifestPromise;
  };

  const load = (file: ReverseManifestFile, expected: string) => {
    let promise = files.get(file.file);
    if (!promise) {
      promise = download(file)
        .then((data) => {
          const parsed = parseReverseFile(data);
          if (parsed.release !== expected) throw new DictionaryError('error');
          return parsed.senses;
        })
        .catch((error: unknown) => {
          files.delete(file.file);
          throw error instanceof DictionaryError
            ? error
            : new DictionaryError('error');
        });
      files.set(file.file, promise);
    }
    return promise;
  };

  return {
    availability: () =>
      manifest().then(
        (value) => (value ? 'available' : 'missing'),
        () => 'error',
      ),
    async lookup(query) {
      if ([...query.trim()].length > MAX_QUERY_CHARS)
        throw new DictionaryError('too-long');
      const m = await manifest();
      if (!m) throw new DictionaryError('error');
      const key = matchKey(query);
      if (keyLength(key) < Math.max(MIN_QUERY, m.minQuery))
        return {
          release: m.release,
          mock: m.mock,
          match: matchReverse([], query),
        };
      const senses = (
        await Promise.all(
          filesForKey(m, key).map((file) => load(file, m.release)),
        )
      ).flat();
      return {
        release: m.release,
        mock: m.mock,
        match: matchReverse(senses, query),
      };
    },
  };
}

const dataUrl: string = import.meta.env.PUBLIC_ENGLISH_DICT_DATA_URL ?? '';
const scenariosAllowed =
  import.meta.env.DEV ||
  import.meta.env.PUBLIC_ENGLISH_DICT_MOCK_SCENARIOS === 'true';

let shared: ReverseClient | null = null;

/** The page's reverse client, made on first use. */
export function reverseDictionary(): ReverseClient {
  shared ??= createReverseClient(
    dataUrl
      ? reverseCdnBackend(dataUrl)
      : mockReverseBackend({
          scenario: scenarioFromSearch(
            typeof location === 'undefined' ? '' : location.search,
            scenariosAllowed,
          ),
        }),
    () =>
      dictionary()
        .manifest()
        .then(({ release, reverse }) => ({ release, reverse })),
  );
  return shared;
}
