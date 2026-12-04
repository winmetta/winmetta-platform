#!/usr/bin/env node
// Keeps packages/mlr (a vendored copy of winmetta/mlr) in step with the source repo.
//   npm run mlr:sync                  copy from ../mlr, record its commit and file hashes
//   npm run mlr:sync -- --from <dir>  copy from another clone of winmetta/mlr
//   npm run mlr:check                 check the copy against packages/mlr/VENDORED.json (offline; CI)
// The copy is never edited by hand: change winmetta/mlr, then sync. `VENDORED.json` holds a SHA-256 of every
// file, so a hand edit fails the check (packages/mlr/tests/vendored.test.ts runs it too).
import { createHash } from 'node:crypto';
import { rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const pkg = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  'packages',
  'mlr',
);

// [path in winmetta/mlr, path in packages/mlr]
export const FILES = [
  ['packages/ts/src/index.ts', 'src/index.ts'],
  ['packages/ts/src/codec.ts', 'src/codec.ts'],
  ['packages/ts/src/spec.ts', 'src/spec.ts'],
  ['packages/ts/src/ime.ts', 'src/ime.ts'],
  ['packages/ts/src/validate.ts', 'src/validate.ts'],
  ['spec/mlr-spec.json', 'src/mlr-spec.json'],
  ['spec/test-vectors.json', 'spec/test-vectors.json'],
  ['packages/ts/tests/mlr.test.ts', 'tests/mlr.test.ts'],
  ['LICENSE', 'LICENSE'],
  // The logo, shown beside the MLR link on the mini app page.
  ['docs/logo.svg', 'docs/logo.svg'],
  // The guides the mini app shows in its Help dialog, in English and Burmese.
  ...['text-basics', 'how-it-works', 'compare', 'glossary'].flatMap((name) => [
    [`docs/${name}.md`, `docs/${name}.md`],
    [`docs/my/${name}.md`, `docs/my/${name}.md`],
  ]),
];

// Declarations generated from the copy (`npm run mlr:sync`). The web app type-checks with stricter options
// than winmetta/mlr uses, so it reads these instead of the source; the source is what runs.
const TYPES = ['index', 'codec', 'spec', 'ime', 'validate'].map(
  (n) => `types/${n}.d.ts`,
);

const sha = (file) =>
  createHash('sha256').update(readFileSync(file)).digest('hex');

export function checkVendored() {
  const record = JSON.parse(readFileSync(join(pkg, 'VENDORED.json'), 'utf8'));
  return [...FILES.map(([, to]) => to), ...TYPES].flatMap((to) =>
    record.files[to] === sha(join(pkg, to)) ? [] : [to],
  );
}

function sync(from) {
  const files = {};
  for (const [src, to] of FILES) {
    const dest = join(pkg, to);
    mkdirSync(dirname(dest), { recursive: true });
    if (to === 'tests/mlr.test.ts') {
      // The test reads the vectors next to the package, not two levels up in the source repo.
      const text = readFileSync(join(from, src), 'utf8').replace(
        '../../../spec/test-vectors.json',
        '../spec/test-vectors.json',
      );
      writeFileSync(dest, text);
    } else copyFileSync(join(from, src), dest);
    files[to] = sha(dest);
  }
  rmSync(join(pkg, 'types'), { recursive: true, force: true });
  execFileSync('npx', ['tsc', '-p', join(pkg, 'tsconfig.types.json')], {
    stdio: 'inherit',
  });
  for (const to of TYPES) files[to] = sha(join(pkg, to));
  const commit = execFileSync('git', ['-C', from, 'rev-parse', 'HEAD'], {
    encoding: 'utf8',
  }).trim();
  const dirty = execFileSync('git', ['-C', from, 'status', '--porcelain'], {
    encoding: 'utf8',
  }).trim();
  if (dirty)
    console.warn(
      'warning: the source clone has uncommitted changes; sync from a clean checkout.',
    );
  writeFileSync(
    join(pkg, 'VENDORED.json'),
    JSON.stringify(
      { source: 'https://github.com/winmetta/mlr', commit, files },
      null,
      2,
    ) + '\n',
  );
  console.log(
    `Copied ${FILES.length} files and generated ${TYPES.length} declarations from winmetta/mlr @ ${commit.slice(0, 7)}.`,
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--check')) {
    const bad = checkVendored();
    if (bad.length) {
      console.error(
        `Vendored files changed by hand: ${bad.join(', ')}. Run npm run mlr:sync.`,
      );
      process.exit(1);
    }
    console.log('packages/mlr matches VENDORED.json.');
  } else {
    const i = process.argv.indexOf('--from');
    const from = resolve(
      i > 0 ? process.argv[i + 1] : join(pkg, '..', '..', '..', 'mlr'),
    );
    if (!existsSync(join(from, 'spec', 'mlr-spec.json'))) {
      console.error(`No winmetta/mlr clone at ${from}. Pass --from <dir>.`);
      process.exit(1);
    }
    sync(from);
  }
}
