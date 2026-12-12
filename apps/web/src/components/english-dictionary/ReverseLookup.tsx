// The Burmese → English lookup (docs/english-myanmar-dictionary.md §13). The typed word is only compared in
// this browser: the request names a shard (the first one or two code points of the key), never the word,
// and no analytics event carries it (events: lib/english-dictionary/events.ts).
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import MyanmarInputField, { type InputChange } from '../ui/MyanmarInputField';
import { CheckIcon, ShareIcon } from '../icons';
import { track } from '../../lib/analytics';
import { copyText } from '../../lib/clipboard';
import {
  DictionaryError,
  type Sense,
} from '../../lib/english-dictionary/contract';
import * as events from '../../lib/english-dictionary/events';
import { fill, type Labels } from '../../lib/english-dictionary/labels';
import {
  FIRST_GROUPS,
  MAX_GROUPS,
} from '../../lib/english-dictionary/reverse/contract';
import {
  reverseDictionary,
  type ReverseAnswer,
} from '../../lib/english-dictionary/reverse/client';
import {
  queryProblem,
  type ReverseGroup,
  type Tier,
} from '../../lib/english-dictionary/reverse/match';
import { shareUrl, withPlace } from '../../lib/english-dictionary/url';
import { readInputSetting } from '../../lib/input-method';
import {
  lookupWithRetry,
  type Alternate,
} from '../../lib/english-dictionary/reverse/retry';
import { switchMethod } from '@winmetta/myanmar-input';
import type { InputLabels } from '../../lib/myanmar-input-view';

const send = (event: events.DictionaryEvent) => track(event.name, event.data);

/** Words that fill an empty box. They exist in the data and in the sample data (checked by a native reader). */
export const EXAMPLES_MY: readonly string[] = ['ဘဏ်', 'ရေ', 'ကမ်းပါး'];

type Phase = 'idle' | 'loading' | 'ready' | 'error' | 'too-long' | 'short';

interface View {
  query: string;
  answer: ReverseAnswer | null;
  /** What the other reading of the typed text found, when this one found nothing. */
  alternate: Alternate | null;
  phase: Phase;
  limit: number;
}

const empty: View = {
  query: '',
  answer: null,
  alternate: null,
  phase: 'idle',
  limit: FIRST_GROUPS,
};

const hitsOf = (answer: ReverseAnswer | null): number =>
  answer?.match.groups.reduce((sum, group) => sum + group.hits.length, 0) ?? 0;

