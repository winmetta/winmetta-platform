// Turns text a reader selected in an answer into a word to look up (docs/pali-dictionary.md §2.3).
import { MAX_QUERY_CHARS } from './contract';

// Spaces, Burmese punctuation (၊ ။), brackets, quotes and the signs the entries use between words.
const EDGE =
  /^[\s၊။.,;:!?()[\]{}"'“”‘’+\-–—/\\|*·•]+|[\s၊။.,;:!?()[\]{}"'“”‘’+\-–—/\\|*·•]+$/gu;
const MYANMAR = /[က-႟]/u;

/** The word to offer for a selection, or null when it is not worth a bar (empty, no Burmese-script letter, too long). */
export function selectedWord(text: string): string | null {
  const word = text.replace(/\s+/gu, ' ').replace(EDGE, '');
  if (!word || !MYANMAR.test(word)) return null;
  return [...word].length > MAX_QUERY_CHARS ? null : word;
}

/** The box's current text followed by the word, with no space: Burmese words run together. */
export function appendWord(current: string, word: string): string {
  return `${current.trim()}${word}`;
}
