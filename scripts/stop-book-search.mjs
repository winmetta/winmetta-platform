// Stop only the standalone book-search CLI running from this checkout.
import { execFileSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = realpathSync(fileURLToPath(new URL('../', import.meta.url)));
const port = '6006';
let listeners;
try {
  listeners = execFileSync('lsof', ['-nP', `-tiTCP:${port}`, '-sTCP:LISTEN'], {
    encoding: 'utf8',
  }).trim();
} catch (error) {
  if (error.status === 1 && !error.stdout?.toString().trim()) {
    console.log(`No server listening on port ${port}.`);
    process.exit(0);
  }
  throw error;
}

let refused = false;
for (const pid of listeners.split(/\s+/)) {
  try {
    const cwd = execFileSync('lsof', ['-a', '-p', pid, '-d', 'cwd', '-Fn'], {
      encoding: 'utf8',
    })
      .split('\n')
      .find((line) => line.startsWith('n'))
      ?.slice(1);
    const command = execFileSync('ps', ['-p', pid, '-o', 'command='], {
      encoding: 'utf8',
    }).trim();
    if (
      !cwd ||
      realpathSync(cwd) !== root ||
      !/\bnode\s+apps\/book-search\/src\/search-cli\.ts\s+serve(?:\s|$)/.test(
        command,
      )
    ) {
      console.error(
        `Refusing to stop an unrelated listener on port ${port} (pid ${pid}).`,
      );
      refused = true;
      continue;
    }
    process.kill(Number(pid), 'SIGTERM');
    console.log(`Stopped book-search server on port ${port} (pid ${pid}).`);
  } catch (error) {
    console.error(`Could not verify or stop pid ${pid}: ${error.message}`);
    refused = true;
  }
}
if (refused) process.exitCode = 1;
