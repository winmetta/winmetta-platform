// Step 3 of the Words lessons (docs/typing-lessons.md sections 4.4 and 11): turns the word and gloss pairs of the
// Practice booklet into `apps/web/src/lib/myanmar-typing/words-data.ts`, the committed list the Words lessons are cut
// from, and prints a verification report (what was kept, dropped and why). The PDF itself is never committed.
//
// Usage: node scripts/typing-lessons/build-words.mjs EXTRACTED.json [OUT.ts]
// (EXTRACTED.json comes from extract-pdf.mjs; the pairing is pair-vocabulary.mjs.)
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pairPage } from './pair-vocabulary.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const DEFAULT_OUT = resolve(
  here,
  '../../apps/web/src/lib/myanmar-typing/words-data.ts',
);

/** The themes, in lesson order, and where each comes from (page numbers of the 2026-12-10 Practice PDF). */
export const THEMES = [
  { id: 'reading-1', pages: [1] },
  { id: 'reading-2', pages: [4] },
  { id: 'reading-3', pages: [8] },
  { id: 'reading-4', pages: [11] },
  { id: 'noun', pages: [18, 20, 22, 24, 26], heading: 'noun' },
  { id: 'pronoun', pages: [18, 20, 22, 24, 26], heading: 'pronoun' },
  { id: 'adjective', pages: [18, 20, 22, 24, 26], heading: 'adjective' },
  { id: 'verb', pages: [18, 20, 22, 24, 26], heading: 'verb' },
  { id: 'adverb', pages: [18, 20, 22, 24, 26], heading: 'adverb' },
  {
    id: 'preposition',
    pages: [18, 20, 22, 24, 26, 42],
    heading: 'preposition',
  },
  { id: 'school', pages: [30] },
];

const HEADINGS = new Set(THEMES.filter((t) => t.heading).map((t) => t.heading));
// A Burmese word is Myanmar letters and signs only (with ၌ ၍ ၎ ၏); the punctuation ၊ ။, digits and any Latin are not part of one.
const WORD = /^[\u1000-\u1021\u1023-\u1032\u1036-\u103F\u104C-\u104F]+$/u;
const SPLIT = /[\s/၊,]+/u;

/** The headings (Noun, Verb, ...) of the vocabulary tables on a page, with their position. */
function headingsOn(lines) {
  return lines
    .filter((l) => !l.my && HEADINGS.has(l.en.trim().toLowerCase()))
    .map((l) => ({
      name: l.en.trim().toLowerCase(),
      x: l.bbox[0],
      y: l.bbox[1],
    }));
}

/**
 * Puts the signs of a syllable in canonical order. The Win Innwa converter writes the dot below before the asat
 * (င့်), which the AGENTS.md orthography rule and the lesson-data tests reject; the asat comes first (င့်).
 */
export function canonical(text) {
  return text.replace(/\u1037\u103A/gu, '\u103A\u1037');
}

/** The words in a Burmese entry: "ကျွန်ုပ် / ငါ" holds two, "ဆန်၊ ထမင်း" holds two. */
export function wordsIn(entry) {
  const kept = [];
  const dropped = [];
  for (const token of canonical(entry).split(SPLIT).filter(Boolean)) {
    (WORD.test(token) ? kept : dropped).push(token);
  }
  return { kept, dropped };
}

/** Collects the items of every theme from the extracted lines, once each, and reports what was dropped. */
export function collect(lines) {
  const byTheme = new Map(THEMES.map((t) => [t.id, []]));
  const seen = new Set();
  const dropped = [];
  const duplicates = [];
  for (const theme of THEMES) {
    for (const page of theme.pages) {
      const pageLines = lines.filter((l) => l.page === page);
      const heads = headingsOn(pageLines);
      for (const pair of pairPage(pageLines).pairs) {
        if (theme.heading) {
          // The heading above the pair in the same column.
          const head = heads
            .filter((h) => Math.abs(h.x - pair.x) < 150 && h.y < pair.y)
            .sort((a, b) => b.y - a.y)[0];
          if (head?.name !== theme.heading) continue;
        }
        const { kept, dropped: bad } = wordsIn(pair.my);
        for (const token of bad) dropped.push({ page, en: pair.en, token });
        for (const my of kept) {
          if (seen.has(my)) {
            duplicates.push({ page, en: pair.en, my });
            continue;
          }
          seen.add(my);
          byTheme.get(theme.id).push({ my, en: pair.en, page });
        }
      }
    }
  }
  return { byTheme, dropped, duplicates };
}

function render(source, byTheme) {
  const out = [
    '// The words of the Words lessons of Myanmar Typing Practice, written by scripts/typing-lessons/build-words.mjs',
    `// from the Burmese Practice booklet (${source}; the class page https://winmetta.org/sayadaw-u-garudhamma-burmese-class/).`,
    '// Do not edit by hand: change the script or the source and run it again. `en` is the booklet\u2019s English gloss',
    '// (kept for a later "show the meaning" feature, never typed) and `page` the booklet page, so any item can be traced',
    '// and removed on request.',
    '',
    'export interface WordItem {',
    '  my: string;',
    '  en: string;',
    '  page: number;',
    '}',
    '',
    'export const WORD_THEMES: readonly {',
    '  id: string;',
    '  items: readonly WordItem[];',
    '}[] = [',
  ];
  for (const theme of THEMES) {
    out.push(`  { id: ${JSON.stringify(theme.id)}, items: [`);
    for (const item of byTheme.get(theme.id)) {
      out.push(
        `    { my: ${JSON.stringify(item.my)}, en: ${JSON.stringify(item.en.replace(/\s*[-\u2013]$/u, '').trim())}, page: ${item.page} },`,
      );
    }
    out.push('  ] },');
  }
  out.push('];', '');
  return out.join('\n');
}

async function main() {
  const [input, out] = process.argv.slice(2);
  if (!input) {
    console.error('usage: build-words.mjs EXTRACTED.json [OUT.ts]');
    process.exit(2);
  }
  const { source, lines } = JSON.parse(await readFile(resolve(input), 'utf8'));
  const { byTheme, dropped, duplicates } = collect(lines);
  await writeFile(resolve(out ?? DEFAULT_OUT), render(source, byTheme));
  for (const theme of THEMES) {
    console.log(`${theme.id.padEnd(12)} ${byTheme.get(theme.id).length} words`);
  }
  console.log(`dropped tokens: ${dropped.length}`);
  for (const d of dropped)
    console.log(`  p${d.page} ${d.en}: ${JSON.stringify(d.token)}`);
  console.log(`duplicates skipped: ${duplicates.length}`);
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
