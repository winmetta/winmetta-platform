// "Try it" in the Help dialog of MLR Burmese Typing (docs/typing-practice.md §3b): type Burmese, see its MLR, and
// see the MLR decode back to the same Burmese, with the real MLR codec. Nothing typed here is sent anywhere.
import { useState } from 'react';
import { decode, encode } from '@winmetta/mlr';

export interface RoundTripLabels {
  title: string;
  input: string;
  mlr: string;
  back: string;
  same: string;
  cannot: string;
  examples: string;
}

const EXAMPLES = ['ဓမ္မ', 'န', 'ဏ', 'ချစ်ခင်', 'ကန်အောင်', 'ကနောင်'];

function run(text: string): { mlr: string; back: string } | null {
  if (text === '') return { mlr: '', back: '' };
  try {
    const mlr = encode(text);
    return { mlr, back: decode(mlr) };
  } catch {
    return null;
  }
}

export default function MlrRoundTrip({ labels }: { labels: RoundTripLabels }) {
  const [text, setText] = useState('ဓမ္မ');
  const result = run(text);
  return (
    <section className="mini-panel help-try" aria-labelledby="help-try-title">
      <h3 id="help-try-title">{labels.title}</h3>
      <label className="mini-label" htmlFor="help-try-input">
        {labels.input}
      </label>
      <input
        id="help-try-input"
        className="mini-field"
        lang="my"
        value={text}
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="help-try-chips" role="group" aria-label={labels.examples}>
        {EXAMPLES.map((example) => (
          <button
            key={example}
            type="button"
            className="mini-button mini-button--small mini-button--chip"
            lang="my"
            onClick={() => setText(example)}
          >
            {example}
          </button>
        ))}
      </div>
      <div role="status" className="help-try-result">
        {result === null ? (
          <p className="mini-help">{labels.cannot}</p>
        ) : result.mlr === '' ? null : (
          <dl>
            <dt>{labels.mlr}</dt>
            <dd className="help-try-mlr">{result.mlr}</dd>
            <dt>{labels.back}</dt>
            <dd lang="my">
              {result.back}{' '}
              {result.back === text && (
                <span className="help-try-same">✓ {labels.same}</span>
              )}
            </dd>
          </dl>
        )}
      </div>
    </section>
  );
}
