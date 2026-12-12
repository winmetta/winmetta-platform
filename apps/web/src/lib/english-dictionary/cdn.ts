// The static-file data source (docs/english-myanmar-dictionary.md §6): `<base>/manifest.json` and one file
// per letter. A request names a letter file, never the typed word. Files are kept in the Cache Storage
// under their versioned address, so "Clear" in Settings can really remove them.
import type { Backend } from './client';
import type { ManifestFile } from './contract';
import type { ReverseManifestFile } from './reverse/contract';
import type { ReverseBackend } from './reverse/client';

export const CACHE_NAME = 'winmetta-english-myanmar-dictionary';

export interface CacheLike {
  match(url: string): Promise<Response | undefined>;
  put(url: string, response: Response): Promise<void>;
}
export interface CacheStorageLike {
  open(name: string): Promise<CacheLike>;
  delete(name: string): Promise<boolean>;
}

const join = (base: string, file: string) =>
  `${base.replace(/\/+$/, '')}/${file}`;

/** A fetch that keeps a file in the Cache Storage under its address (shared by both directions). */
function cachedGetter(fetcher: typeof fetch, storage: CacheStorageLike | null) {
  return async (url: string): Promise<unknown> => {
    let cache: CacheLike | null;
    try {
      cache = (await storage?.open(CACHE_NAME)) ?? null;
      const hit = await cache?.match(url);
      if (hit) return await hit.json();
    } catch {
      cache = null; // A blocked or full cache must not stop the page.
    }
    const response = await fetcher(url);
    if (!response.ok) throw new Error(`${response.status} for a data file`);
    // Only a body that is JSON is kept, so a bad file is fetched again instead of cached.
    const data: unknown = await response.json();
    try {
      await cache?.put(url, new Response(JSON.stringify(data)));
    } catch {
      /* The file is just fetched again next time. */
    }
    return data;
  };
}

const defaultFetch: typeof fetch = (...args) => fetch(...args);
const defaultStorage = (): CacheStorageLike | null =>
  typeof caches === 'undefined' ? null : caches;

export function cdnBackend(
  base: string,
  fetcher: typeof fetch = defaultFetch,
  storage: CacheStorageLike | null = defaultStorage(),
): Backend {
  const get = cachedGetter(fetcher, storage);
  return {
    manifest: () => get(join(base, 'manifest.json')),
    letter: (file: ManifestFile) => get(join(base, file.file)),
  };
}

/**
 * The Burmese → English files, in the release folder's `reverse/` (docs §13).
 * Revalidate the manifest on retries. Persist only the shard files in Cache Storage.
 */
export function reverseCdnBackend(
  base: string,
  fetcher: typeof fetch = defaultFetch,
  storage: CacheStorageLike | null = defaultStorage(),
): ReverseBackend {
  const get = cachedGetter(fetcher, storage);
  return {
    manifest: async () => {
      const response = await fetcher(join(base, 'reverse/manifest.json'), {
        cache: 'no-cache',
      });
      if (response.status === 404 || response.status === 410) return undefined;
      if (!response.ok) throw new Error(`${response.status} for a data file`);
      return response.json();
    },
    shard: (file: ReverseManifestFile) =>
      get(join(base, `reverse/${file.file}`)),
  };
}

/** Removes the cached dictionary files. Returns false when the browser has no Cache Storage or refuses. */
export async function clearDictionaryCache(
  storage: CacheStorageLike | null = typeof caches === 'undefined'
    ? null
    : caches,
): Promise<boolean> {
  if (!storage) return true; // Nothing was ever cached.
  try {
    await storage.delete(CACHE_NAME);
    return true;
  } catch {
    return false;
  }
}
