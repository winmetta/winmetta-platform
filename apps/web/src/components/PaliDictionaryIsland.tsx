// The Pāḷi Dictionary page (docs/pali-dictionary.md §2). The typed word goes only to the lookup,
// never to the analytics tracker; events carry fixed values (lib/pali-dictionary/events.ts).
import {
  Fragment,
  useCallback,
  useEffect,
  useId,
  useReducer,
  useRef,
  useState,
} from 'react';
import { CheckIcon, ExternalLinkIcon, ShareIcon } from './icons';
import PaliSelectionBar from './PaliSelectionBar';
import MyanmarInputField, { type InputChange } from './ui/MyanmarInputField';
import { track } from '../lib/analytics';
import { copyText } from '../lib/clipboard';
import { readInputSetting } from '../lib/input-method';
import type { InputLabels } from '../lib/myanmar-input-view';
import {
  type Entry,
  LookupError,
  type LookupResponse,
  type SourceMeta,
} from '../lib/pali-dictionary/contract';
import { lookup } from '../lib/pali-dictionary/client';
import * as events from '../lib/pali-dictionary/events';
import {
  addToHistory,
  readHistory,
  writeHistory,
} from '../lib/pali-dictionary/history';
import {
  bookLink,
  sourceBookLink,
  sourceVolumeLinks,
} from '../lib/pali-dictionary/books';
import { queryOf, withQuery } from '../lib/pali-dictionary/url';
import { appendWord } from '../lib/pali-dictionary/selection';
import {
  EXAMPLES,
  exampleRaw,
  otherReading,
} from '../lib/pali-dictionary/readings';
import {
  initialState,
  type DictionaryState,
  isBusy,
  reduce,
  showFilter,
  visibleGroups,
} from '../lib/pali-dictionary/state';
import { sourcesToShow } from '../lib/pali-dictionary/sources-info';
import '../styles/mini-app.css';
import '../styles/burmese-fonts.css';

/** Internal licence ids that mean nothing to a reader: never shown. */
const HIDDEN_LICENSES = new Set(['winmetta-pd-decision']);

function visibleLicense(licenseId: string): string {
  const shown = licenseId
    .split(',')
    .map((id) => id.trim())
    .filter((id) => id && !HIDDEN_LICENSES.has(id));
  return shown.length > 0 ? ` · ${shown.join(', ')}` : '';
}

export interface Labels {
  input: InputLabels;
  fieldLabel: string;
  lookup: string;
  clear: string;
  examples: string;
  sample: string;
  loading: string;
  loose: string;
  prefix: string;
  countOne: string;
  /** Has a {count} placeholder. */
  countMany: string;
  filter: string;
  filterAll: string;
  /** Has {volume} and {page} placeholders. */
  volumePage: string;
  /** Has a {volume} placeholder. */
  volume: string;
  /** Has a {page} placeholder. */
  page: string;
  /** The label before the Pāḷi words of an entry that has an English gloss. */
  paliEquivalents: string;
  ocr: string;
  also: string;
  indexOnly: string;
  /** Has a {page} placeholder. */
  openBook: string;
  bookPdf: string;
  bookPdfVolumes: string;
  selectHint: string;
  addToBox: string;
  replaceBox: string;
  selectionBar: string;
  recent: string;
  clearHistory: string;
  historyMore: string;
  historyLess: string;
  clearHistoryAsk: string;
  clearHistoryYes: string;
  clearHistoryNo: string;
  share: string;
  shareLabel: string;
  shared: string;
  sources: string;
  /** Has a {word} placeholder. */
  none: string;
  /** Has a {word} placeholder. */
  didYouMean: string;
  error: string;
  retry: string;
  tooLong: string;
  keyMismatch: string;
}

const send = (event: events.DictionaryEvent) => track(event.name, event.data);

