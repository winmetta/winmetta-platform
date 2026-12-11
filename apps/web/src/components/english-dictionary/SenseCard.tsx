// One sense of a headword (docs/english-myanmar-dictionary.md §2.1): part of speech, the English sense, the
// Burmese translation and explanation, the usage note, and where the text came from. With reviewing on, a
// Rate action opens the panel inside the card.
import { useState } from 'react';
import { CheckIcon } from '../icons';
import RatePanel from './RatePanel';
import { track } from '../../lib/analytics';
import type { Sense } from '../../lib/english-dictionary/contract';
import * as events from '../../lib/english-dictionary/events';
import {
  fill,
  verdictLabel,
  type Labels,
} from '../../lib/english-dictionary/labels';
import type { StoredReview } from '../../lib/english-dictionary/store';
import type { InputLabels } from '../../lib/myanmar-input-view';

export interface ReviewContext {
  /** The reader said yes, and reviews are not paused: Rate and Edit are offered. */
  canRate: boolean;
  release: string;
  /** The view the card is in, so analytics can tell where reviews are made. */
  from: events.Direction;
  onPaused: () => void;
}

export default function SenseCard({
  sense,
  labels,
  inputLabels,
  review,
  rated,
}: {
  sense: Sense;
  labels: Labels;
  inputLabels: InputLabels;
  review: ReviewContext | null;
  /** The reader's own review of this sense, from this browser. */
  rated: StoredReview | null;
}) {
  const [rating, setRating] = useState(false);
  const [thanks, setThanks] = useState(false);
  const open = () => {
    setThanks(false);
    setRating(true);
    const event = events.rateOpen(review?.from);
    track(event.name, event.data);
  };
  return (
    <article className="mini-panel grid gap-3" data-sense={sense.id}>
      <div className="grid gap-1">
        <p className="mini-help">{sense.pos}</p>
        <p>{sense.english}</p>
        {sense.burmese ? (
          <p
            className="text-xl font-semibold leading-snug"
            lang="my"
            translate="no"
          >
            {sense.burmese}
          </p>
        ) : (
          <p className="mini-help">{labels.noTranslation}</p>
        )}
        {sense.explanation && (
          <p lang="my" translate="no">
            {sense.explanation}
          </p>
        )}
        {sense.note && (
          <p className="mini-help">
            {labels.noteLabel}: {sense.note}
          </p>
        )}
      </div>
      <footer className="mini-actions-row grid gap-2">
        <p className="mini-help mini-help--small">
          {sense.status === 'reviewed'
            ? labels.sourceChecked
            : labels.sourceUnchecked}
        </p>
        {!rating && (rated || (review?.canRate ?? false)) && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {rated && (
              <span className="mini-help flex items-center gap-1" role="status">
                <CheckIcon />
                {thanks ? `${labels.sent} ` : ''}
                {fill(labels.ratedAs, {
                  verdict: verdictLabel(labels, rated.verdict),
                })}
              </span>
            )}
            {review?.canRate && (
              <button
                type="button"
                className="mini-button mini-button--small mini-button--quiet"
                onClick={open}
              >
                {rated ? labels.edit : labels.rate}
              </button>
            )}
          </div>
        )}
        {rating && review && (
          <RatePanel
            sense={sense}
            release={review.release}
            from={review.from}
            labels={labels}
            inputLabels={inputLabels}
            initialVerdict={rated?.verdict ?? null}
            onClose={() => setRating(false)}
            onSent={() => {
              setRating(false);
              setThanks(true);
            }}
            onPaused={() => {
              setRating(false);
              review.onPaused();
            }}
          />
        )}
      </footer>
    </article>
  );
}
