// Matching and paging, pure (docs/english-myanmar-dictionary.md §2.1, §2.2). The typed word is only ever
// compared here, in the browser; it picks a letter file and nothing else leaves the page.
import {
  LETTERS,
  MAX_RELATED,
  PAGE_SIZE,
  isLetter,
  type Letter,
  type ManifestFile,
  type Manifest,
  type Sense,
} from './contract';

/** What a headword is compared as: NFC, lower case, one space between words. */
export function normalize(text: string): string {
  return text.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();
}

/** The file a word is looked up in: its first letter, or `other`. */
export function letterOf(word: string): Letter {
  const first = normalize(word).charAt(0);
  return /^[a-z]$/.test(first) ? (first as Letter) : 'other';
}

/** A letter read from an address (`?letter=S`), or null when it is not one. */
export function parseLetter(value: string | null): Letter | null {
  const letter = (value ?? '').trim().toLowerCase();
  return isLetter(letter) ? letter : null;
}

/** The files that can hold a word. Several only when a letter is split by its second letter. */
export function filesForWord(manifest: Manifest, word: string): ManifestFile[] {
  const key = normalize(word);
  const files = manifest.files.filter((file) => file.letter === letterOf(key));
  const split = files.filter((file) => file.prefix);
  if (split.length === 0) return files;
  // A one-letter word fits every part of a split letter (it can only start them); a longer one fits its own part.
  return files.filter(
    (file) =>
      !file.prefix ||
      key.startsWith(file.prefix) ||
      file.prefix.startsWith(key),
  );
}

/** All files of a letter, in order. */
export const filesForLetter = (
  manifest: Manifest,
  letter: Letter,
): ManifestFile[] => manifest.files.filter((file) => file.letter === letter);

export interface Group {
  headword: string;
  senses: Sense[];
}

/** Senses grouped by headword (ignoring case), in file order and then sense order. */
export function groupByHeadword(senses: readonly Sense[]): Group[] {
  const groups = new Map<string, Group>();
  for (const sense of senses) {
    const key = normalize(sense.headword);
    const group = groups.get(key) ?? { headword: sense.headword, senses: [] };
    group.senses.push(sense);
    groups.set(key, group);
  }
  return [...groups.values()].map((group) => ({
    ...group,
    senses: group.senses.sort((a, b) => a.index - b.index),
  }));
}

export type MatchKind = 'exact' | 'prefix' | 'none';

export interface Match {
  kind: MatchKind;
  groups: Group[];
  /** Other headwords that start with the typed letters: "Also matches". */
  related: string[];
}

/** How many prefix headwords are shown as cards when nothing matches exactly. */
const PREFIX_CARDS = 3;

/**
 * Exact on the headword, ignoring case; then headwords that start with the typed text. With an exact
 * match, the prefix headwords are only offered as "Also matches". Without one, the closest (shortest)
 * few are shown and the rest offered.
 */
export function match(senses: readonly Sense[], query: string): Match {
  const key = normalize(query);
  if (!key) return { kind: 'none', groups: [], related: [] };
  const groups = groupByHeadword(senses);
  const exact = groups.find((group) => normalize(group.headword) === key);
  const prefixed = groups
    .filter(
      (group) =>
        normalize(group.headword) !== key &&
        normalize(group.headword).startsWith(key),
    )
    .sort(
      (a, b) =>
        a.headword.length - b.headword.length ||
        a.headword.localeCompare(b.headword),
    );
  if (exact)
    return {
      kind: 'exact',
      groups: [exact],
      related: prefixed.slice(0, MAX_RELATED).map((group) => group.headword),
    };
  if (prefixed.length === 0) return { kind: 'none', groups: [], related: [] };
  return {
    kind: 'prefix',
    groups: prefixed.slice(0, PREFIX_CARDS),
    related: prefixed
      .slice(PREFIX_CARDS, PREFIX_CARDS + MAX_RELATED)
      .map((group) => group.headword),
  };
}

/** Pages of a letter, from the manifest alone (so "Page 3 of 21" needs no file). At least 1. */
export function pageCount(senses: number): number {
  return Math.max(1, Math.ceil(senses / PAGE_SIZE));
}

export const sensesOfLetter = (manifest: Manifest, letter: Letter): number =>
  filesForLetter(manifest, letter).reduce((sum, file) => sum + file.senses, 0);

/** The page asked for, kept within the letter's pages. */
export function clampPage(page: number, pages: number): number {
  if (!Number.isFinite(page)) return 1;
  return Math.min(Math.max(1, Math.trunc(page)), pages);
}

/** One page of a letter's senses (1-based). */
export function pageOf(senses: readonly Sense[], page: number): Sense[] {
  const pages = pageCount(senses.length);
  const at = clampPage(page, pages);
  return senses.slice((at - 1) * PAGE_SIZE, at * PAGE_SIZE);
}

/** Letters with at least one sense, for the A–Z index (a letter without any is shown but disabled). */
export const lettersWithSenses = (manifest: Manifest): Set<Letter> =>
  new Set(LETTERS.filter((letter) => sensesOfLetter(manifest, letter) > 0));