export default function PaliDictionaryIsland({
  labels,
  bookBase,
}: {
  labels: Labels;
  /** The Dhamma Library's file address, for links to a book's page. */
  bookBase: string;
}) {
  const [state, dispatch] = useReducer(reduce, initialState);
  const [change, setChange] = useState<InputChange | null>(null);
  const [actionsBelow, setActionsBelow] = useState(false);
  const actionsRef = useRef<HTMLDivElement>(null);
  const clearingInput = useRef(false);
  const [fill, setFill] = useState<{ raw: string; seq: number } | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [copied, setCopied] = useState(false);
  // Read after mount, so the server-rendered page and the first client render match.
  const [history, setHistory] = useState<string[]>([]);
  useEffect(() => setHistory(readHistory()), []);
  const latest = useRef(0);
  const answers = useRef<HTMLDivElement>(null);
  const lastQuery = useRef('');

  // Measure the text in the field's current font against the space available beside the buttons.
  const textExceedsInlineField = useCallback(() => {
    const input = document.getElementById('dictionary-input');
    const actions = actionsRef.current;
    if (
      !(input instanceof HTMLInputElement) ||
      !actions ||
      !input.parentElement?.parentElement
    )
      return false;
    const row = input.parentElement.parentElement;
    const style = getComputedStyle(input);
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) return false;
    context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const available =
      row.clientWidth -
      actions.offsetWidth -
      8 -
      parseFloat(style.paddingLeft) -
      parseFloat(style.paddingRight) -
      parseFloat(style.borderLeftWidth) -
      parseFloat(style.borderRightWidth);
    return context.measureText(input.value).width > available;
  }, []);

  useEffect(() => {
    const check = () => {
      if (clearingInput.current) {
        const input = document.getElementById('dictionary-input');
        if (input instanceof HTMLInputElement && input.value) return;
        clearingInput.current = false;
      }
      if (textExceedsInlineField()) setActionsBelow(true);
    };
    check();
    const row = actionsRef.current?.parentElement;
    const observer = new ResizeObserver(check);
    if (row) observer.observe(row);
    document.fonts.addEventListener('loadingdone', check);
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener('loadingdone', check);
    };
  }, [change?.raw, textExceedsInlineField]);

  const fillBox = useCallback((unicode: string) => {
    setFill((previous) => ({
      raw: exampleRaw(unicode, readInputSetting().method),
      seq: (previous?.seq ?? 0) + 1,
    }));
  }, []);

  const remember = useCallback((word: string) => {
    const next = addToHistory(readHistory(), word);
    writeHistory(next);
    setHistory(next);
  }, []);

  const run = useCallback(
    async (query: string, raw: string, result: InputChange | null) => {
      const id = ++latest.current;
      lastQuery.current = query;
      // The word goes into the address, so a refresh or a bookmark opens this answer.
      const next = withQuery(location.href, query);
      if (next) window.history.pushState(null, '', next);
      dispatch({ type: 'start', query });
      const method = readInputSetting().method;
      try {
        const response = await lookup({ q: query });
        let alternate = null;
        if (response.groups.length === 0 && result) {
          const other = otherReading(raw, method, result);
          if (other) {
            const second = await lookup({ q: other }).catch(() => null);
            if (second && second.groups.length > 0)
              alternate = { query: other, response: second };
          }
        }
        if (id !== latest.current) return;
        send(events.lookup(method, query.length, response));
        if (response.groups.length > 0) remember(query);
        dispatch({ type: 'success', response, alternate });
      } catch (error) {
        if (id !== latest.current) return;
        const kind = error instanceof LookupError ? error.kind : 'error';
        send(events.issue(kind));
        dispatch({ type: 'failure', kind });
      }
    },
    [remember],
  );

  const search = () => {
    // Recent and related words keep the expanded layout; Look up rechecks it.
    setActionsBelow(textExceedsInlineField());
    const query = change?.unicode.trim() ?? '';
    if (query) void run(query, change?.raw ?? '', change);
  };

  const reset = useCallback(() => {
    const input = document.getElementById('dictionary-input');
    clearingInput.current =
      input instanceof HTMLInputElement && input.value !== '';
    setActionsBelow(false);
    latest.current++;
    dispatch({ type: 'clear' });
    setFill((previous) => ({ raw: '', seq: (previous?.seq ?? 0) + 1 }));
  }, []);

  // The address decides what is shown: /…/pali-dictionary/?q=ဓမ္မ fills the box and looks the word up, on
  // arrival and again when the reader goes back or forward through earlier lookups.
  useEffect(() => {
    const show = () => {
      const q = queryOf(location.search);
      if (!q) return reset();
      fillBox(q);
      void run(q, q, null);
    };
    if (queryOf(location.search)) show();
    window.addEventListener('popstate', show);
    return () => window.removeEventListener('popstate', show);
  }, [fillBox, run, reset]);

  const clear = () => {
    reset();
    const next = withQuery(location.href, '');
    if (next) window.history.replaceState(null, '', next);
  };

  const forgetHistory = () => {
    writeHistory([]);
    setHistory([]);
  };

  const useWord = (word: string, kind: 'related' | 'alternate') => {
    send(kind === 'related' ? events.related() : events.retry('other-reading'));
    fillBox(word);
    void run(word, word, null);
  };

  // A word picked in an answer: look it up now, or put it in the box (after or in place of what is there) and carry on typing.
  const addToBox = (word: string) => {
    fillBox(appendWord(change?.unicode ?? '', word));
    document.getElementById('dictionary-input')?.focus();
  };

  const replaceBox = (word: string) => {
    fillBox(word);
    document.getElementById('dictionary-input')?.focus();
  };

  const share = async () => {
    const url = new URL(location.href);
    url.search = '';
    url.searchParams.set('q', lastQuery.current);
    if (await copyText(url.toString())) {
      send(events.share());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const response = state.response;
  const groups = visibleGroups(state);
  const busy = isBusy(state);

  return (
    <div
      className="grid gap-4 min-[900px]:grid-cols-2 min-[900px]:items-start"
      data-ready={ready}
    >
      <form
        className="grid gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          search();
        }}
      >
        <MyanmarInputField
          id="dictionary-input"
          label={labels.fieldLabel}
          labels={labels.input}
          app="pali-dictionary"
          keyboard
          showKeys
          fill={fill}
          onChange={setChange}
          actionsBelow={actionsBelow}
          actions={
            <div
              ref={actionsRef}
              className="grid shrink-0 auto-cols-fr grid-flow-col items-start gap-2"
            >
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
                disabled={(change?.raw ?? '') === '' && state.phase === 'empty'}
                onClick={clear}
              >
                {labels.clear}
              </button>
            </div>
          }
        />
        {history.length === 0 &&
          (change?.raw ?? '') === '' &&
          state.phase === 'empty' && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="mini-help">{labels.examples}</span>
              {EXAMPLES.map((word) => (
                <button
                  key={word}
                  type="button"
                  className="mini-button mini-button--small"
                  lang="my"
                  translate="no"
                  onClick={() => {
                    send(events.example());
                    fillBox(word);
                  }}
                >
                  {word}
                </button>
              ))}
            </div>
          )}
        <RecentWords
          words={history}
          labels={labels}
          onPick={(word) => {
            fillBox(word);
            void run(word, word, null);
          }}
          onClear={forgetHistory}
        />
        <p className="mini-help">{labels.selectHint}</p>
      </form>

      <div className="grid gap-3">
        <div
          ref={answers}
          className="grid gap-3"
          role="status"
          aria-live="polite"
          data-phase={state.phase}
        >
          <Problem
            state={state}
            labels={labels}
            onRetry={search}
            onAlternate={(word) => useWord(word, 'alternate')}
          />
          {response && response.groups.length > 0 && state.phase !== 'none' && (
            <Results
              response={response}
              groups={groups}
              filter={state.filter}
              labels={labels}
              bookBase={bookBase}
              copied={copied}
              onFilter={(sourceId) => {
                send(events.filter(sourceId ? 'one' : 'all'));
                dispatch({ type: 'filter', sourceId });
              }}
              onRelated={(word) => useWord(word, 'related')}
              onShare={share}
            />
          )}
        </div>
        <SourcesList
          labels={labels}
          bookBase={bookBase}
          sources={response?.sources ?? []}
        />
      </div>
      <PaliSelectionBar
        area={answers}
        labels={{
          lookup: labels.lookup,
          addToBox: labels.addToBox,
          replaceBox: labels.replaceBox,
          barLabel: labels.selectionBar,
        }}
        onLookup={(word) => {
          fillBox(word);
          void run(word, word, null);
        }}
        onAdd={addToBox}
        onReplace={replaceBox}
      />
    </div>
  );
}

