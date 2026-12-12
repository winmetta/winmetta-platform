// The mock Burmese → English source (docs/english-myanmar-dictionary.md §13): answers like the CDN shards,
// from the English mock's sample senses, after a short delay. The entries mirror what the data
// repository's `src/reverse_files.py` writes (alternatives, a dropped trailing note, word starts).
import { MOCK_RELEASE, senses } from '../fixtures';
import type { Scenario } from '../mock';
import { matchKey, stemOf } from './match-key';
import type { ReverseBackend } from './client';
import type { ReverseSense } from './contract';

export interface ReverseMockOptions {
  scenario?: Scenario;
  delayMs?: number;
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The alternatives of a gloss: split at ` / `, `၊` and `;`, a trailing note in brackets dropped. */
export function alternatives(gloss: string): string[] {
  const parts = gloss
    .split(/\s\/\s|[၊;]/)
    .map((part) => part.replace(/\s*\([^)]*\)\s*$/, '').trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : [gloss.trim()];
}

/** The `[key, stem, kind]` entries of a gloss. */
export function entriesOf(gloss: string): ReverseSense['m'] {
  const found: ReverseSense['m'] = [];
  const seen = new Set<string>();
  for (const alt of alternatives(gloss)) {
    const words = alt.split(/\s+/);
    for (let at = 0; at < words.length; at++) {
      const key = matchKey(words.slice(at).join(' '));
      const kind = at === 0 ? 0 : 1;
      if (!key || seen.has(`${key}|${kind}`)) continue;
      seen.add(`${key}|${kind}`);
      found.push([key, kind === 0 ? stemOf(key) : key, kind]);
    }
  }
  return found;
}

const records: ReverseSense[] = senses.flatMap((sense) =>
  sense.burmese ? [{ ...sense, m: entriesOf(sense.burmese) }] : [],
);
const first = (key: string) => [...key][0] ?? '';
const prefixes = [
  ...new Set(records.flatMap((r) => r.m.map(([key]) => first(key)))),
].sort();
const nameOf = (prefix: string) =>
  `u${[...prefix].map((c) => (c.codePointAt(0) ?? 0).toString(16).padStart(4, '0')).join('_')}.json`;
const inShard = (prefix: string) =>
  records
    .map((r) => ({ ...r, m: r.m.filter(([key]) => first(key) === prefix) }))
    .filter((r) => r.m.length > 0);

export function mockReverseBackend({
  scenario = 'ok',
  delayMs = 150,
}: ReverseMockOptions = {}): ReverseBackend {
  let failed = false;
  const respond = async <T>(answer: () => T): Promise<T> => {
    await wait(scenario === 'slow' ? 4000 : delayMs);
    if (
      scenario === 'error' ||
      ((scenario === 'flaky' || scenario === 'reverse-error') && !failed)
    ) {
      failed = true;
      throw new Error('mock failure');
    }
    return answer();
  };
  return {
    manifest: () =>
      respond(() =>
        scenario === 'missing'
          ? undefined
          : {
              v: 1,
              keyVersion: 1,
              release: MOCK_RELEASE,
              mock: true,
              minQuery: 2,
              files: prefixes.map((prefix) => ({
                prefix,
                file: nameOf(prefix),
                senses: inShard(prefix).length,
              })),
            },
      ),
    shard: (file) =>
      respond(() => ({
        v: 1,
        keyVersion: 1,
        release: MOCK_RELEASE,
        prefix: file.prefix,
        senses: inShard(file.prefix),
      })),
  };
}
