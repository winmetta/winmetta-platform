// The Chart view of the MLR Burmese Typing mini app (docs/typing-practice.md §3a): sections that show how MLR
// works from a consonant to a whole word, and a builder that joins the parts. Every cell is a button: a tap
// shows the letter in the details panel and lights its keys on the keyboard below.
import { useMemo, useState } from 'react';
import {
  MEDIAL_KEYS,
  build,
  buildFamilies,
  consonantOptions,
  sectionGroups,
  sectionIds,
  toneRows,
  type BuildChoice,
  type RefCell,
  type SectionId,
} from '../lib/typing-practice/reference';

/** Every visible word of the chart, by short id (`section-vowels`, `intro-tones`, `group-open` …). */
export type RefLabels = Record<string, string>;

const TONES = ['creaky', 'plain', 'high'] as const;

function Cell({
  cell,
  onPick,
}: {
  cell: RefCell;
  onPick: (cell: RefCell) => void;
}) {
  return (
    <button
      type="button"
      className="tp-cell"
      lang="my"
      aria-label={`${cell.glyph} (${cell.mlr})`}
      onClick={() => onPick(cell)}
    >
      <span className="tp-cell-glyph">{cell.glyph}</span>
      <span className="tp-cell-mlr" aria-hidden="true">
        {cell.mlr}
      </span>
    </button>
  );
}

function Groups({
  id,
  labels,
  onPick,
}: {
  id: SectionId;
  labels: RefLabels;
  onPick: (cell: RefCell) => void;
}) {
  return (
    <>
      {sectionGroups(id).map((group) => (
        <div key={group.id} className="tp-ref-group">
          <h3 className="tp-group">
            {labels[`group-${group.id}`] ?? group.id}
          </h3>
          <div className={group.wide ? 'tp-cells tp-cells--wide' : 'tp-cells'}>
            {group.cells.map((c) => (
              <Cell key={c.mlr} cell={c} onPick={onPick} />
            ))}
          </div>
        </div>
      ))}
    </>
  );
}

function Tones({
  labels,
  onPick,
}: {
  labels: RefLabels;
  onPick: (cell: RefCell) => void;
}) {
  const rows = useMemo(() => toneRows(), []);
  return (
    <table className="tp-tones">
      <thead>
        <tr>
          <th scope="col">{labels.toneHead}</th>
          {TONES.map((t) => (
            <th key={t} scope="col">
              {labels[`tone-${t}`]}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.family}>
            <th scope="row" className="tp-tone-family">
              {row.family}
            </th>
            {TONES.map((t) => {
              const c = row[t];
              return (
                <td key={t}>
                  {c ? (
                    <Cell cell={c} onPick={onPick} />
                  ) : (
                    <span className="tp-none" aria-hidden="true">
                      –
                    </span>
                  )}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Builder({
  labels,
  onPick,
}: {
  labels: RefLabels;
  onPick: (cell: RefCell) => void;
}) {
  const consonants = useMemo(() => consonantOptions(), []);
  const families = useMemo(() => buildFamilies(), []);
  const [choice, setChoice] = useState<BuildChoice>({
    consonant: 'k',
    medial: '',
    family: 'a',
    tone: 'plain',
  });
  const family = families.find((f) => f.id === choice.family);
  const built = build(choice);
  const set = (patch: Partial<BuildChoice>) =>
    setChoice((c) => {
      const next = { ...c, ...patch };
      const f = families.find((x) => x.id === next.family);
      // A rhyme that has no such tone falls back to the plain one.
      if (f && !f.tones.includes(next.tone)) next.tone = 'plain';
      return next;
    });

  return (
    <div className="tp-build">
      <div className="tp-build-fields">
        <label className="tp-build-field">
          <span className="mini-label">{labels['b-consonant']}</span>
          <select
            className="mini-field mini-field--small"
            value={choice.consonant}
            onChange={(e) => set({ consonant: e.target.value })}
          >
            {consonants.map((c) => (
              <option key={c.key} value={c.key}>
                {c.glyph} {c.key}
              </option>
            ))}
          </select>
        </label>
        <label className="tp-build-field">
          <span className="mini-label">{labels['b-medial']}</span>
          <select
            className="mini-field mini-field--small"
            value={choice.medial}
            onChange={(e) => set({ medial: e.target.value })}
          >
            <option value="">{labels['b-none']}</option>
            {MEDIAL_KEYS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </label>
        <label className="tp-build-field">
          <span className="mini-label">{labels['b-vowel']}</span>
          <select
            className="mini-field mini-field--small"
            value={choice.family}
            onChange={(e) => set({ family: e.target.value })}
          >
            {families.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label} {f.ending}
              </option>
            ))}
          </select>
        </label>
        <label className="tp-build-field">
          <span className="mini-label">{labels['b-tone']}</span>
          <select
            className="mini-field mini-field--small"
            value={choice.tone}
            disabled={(family?.tones.length ?? 0) < 2}
            onChange={(e) =>
              set({ tone: e.target.value as BuildChoice['tone'] })
            }
          >
            {TONES.filter(
              (t) => family?.tones.includes(t) ?? t === 'plain',
            ).map((t) => (
              <option key={t} value={t}>
                {labels[`tone-${t}`]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="tp-build-result" role="status">
        {built ? (
          <button
            type="button"
            className="tp-build-card"
            onClick={() => onPick({ mlr: built.mlr, glyph: built.glyph })}
          >
            <span className="tp-build-glyph" lang="my">
              {built.glyph}
            </span>
            <span className="tp-build-mlr">
              {[built.parts.consonant, built.parts.medial, built.parts.rhyme]
                .filter(Boolean)
                .join(' + ')}
              {' = '}
              {built.mlr}
            </span>
            <span className="mini-help mini-help--small">
              {labels['b-show']}
            </span>
          </button>
        ) : (
          <p className="mini-help">{labels['b-invalid']}</p>
        )}
      </div>
    </div>
  );
}

export default function TypingChart({
  labels,
  onPick,
  onSection,
}: {
  labels: RefLabels;
  onPick: (cell: RefCell) => void;
  /** The reader opened a section (for the analytics event). */
  onSection: (id: SectionId) => void;
}) {
  const [section, setSection] = useState<SectionId>('consonants');
  const choose = (id: SectionId) => {
    if (id === section) return;
    setSection(id);
    onSection(id);
  };
  return (
    <section className="mini-panel tp-chart" aria-label={labels.chart}>
      <div className="tp-ref">
        <div className="tp-ref-nav">
          <span className="mini-label" id="tp-sections-label">
            {labels.sections}
          </span>
          <div
            className="mini-choices mini-choices--list tp-sections"
            role="group"
            aria-labelledby="tp-sections-label"
          >
            {sectionIds.map((id) => (
              <button
                key={id}
                type="button"
                className="mini-choice"
                aria-pressed={section === id}
                onClick={() => choose(id)}
              >
                {labels[`section-${id}`]}
              </button>
            ))}
          </div>
          <a className="tp-ref-learn" href="#help=how">
            {labels.learn}
          </a>
        </div>
        <div className="tp-ref-body">
          <p className="mini-help">{labels[`intro-${section}`]}</p>
          {section !== 'build' && (
            <p className="mini-help mini-help--small">{labels.help}</p>
          )}
          {section === 'tones' ? (
            <Tones labels={labels} onPick={onPick} />
          ) : section === 'build' ? (
            <Builder labels={labels} onPick={onPick} />
          ) : (
            <Groups id={section} labels={labels} onPick={onPick} />
          )}
        </div>
      </div>
    </section>
  );
}
