// The Burmese → English data source and client (docs/english-myanmar-dictionary.md §13), the counterpart of
// `../client.ts`. A backend gives the raw manifest and shard files; everything is parsed here. The manifest
// is probed first: a missing one means the release has no reverse files and the page hides the switch.
import { DictionaryError, MAX_QUERY_CHARS } from '../contract';
import { reverseCdnBackend } from '../cdn';
import { mockReverseBackend } from './mock';
import { scenarioFromSearch } from '../client';
import {
  parseReverseFile,
  parseReverseManifest,
  type ReverseManifest,
  type ReverseManifestFile,
  type ReverseSense,
} from './contract';
import { matchKey, keyLength } from './match-key';
import { MIN_QUERY } from './contract';
import { filesForKey, matchReverse, type ReverseMatch } from './match';

export interface ReverseBackend {
  manifest(): Promise<unknown>;
  shard(file: ReverseManifestFile): Promise<unknown>;
}

export interface ReverseAnswer {
  release: string;
  mock: boolean;
  match: ReverseMatch;
}

export interface ReverseClient {
  /** False when the release has no reverse files (or they cannot be read): the switch stays hidden. */
  available(): Promise<boolean>;
  lookup(query: string): Promise<ReverseAnswer>;
}

/**
 * `release` says which release the English files are, so a reverse manifest of another release is an
 * error, not an answer (reviews name the release, and the sense IDs must be the English view's).
 */
export function createReverseClient(
  backend: ReverseBackend,
  release: () => Promise<string>,
): ReverseClient {
  let manifestPromise: Promise<ReverseManifest> | null = null;
  const files = new Map<string, Promise<ReverseSense[]>>();

  const manifest = () => {
    manifestPromise ??= Promise.all([backend.manifest(), release()])
      .then(([raw, expected]) => {
        const parsed = parseReverseManifest(raw);
        if (parsed.release !== expected) throw new DictionaryError('error');
        return parsed;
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
      promise = backend
        .shard(file)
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
    available: () =>
      manifest().then(
        () => true,
        () => false,
      ),
    async lookup(query) {
      if ([...query.trim()].length > MAX_QUERY_CHARS)
        throw new DictionaryError('too-long');
      const m = await manifest();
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

/** The page's reverse client, made on first use. `release` is the English client's manifest release. */
export function reverseDictionary(
  release: () => Promise<string>,
): ReverseClient {
  shared ??= createReverseClient(
    dataUrl
      ? reverseCdnBackend(dataUrl)
      : mockReverseBackend({
          scenario: scenarioFromSearch(
            typeof location === 'undefined' ? '' : location.search,
            scenariosAllowed,
          ),
        }),
    release,
  );
  return shared;
}
