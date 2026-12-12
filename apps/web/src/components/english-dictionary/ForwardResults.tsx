import type { ReactNode } from 'react';
import { CheckIcon, ShareIcon } from '../icons';
import type { Sense } from '../../lib/english-dictionary/contract';
import { fill, type Labels } from '../../lib/english-dictionary/labels';
import { groupByHeadword } from '../../lib/english-dictionary/match';
import type { BrowseView, LookupView, Phase } from './useDictionaryNavigation';

function Problem({
  phase,
  labels,
  onRetry,
}: {
  phase: Phase;
  labels: Labels;
  onRetry: () => void;
}) {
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

function Headword({ word, level = 2 }: { word: string; level?: 2 | 3 }) {
  const Tag = `h${level}` as const;
  return (
    <Tag
      className="text-xl font-semibold leading-snug"
      lang="en"
      translate="no"
    >
      {word}
    </Tag>
  );
}

export function LookupResults({
  view,
  labels,
  copied,
  card,
  hint,
  onRetry,
  onRelated,
  onShare,
}: {
  view: LookupView;
  /** Offers the Burmese → English direction when a word typed here is Burmese. */
  hint: { text: string; action: string; onSwitch: () => void } | null;
  labels: Labels;
  copied: boolean;
  card: (sense: Sense) => ReactNode;
  onRetry: () => void;
  onRelated: (word: string) => void;
  onShare: () => void;
}) {
  const match = view.answer?.match;
  const found = match && match.groups.length > 0;
  return (
    <div className="grid gap-3" data-phase={view.phase}>
      <Problem phase={view.phase} labels={labels} onRetry={onRetry} />
      {match && match.kind === 'none' && (
        <div className="grid gap-1">
          <p className="mini-notice">
            {fill(labels.none, { word: view.query })}
          </p>
          <p className="mini-help">{labels.noneHelp}</p>
          {hint && (
            <p className="mini-help">
              {hint.text}{' '}
              <button
                type="button"
                className="mini-button mini-button--small"
                onClick={hint.onSwitch}
              >
                {hint.action}
              </button>
            </p>
          )}
        </div>
      )}
      {match && match.kind === 'prefix' && (
        <p className="mini-help">{fill(labels.prefix, { word: view.query })}</p>
      )}
      {found &&
        match.groups.map((group) => (
          <section key={group.headword} className="grid gap-2">
            <Headword word={group.headword} />
            {group.senses.map(card)}
          </section>
        ))}
      {match && match.related.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="mini-help">{labels.also}</span>
          {match.related.map((word) => (
            <button
              key={word}
              type="button"
              className="mini-button mini-button--small mini-button--chip"
              lang="en"
              onClick={() => onRelated(word)}
            >
              {word}
            </button>
          ))}
        </div>
      )}
      {found && (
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

export function BrowseResults({
  view,
  labels,
  card,
  filter,
  onlyUnrated,
  reviews,
  onOnlyUnrated,
  onRetry,
  onPage,
}: {
  view: BrowseView;
  labels: Labels;
  card: (sense: Sense) => ReactNode;
  filter: boolean;
  onlyUnrated: boolean;
  reviews: Record<string, unknown>;
  onOnlyUnrated: (value: boolean) => void;
  onRetry: () => void;
  onPage: (page: number) => void;
}) {
  const answer = view.answer;
  const senses = answer
    ? answer.senses.filter(
        (sense) => !(filter && onlyUnrated && reviews[sense.id]),
      )
    : [];
  return (
    <div className="grid gap-3" data-phase={view.phase}>
      <Problem phase={view.phase} labels={labels} onRetry={onRetry} />
      {answer && answer.total === 0 && (
        <p className="mini-notice">{labels.browseEmpty}</p>
      )}
      {answer && answer.total > 0 && (
        <>
          {filter && (
            <label className="mini-help flex items-center gap-2">
              <input
                type="checkbox"
                checked={onlyUnrated}
                onChange={(event) => onOnlyUnrated(event.target.checked)}
              />
              {labels.onlyUnrated}
            </label>
          )}
          {senses.length === 0 && (
            <p className="mini-notice">{labels.browseNone}</p>
          )}
          {groupByHeadword(senses).map((group) => (
            <section key={group.headword} className="grid gap-2">
              <Headword word={group.headword} level={3} />
              {group.senses.map(card)}
            </section>
          ))}
          <nav
            className="mini-actions-row flex flex-wrap items-center justify-between gap-2"
            aria-label={fill(labels.page, {
              page: answer.page,
              pages: answer.pages,
            })}
          >
            <button
              type="button"
              className="mini-button mini-button--small"
              disabled={answer.page <= 1}
              onClick={() => onPage(answer.page - 1)}
            >
              {labels.prev}
            </button>
            <span className="mini-help">
              {fill(labels.page, { page: answer.page, pages: answer.pages })}
            </span>
            <button
              type="button"
              className="mini-button mini-button--small"
              disabled={answer.page >= answer.pages}
              onClick={() => onPage(answer.page + 1)}
            >
              {labels.next}
            </button>
          </nav>
        </>
      )}
    </div>
  );
}