/** The words looked up before, in a box of their own: three lines at first, all of them on request. */
function RecentWords({
  words,
  labels,
  onPick,
  onClear,
}: {
  words: string[];
  labels: Labels;
  onPick: (word: string) => void;
  onClear: () => void;
}) {
  const [confirmingClear, setConfirmingClear] = useState(false);
  const cancelClear = useRef<HTMLButtonElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflowing, setOverflowing] = useState(false);
  const chipsRef = useRef<HTMLDivElement>(null);
  const chipsId = useId();
  useEffect(() => {
    const measure = () => {
      const box = chipsRef.current;
      if (box && !expanded) setOverflowing(box.scrollHeight > box.clientHeight);
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [words, expanded]);
  // The safe answer takes focus, so Enter cannot clear the list by accident.
  useEffect(() => {
    if (confirmingClear) cancelClear.current?.focus();
  }, [confirmingClear]);
  if (words.length === 0) return null;
  return (
    <div
      className="mini-history grid gap-2"
      role="group"
      aria-label={labels.recent}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="mini-help">{labels.recent}</span>
        {confirmingClear ? (
          <span
            className="flex flex-wrap items-center gap-2"
            role="group"
            aria-label={labels.clearHistoryAsk}
          >
            <button
              type="button"
              className="mini-button mini-button--small mini-button--danger"
              onClick={() => {
                setConfirmingClear(false);
                onClear();
              }}
            >
              {labels.clearHistoryYes}
            </button>
            <button
              type="button"
              className="mini-button mini-button--small"
              ref={cancelClear}
              onClick={() => setConfirmingClear(false)}
            >
              {labels.clearHistoryNo}
            </button>
          </span>
        ) : (
          <button
            type="button"
            className="mini-button mini-button--small mini-button--quiet"
            onClick={() => setConfirmingClear(true)}
          >
            {labels.clearHistory}
          </button>
        )}
      </div>
      <div
        id={chipsId}
        ref={chipsRef}
        className={`mini-history__words flex flex-wrap items-center gap-2${expanded ? ' mini-history__words--open' : ''}`}
      >
        {words.map((word) => (
          <button
            key={word}
            type="button"
            className="mini-button mini-button--small mini-button--chip mini-history__word"
            lang="my"
            translate="no"
            onClick={() => onPick(word)}
          >
            <span>{word}</span>
          </button>
        ))}
      </div>
      {(overflowing || expanded) && (
        <button
          type="button"
          className="mini-button mini-button--small mini-button--quiet justify-self-start"
          aria-expanded={expanded}
          aria-controls={chipsId}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded
            ? labels.historyLess
            : labels.historyMore.replace('{count}', String(words.length))}
        </button>
      )}
    </div>
  );
}

