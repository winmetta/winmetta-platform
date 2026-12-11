// Writes releases.json for the reviews Lambda: the sense IDs of each dictionary release it accepts.
// Usage: node scripts/make-releases.mjs <web-files-folder>... (each built by the data repository's
// `python3 -m src.web_files`). The Lambda is bundled with this file, so run it before `npm run build`.
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const folders = process.argv.slice(2);
if (folders.length === 0) {
  console.error('Usage: node scripts/make-releases.mjs <web-files-folder>...');
  process.exit(2);
}
const out = {};
for (const folder of folders) {
  const manifest = JSON.parse(
    readFileSync(path.join(folder, 'manifest.json'), 'utf8'),
  );
  if (manifest.v !== 1 || !/^v\d+\.\d+\.\d+$/.test(manifest.release))
    throw new Error(`${folder}: not a version 1 manifest with a release tag`);
  const ids = [];
  for (const file of manifest.files) {
    const data = JSON.parse(readFileSync(path.join(folder, file.file), 'utf8'));
    for (const sense of data.senses) ids.push(sense.id);
  }
  out[manifest.release] = ids.sort();
}
writeFileSync(
  new URL('../releases.json', import.meta.url),
  `${JSON.stringify(out)}\n`,
);
console.log(
  Object.entries(out)
    .map(([tag, ids]) => `${tag}: ${ids.length} senses`)
    .join('\n'),
);
