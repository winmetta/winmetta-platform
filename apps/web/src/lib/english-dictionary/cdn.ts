// The static-file data source (docs/english-myanmar-dictionary.md §6): `<base>/manifest.json` and one file
// per letter. A request names a letter file, never the typed word. Files are kept in the Cache Storage
// under their versioned address, so "Clear" in Settings can really remove them.
import type { Backend } from './client';
import type { ManifestFile } from './contract';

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

export function cdnBackend(
  base: string,
  fetcher: typeof fetch = (...args) => fetch(...args),
  storage: CacheStorageLike | null = typeof caches === 'undefined'
    ? null
    : caches,
): Backend {
  const get = async (url: string): Promise<unknown> => {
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
  return {
    manifest: () => get(join(base, 'manifest.json')),
    letter: (file: ManifestFile) => get(join(base, file.file)),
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