/** What a lookup that found nothing, failed or was refused says (docs §2.1). */
function Problem({
  state,
  labels,
  onRetry,
  onAlternate,
}: {
  state: DictionaryState;
  labels: Labels;
  onRetry: () => void;
  onAlternate: (word: string) => void;
}) {
  return (
    <>
      {state.phase === 'error' && (
        <div className="grid gap-2">
          <p className="mini-error">
            {state.issue === 'key-mismatch' ? labels.keyMismatch : labels.error}
          </p>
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
      )}
      {state.phase === 'too-long' && (
        <p className="mini-error">{labels.tooLong}</p>
      )}
      {state.phase === 'none' && (
        <div className="grid gap-2">
          <p className="mini-notice">
            {labels.none.replace('{word}', state.query)}
          </p>
          {state.alternate && (
            <button
              type="button"
              className="mini-button mini-button--small justify-self-start"
              onClick={() => onAlternate(state.alternate!.query)}
            >
              {labels.didYouMean.replace('{word}', state.alternate.query)}
            </button>
          )}
        </div>
      )}
    </>
  );
}

/** An entry's text (an English gloss and its Pāḷi words, or the definition); or, for an index entry that has none, a note and a link to the book's page when it is in the library. */
function EntryText({
  entry,
  labels,
  bookBase,
}: {
  entry: Entry;
  labels: Labels;
  bookBase: string;
}) {
  if (entry.english?.trim()) {
    // An English gloss comes first; the definition text then holds the Pāḷi equivalents (Myanmar script).
    return (
      <>
        <p lang="en">{entry.english}</p>
        {entry.definitionText.trim() && (
          <p className="mini-help">
            {labels.paliEquivalents}{' '}
            <span lang="my" translate="no">
              {entry.definitionText}
            </span>
          </p>
        )}
      </>
    );
  }
  if (entry.definitionText.trim()) return <p>{entry.definitionText}</p>;
  const link = bookLink(
    bookBase,
    entry.sourceId,
    entry.volumeCode,
    entry.printedPage,
  );
  return (
    <div className="mini-notice grid gap-1">
      <p>{labels.indexOnly}</p>
      {link && (
        <a
          className="mini-link mini-source-link mini-source-link--book justify-self-start"
          href={link}
          target="_blank"
          rel="noopener noreferrer"
        >
          <span>
            {labels.openBook.replace('{page}', String(entry.printedPage))}
          </span>
          <ExternalLinkIcon />
        </a>
      )}
    </div>
  );
}

