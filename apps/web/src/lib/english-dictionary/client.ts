// The one place the page asks for data (docs/english-myanmar-dictionary.md §6 and §10). A backend gives the
// raw manifest and letter files: the CDN when PUBLIC_ENGLISH_DICT_DATA_URL names the release folder,
// else a mock with a few real sample senses (there is no release yet). Everything is parsed here, so the
// page never sees an unchecked shape. Letter files are fetched once, then kept for the page view.
import {
  DictionaryError,
  MAX_QUERY_CHARS,
  parseLetterFile,
  parseManifest,
  type Letter,
  type Manifest,
  type ManifestFile,
  type Sense,
} from './contract';
import { cdnBackend } from './cdn';
import {
  filesForLetter,
  filesForWord,
  match,
  normalize,
  pageCount,
  pageOf,
  clampPage,
  type Match,
} from './match';
import { mockBackend, SCENARIOS, type Scenario } from './mock';

export interface Backend {
  manifest(): Promise<unknown>;
  letter(file: ManifestFile): Promise<unknown>;
}

export interface LookupAnswer {
  release: string;
  mock: boolean;
  match: Match;
}

export interface BrowseAnswer {
  release: string;
  mock: boolean;
  letter: Letter;
  page: number;
  pages: number;
  /** Senses of this letter in all, from the manifest. */
  total: number;
  senses: Sense[];
}

export interface Client {
  manifest(): Promise<Manifest>;
  lookup(query: string): Promise<LookupAnswer>;
  browse(letter: Letter, page: number): Promise<BrowseAnswer>;
}

export function createClient(backend: Backend): Client {
  let manifestPromise: Promise<Manifest> | null = null;
  const files = new Map<string, Promise<Sense[]>>();

  // A failed request is not kept, so Try again asks again.
  const manifest = () => {
    manifestPromise ??= backend
      .manifest()
      .then(parseManifest)
      .catch((error: unknown) => {
        manifestPromise = null;
        throw error instanceof DictionaryError
          ? error
          : new DictionaryError('error');
      });
    return manifestPromise;
  };

  const load = (file: ManifestFile) => {
    let promise = files.get(file.file);
    if (!promise) {
      promise = backend
        .letter(file)
        .then((data) => parseLetterFile(data).senses)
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

  const loadAll = async (list: ManifestFile[]) =>
    (await Promise.all(list.map(load))).flat();

  return {
    manifest,
    async lookup(query) {
      if (normalize(query).length > MAX_QUERY_CHARS)
        throw new DictionaryError('too-long');
      const m = await manifest();
      const senses = await loadAll(filesForWord(m, query));
      return { release: m.release, mock: m.mock, match: match(senses, query) };
    },
    async browse(letter, page) {
      const m = await manifest();
      const list = filesForLetter(m, letter);
      const total = list.reduce((sum, file) => sum + file.senses, 0);
      const pages = pageCount(total);
      const at = clampPage(page, pages);
      const senses = total === 0 ? [] : pageOf(await loadAll(list), at);
      return {
        release: m.release,
        mock: m.mock,
        letter,
        page: at,
        pages,
        total,
        senses,
      };
    },
  };
}

/** The scenario named in `?mock=`, only where a build allows it (dev, or a test build). */
export function scenarioFromSearch(search: string, allowed: boolean): Scenario {
  if (!allowed) return 'ok';
  const value = new URLSearchParams(search).get('mock');
  return SCENARIOS.find((scenario) => scenario === value) ?? 'ok';
}

const scenariosAllowed =
  import.meta.env.DEV ||
  import.meta.env.PUBLIC_ENGLISH_DICT_MOCK_SCENARIOS === 'true';
const dataUrl: string = import.meta.env.PUBLIC_ENGLISH_DICT_DATA_URL ?? '';

let shared: Client | null = null;

/** The page's client, made on first use so `?mock=` is read in the browser. */
export function dictionary(): Client {
  shared ??= createClient(
    dataUrl
      ? cdnBackend(dataUrl)
      : mockBackend({
          scenario: scenarioFromSearch(
            typeof location === 'undefined' ? '' : location.search,
            scenariosAllowed,
          ),
        }),
  );
  return shared;
}
