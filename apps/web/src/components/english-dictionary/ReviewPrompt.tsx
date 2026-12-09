// The first-visit card that asks whether the reader would like to help review the dictionary
// (docs/english-myanmar-dictionary.md §3.1). A card at the top, not a modal: nothing blocks the reader.
import type { Labels } from '../../lib/english-dictionary/labels';

export default function ReviewPrompt({
  labels,
  onChoose,
}: {
  labels: Labels;
  onChoose: (choice: 'accept' | 'decline' | 'later') => void;
}) {
  return (
    <section
      className="mini-panel grid gap-3"
      aria-labelledby="eng-dict-prompt"
    >
      <h2 id="eng-dict-prompt" className="text-lg font-semibold">
        {labels.promptTitle}
      </h2>
      <p>{labels.promptBody}</p>
      <p className="mini-help">{labels.promptCode}</p>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="mini-button mini-button--primary"
          onClick={() => onChoose('accept')}
        >
          {labels.promptYes}
        </button>
        <button
          type="button"
          className="mini-button"
          onClick={() => onChoose('decline')}
        >
          {labels.promptNo}
        </button>
        <button
          type="button"
          className="mini-button mini-button--quiet"
          onClick={() => onChoose('later')}
        >
          {labels.promptLater}
        </button>
      </div>
    </section>
  );
}
