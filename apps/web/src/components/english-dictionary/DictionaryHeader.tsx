import { useId, useRef, useState } from 'react';
import type { Labels } from '../../lib/english-dictionary/labels';
import type { Dir } from '../../lib/english-dictionary/url';
import AboutPanel from './AboutPanel';

export default function DictionaryHeader({
  labels,
  dir,
  release,
  showDirection,
  onDirection,
}: {
  labels: Labels;
  dir: Dir;
  release: string | null;
  showDirection: boolean;
  onDirection: (dir: Dir) => void;
}) {
  const [aboutOpen, setAboutOpen] = useState(false);
  const aboutButton = useRef<HTMLButtonElement>(null);
  const aboutId = useId();

  return (
    <>
      <p className="mini-help">
        {dir === 'my' ? labels.introMy : labels.intro}
      </p>
      {showDirection && (
        <div className="mini-choices" role="group" aria-label={labels.dirLabel}>
          <button
            type="button"
            className="mini-choice"
            aria-pressed={dir === 'en'}
            onClick={() => onDirection('en')}
          >
            {labels.dirEnMy}
          </button>
          <button
            type="button"
            className="mini-choice"
            aria-pressed={dir === 'my'}
            onClick={() => onDirection('my')}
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
            id={aboutId}
            labels={labels}
            release={release}
            onClose={() => {
              setAboutOpen(false);
              aboutButton.current?.focus();
            }}
          />
        )}
      </div>
    </>
  );
}