const tierLabel = (labels: Labels, tier: Tier): string =>
  ({
    1: labels.matchExact,
    2: labels.matchStem,
    3: labels.matchPrefix,
    4: labels.matchWord,
  })[tier];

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
  const [view, setView] = useState<View>(empty);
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
  }, [address.nonce, available]);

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
  const match = view.answer?.match;
  const groups = match?.groups ?? [];
  const shown = groups.slice(0, Math.min(view.limit, MAX_GROUPS));
  const typedOther = view.query !== '' && !/[က-႟]/.test(view.query);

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
            fill={fillBox}
            onChange={setChange}
            actions={
              <div className="grid shrink-0 auto-cols-fr grid-flow-col items-start gap-2">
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
                  className="mini-button mini-button--danger"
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

      <div
        className="grid gap-3"
        role="status"
        aria-live="polite"
        data-phase={view.phase}
      >
        {busy && <p className="mini-help">{labels.loading}</p>}
        <Problem phase={view.phase} labels={labels} onRetry={search} />
        {view.phase === 'ready' && match?.kind === 'none' && (
          <NoResult
            query={view.query}
            alternate={view.alternate}
            labels={labels}
            showHint={typedOther}
            onUseAlternate={useAlternate}
            onSwitchToEnglish={() => onSwitchToEnglish(view.query)}
          />
        )}
        {shown.map((group) => (
          <Group
            key={group.headword}
            group={group}
            labels={labels}
            card={card}
            onOpenEnglish={() => {
              send(events.openForward());
              onOpenEnglish(group.headword);
            }}
          />
        ))}
        {groups.length > shown.length && shown.length < MAX_GROUPS && (
          <div>
            <button
              type="button"
              className="mini-button mini-button--small"
              onClick={() => {
                send(events.showMore());
                setView((previous) => ({ ...previous, limit: MAX_GROUPS }));
              }}
            >
              {labels.showMore}
            </button>
          </div>
        )}
        {groups.length > MAX_GROUPS && shown.length >= MAX_GROUPS && (
          <p className="mini-help">
            {fill(labels.limit, { shown: MAX_GROUPS })}
          </p>
        )}
        {match && match.related.length > 0 && (
          <WordButtons
            label={labels.also}
            words={match.related}
            onPick={pick}
          />
        )}
        {groups.length > 0 && (
          <div className="mini-actions-row">
            <button
              type="button"
              className="mini-button mini-button--small mini-button--accent"
              aria-label={labels.shareLabel}
              onClick={share}
            >
              {copied ? <CheckIcon /> : <ShareIcon />}
              {copied ? labels.shared : labels.share}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function Group({
  group,
  labels,
  card,
  onOpenEnglish,
}: {
  group: ReverseGroup;
  labels: Labels;
  card: (sense: Sense) => ReactNode;
  onOpenEnglish: () => void;
}) {
  return (
    <section className="grid gap-2" data-tier={group.tier}>
      <h2
        className="text-xl font-semibold leading-snug"
        lang="en"
        translate="no"
      >
        {group.headword}
      </h2>
      <p className="mini-help">{tierLabel(labels, group.tier)}</p>
      {group.hits.map((hit) => card(hit.sense))}
      <div>
        <button
          type="button"
          className="mini-button mini-button--small mini-button--quiet"
          onClick={onOpenEnglish}
        >
          {fill(labels.seeAll, { word: group.headword })}
        </button>
      </div>
    </section>
  );
}

function NoResult({
  query,
  alternate,
  labels,
  showHint,
  onUseAlternate,
  onSwitchToEnglish,
}: {
  query: string;
  alternate: View['alternate'];
  labels: Labels;
  /** The typed text is not Burmese: offer the English → Burmese direction. */
  showHint: boolean;
  onUseAlternate: () => void;
  onSwitchToEnglish: () => void;
}) {
  return (
    <div className="grid gap-2">
      <p className="mini-notice">{fill(labels.noneMy, { word: query })}</p>
      {alternate && (
        <p className="mini-help">
          <button
            type="button"
            className="mini-button mini-button--small mini-button--chip"
            lang="my"
            onClick={onUseAlternate}
          >
            {fill(labels.didYouMean, { word: alternate.query })}
          </button>
        </p>
      )}
      <p className="mini-help">{labels.noneHelpMy}</p>
      {showHint && (
        <p className="mini-help">
          {labels.hintToEn}{' '}
          <button
            type="button"
            className="mini-button mini-button--small"
            onClick={onSwitchToEnglish}
          >
            {labels.hintSwitch}
          </button>
        </p>
      )}
    </div>
  );
}

/** A row of words as small buttons that fill the box and look the word up. */
function WordButtons({
  label,
  words,
  chip = true,
  onPick,
}: {
  label: string;
  words: readonly string[];
  chip?: boolean;
  onPick: (word: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="mini-help">{label}</span>
      {words.map((word) => (
        <button
          key={word}
          type="button"
          className={`mini-button mini-button--small${chip ? ' mini-button--chip' : ''}`}
          lang="my"
          translate="no"
          onClick={() => onPick(word)}
        >
          {word}
        </button>
      ))}
    </div>
  );
}

function Problem({
  phase,
  labels,
  onRetry,
}: {
  phase: Phase;
  labels: Labels;
  onRetry: () => void;
}) {
  if (phase === 'short') return <p className="mini-error">{labels.shortMy}</p>;
  if (phase === 'too-long')
    return <p className="mini-error">{labels.tooLong}</p>;
  if (phase !== 'error') return null;
  return (
    <div className="grid gap-2">
      <p className="mini-error">{labels.error}</p>
      <div>
        <button
          type="button"
          className="mini-button mini-button--small"
          onClick={onRetry}
        >
          {labels.retry}
        </button>
      </div>
    </div>
  );
}
