// "All examples" of a practice lesson in the MLR Burmese Typing mini app (docs/typing-practice.md §5): every item as a
// tappable cell (the Burmese letter or word over its MLR keys), the ones the reader has typed marked done and
// the one being practised outlined. Tapping a cell starts practice from there. A native dialog, like the Help dialog,
// so a long lesson reads on a whole screen on a phone.
import { useEffect, useRef } from 'react';
import { decode } from '@winmetta/mlr';

export interface ListLabels {
  open: string;
  /** Has {lesson} and {total} placeholders. */
  title: string;
  help: string;
  done: string;
  next: string;
  close: string;
}

interface Props {
  open: boolean;
  labels: ListLabels;
  title: string;
  items: readonly string[];
  /** The positions of the items the reader has typed. */
  done: ReadonlySet<number>;
  /** The item being practised now, or -1 when the lesson is finished. */
  current: number;
  onPick: (at: number) => void;
  onClose: () => void;
}

export default function PracticeList({
  open,
  labels,
  title,
  items,
  done,
  current: now,
  onPick,
  onClose,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const current = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
      // Show the reader's place in a long list.
      current.current?.scrollIntoView({ block: 'center' });
    } else if (!open && el.open) el.close();
  }, [open]);

  // A click on the backdrop lands on the dialog itself. (A listener, not a prop: the dialog has no role of its own to click.)
  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    const backdrop = (event: MouseEvent) => {
      if (event.target === el) onClose();
    };
    el.addEventListener('click', backdrop);
    return () => el.removeEventListener('click', backdrop);
  }, [onClose]);

  const wide = items.some((mlr) => mlr.length > 6);
  return (
    <dialog
      ref={dialog}
      className="help-dialog tp-list"
      aria-labelledby="tp-list-title"
      onClose={onClose}
    >
      <div className="help-head">
        <h2 id="tp-list-title">{title}</h2>
        <button
          type="button"
          className="mini-button mini-button--small"
          onClick={onClose}
          aria-label={labels.close}
        >
          ✕ {labels.close}
        </button>
      </div>
      <div className="help-body tp-list-body">
        <p className="mini-help">{labels.help}</p>
        <div className={wide ? 'tp-cells tp-cells--wide' : 'tp-cells'}>
          {open &&
            items.map((mlr, at) => {
              const state = at === now ? 'next' : done.has(at) ? 'done' : '';
              const glyph = decode(mlr);
              return (
                <button
                  key={mlr}
                  ref={at === now ? current : undefined}
                  type="button"
                  className={`tp-cell${state ? ` tp-cell--${state}` : ''}`}
                  lang="my"
                  aria-current={at === now ? 'true' : undefined}
                  aria-label={`${glyph} (${mlr})${state ? `, ${labels[state]}` : ''}`}
                  onClick={() => onPick(at)}
                >
                  <span className="tp-cell-glyph">{glyph}</span>
                  <span className="tp-cell-mlr" aria-hidden="true">
                    {mlr}
                  </span>
                </button>
              );
            })}
        </div>
      </div>
    </dialog>
  );
}
