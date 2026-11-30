// A small bar that appears under a word the reader selects in an answer, with three actions: look it up
// right away, add it to the search box after what is there, or put it there in place of it (to combine or
// edit before looking up). It sits below the selection so the phone's own copy menu, which opens above it,
// stays clear. Nothing is sent anywhere.
import { useEffect, useRef, useState } from 'react';
import { selectedWord } from '../lib/pali-dictionary/selection';

export interface SelectionLabels {
  lookup: string;
  addToBox: string;
  replaceBox: string;
  /** Names the bar for screen readers; has a {word} placeholder. */
  barLabel: string;
}

interface Picked {
  word: string;
  top: number;
  left: number;
}

const BAR_WIDTH = 330;

export default function PaliSelectionBar({
  area,
  labels,
  onLookup,
  onAdd,
  onReplace,
}: {
  /** The answers: only a selection inside this element counts. */
  area: React.RefObject<HTMLElement | null>;
  labels: SelectionLabels;
  onLookup: (word: string) => void;
  onAdd: (word: string) => void;
  onReplace: (word: string) => void;
}) {
  const [picked, setPicked] = useState<Picked | null>(null);
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const read = () => {
      const selection = document.getSelection();
      const container = area.current;
      if (!selection || selection.rangeCount === 0 || !container)
        return setPicked(null);
      const range = selection.getRangeAt(0);
      const word = selection.isCollapsed
        ? null
        : selectedWord(selection.toString());
      if (!word || !container.contains(range.commonAncestorContainer))
        return setPicked(null);
      const rect = range.getBoundingClientRect();
      const left = Math.min(
        Math.max(8, rect.left),
        Math.max(8, window.innerWidth - BAR_WIDTH - 8),
      );
      setPicked({ word, top: rect.bottom + 8, left });
    };
    document.addEventListener('selectionchange', read);
    window.addEventListener('scroll', read, true);
    window.addEventListener('resize', read);
    return () => {
      document.removeEventListener('selectionchange', read);
      window.removeEventListener('scroll', read, true);
      window.removeEventListener('resize', read);
    };
  }, [area]);

  if (!picked) return null;
  const done = (action: (word: string) => void) => () => {
    action(picked.word);
    document.getSelection()?.removeAllRanges();
    setPicked(null);
  };
  return (
    <div
      ref={bar}
      className="mini-selection-bar"
      role="toolbar"
      aria-label={labels.barLabel.replace('{word}', picked.word)}
      style={{ top: picked.top, left: picked.left, width: BAR_WIDTH }}
      // Pressing a button must not drop the selection before the click lands.
      onMouseDown={(event) => event.preventDefault()}
    >
      <span className="mini-selection-bar__word" lang="my" translate="no">
        {picked.word}
      </span>
      <button
        type="button"
        className="mini-button mini-button--small mini-button--primary"
        onClick={done(onLookup)}
      >
        {labels.lookup}
      </button>
      <button
        type="button"
        className="mini-button mini-button--small"
        onClick={done(onAdd)}
      >
        {labels.addToBox}
      </button>
      <button
        type="button"
        className="mini-button mini-button--small"
        onClick={done(onReplace)}
      >
        {labels.replaceBox}
      </button>
    </div>
  );
}
