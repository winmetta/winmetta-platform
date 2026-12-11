// The inline Rate panel of a sense card (docs/english-myanmar-dictionary.md §3.2): three verdicts, and for
// "Needs a fix" the shared Myanmar field for the corrected translation. One request per rating; an error
// keeps what the reader typed. Nothing the reader types reaches the tracker, only fixed event words.
import { useEffect, useId, useRef, useState } from 'react';
import MyanmarInputField from '../ui/MyanmarInputField';
import { track } from '../../lib/analytics';
import type { Sense } from '../../lib/english-dictionary/contract';
import * as events from '../../lib/english-dictionary/events';
import { verdictLabel, type Labels } from '../../lib/english-dictionary/labels';
import {
  buildReview,
  textProblem,
  type DraftProblem,
} from '../../lib/english-dictionary/review';
import {
  sendReview,
  type ReviewErrorKind,
} from '../../lib/english-dictionary/reviews-client';
import {
  store,
  VERDICTS,
  type Verdict,
} from '../../lib/english-dictionary/store';
import type { InputLabels } from '../../lib/myanmar-input-view';

const send = (event: events.DictionaryEvent) => track(event.name, event.data);

const problemText = (
  labels: Labels,
  problem: DraftProblem | null,
): string | null =>
  problem === 'text-required'
    ? labels.textRequired
    : problem === 'text-not-myanmar'
      ? labels.textNotMyanmar
      : problem === 'text-too-long'
        ? labels.textTooLong
        : problem === 'text-same'
          ? labels.textSame
          : null;

const errorText = (labels: Labels, kind: ReviewErrorKind): string =>
  ({
    paused: labels.paused,
    rejected: labels.reviewRejected,
    network: labels.reviewNetwork,
    challenge: labels.reviewChallenge,
  })[kind];

export default function RatePanel({
  sense,
  release,
  from,
  labels,
  inputLabels,
  initialVerdict,
  onClose,
  onSent,
  onPaused,
}: {
  sense: Sense;
  release: string;
  from: events.Direction;
  labels: Labels;
  inputLabels: InputLabels;
  /** The verdict already given, when the reader edits a review. */
  initialVerdict: Verdict | null;
  onClose: () => void;
  onSent: (verdict: Verdict) => void;
  onPaused: () => void;
}) {
  const [verdict, setVerdict] = useState<Verdict | null>(initialVerdict);
  const [text, setText] = useState('');
  const [attempted, setAttempted] = useState(false);
  const [state, setState] = useState<'idle' | 'sending' | ReviewErrorKind>(
    'idle',
  );
  // One review id for this panel, so a retry writes the same review.
  const reviewId = useRef(crypto.randomUUID());
  const abort = useRef<AbortController | null>(null);
  const questionId = useId();
  const panel = useRef<HTMLFieldSetElement>(null);
  useEffect(() => {
    panel.current?.focus();
    return () => abort.current?.abort();
  }, []);

  const shown = sense.burmese ?? '';
  const problem = verdict
    ? textProblem(verdict, verdict === 'fix' ? text : undefined, shown)
    : null;
  // "Required" waits for a first Send; the other problems show as the reader types.
  const visibleProblem =
    verdict === 'fix' && (attempted || problem !== 'text-required')
      ? problemText(labels, problem)
      : null;
  const sending = state === 'sending';

  const submit = async () => {
    if (!verdict || sending) return;
    setAttempted(true);
    if (problem) return;
    const contributor = store().contributor();
    if (!contributor) return setState('rejected');
    setState('sending');
    abort.current = new AbortController();
    const fields = buildReview({
      id: reviewId.current,
      contributor,
      dict: release,
      sense: sense.id,
      headword: sense.headword,
      shown,
      verdict,
      text: verdict === 'fix' ? text : undefined,
    });
    const result = await sendReview(fields, { signal: abort.current.signal });
    if (abort.current.signal.aborted) return;
    send(events.rateSubmit(verdict, result.ok, from));
    if (result.ok) {
      store().rate(sense.id, verdict, fields.text);
      onSent(verdict);
      return;
    }
    send(events.reviewError(result.kind));
    setState(result.kind);
    if (result.kind === 'paused') onPaused();
  };

  return (
    <form
      className="grid gap-3 border-t border-(--mini-line) pt-3"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <fieldset
        ref={panel}
        tabIndex={-1}
        className="grid gap-3 border-0 p-0"
        aria-describedby={questionId}
      >
        <legend id={questionId} className="mini-label mb-2 p-0">
          {labels.rateQuestion}
        </legend>
        <div
          className="mini-choices mini-choices--list"
          role="group"
          aria-labelledby={questionId}
        >
          {VERDICTS.map((value) => (
            <button
              key={value}
              type="button"
              className="mini-choice"
              aria-pressed={verdict === value}
              onClick={() => setVerdict(value)}
            >
              {verdictLabel(labels, value)}
            </button>
          ))}
        </div>
        {verdict === 'fix' && (
          <div className="grid gap-2">
            <MyanmarInputField
              id={`rate-${sense.id}`}
              label={labels.fixLabel}
              labels={inputLabels}
              app="english-myanmar-dictionary"
              maxLength={300}
              onChange={(change) => setText(change.unicode)}
            />
            <p className="mini-help">{labels.fixHelp}</p>
            {visibleProblem && <p className="mini-error">{visibleProblem}</p>}
          </div>
        )}
      </fieldset>
      {state !== 'idle' && state !== 'sending' && (
        <p className="mini-error" role="alert">
          {errorText(labels, state)}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="submit"
          className="mini-button mini-button--primary mini-button--small"
          disabled={!verdict || sending || state === 'paused'}
          aria-busy={sending}
        >
          {sending
            ? labels.sending
            : state !== 'idle' && state !== 'paused'
              ? labels.retry
              : labels.send}
        </button>
        <button
          type="button"
          className="mini-button mini-button--small"
          onClick={onClose}
        >
          {labels.cancel}
        </button>
      </div>
    </form>
  );
}