/** "Volume 03 · page 374", a link to the book at that page when the book is in the library. */
function PlaceText({ text, href }: { text: string; href: string | null }) {
  if (!href) return <>{text}</>;
  return (
    <a
      className="mini-source-link"
      href={href}
      target="_blank"
      rel="noopener noreferrer"
    >
      <span>{text}</span>
      <ExternalLinkIcon />
    </a>
  );
}

/** For a source in the Dhamma Library: a link to its PDF, or to each volume's PDF; nothing for a source that is not there. */
function SourcePdfLinks({
  labels,
  bookBase,
  sourceId,
}: {
  labels: Labels;
  bookBase: string;
  sourceId: string;
}) {
  const book = sourceBookLink(bookBase, sourceId);
  const volumes = book ? [] : sourceVolumeLinks(bookBase, sourceId);
  if (!book && volumes.length === 0) return null;
  return (
    <>
      <br />
      {book ? (
        <PlaceText text={labels.bookPdf} href={book} />
      ) : (
        <>
          {labels.bookPdfVolumes}{' '}
          {volumes.map(({ volumeCode, url }, index) => (
            <Fragment key={volumeCode}>
              {index > 0 && ' · '}
              <PlaceText text={volumeCode} href={url} />
            </Fragment>
          ))}
        </>
      )}
    </>
  );
}

/** Shown in both languages: the ids and scope are Roman text, so the list is the same for every reader. */
function SourcesList({
  labels,
  bookBase,
  sources,
}: {
  labels: Labels;
  /** The Dhamma Library's file address, for the links to a source's PDF. */
  bookBase: string;
  /** The dictionaries in the current answer, which add their licence and attribution to the list. */
  sources: SourceMeta[];
}) {
  const answered = new Map(sources.map((source) => [source.sourceId, source]));
  return (
    <details className="mini-panel">
      <summary>{labels.sources}</summary>
      <ol className="grid gap-3 pt-2 ps-6 list-decimal">
        {sourcesToShow(sources).map((source) => {
          const used = answered.get(source.sourceId);
          return (
            <li key={source.sourceId} className="mini-help">
              <span lang="my">{source.title}</span>
              <br />
              {source.author && (
                <>
                  <span lang="my">{source.author}</span>
                  <br />
                </>
              )}
              Source ID: <code translate="no">{source.sourceId}</code>
              {source.scope && (
                <>
                  <br />
                  Scope: {source.scope}
                </>
              )}
              <SourcePdfLinks
                labels={labels}
                bookBase={bookBase}
                sourceId={source.sourceId}
              />
              {used && (
                <>
                  {visibleLicense(used.licenseId) && (
                    <>
                      <br />
                      License: {visibleLicense(used.licenseId).slice(3)}
                    </>
                  )}
                  {used.attribution && (
                    <>
                      <br />
                      {used.attribution}
                    </>
                  )}
                </>
              )}
            </li>
          );
        })}
      </ol>
    </details>
  );
}

