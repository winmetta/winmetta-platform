import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';
import { track } from '../../lib/analytics';
import { dictionary } from '../../lib/english-dictionary/client';
import type { Manifest } from '../../lib/english-dictionary/contract';
import * as events from '../../lib/english-dictionary/events';
import {
  reverseDictionary,
  type ReverseAvailability,
} from '../../lib/english-dictionary/reverse/client';
import {
  directionOf,
  placeOf,
  withDirection,
  type Dir,
} from '../../lib/english-dictionary/url';
import { useForwardNavigation } from './useForwardNavigation';

const send = (event: events.DictionaryEvent) => track(event.name, event.data);
export type { BrowseView, LookupView, Phase } from './useForwardNavigation';

function useDictionaryManifest() {
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    setFailed(false);
    dictionary()
      .manifest()
      .then(setManifest, () => setFailed(true));
  }, []);
  useEffect(load, [load]);
  return { manifest, failed, load };
}

function useReverseAvailability(enabled: boolean, onMissing: () => void) {
  const [status, setStatus] = useState<ReverseAvailability | 'loading'>(
    'loading',
  );
  const missing = useRef(false);
  const load = useCallback(async () => {
    setStatus('loading');
    const next = await reverseDictionary().availability();
    missing.current = next === 'missing';
    setStatus(next);
    if (next === 'missing' && directionOf(location.search) === 'my')
      onMissing();
  }, [onMissing]);
  useEffect(() => {
    if (enabled) void load();
  }, [enabled, load]);
  return { status, missing, load };
}

function useLocationSync({
  reverseEnabled,
  missing,
  setDir,
  setReverseAddress,
  goEnglishFallback,
  forward,
}: {
  reverseEnabled: boolean;
  missing: { current: boolean };
  setDir: (dir: Dir) => void;
  setReverseAddress: Dispatch<SetStateAction<{ q: string; nonce: number }>>;
  goEnglishFallback: () => void;
  forward: ReturnType<typeof useForwardNavigation>;
}) {
  const { goHome, invalidate, runLookup, runBrowse } = forward;
  useEffect(() => {
    const show = () => {
      if (reverseEnabled && directionOf(location.search) === 'my') {
        if (missing.current) {
          goEnglishFallback();
          return;
        }
        invalidate();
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
  }, [
    reverseEnabled,
    missing,
    setDir,
    setReverseAddress,
    goEnglishFallback,
    invalidate,
    runLookup,
    runBrowse,
    goHome,
  ]);
}

function useDirectionActions({
  dir,
  setDir,
  setReverseAddress,
  forward,
}: {
  dir: Dir;
  setDir: (dir: Dir) => void;
  setReverseAddress: Dispatch<SetStateAction<{ q: string; nonce: number }>>;
  forward: ReturnType<typeof useForwardNavigation>;
}) {
  const { goHome, invalidate, runLookup } = forward;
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
    invalidate();
    setDir(to);
    if (to === 'my')
      setReverseAddress((previous) => ({
        q: word ?? '',
        nonce: previous.nonce + 1,
      }));
    else if (word) void runLookup(word, 'none');
    else goHome();
  };
  const openEnglish = (headword: string) => {
    const url = new URL(location.href);
    for (const name of ['letter', 'page', 'dir']) url.searchParams.delete(name);
    url.searchParams.set('q', headword);
    window.history.pushState(
      null,
      '',
      `${url.pathname}${url.search}${url.hash}`,
    );
    invalidate();
    setDir('en');
    void runLookup(headword, 'none');
  };
  return { switchDir, openEnglish };
}

export function useDictionaryNavigation(reverseEnabled: boolean) {
  const [dir, setDir] = useState<Dir>('en');
  const [reverseAddress, setReverseAddress] = useState({ q: '', nonce: 0 });
  const forward = useForwardNavigation();
  const { manifest, failed, load } = useDictionaryManifest();
  const goEnglishFallback = useCallback(() => {
    const next = withDirection(location.href, 'en');
    if (next) window.history.replaceState(null, '', next);
    setDir('en');
    forward.goHome();
  }, [forward.goHome]);
  const reverse = useReverseAvailability(reverseEnabled, goEnglishFallback);
  useLocationSync({
    reverseEnabled,
    missing: reverse.missing,
    setDir,
    setReverseAddress,
    goEnglishFallback,
    forward,
  });
  const actions = useDirectionActions({
    dir,
    setDir,
    setReverseAddress,
    forward,
  });
  return {
    dir,
    manifest,
    manifestFailed: failed,
    loadManifest: load,
    reverseStatus: reverse.status,
    reverseAvailable: reverse.status === 'available',
    reverseAddress,
    loadReverseManifest: reverse.load,
    ...actions,
    forward,
  };
}
