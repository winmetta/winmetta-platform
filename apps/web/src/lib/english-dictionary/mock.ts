// The mock data source (docs/english-myanmar-dictionary.md §10): answers like the CDN files, from the
// sample senses, after a short delay. `scenario` forces a failure or a slow answer for tests.
import { LETTERS, type Letter, type ManifestFile } from './contract';
import { letterOf } from './match';
import { MOCK_RELEASE, senses } from './fixtures';
import type { Backend } from './client';

/** `flaky` fails once. `missing` means only the reverse manifest is absent. */
export type Scenario =
  'ok' | 'error' | 'slow' | 'flaky' | 'missing' | 'reverse-error';
export const SCENARIOS: readonly Scenario[] = [
  'ok',
  'error',
  'slow',
  'flaky',
  'missing',
  'reverse-error',
];

export interface MockOptions {
  scenario?: Scenario;
  /** Milliseconds to wait before answering. Default 150; `slow` waits 4 seconds. */
  delayMs?: number;
}

const letters = LETTERS.filter((letter) =>
  senses.some((sense) => letterOf(sense.headword) === letter),
);
const fileOf = (letter: Letter) => `${letter}.json`;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function mockBackend({
  scenario = 'ok',
  delayMs = 150,
}: MockOptions = {}): Backend {
  let failed = false;
  const respond = async <T>(answer: () => T): Promise<T> => {
    await wait(scenario === 'slow' ? 4000 : delayMs);
    if (scenario === 'error' || (scenario === 'flaky' && !failed)) {
      failed = true;
      throw new Error('mock failure');
    }
    return answer();
  };
  return {
    manifest: () =>
      respond(() => ({
        v: 1,
        release: MOCK_RELEASE,
        mock: true,
        reverse: scenario !== 'missing',
        files: letters.map((letter) => ({
          letter,
          file: fileOf(letter),
          senses: senses.filter((sense) => letterOf(sense.headword) === letter)
            .length,
        })),
      })),
    letter: (file: ManifestFile) =>
      respond(() => ({
        v: 1,
        release: MOCK_RELEASE,
        letter: file.letter,
        senses: senses.filter(
          (sense) => letterOf(sense.headword) === file.letter,
        ),
      })),
  };
}
