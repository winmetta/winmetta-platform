// Step 2 of the Words lessons (docs/typing-lessons.md sections 4.4 and 11): pairs each Burmese word of the Practice
// booklet's vocabulary pages with its English gloss, using the line positions that extract-pdf.mjs saved. The booklet
// puts the gloss on a row of its own, to the right of the word on most pages and to the left on a few, so lines are
// paired by row, never by order. Output goes to the git-ignored `.cache/typing-lessons-source/`.
//
// Usage: node scripts/typing-lessons/pair-vocabulary.mjs EXTRACTED.json [OUT.json]
import { readFile, writeFile } from 'node:fs/promises';
import { basename, resolve } from 'node:path';

/** How far (in PDF points) a gloss may be from its word across the row, and how far off the row's centre. */
const MAX_ACROSS = 200;
const MAX_DOWN = 9;

const centerY = (line) => (line.bbox[1] + line.bbox[3]) / 2;
const HAS_LETTER = /[A-Za-z]/u;
const HAS_MYANMAR = /[\u1000-\u109F]/u;

/**
 * Pairs the lines of one page. A line that holds both a word and its gloss is already a pair. Otherwise each English
 * gloss goes to the Burmese line on its row that ends just before it (the booklet puts the gloss to the right of the
 * word), or, when none does, the nearest one after it. Each line is used at most once. Lines with no letters in the
 * gloss (the dashes of an answer line) are never glosses. Returns the pairs and the lines left over (headings, quiz
 * text, anything unpaired).
 */
export function pairPage(lines) {
  const used = new Set();
  const pairs = [];
  for (const line of lines) {
    if (
      line.my &&
      line.en &&
      HAS_LETTER.test(line.en) &&
      HAS_MYANMAR.test(line.my)
    ) {
      used.add(line);
      pairs.push({
        en: line.en,
        my: line.my,
        y: centerY(line),
        x: line.bbox[0],
      });
    }
  }
  const words = lines.filter((l) => l.my && !l.en);
  const glosses = lines
    .filter((l) => l.en && !l.my && HAS_LETTER.test(l.en))
    .sort((a, b) => a.bbox[1] - b.bbox[1] || a.bbox[0] - b.bbox[0]);
  for (const gloss of glosses) {
    const row = words.filter(
      (w) =>
        !used.has(w) &&
        Math.abs(centerY(w) - centerY(gloss)) <= MAX_DOWN &&
        Math.abs(w.bbox[0] - gloss.bbox[0]) <= MAX_ACROSS * 2,
    );
    const before = row
      .filter((w) => w.bbox[2] <= gloss.bbox[0] + 5)
      .sort((a, b) => b.bbox[2] - a.bbox[2])[0];
    const after = row
      .filter((w) => w.bbox[0] >= gloss.bbox[2] - 5)
      .sort((a, b) => a.bbox[0] - b.bbox[0])[0];
    const word = [before, after].find(
      (w) => w && Math.abs(w.bbox[0] - gloss.bbox[0]) <= MAX_ACROSS,
    );
    if (!word) continue;
    used.add(word);
    used.add(gloss);
    pairs.push({
      en: gloss.en,
      my: word.my,
      y: centerY(word),
      x: Math.min(word.bbox[0], gloss.bbox[0]),
    });
  }
  pairs.sort((a, b) => a.x - b.x || a.y - b.y);
  return {
    pairs,
    left: lines.filter((l) => !used.has(l) && (l.en || l.my)),
  };
}

async function main() {
  const [input, out] = process.argv.slice(2);
  if (!input) {
    console.error('usage: pair-vocabulary.mjs EXTRACTED.json [OUT.json]');
    process.exit(2);
  }
  const { source, lines } = JSON.parse(await readFile(resolve(input), 'utf8'));
  const pages = [...new Set(lines.map((l) => l.page))];
  const result = pages.map((page) => {
    const { pairs, left } = pairPage(lines.filter((l) => l.page === page));
    return {
      page,
      pairs: pairs.map(({ en, my }) => ({ en, my })),
      left: left.map((l) => ({ en: l.en, my: l.my })),
    };
  });
  const target = resolve(
    out ??
      `.cache/typing-lessons-source/${basename(input, '.extracted.json')}.pairs.json`,
  );
  await writeFile(target, JSON.stringify({ source, pages: result }, null, 1));
  const total = result.reduce((n, p) => n + p.pairs.length, 0);
  console.log(
    `${total} word and gloss pairs on ${result.filter((p) => p.pairs.length).length} pages -> ${target}`,
  );
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
