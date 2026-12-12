// The Convert view of MLR Burmese Typing (docs/typing-practice.md §3c): paste or type Burmese in Unicode to see its
// MLR, or MLR to see the Burmese, with the real MLR codec. Runs in the browser; the text is never sent anywhere
// and no event carries it.
import { useState } from 'react';
import { format } from '../i18n/messages';
import { copyText } from '../lib/clipboard';
import {
  EXAMPLES,
  convert,
  type Direction,
} from '../lib/typing-practice/convert';
import { CheckIcon, CloseIcon, CopyIcon } from './icons';

export interface ConvertLabels {
  direction: string;
  toMlr: string;
  toBurmese: string;
  inputBurmese: string;
  inputMlr: string;
  placeholderBurmese: string;
  placeholderMlr: string;
  resultMlr: string;
  resultBurmese: string;
  resultEmpty: string;
  examples: string;
  copy: string;
  copied: string;
  clear: string;
  swap: string;
  /** Has an {at} placeholder: the position of the first character the codec refused. */
  errorAt: string;
  error: string;
  /** Has an {at} placeholder: Burmese to MLR met a character MLR cannot write. */
  unwritableAt: string;
  unwritable: string;
  help: string;
}

export default function MlrConverter({
  labels,
  onDirection,
  onCopy,
}: {
  labels: ConvertLabels;
  onDirection: (direction: Direction) => void;
  onCopy: (direction: Direction) => void;
}) {
  const [direction, setDirection] = useState<Direction>('toMlr');
  const [text, setText] = useState('');
  const [copied, setCopied] = useState(false);
  const result = convert(direction, text);
  const toMlr = direction === 'toMlr';

  const choose = (next: Direction) => {
    if (next === direction) return;
    // Carrying the result over lets the reader check the round trip with one tap.
    setText(result.ok ? result.text : '');
    setDirection(next);
    setCopied(false);
    onDirection(next);
  };

  const copy = () => {
    if (!result.ok || result.text === '') return;
    void copyText(result.text).then((ok) => {
      setCopied(ok);
      if (ok) {
        onCopy(direction);
        window.setTimeout(() => setCopied(false), 2000);
      }
    });
  };

  return (
    <section className="tp-convert">
      <div className="mini-choices" role="group" aria-label={labels.direction}>
        {(['toMlr', 'toBurmese'] as const).map((d) => (
          <button
            key={d}
            type="button"
            className="mini-choice"
            aria-pressed={direction === d}
            onClick={() => choose(d)}
          >
            {d === 'toMlr' ? labels.toMlr : labels.toBurmese}
          </button>
        ))}
      </div>
      <p className="mini-help">{labels.help}</p>

      <div className="mini-panel tp-convert-box">
        <label className="mini-label" htmlFor="tp-convert-input">
          {toMlr ? labels.inputBurmese : labels.inputMlr}
        </label>
        <textarea
          id="tp-convert-input"
          className="mini-field tp-convert-input"
          lang={toMlr ? 'my' : 'en'}
          rows={5}
          value={text}
          placeholder={
            toMlr ? labels.placeholderBurmese : labels.placeholderMlr
          }
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-invalid={!result.ok}
          aria-describedby="tp-convert-status"
          onChange={(e) => {
            setText(e.target.value);
            setCopied(false);
          }}
        />
        <div
          className="help-try-chips"
          role="group"
          aria-label={labels.examples}
        >
          {EXAMPLES[direction].map((example) => (
            <button
              key={example}
              type="button"
              className={
                'mini-button mini-button--small mini-button--chip' +
                (toMlr ? '' : ' tp-convert-mono')
              }
              lang={toMlr ? 'my' : 'en'}
              onClick={() => {
                setText(example);
                setCopied(false);
              }}
            >
              {example}
            </button>
          ))}
        </div>
        <div className="mini-actions-row">
          <button
            type="button"
            className="mini-button mini-button--small mini-button--danger"
            onClick={() => {
              setText('');
              setCopied(false);
            }}
            disabled={text === ''}
          >
            <CloseIcon />
            <span>{labels.clear}</span>
          </button>
        </div>
      </div>

      <div className="mini-panel tp-convert-box">
        <span className="mini-label" id="tp-convert-result-label">
          {toMlr ? labels.resultMlr : labels.resultBurmese}
        </span>
        <div
          id="tp-convert-status"
          className={
            'tp-convert-result' + (toMlr ? ' tp-convert-result--mlr' : '')
          }
          lang={toMlr ? 'en' : 'my'}
          role="status"
          aria-labelledby="tp-convert-result-label"
        >
          {!result.ok ? (
            <span className="tp-convert-error" lang="en">
              {toMlr
                ? result.at === null
                  ? labels.unwritable
                  : format(labels.unwritableAt, { at: String(result.at) })
                : result.at === null
                  ? labels.error
                  : format(labels.errorAt, { at: String(result.at) })}
            </span>
          ) : result.text === '' ? (
            <span className="tp-convert-empty" lang="en">
              {labels.resultEmpty}
            </span>
          ) : (
            result.text
          )}
        </div>
        <div className="mini-actions-row">
          <button
            type="button"
            className="mini-button mini-button--small"
            onClick={copy}
            disabled={!result.ok || result.text === ''}
          >
            {copied ? <CheckIcon /> : <CopyIcon />}
            <span>{copied ? labels.copied : labels.copy}</span>
          </button>
          <button
            type="button"
            className="mini-button mini-button--small"
            onClick={() => choose(toMlr ? 'toBurmese' : 'toMlr')}
            disabled={!result.ok || result.text === ''}
          >
            <span>{labels.swap}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
