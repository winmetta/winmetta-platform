// The on-screen Myanmar keyboard of the shared Burmese field (docs/myanmar-input.md §4a): the Windows
// "Myanmar (Visual order)" Unicode layout, for readers who have no Myanmar keyboard turned on. It only
// draws the keys; the field decides what each one types (ေ is put after its consonant) and where.
import { useState } from 'react';
import { WINDOWS_LAYOUT } from '@winmetta/myanmar-input';
import type { InputLabels } from '../../lib/myanmar-input-view';

export interface MyanmarKeyboardProps {
  labels: InputLabels;
  /** Show an Enter key (a box with several lines). */
  multiline: boolean;
  /** Types this text, which is a single key's character. */
  onType: (text: string) => void;
  onBackspace: () => void;
  onEnter: () => void;
}

/** A mark (a vowel sign, a medial, a virama) is drawn on a dotted circle so it can be seen alone. */
const keyLabel = (char: string): string =>
  /^\p{M}$/u.test(char) ? `◌${char}` : char;

// A key press must not take the caret out of the box.
const keepFocus = (event: { preventDefault: () => void }) =>
  event.preventDefault();

export default function MyanmarKeyboard({
  labels,
  multiline,
  onType,
  onBackspace,
  onEnter,
}: MyanmarKeyboardProps) {
  const [shift, setShift] = useState(false);
  const type = (char: string) => {
    onType(char);
    setShift(false);
  };
  const lastRow = WINDOWS_LAYOUT.length - 1;

  return (
    <div className="mini-vkeys" lang="my" translate="no">
      {WINDOWS_LAYOUT.map((row, index) => (
        <div
          key={index}
          className="mini-vrow"
          style={{
            gridTemplateColumns:
              index === lastRow
                ? `1.6fr repeat(${row.length}, minmax(0, 1fr)) 1.6fr`
                : `repeat(${row.length}, minmax(0, 1fr))`,
          }}
        >
          {index === lastRow && (
            <button
              type="button"
              className="mini-key mini-vkey mini-vkey--wide"
              lang="en"
              aria-pressed={shift}
              onMouseDown={keepFocus}
              onClick={() => setShift((value) => !value)}
            >
              {labels.keyboard.shift}
            </button>
          )}
          {row.map((key) => {
            const char = shift ? key.shift : key.base;
            return (
              <button
                key={key.base}
                type="button"
                className="mini-key mini-vkey"
                onMouseDown={keepFocus}
                onClick={() => type(char)}
              >
                {keyLabel(char)}
              </button>
            );
          })}
          {index === lastRow && (
            <button
              type="button"
              className="mini-key mini-vkey mini-vkey--wide"
              lang="en"
              aria-label={labels.keyboard.backspace}
              onMouseDown={keepFocus}
              onClick={onBackspace}
            >
              ⌫
            </button>
          )}
        </div>
      ))}
      <div
        className="mini-vrow"
        style={{ gridTemplateColumns: multiline ? '1fr 5rem' : '1fr' }}
      >
        <button
          type="button"
          className="mini-key mini-vkey"
          lang="en"
          onMouseDown={keepFocus}
          onClick={() => type(' ')}
        >
          {labels.keyboard.space}
        </button>
        {multiline && (
          <button
            type="button"
            className="mini-key mini-vkey"
            lang="en"
            onMouseDown={keepFocus}
            onClick={onEnter}
          >
            {labels.keyboard.enter}
          </button>
        )}
      </div>
    </div>
  );
}