type Groups = ReturnType<typeof visibleGroups>;

function Results({
  response,
  groups,
  filter,
  labels,
  bookBase,
  copied,
  onFilter,
  onRelated,
  onShare,
}: {
  response: LookupResponse;
  groups: Groups;
  filter: string | null;
  labels: Labels;
  bookBase: string;
  copied: boolean;
  onFilter: (sourceId: string | null) => void;
  onRelated: (word: string) => void;
  onShare: () => void;
}) {
  const matchLabel = {
    exact: '', // an exact match is the expected case; saying so is noise
    loose: labels.loose,
    prefix: labels.prefix,
    none: '',
  }[response.matchKind];
  const count = response.sources.length;
  const title = (sourceId: string) =>
    response.sources.find((source) => source.sourceId === sourceId)?.title ??
    sourceId;
  const place = (volume?: string, page?: number) => {
    if (volume && page)
      return labels.volumePage
        .replace('{volume}', volume)
        .replace('{page}', String(page));
    if (volume) return labels.volume.replace('{volume}', volume);
    if (page) return labels.page.replace('{page}', String(page));
    return '';
  };
  return (
    <div className="grid gap-3">
      {response.mock && <p className="mini-notice">{labels.sample}</p>}
      <div className="grid gap-1">
        {matchLabel && <p className="mini-help">{matchLabel}</p>}
        <p className="mini-help text-end">
          {count === 1
            ? labels.countOne
            : labels.countMany.replace('{count}', String(count))}
        </p>
        {showFilter(response) && (
          <label className="mini-help flex items-center gap-2">
            <span className="shrink-0 whitespace-nowrap">{labels.filter}</span>
            <select
              className="mini-field mini-field--small min-w-0 flex-1"
              value={filter ?? ''}
              onChange={(event) => onFilter(event.target.value || null)}
            >
              <option value="">{labels.filterAll}</option>
              {response.sources.map((source) => (
                <option key={source.sourceId} value={source.sourceId}>
                  {source.title}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {groups.map((group) => (
        <section key={group.headword} className="grid gap-2">
          <h2
            // A long phrase headword (some sources list whole phrases) gets a smaller size than a single word.
            className={`${[...group.headword].length > 16 ? 'text-lg' : 'text-xl'} font-semibold leading-snug`}
            lang="my"
            translate="no"
          >
            {group.headword}
          </h2>
          {group.headwordIast && (
            <p className="mini-help" translate="no">
              {group.headwordIast}
            </p>
          )}
          {group.entries.map((entry, index) => (
            <article
              key={`${entry.sourceId}-${index}`}
              className="mini-panel grid gap-3"
            >
              <div className="grid gap-1">
                {entry.pos && <p className="mini-help">{entry.pos}</p>}
                {entry.etymology && (
                  <p className="mini-help">{entry.etymology}</p>
                )}
                <EntryText entry={entry} labels={labels} bookBase={bookBase} />
                {entry.quality === 'ocr' && (
                  <p className="mini-help">{labels.ocr}</p>
                )}
              </div>
              <footer className="mini-actions-row mini-help">
                <PlaceText
                  text={title(entry.sourceId)}
                  href={sourceBookLink(bookBase, entry.sourceId)}
                />
                {place(entry.volumeCode, entry.printedPage) && (
                  <>
                    {' · '}
                    <PlaceText
                      text={place(entry.volumeCode, entry.printedPage)}
                      href={bookLink(
                        bookBase,
                        entry.sourceId,
                        entry.volumeCode,
                        entry.printedPage,
                      )}
                    />
                  </>
                )}
              </footer>
            </article>
          ))}
        </section>
      ))}
      {response.related.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="mini-help">{labels.also}</span>
          {response.related.map((word) => (
            <button
              key={word}
              type="button"
              className="mini-button mini-button--small mini-button--chip"
              lang="my"
              translate="no"
              onClick={() => onRelated(word)}
            >
              {word}
            </button>
          ))}
        </div>
      )}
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
    </div>
  );
}
