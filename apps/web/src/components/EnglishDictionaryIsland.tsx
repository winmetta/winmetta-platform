// The English–Myanmar Dictionary page (docs/english-myanmar-dictionary.md §2 to §3). The typed word and
// the headwords never go to the analytics tracker (events: lib/english-dictionary/events.ts); lookup runs
// in this browser on static letter files, so nothing the reader types is sent anywhere.
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import AboutPanel from './english-dictionary/AboutPanel';
import ReverseLookup from './english-dictionary/ReverseLookup';
import ReviewPrompt from './english-dictionary/ReviewPrompt';
import SenseCard, { type ReviewContext } from './english-dictionary/SenseCard';
import { CheckIcon, ShareIcon } from './icons';
import { track } from '../lib/analytics';
import { copyText } from '../lib/clipboard';
import {
  dictionary,
  type BrowseAnswer,
  type LookupAnswer,
} from '../lib/english-dictionary/client';
import {
  DictionaryError,
  LETTERS,
  type Letter,
  type Manifest,
  type Sense,
} from '../lib/english-dictionary/contract';
import * as events from '../lib/english-dictionary/events';
import { EXAMPLES } from '../lib/english-dictionary/fixtures';
import { fill, type Labels } from '../lib/english-dictionary/labels';
import {
  groupByHeadword,
  lettersWithSenses,
  normalize,
} from '../lib/english-dictionary/match';
import {
  reverseDictionary,
  type ReverseAvailability,
} from '../lib/english-dictionary/reverse/client';
import { store } from '../lib/english-dictionary/store';
import {
  directionOf,
  placeOf,
  shareUrl,
  withDirection,
  withPlace,
  type Dir,
  type Place,
} from '../lib/english-dictionary/url';
import type { InputLabels } from '../lib/myanmar-input-view';
import '../styles/mini-app.css';
import '../styles/burmese-fonts.css';

export type { Labels };

const send = (event: events.DictionaryEvent) => track(event.name, event.data);

type Phase = 'idle' | 'loading' | 'ready' | 'error' | 'too-long';

interface LookupView {
  query: string;
  answer: LookupAnswer | null;
  phase: Phase;
}
interface BrowseView {
  letter: Letter;
  page: number;
  answer: BrowseAnswer | null;
  phase: Phase;
}

