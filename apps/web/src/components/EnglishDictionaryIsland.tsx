// English–Myanmar Dictionary island (docs/english-myanmar-dictionary.md §2–3).
import { useEffect, useState, useSyncExternalStore } from 'react';
import DictionaryHeader from './english-dictionary/DictionaryHeader';
import ForwardLookup from './english-dictionary/ForwardLookup';
import ReverseLookup from './english-dictionary/ReverseLookup';
import ReviewPrompt from './english-dictionary/ReviewPrompt';
import SenseCard, { type ReviewContext } from './english-dictionary/SenseCard';
import { useDictionaryNavigation } from './english-dictionary/useDictionaryNavigation';
import { track } from '../lib/analytics';
import type { Sense } from '../lib/english-dictionary/contract';
import * as events from '../lib/english-dictionary/events';
import type { Labels } from '../lib/english-dictionary/labels';
import type { ReverseAvailability } from '../lib/english-dictionary/reverse/client';
import { store } from '../lib/english-dictionary/store';
import type { Dir } from '../lib/english-dictionary/url';
import type { InputLabels } from '../lib/myanmar-input-view';
import '../styles/mini-app.css';
import '../styles/burmese-fonts.css';

export type { Labels };

const send = (event: events.DictionaryEvent) => track(event.name, event.data);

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
  const {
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
    forward,
  } = useDictionaryNavigation(reverseEnabled);
  const offerReverse = reverseEnabled && reverseAvailable;
  const showDirection =
    offerReverse ||
    (reverseEnabled && dir === 'my' && reverseStatus === 'error');
  const [paused, setPaused] = useState(false);
  const [later, setLater] = useState(false);

  // The reader's choice, code and reviews live in this browser; read after mount so the server-rendered
  // page and the first client render match.
  const saved = store();
  useSyncExternalStore(saved.subscribe, saved.revision, () => 0);
  const choice = ready && reviewsEnabled ? saved.choice() : null;
  const reviews = ready ? saved.reviews() : {};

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
  return (
    <div
      className="grid gap-5"
      data-ready={ready}
      data-mode={forward.mode}
      data-dir={dir}
    >
      <DictionaryHeader
        labels={labels}
        dir={dir}
        release={manifest?.release ?? null}
        showDirection={showDirection}
        onDirection={(next) => switchDir(next, 'switch')}
      />

      {ready && reviewsEnabled && choice === null && !later && (
        <ReviewPrompt labels={labels} onChoose={choose} />
      )}

      <DictionaryStatus
        labels={labels}
        dir={dir}
        paused={paused}
        sample={manifest?.mock}
        forward={{
          loading: forward.busy || forward.loadingBrowse,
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

      <ForwardLookup
        active={dir === 'en'}
        navigation={forward}
        manifest={manifest}
        labels={labels}
        card={cardFor('en-my')}
        reviews={reviews}
        canFilterReviews={manifest !== null && choice === 'on'}
        offerReverse={offerReverse}
        onSwitchToBurmese={(word) => switchDir('my', 'hint', word)}
      />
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
        {failed && <p className="mini-error">{labels.error}</p>}
      </div>
      {failed && (
        <div className="grid gap-2">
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
