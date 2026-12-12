import { describe, expect, it, vi } from 'vitest';
import { convert } from '@winmetta/myanmar-convert';
import { resolveInput } from '@winmetta/myanmar-input';
import { createReverseClient } from './client';
import { lookupWithRetry } from './retry';
import { mockReverseBackend } from './mock';
import { MOCK_RELEASE } from '../fixtures';

const client = () =>
  createReverseClient(mockReverseBackend({ delayMs: 0 }), () =>
    Promise.resolve({ release: MOCK_RELEASE, reverse: true }),
  );

describe('lookupWithRetry', () => {
  it('does not retry when the first reading finds something', async () => {
    const c = client();
    const spy = vi.spyOn(c, 'lookup');
    const result = await lookupWithRetry(
      c,
      'ဘဏ်',
      'ဘဏ်',
      resolveInput('ဘဏ်', { method: 'auto-correct' }),
      'auto-correct',
    );
    expect(result.alternate).toBeNull();
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('offers the Zawgyi reading of the typed text when that finds something', async () => {
    // Typed Zawgyi that the Unicode reading kept as it was: nothing is found as typed.
    const zawgyi = convert('ဘဏ်', 'unicode', 'zawgyi').text;
    const result = await lookupWithRetry(
      client(),
      zawgyi,
      zawgyi,
      { source: 'unicode', unicode: zawgyi },
      'unicode',
    );
    expect(result.answer.match.kind).toBe('none');
    expect(result.alternate?.query).toBe('ဘဏ်');
    expect(result.alternate?.answer.match.groups[0]?.headword).toBe('bank');
  });

  it('gives no alternate when the other reading finds nothing, or there is no input to re-read', async () => {
    expect(
      (await lookupWithRetry(client(), 'ဟဟဟ', 'ဟဟဟ', null, 'auto-correct'))
        .alternate,
    ).toBeNull();
    const none = await lookupWithRetry(
      client(),
      'ဟဟဟ',
      'ဟဟဟ',
      resolveInput('ဟဟဟ', { method: 'unicode' }),
      'unicode',
    );
    expect(none.alternate).toBeNull();
  });
});
