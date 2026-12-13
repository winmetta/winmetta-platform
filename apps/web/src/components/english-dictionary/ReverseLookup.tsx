// The Burmese → English lookup (docs/english-myanmar-dictionary.md §13).
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import MyanmarInputField, { type InputChange } from '../ui/MyanmarInputField';
import { track } from '../../lib/analytics';
import { copyText } from '../../lib/clipboard';
import {
  DictionaryError,
  type Sense,
} from '../../lib/english-dictionary/contract';
import * as events from '../../lib/english-dictionary/events';
import type { Labels } from '../../lib/english-dictionary/labels';
import {
  FIRST_GROUPS,
  MAX_GROUPS,
} from '../../lib/english-dictionary/reverse/contract';
import {
  reverseDictionary,
  type ReverseAnswer,
} from '../../lib/english-dictionary/reverse/client';
import { queryProblem } from '../../lib/english-dictionary/reverse/match';
import { shareUrl, withPlace } from '../../lib/english-dictionary/url';
import { readInputSetting } from '../../lib/input-method';
import { lookupWithRetry } from '../../lib/english-dictionary/reverse/retry';
import { switchMethod } from '@winmetta/myanmar-input';
import type { InputLabels } from '../../lib/myanmar-input-view';
import ReverseResults, {
  WordButtons,
  type ReverseView,
} from './ReverseResults';

const send = (event: events.DictionaryEvent) => track(event.name, event.data);

/** Words that fill an empty box. They exist in the data and in the sample data (checked by a native reader). */
export const EXAMPLES_MY: readonly string[] = ['ဘဏ်', 'ရေ', 'ကမ်းပါး'];

const empty: ReverseView = {
  query: '',
  answer: null,
  alternate: null,
  phase: 'idle',
  limit: FIRST_GROUPS,
};

const hitsOf = (answer: ReverseAnswer | null): number =>
  answer?.match.groups.reduce((sum, group) => sum + group.hits.length, 0) ?? 0;

