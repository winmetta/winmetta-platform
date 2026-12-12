import type { ReactNode } from 'react';
import { CheckIcon, ShareIcon } from '../icons';
import type { Sense } from '../../lib/english-dictionary/contract';
import { fill, type Labels } from '../../lib/english-dictionary/labels';
import type { ReverseAnswer } from '../../lib/english-dictionary/reverse/client';
import { MAX_GROUPS } from '../../lib/english-dictionary/reverse/contract';
import type {
  ReverseGroup,
  Tier,
} from '../../lib/english-dictionary/reverse/match';
import type { Alternate } from '../../lib/english-dictionary/reverse/retry';

type Phase = 'idle' | 'loading' | 'ready' | 'error' | 'too-long' | 'short';

export interface ReverseView {
  query: string;
  answer: ReverseAnswer | null;
  /** What the other reading of the typed text found, when this one found nothing. */
  alternate: Alternate | null;
  phase: Phase;
  limit: number;
}

const tierLabel = (labels: Labels, tier: Tier): string =>
  ({
    1: labels.matchExact,
    2: labels.matchStem,
    3: labels.matchPrefix,
    4: labels.matchWord,
  })[tier];

export default function ReverseResults({
  view,
  labels,
  card,
  copied,
  onRetry,
  onUseAlternate,
  onSwitchToEnglish,
  onOpenEnglish,
  onShowMore,
  onPick,
  onShare,
}: {
  view: ReverseView;
  labels: Labels;
  card: (sense: Sense) => ReactNode;
  copied: boolean;
  onRetry: () => void;
  onUseAlternate: () => void;
  onSwitchToEnglish: (word: string) => void;
  onOpenEnglish: (headword: string) => void;
  onShowMore: () => void;
  onPick: (word: string) => void;
  onShare: () => void;
}) {
  const busy = view.phase === 'loading';
  const match = view.answer?.match;
  const groups = match?.groups ?? [];
  const shown = groups.slice(0, Math.min(view.limit, MAX_GROUPS));
  const typedOther = view.query !== '' && !/[က-႟]/.test(view.query);

  return (
    <div
      className="grid gap-3"
      role="status"
      aria-live="polite"
      data-phase={view.phase}
    >
      {busy && <p className="mini-help">{labels.loading}</p>}
      <Problem phase={view.phase} labels={labels} onRetry={onRetry} />
      {view.phase === 'ready' && match?.kind === 'none' && (
        <NoResult
          query={view.query}
          alternate={view.alternate}
          labels={labels}
          showHint={typedOther}
          onUseAlternate={onUseAlternate}
          onSwitchToEnglish={() => onSwitchToEnglish(view.query)}
        />
      )}
      {shown.map((group) => (
        <Group
          key={group.headword}
          group={group}
          labels={labels}
          card={card}
          onOpenEnglish={() => onOpenEnglish(group.headword)}
        />
      ))}
      {groups.length > shown.length && shown.length < MAX_GROUPS && (
        <div>
          <button
            type="button"
            className="mini-button mini-button--small"
            onClick={onShowMore}
          >
            {labels.showMore}
          </button>
        </div>
      )}
      {groups.length > MAX_GROUPS && shown.length >= MAX_GROUPS && (
        <p className="mini-help">{fill(labels.limit, { shown: MAX_GROUPS })}</p>
      )}
      {match && match.related.length > 0 && (
        <WordButtons
          label={labels.also}
          words={match.related}
          onPick={onPick}
        />
      )}
      {groups.length > 0 && (
        <div className="mini-actions-row">
          <button
            type="button"
            className="mini-button mini-button--small mini-button--accent"
            aria-label={labels.shareLabel}
            onClick={onShare}
          >
            {copied ? <CheckIcon /> : <ShareIcon />}
            {copied ? labels.shared : labels.share}
          </button>
        </div>
      )}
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
  alternate: ReverseView['alternate'];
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
export function WordButtons({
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