export default function EnglishDictionaryIsland({
  labels,
  inputLabels,
  reviewsEnabled,
  reverseEnabled = false,
}: {
  labels: Labels;
  inputLabels: InputLabels;
  /** The review features are built in (they need the review endpoint). */
  reviewsEnabled: boolean;
  /** The Burmese → English direction is built in (it needs the release's reverse files, or the mock). */
  reverseEnabled?: boolean;
}) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [manifestFailed, setManifestFailed] = useState(false);
  const [mode, setMode] = useState<'home' | 'lookup' | 'browse'>('home');
  const [typed, setTyped] = useState('');
  const [lookup, setLookup] = useState<LookupView>({
    query: '',
    answer: null,
    phase: 'idle',
  });
  const [browse, setBrowse] = useState<BrowseView>({
    letter: 'a',
    page: 1,
    answer: null,
    phase: 'idle',
  });
  const [onlyUnrated, setOnlyUnrated] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [paused, setPaused] = useState(false);
  const [later, setLater] = useState(false);
  const [dir, setDir] = useState<Dir>('en');
  const [reverseStatus, setReverseStatus] = useState<
    ReverseAvailability | 'loading'
  >('loading');
  const reverseAvailable = reverseStatus === 'available';
  const reverseMissing = useRef(false);
  const [reverseAddress, setReverseAddress] = useState({ q: '', nonce: 0 });
  const latest = useRef(0);
  const aboutButton = useRef<HTMLButtonElement>(null);
  const aboutPanel = useRef<HTMLDivElement>(null);
  const browseHeading = useRef<HTMLHeadingElement>(null);
  const focusResults = useRef(false);
  const aboutId = useId();

  // The reader's choice, code and reviews live in this browser; read after mount so the server-rendered
  // page and the first client render match.
  const saved = store();
  useSyncExternalStore(saved.subscribe, saved.revision, () => 0);
  const choice = ready && reviewsEnabled ? saved.choice() : null;
  const reviews = ready ? saved.reviews() : {};

  const loadManifest = useCallback(() => {
    setManifestFailed(false);
    dictionary()
      .manifest()
      .then(setManifest, () => setManifestFailed(true));
  }, []);
  useEffect(loadManifest, [loadManifest]);

  const address = (place: Place, how: 'push' | 'replace') => {
    const next = withPlace(location.href, place);
    if (next)
      window.history[how === 'push' ? 'pushState' : 'replaceState'](
        null,
        '',
        next,
      );
  };

  const runLookup = useCallback(
    async (query: string, how: 'push' | 'replace' | 'none') => {
      const word = query.trim();
      if (!word) return;
      const id = ++latest.current;
      if (how !== 'none') address({ kind: 'lookup', q: word }, how);
      setMode('lookup');
      setTyped(word);
      setLookup((previous) => ({
        query: word,
        // An older answer never stays under a different word.
        answer: previous.query === word ? previous.answer : null,
        phase: 'loading',
      }));
      try {
        const answer = await dictionary().lookup(word);
        if (id !== latest.current) return;
        const shown = answer.match.groups.reduce(
          (sum, group) => sum + group.senses.length,
          0,
        );
        send(events.lookup(answer.match.kind, normalize(word).length, shown));
        setLookup({ query: word, answer, phase: 'ready' });
      } catch (error) {
        if (id !== latest.current) return;
        setLookup((previous) => ({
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

  const runBrowse = useCallback(
    async (
      letter: Letter,
      page: number,
      how: 'push' | 'replace' | 'none',
      kind?: 'letter' | 'page',
    ) => {
      const id = ++latest.current;
      if (how !== 'none') address({ kind: 'browse', letter, page }, how);
      if (kind) send(events.browse(kind));
      setMode('browse');
      setBrowse((previous) => ({
        letter,
        page,
        answer: previous.letter === letter ? previous.answer : null,
        phase: 'loading',
      }));
      try {
        const answer = await dictionary().browse(letter, page);
        if (id !== latest.current) return;
        setBrowse({ letter, page: answer.page, answer, phase: 'ready' });
        if (focusResults.current) {
          focusResults.current = false;
          setTimeout(() => browseHeading.current?.focus(), 0);
        }
      } catch {
        if (id !== latest.current) return;
        setBrowse((previous) => ({ ...previous, phase: 'error' }));
      }
    },
    [],
  );

  const goHome = useCallback(() => {
    latest.current++;
    setMode('home');
    setTyped('');
    setLookup({ query: '', answer: null, phase: 'idle' });
  }, []);

  const fallbackToEnglish = useCallback(() => {
    const next = withDirection(location.href, 'en');
    if (next) window.history.replaceState(null, '', next);
    setDir('en');
    goHome();
  }, [goHome]);

  const loadReverseManifest = useCallback(async () => {
    setReverseStatus('loading');
    const status = await reverseDictionary().availability();
    reverseMissing.current = status === 'missing';
    setReverseStatus(status);
    if (status === 'available') loadManifest(); // The reverse client has verified the English release.
    if (status === 'missing' && directionOf(location.search) === 'my')
      fallbackToEnglish();
  }, [fallbackToEnglish, loadManifest]);

  useEffect(() => {
    if (reverseEnabled) void loadReverseManifest();
  }, [reverseEnabled, loadReverseManifest]);

  // The address decides what is shown: ?q=bad, or ?letter=s&page=3. On arrival, and again when the reader
  // goes back or forward.
  useEffect(() => {
    const show = () => {
      if (reverseEnabled && directionOf(location.search) === 'my') {
        if (reverseMissing.current) {
          fallbackToEnglish();
          return;
        }
        latest.current++;
        setDir('my');
        const q = new URLSearchParams(location.search).get('q')?.trim() ?? '';
        setReverseAddress((previous) => ({ q, nonce: previous.nonce + 1 }));
        return;
      }
      setDir('en');
      const place = placeOf(location.search);
      if (place.kind === 'lookup') void runLookup(place.q, 'none');
      else if (place.kind === 'browse')
        void runBrowse(place.letter, place.page, 'none');
      else goHome();
    };
    show();
    window.addEventListener('popstate', show);
    return () => window.removeEventListener('popstate', show);
    // Only on arrival: later lookups come from the controls.
  }, []);

  /** The direction control, and the hint that offers it. A word (from the hint) is looked up in the new direction. */
  const switchDir = (to: Dir, via: 'switch' | 'hint', word?: string) => {
    if (to === dir && !word) return;
    send(events.direction(to === 'my' ? 'my-en' : 'en-my', via));
    const url = new URL(location.href);
    for (const name of ['q', 'letter', 'page', 'dir'])
      url.searchParams.delete(name);
    if (to === 'my') url.searchParams.set('dir', 'my');
    if (word) url.searchParams.set('q', word);
    window.history.pushState(
      null,
      '',
      `${url.pathname}${url.search}${url.hash}`,
    );
    latest.current++;
    setDir(to);
    if (to === 'my')
      setReverseAddress((previous) => ({
        q: word ?? '',
        nonce: previous.nonce + 1,
      }));
    else if (word) void runLookup(word, 'none');
    else goHome();
  };

  /** "See all meanings" on a Burmese → English result: the headword in the English → Burmese view. */
  const openEnglish = (headword: string) => {
    const url = new URL(location.href);
    for (const name of ['letter', 'page', 'dir']) url.searchParams.delete(name);
    url.searchParams.set('q', headword);
    window.history.pushState(
      null,
      '',
      `${url.pathname}${url.search}${url.hash}`,
    );
    setDir('en');
    void runLookup(headword, 'none');
  };

  const clear = () => {
    goHome();
    address({ kind: 'home' }, 'replace');
  };

  const share = async () => {
    if (await copyText(shareUrl(location.href, lookup.query))) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const choose = (next: 'accept' | 'decline' | 'later') => {
    send(events.reviewPrompt(next));
    if (next === 'later') return setLater(true);
    saved.setChoice(next === 'accept' ? 'on' : 'off');
    if (next === 'accept') send(events.reviewSetting('on', 'prompt'));
  };

  const reviewFor = (from: events.Direction): ReviewContext | null =>
    ready && reviewsEnabled && manifest
      ? {
          canRate: choice === 'on' && !paused,
          release: manifest.release,
          from,
          onPaused: () => setPaused(true),
        }
      : null;
  const review = reviewFor('en-my');

  const letters = manifest ? lettersWithSenses(manifest) : null;
  const busy = lookup.phase === 'loading' && mode === 'lookup';
  const loadingBrowse = browse.phase === 'loading' && mode === 'browse';
  const cardFor = (from: events.Direction) => (sense: Sense) => (
    <SenseCard
      key={sense.id}
      sense={sense}
      labels={labels}
      inputLabels={inputLabels}
      review={reviewFor(from)}
      rated={reviews[sense.id] ?? null}
    />
  );
  const card = cardFor('en-my');

  return (
    <div
      className="grid gap-5"
      data-ready={ready}
      data-mode={mode}
      data-dir={dir}
    >
      <p className="mini-help">
        {dir === 'my' ? labels.introMy : labels.intro}
      </p>
      {reverseEnabled && reverseAvailable && (
        <div className="mini-choices" role="group" aria-label={labels.dirLabel}>
          <button
            type="button"
            className="mini-choice"
            aria-pressed={dir === 'en'}
            onClick={() => switchDir('en', 'switch')}
          >
            {labels.dirEnMy}
          </button>
          <button
            type="button"
            className="mini-choice"
            aria-pressed={dir === 'my'}
            onClick={() => switchDir('my', 'switch')}
          >
            {labels.dirMyEn}
          </button>
        </div>
      )}
      <div className="grid gap-2">
        <p className="mini-notice">
          {dir === 'my' ? labels.noticeMy : labels.notice}
        </p>
        <div>
          <button
            ref={aboutButton}
            type="button"
            className="mini-button mini-button--small mini-button--quiet"
            aria-expanded={aboutOpen}
            aria-controls={aboutId}
            onClick={() => setAboutOpen((value) => !value)}
          >
            {labels.learnMore}
          </button>
        </div>
        {aboutOpen && (
          <AboutPanel
            ref={aboutPanel}
            id={aboutId}
            labels={labels}
            release={manifest?.release ?? null}
            onClose={() => {
              setAboutOpen(false);
              aboutButton.current?.focus();
            }}
          />
        )}
      </div>

      {ready && reviewsEnabled && choice === null && !later && (
        <ReviewPrompt labels={labels} onChoose={choose} />
      )}

      <DictionaryStatus
        labels={labels}
        dir={dir}
        paused={paused}
        sample={manifest?.mock}
        forward={{
          loading: busy || loadingBrowse,
          failed: manifestFailed && !manifest,
          retry: loadManifest,
        }}
        reverse={{ status: reverseStatus, retry: loadReverseManifest }}
      />

      {dir === 'my' && (
        <ReverseLookup
          labels={labels}
          inputLabels={inputLabels}
          card={cardFor('my-en')}
          address={reverseAddress}
          available={reverseAvailable}
          onOpenEnglish={openEnglish}
          onSwitchToEnglish={(word) => switchDir('en', 'hint', word)}
        />
      )}

      {dir === 'en' && (
        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void runLookup(typed, 'push');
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
                    onClick={() => void runLookup(word, 'push')}
                  >
                    {word}
                  </button>
                ))}
              </div>
            </div>
          )}
        </form>
      )}

      {dir === 'en' && mode === 'lookup' && (
        <LookupResults
          hint={
            reverseEnabled && reverseAvailable && /[က-႟]/.test(lookup.query)
              ? {
                  text: labels.hintToMy,
                  action: labels.hintSwitch,
                  onSwitch: () => switchDir('my', 'hint', lookup.query),
                }
              : null
          }
          view={lookup}
          labels={labels}
          copied={copied}
          card={card}
          onRetry={() => void runLookup(lookup.query, 'none')}
          onRelated={(word) => void runLookup(word, 'push')}
          onShare={share}
        />
      )}

      {dir === 'en' && (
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
                  onClick={() => {
                    focusResults.current = true;
                    void runBrowse(letter, 1, 'push', 'letter');
                  }}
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
              filter={review !== null && choice === 'on'}
              onlyUnrated={onlyUnrated}
              reviews={reviews}
              onOnlyUnrated={setOnlyUnrated}
              onRetry={() => void runBrowse(browse.letter, browse.page, 'none')}
              onPage={(page) => {
                focusResults.current = true;
                void runBrowse(browse.letter, page, 'push', 'page');
              }}
            />
          )}
        </section>
      )}
    </div>
  );
}

