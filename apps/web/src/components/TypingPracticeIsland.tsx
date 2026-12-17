// The MLR Burmese Typing mini app (docs/typing-practice.md): an on-screen keyboard, a consonant chart and a
// practice mode for typing Burmese with MLR keys. Everything runs in the browser; what the reader types
// never leaves it and no event carries it (events.ts).
import { useCallback, useEffect, useRef, useState } from 'react';
import { track } from '../lib/analytics';
import { format } from '../i18n/messages';
import { MAX_BUFFER, pieces, step } from '../lib/typing-practice/engine';
import * as events from '../lib/typing-practice/events';
import {
  PAIR_KEYS,
  ROWS,
  face,
  followers,
  keyChar,
  pressFor,
  pressesFor,
  type Layer,
  type Press,
} from '../lib/typing-practice/layout';
import {
  lessonById,
  lessonIds,
  target,
  type LessonId,
} from '../lib/typing-practice/lessons';
import {
  doneIn,
  doneSet,
  loadProgress,
  markDone,
  moveTo,
  nextItem,
  resetLesson,
  saveProgress,
  type Progress,
} from '../lib/typing-practice/progress';
import {
  loadSettings,
  saveSettings,
  type Settings,
} from '../lib/typing-practice/settings';
import { ChevronDownIcon, CloseIcon, RetryIcon, SettingsIcon } from './icons';
import LayoutTyper, { type LayoutLabels } from './LayoutTyper';
import MlrConverter, { type ConvertLabels } from './MlrConverter';
import PracticeList, { type ListLabels } from './PracticeList';
import TypingChart, { type RefLabels } from './TypingChart';
import '../styles/mini-app.css';
import '../styles/typing-practice.css';

export interface Labels {
  viewLabel: string;
  tabKeyboard: string;
  tabChart: string;
  tabPractice: string;
  tabConvert: string;
  tabLayouts: string;
  layouts: LayoutLabels;
  convert: ConvertLabels;
  output: string;
  outputEmpty: string;
  backspace: string;
  clear: string;
  detailTitle: string;
  detailEmpty: string;
  /** Has a {keys} placeholder. */
  detailKeys: string;
  /** Has a {keys} placeholder. */
  detailPartial: string;
  /** Has a {keys} placeholder: the explicit MLR for an IME-only alias key. */
  detailAlias: string;
  legendSetting: string;
  legendHelp: string;
  settings: string;
  settingsClose: string;
  keysSetting: string;
  keysHelp: string;
  settingsPractice: string;
  settingsKeyboard: string;
  switchOn: string;
  switchOff: string;
  shift: string;
  space: string;
  keyboardLabel: string;
  /** Every visible word of the Chart view, by short id (TypingChart.tsx). */
  reference: RefLabels;
  lessonLabel: string;
  lessons: Record<LessonId, string>;
  target: string;
  /** Has {done} and {total} placeholders. */
  progress: string;
  /** Has a {key} placeholder. */
  wrong: string;
  gotIt: string;
  lessonDone: string;
  practiceAgain: string;
  startOver: string;
  list: ListLabels;
}

type View = 'keyboard' | 'chart' | 'practice' | 'convert' | 'layouts';
const views: readonly View[] = [
  'keyboard',
  'chart',
  'practice',
  'convert',
  'layouts',
];

interface Detail {
  glyph: string;
  keys: string;
  partial: boolean;
  alias?: boolean;
}

/** The Convert view has its own text box and the Layouts view reads the keys itself: the main keyboard leaves them alone. */
const ownsKeyboard = (view: View): boolean =>
  view === 'convert' || view === 'layouts';

const send = (event: events.TypingEvent): void => track(event.name, event.data);

/** Signs sit on a dotted circle so they can be seen alone. */
const SIGN = /^[ါ-ှ]+$/u;
const show = (glyph: string): string =>
  SIGN.test(glyph) ? `◌${glyph}` : glyph;

const codepoint = (glyph: string): string =>
  [...glyph]
    .map(
      (c) =>
        'U+' +
        (c.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, '0'),
    )
    .join(' ');

