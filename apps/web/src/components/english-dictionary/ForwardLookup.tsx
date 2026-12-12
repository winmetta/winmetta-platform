import { useState, type ReactNode } from 'react';
import { copyText } from '../../lib/clipboard';
import {
  LETTERS,
  type Manifest,
  type Sense,
} from '../../lib/english-dictionary/contract';
import { EXAMPLES } from '../../lib/english-dictionary/fixtures';
import { fill, type Labels } from '../../lib/english-dictionary/labels';
import { lettersWithSenses } from '../../lib/english-dictionary/match';
import type { StoredReview } from '../../lib/english-dictionary/store';
import { shareUrl } from '../../lib/english-dictionary/url';
import { BrowseResults, LookupResults } from './ForwardResults';
import type { useDictionaryNavigation } from './useDictionaryNavigation';

export default function ForwardLookup({
  active,
  navigation,
  manifest,
  labels,
  card,
  reviews,
  canFilterReviews,
  offerReverse,
  onSwitchToBurmese,
}: {
  active: boolean;
  navigation: ReturnType<typeof useDictionaryNavigation>['forward'];
  manifest: Manifest | null;
  labels: Labels;
  card: (sense: Sense) => ReactNode;
  reviews: Record<string, StoredReview>;
  canFilterReviews: boolean;
  offerReverse: boolean;
  onSwitchToBurmese: (word: string) => void;
}) {
  const [onlyUnrated, setOnlyUnrated] = useState(false);
  const [copied, setCopied] = useState(false);
  const {
    mode,
    typed,
    setTyped,
    busy,
    clear,
    search,
    lookup,
    retrySearch,
    browseHeading,
    browse,
    chooseLetter,
    retryBrowse,
    changePage,
  } = navigation;

  // Keep the browse filter and share feedback when switching directions.
  if (!active) return null;
  const letters = manifest ? lettersWithSenses(manifest) : null;
  const share = async () => {
    if (await copyText(shareUrl(location.href, lookup.query))) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <>
      <form
        className="grid gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          search(typed);
        }}
      >
        <div className="grid gap-1">
          <label htmlFor="eng-dict-input" className="mini-label">
            {labels.fieldLabel}
          </label>
          <input
            id="eng-dict-input"
            className="mini-field"
            type="text"
            lang="en"
            value={typed}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
            onChange={(event) => setTyped(event.target.value)}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="submit"
            className="mini-button mini-button--primary"
            disabled={busy || typed.trim() === ''}
            aria-busy={busy}
          >
            {busy ? labels.loading : labels.lookup}
          </button>
          <button
            type="button"
            className="mini-button mini-button--small mini-button--danger"
            disabled={typed === '' && mode === 'home'}
            onClick={clear}
          >
            {labels.clear}
          </button>
        </div>
        {mode === 'home' && typed === '' && (
          <div className="grid gap-2">
            <p className="mini-help">{labels.help}</p>
            <div className="flex flex-wrap items-center gap-2">
              <span className="mini-help">{labels.examples}</span>
              {EXAMPLES.map((word) => (
                <button
                  key={word}
                  type="button"
                  className="mini-button mini-button--small"
                  lang="en"
                  onClick={() => search(word)}
                >
                  {word}
                </button>
              ))}
            </div>
          </div>
        )}
      </form>

      {mode === 'lookup' && (
        <LookupResults
          hint={
            offerReverse && /[က-႟]/.test(lookup.query)
              ? {
                  text: labels.hintToMy,
                  action: labels.hintSwitch,
                  onSwitch: () => onSwitchToBurmese(lookup.query),
                }
              : null
          }
          view={lookup}
          labels={labels}
          copied={copied}
          card={card}
          onRetry={retrySearch}
          onRelated={search}
          onShare={share}
        />
      )}

      <section className="grid gap-3" aria-labelledby="eng-dict-browse">
        <h2
          id="eng-dict-browse"
          className="text-lg font-semibold"
          ref={browseHeading}
          tabIndex={-1}
        >
          {labels.browse}
        </h2>
        <div
          className="mini-letters"
          role="group"
          aria-labelledby="eng-dict-browse"
        >
          {LETTERS.map((letter) => {
            const other = letter === 'other';
            return (
              <button
                key={letter}
                type="button"
                className="mini-button mini-button--small"
                style={other ? { gridColumn: 'span 2' } : undefined}
                disabled={letters !== null && !letters.has(letter)}
                aria-current={
                  mode === 'browse' && browse.letter === letter
                    ? 'true'
                    : undefined
                }
                aria-label={
                  other
                    ? labels.letterOtherLabel
                    : fill(labels.letterLabel, {
                        letter: letter.toUpperCase(),
                      })
                }
                onClick={() => chooseLetter(letter)}
              >
                {other ? labels.letterOther : letter.toUpperCase()}
              </button>
            );
          })}
        </div>
        {mode === 'browse' && (
          <BrowseResults
            view={browse}
            labels={labels}
            card={card}
            filter={canFilterReviews}
            onlyUnrated={onlyUnrated}
            reviews={reviews}
            onOnlyUnrated={setOnlyUnrated}
            onRetry={retryBrowse}
            onPage={changePage}
          />
        )}
      </section>
    </>
  );
}
