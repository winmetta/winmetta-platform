// "About this data" (docs/english-myanmar-dictionary.md §5): where the words and meanings come from, the
// licence and the attribution it requires, and a notice of changes. Opened by "Learn more"; closed by its
// own cross, as the design guide asks for help that opens and closes.
import { forwardRef } from 'react';
import { CloseIcon } from '../icons';
import { fill, type Labels } from '../../lib/english-dictionary/labels';

export const LICENCE_URL = 'https://creativecommons.org/licenses/by-sa/4.0/';
export const WIKTIONARY_URL =
  'https://en.wiktionary.org/wiki/Wiktionary:Copyrights';
export const NGSL_URL =
  'https://www.newgeneralservicelist.com/new-general-service-list';
export const DATA_URL =
  'https://github.com/winmetta/english-myanmar-dictionary-data';

const Link = ({ href, children }: { href: string; children: string }) => (
  <a href={href} target="_blank" rel="noopener noreferrer">
    {children}
  </a>
);

interface Props {
  id: string;
  labels: Labels;
  release: string | null;
  onClose: () => void;
}

const AboutPanel = forwardRef<HTMLDivElement, Props>(function AboutPanel(
  { id, labels, release, onClose },
  ref,
) {
  return (
    <div className="mini-info-panel" ref={ref} tabIndex={-1}>
      <button
        type="button"
        className="mini-info-close"
        aria-label={labels.aboutClose}
        onClick={onClose}
      >
        <CloseIcon />
      </button>
      <div id={id} className="mini-help grid gap-2 pe-10">
        <h2 className="text-base font-semibold text-(--mini-ink)">
          {labels.aboutTitle}
        </h2>
        <p>{labels.aboutSources}</p>
        <p>
          {labels.aboutLicence}{' '}
          <Link href={LICENCE_URL}>{labels.aboutLinkLicence}</Link>
        </p>
        <p>
          {labels.aboutAttribution}{' '}
          <Link href={WIKTIONARY_URL}>{labels.aboutLinkWiktionary}</Link>
          {' · '}
          <Link href={NGSL_URL}>{labels.aboutLinkNgsl}</Link>
        </p>
        <p>{labels.aboutChanges}</p>
        <p>
          {release && (
            <>
              {fill(labels.aboutVersion, { release })}
              {' · '}
            </>
          )}
          <Link href={DATA_URL}>{labels.aboutLinkData}</Link>
        </p>
      </div>
    </div>
  );
});

export default AboutPanel;
