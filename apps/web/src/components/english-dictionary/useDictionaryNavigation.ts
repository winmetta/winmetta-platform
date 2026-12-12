import { useCallback, useEffect, useRef, useState } from 'react';
import { track } from '../../lib/analytics';
import {
  dictionary,
  type BrowseAnswer,
  type LookupAnswer,
} from '../../lib/english-dictionary/client';
import {
  DictionaryError,
  type Letter,
  type Manifest,
} from '../../lib/english-dictionary/contract';
import * as events from '../../lib/english-dictionary/events';
import { normalize } from '../../lib/english-dictionary/match';
import {
  reverseDictionary,
  type ReverseAvailability,
} from '../../lib/english-dictionary/reverse/client';
import {
  directionOf,
  placeOf,
  withDirection,
  withPlace,
  type Dir,
  type Place,
} from '../../lib/english-dictionary/url';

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

function updatePlace(place: Place, how: 'push' | 'replace') {
  const next = withPlace(location.href, place);
  if (next)
    window.history[how === 'push' ? 'pushState' : 'replaceState'](
      null,
      '',
      next,
    );
}

export function useDictionaryNavigation(reverseEnabled: boolean) {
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
  const [dir, setDir] = useState<Dir>('en');
  const [reverseStatus, setReverseStatus] = useState<
    ReverseAvailability | 'loading'
  >('loading');
  const reverseAvailable = reverseStatus === 'available';
  const reverseMissing = useRef(false);
  const [reverseAddress, setReverseAddress] = useState({ q: '', nonce: 0 });
  const latest = useRef(0);
  const browseHeading = useRef<HTMLHeadingElement>(null);
  const focusResults = useRef(false);

  const loadManifest = useCallback(() => {
    setManifestFailed(false);
    dictionary()
      .manifest()
      .then(setManifest, () => setManifestFailed(true));
  }, []);
  useEffect(loadManifest, [loadManifest]);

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
  }, [reverseEnabled, fallbackToEnglish, goHome, runLookup, runBrowse]);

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
    updatePlace({ kind: 'home' }, 'replace');
  };

  return {
    dir,
    manifest,
    manifestFailed,
    loadManifest,
    reverseStatus,
    reverseAvailable,
    reverseAddress,
    loadReverseManifest,
    switchDir,
    openEnglish,
    forward: {
      mode,
      typed,
      setTyped,
      lookup,
      browse,
      browseHeading,
      busy: lookup.phase === 'loading' && mode === 'lookup',
      loadingBrowse: browse.phase === 'loading' && mode === 'browse',
      clear,
      search: (word: string) => void runLookup(word, 'push'),
      retrySearch: () => void runLookup(lookup.query, 'none'),
      retryBrowse: () => void runBrowse(browse.letter, browse.page, 'none'),
      chooseLetter: (letter: Letter) => {
        focusResults.current = true;
        void runBrowse(letter, 1, 'push', 'letter');
      },
      changePage: (page: number) => {
        focusResults.current = true;
        void runBrowse(browse.letter, page, 'push', 'page');
      },
    },
  };
}
