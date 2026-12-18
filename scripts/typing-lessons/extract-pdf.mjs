// Step 1 of building the Words, Sentences and Reading lessons (docs/typing-lessons.md sections 5 and 11): reads a
// class PDF that has a text layer in the Win Innwa font and writes what it holds as Unicode, line by line, with the
// English text kept apart from the Burmese. Nothing here is committed lesson data: the output goes to the git-ignored
// `.cache/typing-lessons-source/` and is read by a person before anything is built from it.
//
// Usage: node scripts/typing-lessons/extract-pdf.mjs FILE.pdf [OUT.json]
// Needs: uv (it runs pdf-lines.py, which installs PyMuPDF and fontTools on first use) and Node 26 (runs the .ts converter).
import { execFile } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const run = promisify(execFile);
const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..', '..');

const { winInnwaToUnicode } = await import(
  resolve(root, 'packages/myanmar-convert/src/win-innwa/to-unicode.ts')
);
const { hasZawgyiMarker } = await import(
  resolve(root, 'packages/myanmar-convert/src/zawgyi.ts')
);

const MYANMAR = /[\u1000-\u109F]/u;
// Characters Win Innwa text should never convert to: Latin letters, which mean a segment was not Win Innwa.
const LATIN = /[A-Za-z]/u;
// Wingdings check boxes and bullets arrive as private-use characters (U+F0FC); they are not text.
const PRIVATE_USE = /[\uE000-\uF8FF]/gu;

/** One extracted line: the English text, the Burmese text, and the problems found in it. */
export function buildLine(page, segments, bbox) {
  const en = [];
  const my = [];
  for (const { font, text } of segments) {
    if (font === 'innwa') my.push(winInnwaToUnicode(text.trim()));
    else en.push(text.replace(PRIVATE_USE, '').trim());
  }
  const burmese = my.join(' ').replace(/\s+/gu, ' ').trim();
  const english = en.join(' ').replace(/\s+/gu, ' ').trim();
  const problems = [];
  // A line that is only a symbol (a bullet such as ♣) is not a problem; one with other characters but no Burmese is.
  if (burmese && !MYANMAR.test(burmese) && /[\p{L}\p{N}]/u.test(burmese))
    problems.push('no-myanmar');
  if (LATIN.test(burmese)) problems.push('latin-in-burmese');
  if (hasZawgyiMarker(burmese)) problems.push('zawgyi-marker');
  return { page, bbox, en: english, my: burmese, problems };
}

async function main() {
  const [pdf, out] = process.argv.slice(2);
  if (!pdf) {
    console.error('usage: extract-pdf.mjs FILE.pdf [OUT.json]');
    process.exit(2);
  }
  const { stdout } = await run(resolve(here, 'pdf-lines.py'), [resolve(pdf)], {
    maxBuffer: 256 * 1024 * 1024,
  });
  const { pages } = JSON.parse(stdout);
  const lines = pages.flatMap((page, i) =>
    page.map((line) => buildLine(i + 1, line.segments, line.bbox)),
  );
  const target = resolve(
    out ??
      `.cache/typing-lessons-source/${basename(pdf, '.pdf')}.extracted.json`,
  );
  await mkdir(dirname(target), { recursive: true });
  await writeFile(
    target,
    JSON.stringify({ source: basename(pdf), lines }, null, 1),
  );
  const withBurmese = lines.filter((l) => l.my);
  const flagged = lines.filter((l) => l.problems.length > 0);
  console.log(
    `${pages.length} pages, ${lines.length} lines, ${withBurmese.length} with Burmese, ${flagged.length} flagged -> ${target}`,
  );
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
