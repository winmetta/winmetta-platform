// A lookup that, when it finds nothing, tries the other reading of what was typed once (Zawgyi typed on a
// Unicode keyboard, or the reverse), as the Pāḷi page does (docs/english-myanmar-dictionary.md §13).
import type { InputMethod, ResolvedInput } from '@winmetta/myanmar-input';
import { otherReading } from '../../pali-dictionary/readings';
import type { ReverseAnswer, ReverseClient } from './client';

export interface Alternate {
  query: string;
  answer: ReverseAnswer;
}

export interface Looked {
  answer: ReverseAnswer;
  /** What the other reading found, when this one found nothing. */
  alternate: Alternate | null;
}

export async function lookupWithRetry(
  client: Pick<ReverseClient, 'lookup'>,
  word: string,
  raw: string,
  result: Pick<ResolvedInput, 'source' | 'unicode'> | null,
  method: InputMethod,
): Promise<Looked> {
  const answer = await client.lookup(word);
  if (answer.match.groups.length > 0 || !result)
    return { answer, alternate: null };
  const other = otherReading(raw, method, result);
  if (!other) return { answer, alternate: null };
  const second = await client.lookup(other).catch(() => null);
  return {
    answer,
    alternate:
      second && second.match.groups.length > 0
        ? { query: other, answer: second }
        : null,
  };
}