function DictionaryStatus({
  labels,
  dir,
  paused,
  sample,
  forward,
  reverse,
}: {
  labels: Labels;
  dir: Dir;
  paused: boolean;
  sample?: boolean;
  forward: { loading: boolean; failed: boolean; retry: () => void };
  reverse: { status: ReverseAvailability | 'loading'; retry: () => void };
}) {
  const loading = dir === 'my' ? reverse.status === 'loading' : forward.loading;
  const failed = dir === 'my' ? reverse.status === 'error' : forward.failed;
  return (
    <>
      <div role="status" aria-live="polite" className="grid gap-2 empty:hidden">
        {paused && <p className="mini-notice">{labels.paused}</p>}
        {sample && <p className="mini-notice">{labels.sample}</p>}
        {loading && <p className="mini-help">{labels.loading}</p>}
      </div>
      {failed && (
        <div className="grid gap-2">
          <p className="mini-error">{labels.error}</p>
          <div>
            <button
              type="button"
              className="mini-button mini-button--small"
              onClick={dir === 'my' ? reverse.retry : forward.retry}
            >
              {labels.retry}
            </button>
          </div>
        </div>
      )}
    </>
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

function LookupResults({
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
  card: (sense: Sense) => React.ReactNode;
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

function BrowseResults({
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
  card: (sense: Sense) => React.ReactNode;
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
