// Matching and ranking of the Burmese → English lookup, pure (docs/english-myanmar-dictionary.md §13). The
// typed word is only ever compared here, in the browser; it picks a shard by its first code points and
// nothing else leaves the page.
import { normalize } from '../match';
import { MAX_QUERY_CHARS } from '../contract';
import { matchKey, keyLength, stemOf } from './match-key';
import {
  MAX_FILES,
  MIN_QUERY,
  type ReverseManifest,
  type ReverseManifestFile,
  type ReverseSense,
} from './contract';
import { MAX_RELATED } from '../contract';

/** Best first: exact, stem, prefix, word start. */
export type Tier = 1 | 2 | 3 | 4;
export type ReverseMatchKind = 'exact' | 'stem' | 'prefix' | 'word' | 'none';
const KIND: Record<Tier, ReverseMatchKind> = {
  1: 'exact',
  2: 'stem',
  3: 'prefix',
  4: 'word',
};

export type QueryProblem = 'empty' | 'short' | 'long';

/** Why a typed word cannot be looked up, or null. Length is counted as the page counts it (code points). */
export function queryProblem(text: string): QueryProblem | null {
  if (!text.trim()) return 'empty';
  if ([...text.trim()].length > MAX_QUERY_CHARS) return 'long';
  return keyLength(matchKey(text)) < MIN_QUERY ? 'short' : null;
}

/** The shards that can hold keys starting with the query key: the one whose prefix it starts with, or, for a key shorter than a split prefix, those starting with it. */
export function filesForKey(
  manifest: ReverseManifest,
  key: string,
): ReverseManifestFile[] {
  const files = manifest.files.filter((file) => !file.rest);
  const own = files
    .filter((file) => key.startsWith(file.prefix))
    .sort((a, b) => b.prefix.length - a.prefix.length)[0];
  if (own) return [own];
  return files
    .filter((file) => file.prefix.startsWith(key))
    .slice(0, MAX_FILES);
}

/** The tier a sense matches the query at, or null. */
export function tierOf(
  sense: ReverseSense,
  key: string,
  stem: string,
): Tier | null {
  let best: Tier | null = null;
  for (const [entryKey, entryStem, kind] of sense.m) {
    let tier: Tier | null = null;
    if (kind === 0) {
      if (entryKey === key) tier = 1;
      else if (entryStem === stem) tier = 2;
      else if (entryKey.startsWith(key)) tier = 3;
    } else if (entryKey.startsWith(key)) tier = 4;
    if (tier !== null && (best === null || tier < best)) best = tier;
  }
  return best;
}

export interface ReverseHit {
  sense: ReverseSense;
  tier: Tier;
}

export interface ReverseGroup {
  headword: string;
  tier: Tier;
  hits: ReverseHit[];
}

export interface ReverseMatch {
  kind: ReverseMatchKind;
  groups: ReverseGroup[];
  /** Other meanings that start with the typed text: "Also matches". */
  related: string[];
}

const wordCount = (headword: string): number =>
  headword.trim().split(/\s+/).length;

/**
 * Groups the matching senses by headword (ignoring case), best tier first, then single words before
 * phrases, then the lowest sense index, then alphabet. Only matching senses are kept: the headword's other
 * senses are in other shards.
 */
export function matchReverse(
  senses: readonly ReverseSense[],
  query: string,
): ReverseMatch {
  const key = matchKey(query);
  if (keyLength(key) < MIN_QUERY)
    return { kind: 'none', groups: [], related: [] };
  const stem = stemOf(key);
  const groups = new Map<string, ReverseGroup>();
  const seen = new Set<string>();
  for (const sense of senses) {
    if (seen.has(sense.id)) continue; // A sense can be in a shard once per file read, never twice in one answer.
    seen.add(sense.id);
    const tier = tierOf(sense, key, stem);
    if (tier === null) continue;
    const name = normalize(sense.headword);
    const group = groups.get(name) ?? {
      headword: sense.headword,
      tier,
      hits: [],
    };
    group.hits.push({ sense, tier });
    group.tier = Math.min(group.tier, tier) as Tier;
    groups.set(name, group);
  }
  const ordered = [...groups.values()]
    .map((group) => ({
      ...group,
      hits: group.hits.sort((a, b) => a.sense.index - b.sense.index),
    }))
    .sort(
      (a, b) =>
        a.tier - b.tier ||
        wordCount(a.headword) - wordCount(b.headword) ||
        (a.hits[0]?.sense.index ?? 0) - (b.hits[0]?.sense.index ?? 0) ||
        a.headword.localeCompare(b.headword),
    );
  const first = ordered[0];
  if (!first) return { kind: 'none', groups: [], related: [] };
  return {
    kind: KIND[first.tier],
    groups: ordered,
    related: related(ordered, key),
  };
}

/** Distinct meanings that start with the typed key but are not the typed word itself, shortest first. */
function related(groups: readonly ReverseGroup[], key: string): string[] {
  const found = new Map<string, string>();
  for (const group of groups)
    for (const { sense, tier } of group.hits) {
      if (tier !== 3 || !sense.burmese) continue;
      const gloss = sense.burmese;
      if (matchKey(gloss) !== key && !found.has(gloss)) found.set(gloss, gloss);
    }
  return [...found.values()]
    .sort((a, b) => [...a].length - [...b].length || a.localeCompare(b))
    .slice(0, MAX_RELATED);
}