export default function ReverseLookup({
  labels,
  inputLabels,
  card,
  address,
  available,
  onOpenEnglish,
  onSwitchToEnglish,
}: {
  labels: Labels;
  inputLabels: InputLabels;
  card: (sense: Sense) => ReactNode;
  /** The word the address asks for, on arrival and on Back and Forward. A new `nonce` looks it up again. */
  address: { q: string; nonce: number };
  available: boolean;
  /** "See all meanings" on a result: the headword in the English → Burmese view. */
  onOpenEnglish: (headword: string) => void;
  /** The hint on a no-result when the typed text is not Burmese. */
  onSwitchToEnglish: (word: string) => void;
}) {
  const [change, setChange] = useState<InputChange | null>(null);
  const [fillBox, setFillBox] = useState<{ raw: string; seq: number } | null>(
    null,
  );
  const [view, setView] = useState<ReverseView>(empty);
  const [copied, setCopied] = useState(false);
  const latest = useRef(0);

  const putInBox = useCallback((unicode: string) => {
    setFillBox((previous) => ({
      raw: switchMethod(unicode, 'unicode', readInputSetting().method).raw,
      seq: (previous?.seq ?? 0) + 1,
    }));
  }, []);

  const run = useCallback(
    async (
      query: string,
      raw: string,
      result: InputChange | null,
      how: 'push' | 'none',
    ) => {
      const word = query.trim();
      if (!word) return;
      const id = ++latest.current;
      if (how === 'push') {
        const next = withPlace(location.href, { kind: 'lookup', q: word });
        if (next) window.history.pushState(null, '', next);
      }
      const problem = queryProblem(word);
      if (problem === 'short' || problem === 'long') {
        setView({
          ...empty,
          query: word,
          phase: problem === 'long' ? 'too-long' : 'short',
        });
        return;
      }
      setView((previous) => ({
        ...empty,
        query: word,
        // An older answer never stays under a different word.
        answer: previous.query === word ? previous.answer : null,
        phase: 'loading',
      }));
      const method = readInputSetting().method;
      try {
        const { answer, alternate } = await lookupWithRetry(
          reverseDictionary(),
          word,
          raw,
          result,
          method,
        );
        if (id !== latest.current) return;
        send(
          events.reverseLookup(
            answer.match.kind,
            [...word].length,
            hitsOf(answer),
            method,
            alternate ? 'offered' : 'none',
          ),
        );
        setView({
          query: word,
          answer,
          alternate,
          phase: 'ready',
          limit: FIRST_GROUPS,
        });
      } catch (error) {
        if (id !== latest.current) return;
        setView((previous) => ({
          ...previous,
          phase:
            error instanceof DictionaryError && error.kind === 'too-long'
              ? 'too-long'
              : 'error',
        }));
      }
    },
    [],
  );

  // The address decides what is shown: ?dir=my&q=ရေ fills the box and looks the word up, on arrival and
  // when the reader goes back or forward.
  useEffect(() => {
    if (!address.q) {
      latest.current++;
      setView(empty);
      setFillBox((previous) => ({ raw: '', seq: (previous?.seq ?? 0) + 1 }));
      return;
    }
    putInBox(address.q);
    if (available) void run(address.q, address.q, null, 'none');
  }, [address.nonce, address.q, available, putInBox, run]);

  const search = () => {
    const query = change?.unicode.trim() ?? '';
    if (query) void run(query, change?.raw ?? '', change, 'push');
  };

  const clear = () => {
    latest.current++;
    setView(empty);
    setFillBox((previous) => ({ raw: '', seq: (previous?.seq ?? 0) + 1 }));
    const url = new URL(location.href);
    url.searchParams.delete('q');
    window.history.replaceState(
      null,
      '',
      `${url.pathname}${url.search}${url.hash}`,
    );
  };

  const share = async () => {
    if (await copyText(shareUrl(location.href, view.query, 'my'))) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const useAlternate = () => {
    const other = view.alternate;
    if (!other) return;
    send(
      events.reverseLookup(
        other.answer.match.kind,
        [...other.query].length,
        hitsOf(other.answer),
        readInputSetting().method,
        'used',
      ),
    );
    putInBox(other.query);
    setView({
      query: other.query,
      answer: other.answer,
      alternate: null,
      phase: 'ready',
      limit: FIRST_GROUPS,
    });
    const next = withPlace(location.href, { kind: 'lookup', q: other.query });
    if (next) window.history.pushState(null, '', next);
  };

  const pick = (word: string) => {
    putInBox(word);
    void run(word, word, null, 'push');
  };

  const busy = view.phase === 'loading';

  return (
    <div className="grid gap-5" data-reverse>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          search();
        }}
      >
        <fieldset className="grid min-w-0 gap-3" disabled={!available}>
          <MyanmarInputField
            id="eng-dict-input-my"
            label={labels.fieldLabelMy}
            labels={inputLabels}
            app="english-myanmar-dictionary"
            keyboard
            actionsBelow
            fill={fillBox}
            onChange={setChange}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  className="mini-button mini-button--primary"
                  disabled={busy || (change?.unicode.trim() ?? '') === ''}
                  aria-busy={busy}
                >
                  {busy ? labels.loading : labels.lookup}
                </button>
                <button
                  type="button"
                  className="mini-button mini-button--small mini-button--danger"
                  disabled={(change?.raw ?? '') === '' && view.phase === 'idle'}
                  onClick={clear}
                >
                  {labels.clear}
                </button>
              </div>
            }
          />
          {view.phase === 'idle' && (change?.raw ?? '') === '' && (
            <div className="grid gap-2">
              <p className="mini-help">{labels.helpMy}</p>
              <WordButtons
                label={labels.examples}
                words={EXAMPLES_MY}
                chip={false}
                onPick={pick}
              />
            </div>
          )}
        </fieldset>
      </form>

      <ReverseResults
        view={view}
        labels={labels}
        card={card}
        copied={copied}
        onRetry={search}
        onUseAlternate={useAlternate}
        onSwitchToEnglish={onSwitchToEnglish}
        onOpenEnglish={(headword) => {
          send(events.openForward());
          onOpenEnglish(headword);
        }}
        onShowMore={() => {
          send(events.showMore());
          setView((previous) => ({ ...previous, limit: MAX_GROUPS }));
        }}
        onPick={pick}
        onShare={share}
      />
    </div>
  );
}
