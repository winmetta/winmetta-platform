import { useCallback, useRef, useState, type RefObject } from 'react';
import { track } from '../../lib/analytics';
import {
  dictionary,
  type BrowseAnswer,
  type LookupAnswer,
} from '../../lib/english-dictionary/client';
import {
  DictionaryError,
  type Letter,
} from '../../lib/english-dictionary/contract';
import * as events from '../../lib/english-dictionary/events';
import { normalize } from '../../lib/english-dictionary/match';
import { withPlace, type Place } from '../../lib/english-dictionary/url';

const send = (event: events.DictionaryEvent) => track(event.name, event.data);

export type Phase = 'idle' | 'loading' | 'ready' | 'error' | 'too-long';
export interface LookupView {
  query: string;
  answer: LookupAnswer | null;
  phase: Phase;
}
export interface BrowseView {
  letter: Letter;
  page: number;
  answer: BrowseAnswer | null;
  phase: Phase;
}
interface RequestVersion {
  current: number;
}

function updatePlace(place: Place, how: 'push' | 'replace') {
  const next = withPlace(location.href, place);
  if (next)
    window.history[how === 'push' ? 'pushState' : 'replaceState'](
      null,
      '',
      next,
    );
}

function useLookup(
  latest: RequestVersion,
  setMode: (mode: 'home' | 'lookup' | 'browse') => void,
  setTyped: (value: string) => void,
) {
  const [lookup, setLookup] = useState<LookupView>({
    query: '',
    answer: null,
    phase: 'idle',
  });
  const runLookup = useCallback(
    async (query: string, how: 'push' | 'replace' | 'none') => {
      const word = query.trim();
      if (!word) return;
      const id = ++latest.current;
      if (how !== 'none') updatePlace({ kind: 'lookup', q: word }, how);
      setMode('lookup');
      setTyped(word);
      setLookup((previous) => ({
        query: word,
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
    [latest, setMode, setTyped],
  );
  const clearLookup = useCallback(() => {
    setLookup({ query: '', answer: null, phase: 'idle' });
  }, []);
  return { lookup, runLookup, clearLookup };
}

function useBrowse(
  latest: RequestVersion,
  setMode: (mode: 'home' | 'lookup' | 'browse') => void,
) {
  const [browse, setBrowse] = useState<BrowseView>({
    letter: 'a',
    page: 1,
    answer: null,
    phase: 'idle',
  });
  const browseHeading = useRef<HTMLHeadingElement>(null);
  const focusResults = useRef(false);
  const runBrowse = useCallback(
    async (
      letter: Letter,
      page: number,
      how: 'push' | 'replace' | 'none',
      kind?: 'letter' | 'page',
    ) => {
      const id = ++latest.current;
      if (how !== 'none') updatePlace({ kind: 'browse', letter, page }, how);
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
    [latest, setMode],
  );
  return { browse, browseHeading, focusResults, runBrowse };
}

function navigationView({
  mode,
  typed,
  setTyped,
  lookup,
  runLookup,
  browse,
  browseHeading,
  runBrowse,
  invalidate,
  goHome,
  chooseLetter,
  changePage,
}: {
  mode: 'home' | 'lookup' | 'browse';
  typed: string;
  setTyped: (typed: string) => void;
  lookup: LookupView;
  runLookup: (query: string, how: 'push' | 'replace' | 'none') => Promise<void>;
  browse: BrowseView;
  browseHeading: RefObject<HTMLHeadingElement | null>;
  runBrowse: (
    letter: Letter,
    page: number,
    how: 'push' | 'replace' | 'none',
    kind?: 'letter' | 'page',
  ) => Promise<void>;
  invalidate: () => void;
  goHome: () => void;
  chooseLetter: (letter: Letter) => void;
  changePage: (page: number) => void;
}) {
  return {
    mode,
    typed,
    setTyped,
    lookup,
    browse,
    browseHeading,
    busy: lookup.phase === 'loading' && mode === 'lookup',
    loadingBrowse: browse.phase === 'loading' && mode === 'browse',
    invalidate,
    goHome,
    clear: () => {
      goHome();
      updatePlace({ kind: 'home' }, 'replace');
    },
    search: (word: string) => void runLookup(word, 'push'),
    retrySearch: () => void runLookup(lookup.query, 'none'),
    retryBrowse: () => void runBrowse(browse.letter, browse.page, 'none'),
    runLookup,
    runBrowse,
    chooseLetter,
    changePage,
  };
}

export function useForwardNavigation() {
  const [mode, setMode] = useState<'home' | 'lookup' | 'browse'>('home');
  const [typed, setTyped] = useState('');
  const latest = useRef(0);
  const lookupState = useLookup(latest, setMode, setTyped);
  const browseState = useBrowse(latest, setMode);
  const invalidate = useCallback(() => {
    latest.current++;
  }, []);
  const goHome = useCallback(() => {
    invalidate();
    setMode('home');
    setTyped('');
    lookupState.clearLookup();
  }, [invalidate, lookupState.clearLookup]);
  const chooseLetter = useCallback(
    (letter: Letter) => {
      browseState.focusResults.current = true;
      void browseState.runBrowse(letter, 1, 'push', 'letter');
    },
    [browseState],
  );
  const changePage = useCallback(
    (page: number) => {
      browseState.focusResults.current = true;
      void browseState.runBrowse(
        browseState.browse.letter,
        page,
        'push',
        'page',
      );
    },
    [browseState],
  );
  return navigationView({
    mode,
    typed,
    setTyped,
    lookup: lookupState.lookup,
    runLookup: lookupState.runLookup,
    browse: browseState.browse,
    browseHeading: browseState.browseHeading,
    runBrowse: browseState.runBrowse,
    invalidate,
    goHome,
    chooseLetter,
    changePage,
  });
}