export default function TypingPracticeIsland({ labels }: { labels: Labels }) {
  const [ready, setReady] = useState(false);
  const [view, setView] = useState<View>('keyboard');
  const [shift, setShift] = useState(false);
  // The physical Shift key, held: the on-screen Shift follows it, and stays on while it is held.
  const heldShift = useRef(false);
  const [free, setFree] = useState('');
  const [detail, setDetail] = useState<Detail | null>(null);
  const [marks, setMarks] = useState<Press[]>([]);
  const [settings, setSettings] = useState<Settings>(() => loadSettings());
  const [progress, setProgress] = useState<Progress>(() => loadProgress());
  const [lesson, setLesson] = useState<LessonId>(() => loadProgress().lesson);
  const [index, setIndex] = useState(0);
  const [listOpen, setListOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [message, setMessage] = useState<'idle' | 'got' | 'finished'>('idle');
  const [wrong, setWrong] = useState<string | null>(null);
  const misses = useRef(0);
  const firstKeys = useRef(new Set<View>());
  const advance = useRef<ReturnType<typeof setTimeout> | null>(null);

  const items = lessonById(lesson).items;
  const item = items[index] ?? '';
  const finished = message === 'finished';
  /** Items typed: the one just typed counts at once, so "Got it" shows it. */
  const done = doneIn(progress, lesson);
  const buffer = view === 'practice' ? typed : free;

  const beginItem = useCallback((id: LessonId, at: number) => {
    const all = lessonById(id).items;
    if (at >= all.length) {
      // Everything in this lesson was done before: show the finished screen.
      setIndex(0);
      setTyped('');
      setWrong(null);
      setMessage('finished');
      misses.current = 0;
      setMarks([]);
      return;
    }
    const first = all[at] ?? '';
    setIndex(at);
    setTyped('');
    setWrong(null);
    setMessage('idle');
    misses.current = 0;
    setMarks(pressesFor(first).slice(0, 1));
  }, []);

  useEffect(() => {
    setReady(true);
  }, []);

  useEffect(
    () => () => {
      if (advance.current) clearTimeout(advance.current);
    },
    [],
  );

  /** Keep the progress on screen and on this device. */
  const remember = (next: Progress) => {
    setProgress(next);
    saveProgress(next);
  };

  /** The item to practise when a lesson is opened or carried on: the next one not typed yet. */
  const resumeAt = (id: LessonId, saved: Progress) =>
    nextItem(saved, id, saved.at[id] ?? 0);

  const startOver = () => {
    if (advance.current) clearTimeout(advance.current);
    remember(resetLesson(progress, lesson));
    send(events.lessonReset(lesson));
    beginItem(lesson, 0);
  };

  const openList = () => {
    setListOpen(true);
    send(events.listOpen(lesson));
  };

  /** Practise from a chosen example. Only the items the reader types count as done. */
  const jumpTo = (at: number) => {
    if (advance.current) clearTimeout(advance.current);
    setListOpen(false);
    remember(moveTo(progress, lesson, at));
    send(events.listJump(lesson));
    beginItem(lesson, at);
  };

  const chooseView = (next: View) => {
    if (next === view) return;
    if (advance.current) clearTimeout(advance.current);
    setView(next);
    setShift(heldShift.current);
    setDetail(null);
    send(events.tab(next));
    if (next === 'practice') {
      send(events.lessonStart(lesson));
      beginItem(lesson, resumeAt(lesson, progress));
    } else setMarks([]);
  };

  const chooseLesson = (id: LessonId) => {
    if (advance.current) clearTimeout(advance.current);
    setLesson(id);
    remember({ ...progress, lesson: id });
    send(events.lessonStart(id));
    beginItem(id, resumeAt(id, progress));
  };

  const countFirstKey = (source: events.Source) => {
    if (firstKeys.current.has(view)) return;
    firstKeys.current.add(view);
    send(events.firstKey(view, source));
  };

  /** Hovering shows a key's details; only a press or a tap counts as using them. */
  const showDetail = (ch: string, count: boolean) => {
    const f = face(ch);
    if (!f) return;
    setDetail({
      glyph: f.glyph,
      keys: f.partOf ?? f.mlr ?? ch,
      partial: f.kind === 'partial',
      alias: f.kind === 'alias',
    });
    if (count) send(events.detail('keyboard'));
  };

  /** One key, or a two-letter consonant key (`kh`) that types its letters one after another. */
  const practiceKey = (text: string) => {
    if (finished || message === 'got') return;
    let buffer = typed;
    let finishedItem = false;
    for (const ch of text) {
      const result = step(item, buffer, ch);
      if (result.kind === 'wrong') {
        misses.current += 1;
        setWrong(result.expected);
        if (buffer !== typed) {
          // The letters before the wrong one were right: keep them.
          setTyped(buffer);
          setMarks(pressesFor(item.charAt(buffer.length)));
        }
        return;
      }
      buffer = result.buffer;
      if (result.kind === 'done') {
        finishedItem = true;
        break;
      }
    }
    setWrong(null);
    setTyped(buffer);
    const f = face(text);
    if (f)
      setDetail({
        glyph: f.glyph,
        keys: f.partOf ?? f.mlr ?? text,
        partial: f.kind === 'partial',
      });
    if (!finishedItem) {
      setMarks(pressesFor(item.charAt(buffer.length)));
      return;
    }
    setMarks([]);
    setMessage('got');
    send(events.itemDone(lesson, misses.current));
    const saved = markDone(progress, lesson, index);
    remember(saved);
    // The next item not typed yet; when all are typed, an item practised again just moves on.
    const upcoming = nextItem(saved, lesson, index + 1);
    const target = upcoming < items.length ? upcoming : index + 1;
    advance.current = setTimeout(() => {
      if (target >= items.length) {
        send(events.lessonDone(lesson));
        setMessage('finished');
        setTyped('');
      } else beginItem(lesson, target);
    }, 700);
  };

  const press = (ch: string, source: events.Source) => {
    if (view === 'convert') return;
    const f = face(ch);
    if (f?.kind === 'alias') {
      // An IME-only key types nothing here: it explains the explicit spelling, and in the free views
      // lights the keys for it.
      showDetail(ch, view === 'keyboard');
      if (view !== 'practice') {
        setMarks(pressesFor(f.mlr ?? ''));
        setShift(heldShift.current);
      }
      return;
    }
    countFirstKey(source);
    if (view === 'practice') {
      practiceKey(ch);
      return;
    }
    setFree((text) =>
      text.length + ch.length <= MAX_BUFFER ? text + ch : text,
    );
    showDetail(ch, true);
    setMarks(/^[a-z]$/u.test(ch) ? followers(ch) : []);
    setShift(heldShift.current);
  };

  const backspace = () => {
    if (view === 'convert') return;
    if (view === 'practice') {
      if (message !== 'idle' || typed === '') return;
      const next = typed.slice(0, -1);
      setTyped(next);
      setWrong(null);
      setMarks(pressesFor(item.charAt(next.length)));
    } else {
      setFree((text) => text.slice(0, -1));
      setMarks([]);
    }
  };

  const pressRef = useRef(press);
  const backspaceRef = useRef(backspace);
  const viewRef = useRef(view);
  pressRef.current = press;
  backspaceRef.current = backspace;
  viewRef.current = view;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      // The Convert view has its own text box, and the Layouts view reads the keys itself: leave them alone.
      if (ownsKeyboard(viewRef.current)) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        target.closest('select, input, textarea, [contenteditable]')
      )
        return;
      if (event.key === 'Backspace') {
        event.preventDefault();
        backspaceRef.current();
      } else if (event.key.length === 1 && pressFor(event.key)) {
        event.preventDefault();
        pressRef.current(event.key, 'physical');
      } else if (event.key === ' ' && !(target instanceof HTMLButtonElement)) {
        event.preventDefault();
        pressRef.current(' ', 'physical');
      }
    };
    const onShift = (down: boolean) => (event: KeyboardEvent) => {
      if (event.key !== 'Shift') return;
      if (
        down &&
        event.target instanceof HTMLElement &&
        event.target.closest('select, input, textarea, [contenteditable]')
      )
        return;
      heldShift.current = down;
      setShift(down);
    };
    const shiftDown = onShift(true);
    const shiftUp = onShift(false);
    const release = () => {
      heldShift.current = false;
      setShift(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keydown', shiftDown);
    window.addEventListener('keyup', shiftUp);
    window.addEventListener('blur', release);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keydown', shiftDown);
      window.removeEventListener('keyup', shiftUp);
      window.removeEventListener('blur', release);
    };
  }, []);

  const toggle = (name: 'legend' | 'keys') => {
    const next = { ...settings, [name]: !settings[name] };
    setSettings(next);
    saveSettings(next);
    send(events.settingChange(name, next[name]));
  };

  const clear = () => {
    setFree('');
    setMarks([]);
    send(events.clear());
  };

  const tabLabel: Record<View, string> = {
    keyboard: labels.tabKeyboard,
    chart: labels.tabChart,
    practice: labels.tabPractice,
    convert: labels.tabConvert,
    layouts: labels.tabLayouts,
  };
  const layer: Layer = shift ? 'shift' : 'base';
  const markIds = new Set(marks.map((m) => m.id));
  const markShift = marks.some((m) => m.shift) && !shift;
  /** What is left to type in the practice item: a two-letter consonant key lights up when it starts with that key. */
  const ahead =
    view === 'practice' && message === 'idle' ? item.slice(typed.length) : '';

  return (
    <div className="tp" data-ready={ready}>
      <div className="tp-top">
        <div
          className="mini-choices"
          role="group"
          aria-label={labels.viewLabel}
        >
          {views.map((v) => (
            <button
              key={v}
              type="button"
              className="mini-choice"
              aria-pressed={view === v}
              onClick={() => chooseView(v)}
            >
              {tabLabel[v]}
            </button>
          ))}
        </div>
      </div>

      {view === 'practice' && (
        <section className="mini-panel tp-practice">
          <div className="tp-lessons">
            <span className="mini-label" id="tp-lesson-label">
              {labels.lessonLabel}
            </span>
            <div
              className="mini-choices mini-choices--list"
              role="group"
              aria-labelledby="tp-lesson-label"
            >
              {lessonIds.map((id) => (
                <button
                  key={id}
                  type="button"
                  className="mini-choice"
                  aria-pressed={lesson === id}
                  onClick={() => chooseLesson(id)}
                >
                  {labels.lessons[id]}
                </button>
              ))}
            </div>
          </div>
          {finished ? (
            <div className="tp-target">
              <p role="status">{labels.lessonDone}</p>
              <button
                type="button"
                className="mini-button mini-button--small"
                onClick={() => {
                  remember(resetLesson(progress, lesson));
                  send(events.lessonStart(lesson));
                  beginItem(lesson, 0);
                }}
              >
                <RetryIcon />
                <span>{labels.practiceAgain}</span>
              </button>
              <button
                type="button"
                className="mini-button mini-button--small"
                onClick={openList}
              >
                {labels.list.open}
              </button>
            </div>
          ) : (
            <div className="tp-target">
              <div className="tp-target-head">
                <span className="mini-label">{labels.target}</span>
                <span className="mini-help tp-prompt" role="status">
                  {wrong !== null
                    ? format(labels.wrong, { key: wrong })
                    : message === 'got'
                      ? labels.gotIt
                      : ''}
                </span>
              </div>
              <div className="tp-target-glyph" lang="my">
                {target(item)}
              </div>
              {settings.keys && (
                <p className="tp-keys" aria-label={item}>
                  <span className="tp-keys-done" aria-hidden="true">
                    {item.slice(0, typed.length)}
                  </span>
                  <span className="tp-keys-next" aria-hidden="true">
                    {item.charAt(typed.length)}
                  </span>
                  <span className="tp-keys-todo" aria-hidden="true">
                    {item.slice(typed.length + 1)}
                  </span>
                </p>
              )}
              <ProgressRow
                labels={labels}
                done={done}
                total={items.length}
                onList={openList}
                onStartOver={startOver}
                startOverDisabled={atStart(done, typed, message)}
              />
            </div>
          )}
          <PracticeList
            open={listOpen}
            labels={labels.list}
            title={format(labels.list.title, {
              lesson: labels.lessons[lesson],
              total: items.length,
            })}
            items={items}
            done={doneSet(progress, lesson)}
            current={finished ? -1 : index}
            onPick={jumpTo}
            onClose={() => setListOpen(false)}
          />
        </section>
      )}

      {view === 'chart' && (
        <TypingChart
          labels={labels.reference}
          onSection={(id) => send(events.chartSection(id))}
          onPick={(cell) => {
            setDetail({ glyph: cell.glyph, keys: cell.mlr, partial: false });
            send(events.detail('chart'));
            setShift(heldShift.current);
            setMarks(pressesFor(cell.mlr));
          }}
        />
      )}

      <div className="tp-gate" hidden={view !== 'convert'}>
        <MlrConverter
          labels={labels.convert}
          onDirection={(d) => send(events.convertDirection(d))}
          onCopy={(d) => send(events.convertCopy(d))}
        />
      </div>

      <div className="tp-gate" hidden={view !== 'layouts'}>
        <LayoutTyper labels={labels.layouts} active={view === 'layouts'} />
      </div>

      <div className="tp-gate" hidden={ownsKeyboard(view)}>
        <div className="tp-io">
          <section className="mini-panel tp-output">
            <span className="mini-label">{labels.output}</span>
            <div className="tp-text" lang="my" aria-live="polite">
              {buffer === '' ? (
                <span className="tp-empty">{labels.outputEmpty}</span>
              ) : (
                pieces(buffer).map((p, i) => (
                  <span
                    key={i}
                    className={p.pending ? 'tp-pending' : undefined}
                  >
                    {p.text}
                  </span>
                ))
              )}
            </div>
            {view !== 'practice' && (
              <div className="mini-actions-row">
                <button
                  type="button"
                  className="mini-button mini-button--small mini-button--danger"
                  onClick={clear}
                  disabled={free === ''}
                >
                  <CloseIcon />
                  <span>{labels.clear}</span>
                </button>
              </div>
            )}
          </section>
          <section
            className="mini-panel tp-detail"
            aria-label={labels.detailTitle}
          >
            <span className="mini-label">{labels.detailTitle}</span>
            {detail ? (
              <>
                <div className="tp-detail-glyph" lang="my">
                  {show(detail.glyph)}
                </div>
                <p className="tp-detail-keys">
                  {format(
                    detail.alias
                      ? labels.detailAlias
                      : detail.partial
                        ? labels.detailPartial
                        : labels.detailKeys,
                    { keys: detail.keys },
                  )}
                  <span className="tp-code"> · {codepoint(detail.glyph)}</span>
                </p>
              </>
            ) : (
              <p className="mini-help">{labels.detailEmpty}</p>
            )}
          </section>
        </div>

        <div
          className={
            settings.legend ? 'tp-board' : 'tp-board tp-board--nolegend'
          }
          role="group"
          aria-label={labels.keyboardLabel}
        >
          {ROWS.map((row, r) => (
            <div key={r} className={`tp-row tp-row--${r}`}>
              {r === 3 && (
                <button
                  type="button"
                  className={
                    'tp-key tp-key--wide' + (markShift ? ' tp-key--next' : '')
                  }
                  aria-pressed={shift}
                  onClick={() => setShift((s) => !s)}
                >
                  {labels.shift}
                </button>
              )}
              {row.map((key) => {
                const ch = keyChar(key, layer);
                const f = face(ch);
                if (!f)
                  return (
                    <span
                      key={key.id}
                      className="tp-key tp-key--blank"
                      aria-hidden="true"
                    />
                  );
                const next =
                  markIds.has(key.id) &&
                  marks.some((m) => m.id === key.id && m.shift === shift);
                return (
                  <button
                    key={key.id}
                    type="button"
                    className={
                      'tp-key' +
                      (f.kind === 'alias' ? ' tp-key--alias' : '') +
                      (f.kind === 'special' ? ' tp-key--special' : '') +
                      (ch === 'A' ? ' tp-key--double' : '') +
                      (next ? ' tp-key--next' : '')
                    }
                    lang="my"
                    aria-label={`${f.glyph} (${ch})`}
                    onClick={() => press(ch, 'screen')}
                    onPointerEnter={(e) =>
                      e.pointerType === 'mouse' &&
                      view !== 'practice' &&
                      showDetail(ch, false)
                    }
                  >
                    <span>{show(f.glyph)}</span>
                    <span className="tp-legend" aria-hidden="true">
                      {ch}
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
          <div className="tp-row tp-row--bottom">
            <button
              type="button"
              className="tp-key tp-key--space"
              onClick={() => press(' ', 'screen')}
              disabled={view === 'practice'}
            >
              {labels.space}
            </button>
            <button
              type="button"
              className="tp-key tp-key--wide"
              aria-label={labels.backspace}
              onClick={backspace}
            >
              ⌫
            </button>
          </div>
          <PairRow
            layer={layer}
            ahead={ahead}
            onPress={(key) => press(key, 'screen')}
            onHover={(key) => view !== 'practice' && showDetail(key, false)}
          />
        </div>

        <SettingsBox labels={labels} settings={settings} toggle={toggle} />
      </div>
    </div>
  );
}

/** The row of two-letter consonant keys under the space bar (docs/typing-practice.md §3). */
function PairRow({
  layer,
  ahead,
  onPress,
  onHover,
}: {
  layer: Layer;
  /** What is left to type in the practice item: a key lights up when the item starts with it. */
  ahead: string;
  onPress: (key: string) => void;
  onHover: (key: string) => void;
}) {
  return (
    <div
      className={`tp-row tp-row--pairs${layer === 'shift' ? ' tp-row--pairs-shift' : ''}`}
    >
      {PAIR_KEYS[layer].map((key) => {
        const f = face(key);
        if (!f) return null;
        return (
          <button
            key={key}
            type="button"
            className={
              'tp-key tp-key--pair' +
              (ahead.startsWith(key) ? ' tp-key--next' : '')
            }
            lang="my"
            aria-label={`${f.glyph} (${key})`}
            onClick={() => onPress(key)}
            onPointerEnter={(e) => e.pointerType === 'mouse' && onHover(key)}
          >
            <span>{show(f.glyph)}</span>
            <span className="tp-legend" aria-hidden="true">
              {key}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Nothing typed in this lesson yet, so there is nothing to start over. */
const atStart = (done: number, typed: string, message: string): boolean =>
  done === 0 && typed === '' && message === 'idle';

/** Progress, the list of examples and Start over, under the item to type. */
function ProgressRow({
  labels,
  done,
  total,
  onList,
  onStartOver,
  startOverDisabled,
}: {
  labels: Labels;
  done: number;
  total: number;
  onList: () => void;
  onStartOver: () => void;
  startOverDisabled: boolean;
}) {
  return (
    <div className="tp-progress">
      <p className="mini-help mini-help--small">
        {format(labels.progress, { done, total })}
      </p>
      <button
        type="button"
        className="mini-button mini-button--small"
        onClick={onList}
      >
        {labels.list.open}
      </button>
      <button
        type="button"
        className="mini-button mini-button--small"
        onClick={onStartOver}
        disabled={startOverDisabled}
      >
        <RetryIcon />
        <span>{labels.startOver}</span>
      </button>
    </div>
  );
}

/** The Settings button at the end of the page, built like the Meditation Bell's: its panel opens above it. */
function SettingsBox({
  labels,
  settings,
  toggle,
}: {
  labels: Labels;
  settings: Settings;
  toggle: (name: 'legend' | 'keys') => void;
}) {
  const [panelOpen, setPanelOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  // The panel opens above the button and pushes it down: scroll so every setting is in view.
  useEffect(() => {
    if (!panelOpen) return;
    const reduce = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    box.current?.scrollIntoView({
      block: 'end',
      behavior: reduce ? 'auto' : 'smooth',
    });
  }, [panelOpen]);

  return (
    <div className="tp-settings-box" ref={box}>
      {panelOpen && (
        <div id="tp-settings-panel" className="mini-panel tp-settings-panel">
          <button
            type="button"
            className="tp-panel-close"
            aria-label={labels.settingsClose}
            onClick={() => {
              setPanelOpen(false);
              document.getElementById('tp-settings-toggle')?.focus();
            }}
          >
            <CloseIcon />
          </button>
          <div className="tp-setting">
            <span className="mini-label">{labels.settingsPractice}</span>
            <Switch
              label={labels.keysSetting}
              on={settings.keys}
              onWord={labels.switchOn}
              offWord={labels.switchOff}
              toggle={() => toggle('keys')}
            />
            <p className="mini-help mini-help--small">{labels.keysHelp}</p>
          </div>
          <div className="tp-setting">
            <span className="mini-label">{labels.settingsKeyboard}</span>
            <Switch
              label={labels.legendSetting}
              on={settings.legend}
              onWord={labels.switchOn}
              offWord={labels.switchOff}
              toggle={() => toggle('legend')}
            />
            <p className="mini-help mini-help--small">{labels.legendHelp}</p>
          </div>
        </div>
      )}
      <button
        type="button"
        id="tp-settings-toggle"
        className="mini-button mini-button--small tp-settings-toggle"
        aria-expanded={panelOpen}
        aria-controls={panelOpen ? 'tp-settings-panel' : undefined}
        onClick={() => setPanelOpen((open) => !open)}
      >
        <SettingsIcon />
        <span>{labels.settings}</span>
        <ChevronDownIcon />
      </button>
    </div>
  );
}

function Switch({
  label,
  help,
  on,
  onWord,
  offWord,
  toggle,
}: {
  label: string;
  help?: string;
  on: boolean;
  onWord: string;
  offWord: string;
  toggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      className="tp-switch"
      title={help}
      onClick={toggle}
    >
      <span className="tp-switch-track" aria-hidden="true" />
      <span>
        {label}: {on ? onWord : offWord}
      </span>
    </button>
  );
}
