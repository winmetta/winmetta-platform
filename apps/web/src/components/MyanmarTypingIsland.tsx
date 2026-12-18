// Myanmar Typing Practice (docs/typing-lessons.md): pick one of the four built-in Windows and macOS Myanmar
// keyboards, choose a lesson, and type the text key by key with the keyboard shown on screen. A lesson is complete
// when the final text is 100% correct and the speed reaches the category's pass mark. It reads the physical key
// (`event.code`), so the reader does not need the layout installed. Progress stays on this device; nothing typed
// leaves the browser.
import { useEffect, useMemo, useRef, useState } from 'react';
import { format } from '../i18n/messages';
import { track } from '../lib/analytics';
import {
  catalogFor,
  continueLesson,
  countDone,
  lessonAfter,
  type CatalogCategory,
} from '../lib/myanmar-typing/catalog';
import * as events from '../lib/myanmar-typing/events';
import { CATEGORY_LABELS } from '../lib/myanmar-typing/lesson-data';
import {
  PASS_WPM,
  lessonTarget,
  outcomeFor,
  type CategoryId,
  type Lesson,
  type Outcome,
} from '../lib/myanmar-typing/lessons';
import { planKeys, samePress } from '../lib/myanmar-typing/planner';
import {
  emptyProgress,
  exportProgress,
  importProgress,
  isDone,
  loadProgress,
  mergeProgress,
  recordComplete,
  resetProgress,
  saveProgress,
  type Progress,
} from '../lib/myanmar-typing/progress';
import {
  backspace,
  nextKey,
  press,
  sessionWpm,
  startSession,
  type Session,
} from '../lib/myanmar-typing/session';
import { boardRows, capGlyph } from '../lib/typing-practice/layout-board';
import {
  LAYOUTS,
  LAYOUT_ORDER,
  defaultLayout,
  detectOs,
  needsComputerKeyboard,
  outputFor,
  type LayoutId,
} from '../lib/typing-practice/os-layouts';
import {
  ChevronDownIcon,
  GearIcon,
  ChevronRightIcon,
  CloseIcon,
  DownloadIcon,
  RetryIcon,
  UploadIcon,
} from './icons';
import '../styles/typing-layouts.css';
import '../styles/myanmar-typing-practice.css';

export interface Labels {
  intro: string;
  /** Why "Burmese" and "Myanmar" are both used. */
  nameNote: string;
  phone: string;
  pick: string;
  windowsNote: string;
  board: string;
  lessons: string;
  settings: string;
  closeSettings: string;
  breadcrumb: string;
  lessonList: string;
  continue: string;
  allDone: string;
  /** Has {done} and {total}. */
  categoryCount: string;
  done: string;
  /** Has {wpm}. */
  best: string;
  skip: string;
  target: string;
  typed: string;
  startHint: string;
  /** Has {n}. */
  wrong: string;
  fixHint: string;
  hints: string;
  hintsHelp: string;
  dark: string;
  darkHelp: string;
  switchOn: string;
  switchOff: string;
  backspace: string;
  shift: string;
  space: string;
  resultComplete: string;
  /** Has {goal}. */
  resultBelow: string;
  /** Has {wpm}. */
  speed: string;
  /** Has {seconds}. */
  time: string;
  repeat: string;
  next: string;
  progressTitle: string;
  progressHelp: string;
  export: string;
  import: string;
  reset: string;
  resetAsk: string;
  resetYes: string;
  cancel: string;
  imported: string;
  importBad: string;
  resetDone: string;
  saveFailed: string;
  creditsTitle: string;
  credits: string;
}

const PLATFORM_NAME = { windows: 'Windows', mac: 'macOS' } as const;
const PLATFORMS = ['windows', 'mac'] as const;

type Screen =
  | { kind: 'list' }
  | { kind: 'practice'; lesson: Lesson }
  | {
      kind: 'result';
      lesson: Lesson;
      wpm: number;
      seconds: number;
      wrong: number;
      outcome: Outcome;
    };

/** A lesson has its own address: `#lesson=<id>`. The language switch keeps the fragment, so it stays on the lesson. */
const lessonFromHash = (): string | null =>
  /^#lesson=([\w-]+)$/.exec(window.location.hash)?.[1] ?? null;

/** Moves to a lesson's address (or the list's) as a history step, so Back returns to where the learner was. */
function setAddress(lessonId: string | null) {
  const url =
    window.location.pathname +
    window.location.search +
    (lessonId ? `#lesson=${lessonId}` : '');
  const now =
    window.location.pathname + window.location.search + window.location.hash;
  if (url !== now) window.history.pushState(null, '', url);
}

const editable = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  target.closest('select, input, textarea, [contenteditable]') !== null;

function Switch({
  label,
  help,
  on,
  labels,
  onChange,
}: {
  label: string;
  help: string;
  on: boolean;
  labels: Labels;
  onChange: (on: boolean) => void;
}) {
  return (
    <div className="tl-setting">
      <button
        type="button"
        role="switch"
        aria-checked={on}
        className="mtp-switch"
        onClick={(event) => {
          // Space must keep typing in a run, so the switch gives up focus.
          event.currentTarget.blur();
          onChange(!on);
        }}
      >
        <span className="mtp-switch-track" aria-hidden="true" />
        <span>
          {label}: {on ? labels.switchOn : labels.switchOff}
        </span>
      </button>
      <p className="mini-help mini-help--small">{help}</p>
    </div>
  );
}

export default function MyanmarTypingIsland({
  labels,
  locale,
}: {
  labels: Labels;
  locale: 'en' | 'my';
}) {
  const [progress, setProgress] = useState<Progress>(emptyProgress);
  const [guess, setGuess] = useState<LayoutId>('windows-visual');
  const [phone, setPhone] = useState(false);
  const [ready, setReady] = useState(false);
  const [screen, setScreen] = useState<Screen>({ kind: 'list' });
  const [session, setSession] = useState<Session | null>(null);
  const [shift, setShift] = useState(false);
  const [option, setOption] = useState(false);
  const [down, setDown] = useState<ReadonlySet<string>>(new Set());
  const [openCats, setOpenCats] = useState<ReadonlySet<CategoryId>>(new Set());
  const [status, setStatus] = useState('');
  const [askReset, setAskReset] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const resetDialogRef = useRef<HTMLDialogElement>(null);
  const cancelReset = useRef<HTMLButtonElement>(null);
  // The reset question is a modal with the safe choice focused.
  useEffect(() => {
    const dialog = resetDialogRef.current;
    if (!askReset || !dialog || dialog.open) return;
    dialog.showModal();
    cancelReset.current?.focus();
  }, [askReset]);
  const fileInput = useRef<HTMLInputElement>(null);
  const resultDialogRef = useRef<HTMLDialogElement>(null);
  const primaryButton = useRef<HTMLButtonElement>(null);
  const showingResult = screen.kind === 'result';
  // The result is a modal: open it, with the main button focused so Enter continues.
  useEffect(() => {
    const dialog = resultDialogRef.current;
    if (!showingResult || !dialog || dialog.open) return;
    dialog.showModal();
    primaryButton.current?.focus();
  }, [showingResult]);

  const numbers = useMemo(
    () =>
      new Intl.NumberFormat(locale === 'my' ? 'my-MM' : 'en-US', {
        maximumFractionDigits: 1,
      }),
    [locale],
  );
  const num = (n: number) => numbers.format(n);

  // The page is built on the server with no knowledge of the computer: choose the default after it loads.
  useEffect(() => {
    const hints = {
      uaPlatform: (
        navigator as Navigator & { userAgentData?: { platform?: string } }
      ).userAgentData?.platform,
      platform: navigator.platform,
      userAgent: navigator.userAgent,
      maxTouchPoints: navigator.maxTouchPoints,
    };
    const loaded = loadProgress();
    const guessed = defaultLayout(detectOs(hints));
    setGuess(guessed);
    setPhone(needsComputerKeyboard(hints));
    setProgress(loaded);
    setReady(true);
    const first = events.open(loaded.layout ?? guessed);
    track(first.name, first.data);
  }, []);

  const layoutId = progress.layout ?? guess;
  const layout = LAYOUTS[layoutId];
  const rows = useMemo(() => boardRows(layout.platform), [layout.platform]);
  const catalog = useMemo(() => catalogFor(layoutId), [layoutId]);
  const continuing = useMemo(
    () => continueLesson(catalog, progress, layoutId),
    [catalog, progress, layoutId],
  );

  // Open the category the learner will continue in.
  useEffect(() => {
    if (!ready) return;
    const first = continuing?.category ?? catalog[0]?.id;
    setOpenCats(new Set(first ? [first] : []));
    // Only when the keyboard changes or the saved progress has loaded: the learner's own toggles stay.
  }, [ready, layoutId]);

  const send = (event: events.PracticeEvent) => track(event.name, event.data);

  const update = (next: Progress) => {
    setProgress(next);
    if (!saveProgress(next)) setStatus(labels.saveFailed);
  };

  // Keep the latest layout visible to the listeners without re-adding them on every key.
  const live = useRef({ layoutId });
  live.current = { layoutId };

  const practising = screen.kind === 'practice';

  useEffect(() => {
    if (!practising || phone) return;
    const mods = (event: KeyboardEvent) => {
      setShift(event.shiftKey);
      setOption(LAYOUTS[live.current.layoutId].hasOption && event.altKey);
    };
    const onDown = (event: KeyboardEvent) => {
      mods(event);
      if (editable(event.target)) return;
      // With Cmd held the browser sends no keyup for the other key, so it would stay lit.
      if (!event.metaKey) setDown((set) => new Set(set).add(event.code));
      if (event.ctrlKey || event.metaKey) return;
      const id = live.current.layoutId;
      const hasOption = LAYOUTS[id].hasOption;
      if (event.altKey && !hasOption) return;
      if (event.code === 'Backspace') {
        event.preventDefault();
        setSession((s) => (s ? backspace(s) : s));
        return;
      }
      const space = event.code === 'Space';
      const output = space
        ? ' '
        : outputFor(id, event.code, {
            shift: event.shiftKey,
            option: hasOption && event.altKey,
          });
      if (!output) return;
      // A control button that has focus keeps its own Space and Enter.
      if (
        event.target instanceof HTMLButtonElement &&
        (event.code === 'Space' || event.code === 'Enter')
      )
        return;
      event.preventDefault();
      // Holding a key down must not type it again and again.
      if (event.repeat) return;
      const now = Date.now();
      const key = {
        code: event.code as 'Space',
        shift: space ? false : event.shiftKey,
        option: space ? false : hasOption && event.altKey,
      };
      setSession((s) => (s ? press(s, key, now) : s));
    };
    const onUp = (event: KeyboardEvent) => {
      mods(event);
      setDown((set) => {
        const next = new Set(set);
        next.delete(event.code);
        return next;
      });
    };
    const release = () => {
      setShift(false);
      setOption(false);
      setDown(new Set());
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', release);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', release);
    };
  }, [practising, phone]);

  // A run ends when the typed keys equal the plan: record it, then show the result.
  useEffect(() => {
    if (screen.kind !== 'practice' || !session || session.finishedAt === null) {
      return;
    }
    const { lesson } = screen;
    const wpm = sessionWpm(session) ?? 0;
    const outcome = outcomeFor(lesson.category, wpm);
    const seconds = (session.finishedAt - (session.startedAt ?? 0)) / 1000;
    if (outcome === 'complete') {
      update(
        recordComplete(
          progress,
          layoutId,
          lesson.id,
          wpm,
          new Date().toISOString(),
        ),
      );
    }
    send(
      events.lessonFinish(
        lesson.category,
        lesson.id,
        outcome,
        wpm,
        session.wrong,
      ),
    );
    setScreen({
      kind: 'result',
      lesson,
      wpm,
      seconds,
      wrong: session.wrong,
      outcome,
    });
    // `update` and `send` only use the values read above.
  }, [session, screen]);

  const begin = (lesson: Lesson, via: events.StartVia) => {
    setAddress(lesson.id);
    // A button that was clicked (Skip, Repeat, Next) must not keep Space for itself in the new run.
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    const target = lessonTarget(lesson, layoutId);
    const plan = planKeys(target, layoutId);
    if (!plan) return;
    setSession(startSession(plan, target));
    setScreen({ kind: 'practice', lesson });
    setStatus('');
    setShift(false);
    setOption(false);
    setDown(new Set());
    send(events.lessonStart(lesson.category, lesson.id, via));
  };

  const leave = (how: events.LeaveHow, keepAddress = false) => {
    if (screen.kind === 'practice' && session) {
      send(
        events.lessonLeave(
          screen.lesson.category,
          screen.lesson.id,
          how,
          session.typed.length,
          session.plan.length,
        ),
      );
    }
    setSession(null);
    setScreen({ kind: 'list' });
    if (!keepAddress) setAddress(null);
  };

  const skip = () => {
    if (screen.kind !== 'practice') return;
    const following = lessonAfter(catalog, screen.lesson.id);
    leave('skip', true);
    if (following) begin(following, 'next');
    else setAddress(null);
  };

  // Open the lesson named in the address (a shared link, a language switch, or the browser's Back and Forward).
  const latest = useRef({ begin, leave, catalog });
  latest.current = { begin, leave, catalog };
  useEffect(() => {
    if (!ready || phone) return;
    const follow = (first: boolean) => {
      const { begin, leave, catalog } = latest.current;
      const id = lessonFromHash();
      const lesson = id
        ? catalog
            .flatMap((category) => category.lessons)
            .find((l) => l.id === id)
        : undefined;
      if (lesson) {
        // The address is already right: do not add another history step.
        begin(lesson, first ? 'link' : 'list');
      } else if (!first) {
        leave('back', true);
      }
    };
    follow(true);
    const onPop = () => follow(false);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [ready, phone]);

  const choose = (id: LayoutId) => {
    update({ ...progress, layout: id });
    setAddress(null);
    setScreen({ kind: 'list' });
    setSession(null);
    send(events.layoutChange(id));
  };

  const setSetting = (setting: 'dark' | 'hints', on: boolean) => {
    update({ ...progress, [setting]: on });
    send(events.settingChange(setting, on));
  };

  const doExport = () => {
    const blob = new Blob([exportProgress(progress)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'myanmar-typing-progress.json';
    link.click();
    URL.revokeObjectURL(url);
    send(events.progressAction('export'));
  };

  const doImport = async (file: File | undefined) => {
    if (!file) return;
    const imported = importProgress(await file.text());
    if (!imported) {
      setStatus(labels.importBad);
      send(events.progressAction('import-failed'));
      return;
    }
    update(mergeProgress(imported, progress));
    setStatus(labels.imported);
    send(events.progressAction('import'));
  };

  const doReset = () => {
    resetProgress();
    setProgress(emptyProgress());
    setAskReset(false);
    setStatus(labels.resetDone);
    send(events.progressAction('reset'));
  };

  const title = (lesson: Lesson) => lesson.title[locale];
  const categoryName = (category: CatalogCategory) =>
    CATEGORY_LABELS[category.id]?.[locale] ?? category.id;

  const toList = () => {
    setSession(null);
    setScreen({ kind: 'list' });
    setAddress(null);
  };

  /** The end of a run, as a modal over the finished lesson. Enter presses the main button. */
  const resultDialog = (result: Extract<Screen, { kind: 'result' }>) => {
    const { lesson, outcome } = result;
    const following = lessonAfter(catalog, lesson.id);
    // Complete: go on. Below the speed: the main action is to try again.
    const goOn = outcome === 'complete' && following !== null;
    const repeat = (
      <button
        type="button"
        className={'mini-button' + (goOn ? '' : ' mini-button--primary')}
        ref={goOn ? undefined : primaryButton}
        onClick={() => begin(lesson, 'repeat')}
      >
        <RetryIcon />
        <span>{labels.repeat}</span>
      </button>
    );
    const nextLesson = following && (
      <button
        type="button"
        className={'mini-button' + (goOn ? ' mini-button--primary' : '')}
        ref={goOn ? primaryButton : undefined}
        onClick={() => begin(following, 'next')}
      >
        <ChevronRightIcon />
        <span>{labels.next}</span>
      </button>
    );
    return (
      <dialog
        ref={resultDialogRef}
        className="mtp-dialog"
        aria-labelledby="mtp-result-title"
        onCancel={(event) => {
          // Esc leaves the lesson for the list.
          event.preventDefault();
          toList();
        }}
      >
        <h2 id="mtp-result-title">
          {outcome === 'complete'
            ? labels.resultComplete
            : format(labels.resultBelow, {
                goal: num(PASS_WPM[lesson.category]),
              })}
        </h2>
        <p className="mtp-meta">
          <span>{format(labels.speed, { wpm: num(result.wpm) })}</span>
          <span>{format(labels.time, { seconds: num(result.seconds) })}</span>
          <span>{format(labels.wrong, { n: num(result.wrong) })}</span>
        </p>
        {status !== '' && <p className="mini-error">{status}</p>}
        <div className="mini-actions-row">
          {goOn ? (
            <>
              {repeat}
              {nextLesson}
            </>
          ) : (
            <>
              {nextLesson}
              {repeat}
            </>
          )}
        </div>
      </dialog>
    );
  };

  const breadcrumb = (lesson: Lesson, toList: () => void) => (
    <nav aria-label={labels.breadcrumb} className="mtp-crumbs">
      <ol>
        <li>
          <a
            href={window.location.pathname + window.location.search}
            onClick={(event) => {
              event.preventDefault();
              toList();
            }}
          >
            {labels.lessons}
          </a>
        </li>
        <li aria-current="page" lang={locale}>
          {title(lesson)}
        </li>
      </ol>
    </nav>
  );

  const board = (nextPress: ReturnType<typeof nextKey>, fix: boolean) => (
    <div
      className={progress.dark ? 'tl-board tl-board--dark' : 'tl-board'}
      role="img"
      aria-label={format(labels.board, {
        layout: `${PLATFORM_NAME[layout.platform]} ${layout.osName}`,
      })}
    >
      {rows.map((row, r) => (
        <div key={r} className="tl-row">
          {row.map((key, i) => {
            const output = key.typing
              ? outputFor(layoutId, key.code, { shift, option })
              : null;
            const lit =
              progress.hints &&
              ((fix && key.code === 'Backspace') ||
                (nextPress !== null &&
                  (key.code === nextPress.code ||
                    (nextPress.shift && key.code.startsWith('Shift')) ||
                    (nextPress.option && key.code.startsWith('Alt')))));
            const className =
              'tl-key' +
              (key.typing ? '' : ' tl-key--mod') +
              (down.has(key.code) ? ' tl-key--down' : '') +
              (lit ? ' tl-key--next' : '') +
              (key.typing && !output ? ' tl-key--empty' : '');
            const cap =
              key.code === 'Space'
                ? ''
                : key.code.startsWith('Shift')
                  ? labels.shift
                  : key.cap;
            return (
              <span
                key={`${key.code}${i}`}
                className={className}
                style={{ gridColumn: `span ${key.width}` }}
                lang="my"
              >
                {key.typing ? (
                  <>
                    <span className="tl-glyph">
                      {output ? capGlyph(output) : ''}
                    </span>
                    <span className="tl-cap">{cap}</span>
                  </>
                ) : (
                  cap
                )}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  );

  const settings = (
    <div className="mtp-settings">
      <Switch
        label={labels.hints}
        help={labels.hintsHelp}
        on={progress.hints}
        labels={labels}
        onChange={(on) => setSetting('hints', on)}
      />
      <Switch
        label={labels.dark}
        help={labels.darkHelp}
        on={progress.dark}
        labels={labels}
        onChange={(on) => setSetting('dark', on)}
      />
    </div>
  );

  const progressControls = (
    <div className="mtp-progress">
      <h2 className="mini-label">{labels.progressTitle}</h2>
      <p className="mini-help mini-help--small">{labels.progressHelp}</p>
      <div className="mini-actions-row">
        <button
          type="button"
          className="mini-button mini-button--small"
          onClick={doExport}
        >
          <DownloadIcon />
          <span>{labels.export}</span>
        </button>
        <button
          type="button"
          className="mini-button mini-button--small"
          onClick={() => fileInput.current?.click()}
        >
          <UploadIcon />
          <span>{labels.import}</span>
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(event) => {
            void doImport(event.currentTarget.files?.[0]);
            event.currentTarget.value = '';
          }}
        />
        <button
          type="button"
          className="mini-button mini-button--small mini-button--danger"
          onClick={() => setAskReset(true)}
        >
          <CloseIcon />
          <span>{labels.reset}</span>
        </button>
      </div>
      {askReset && (
        <dialog
          ref={resetDialogRef}
          className="mtp-dialog"
          role="alertdialog"
          aria-labelledby="mtp-reset-title"
          onClose={() => setAskReset(false)}
        >
          <h2 id="mtp-reset-title">{labels.reset}</h2>
          <p className="mini-help">{labels.resetAsk}</p>
          <div className="mini-actions-row">
            <button
              type="button"
              className="mini-button mini-button--small"
              ref={cancelReset}
              onClick={() => setAskReset(false)}
            >
              {labels.cancel}
            </button>
            <button
              type="button"
              className="mini-button mini-button--small mini-button--danger"
              onClick={doReset}
            >
              <CloseIcon />
              <span>{labels.resetYes}</span>
            </button>
          </div>
        </dialog>
      )}
      <p role="status" className="mini-help">
        {status}
      </p>
    </div>
  );

  /** The Settings button, always last, and the panel that opens above it (design-guide.md §9). */
  const settingsPanel = (withProgress: boolean) => (
    <div className="mtp-settings-wrap">
      {settingsOpen && (
        <div id="mtp-settings-panel" className="mtp-panel">
          <button
            type="button"
            className="mtp-panel-close"
            aria-label={labels.closeSettings}
            onClick={() => setSettingsOpen(false)}
          >
            <CloseIcon />
          </button>
          {settings}
          {withProgress && progressControls}
        </div>
      )}
      <button
        type="button"
        className="mini-button mini-button--small mtp-settings-toggle"
        aria-expanded={settingsOpen}
        aria-controls={settingsOpen ? 'mtp-settings-panel' : undefined}
        onClick={() => setSettingsOpen((open) => !open)}
      >
        <GearIcon />
        <span>{labels.settings}</span>
        <ChevronDownIcon />
      </button>
    </div>
  );

  if (phone) {
    return (
      <div className="mtp" data-ready="true">
        <p className="mini-help">{labels.intro}</p>
        <p className="mini-help tl-phone" role="note">
          {labels.phone}
        </p>
      </div>
    );
  }

  if ((screen.kind === 'practice' || screen.kind === 'result') && session) {
    const next = nextKey(session);
    const onTrack = session.typed.every((key, i) =>
      samePress(key, session.plan[i]!),
    );
    const target = lessonTarget(screen.lesson, layoutId);
    return (
      <div className="mtp" data-ready="true">
        <div className="mtp-bar">
          {breadcrumb(screen.lesson, () => leave('back'))}
          <button
            type="button"
            className="mini-button mini-button--small mini-button--quiet"
            onClick={skip}
          >
            {labels.skip}
          </button>
        </div>
        <div>
          <span className="mini-label">{labels.target}</span>
          <p className="mtp-target" lang="my">
            {target}
          </p>
        </div>
        <div>
          <span className="mini-label">{labels.typed}</span>
          <p className="mtp-typed" lang="my" aria-live="off">
            {session.typed.map((key, i) => {
              const out =
                key.code === 'Space'
                  ? ' '
                  : (outputFor(layoutId, key.code, {
                      shift: key.shift,
                      option: key.option,
                    }) ?? '');
              const right = samePress(key, session.plan[i]!);
              return (
                <span key={i} className={right ? undefined : 'mtp-wrong-key'}>
                  {out}
                </span>
              );
            })}
            <span className="mtp-caret" aria-hidden="true" />
          </p>
        </div>
        <div className="mtp-meta" role="status">
          {session.typed.length === 0 && <span>{labels.startHint}</span>}
          {session.wrong > 0 && (
            <span>{format(labels.wrong, { n: num(session.wrong) })}</span>
          )}
          {!onTrack && <span className="mini-error">{labels.fixHint}</span>}
        </div>
        {board(next, !onTrack)}
        {settingsPanel(false)}
        {screen.kind === 'result' && resultDialog(screen)}
      </div>
    );
  }

  return (
    <div className="mtp" data-ready={ready ? 'true' : 'false'}>
      <p className="mini-help">{labels.intro}</p>
      <p className="mini-help mini-help--small">{labels.nameNote}</p>
      <div className="tl-pick">
        <span className="mini-label">{labels.pick}</span>
        {PLATFORMS.map((platform) => (
          <div key={platform} className="tl-platform">
            <span className="tl-platform-name" id={`mtp-${platform}`}>
              {PLATFORM_NAME[platform]}
            </span>
            <div
              className="mini-choices"
              role="group"
              aria-labelledby={`mtp-${platform}`}
            >
              {LAYOUT_ORDER.filter(
                (id) => LAYOUTS[id].platform === platform,
              ).map((id) => (
                <button
                  key={id}
                  type="button"
                  className="mini-choice"
                  aria-pressed={layoutId === id}
                  onClick={() => choose(id)}
                >
                  {LAYOUTS[id].osName}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      {layout.platform === 'windows' && (
        <p className="mini-help tl-note" role="note">
          {labels.windowsNote}
        </p>
      )}
      <div className="mini-actions-row">
        {continuing ? (
          <button
            type="button"
            className="mini-button mini-button--primary"
            onClick={() => begin(continuing, 'continue')}
          >
            <ChevronRightIcon />
            <span>
              {labels.continue}: <span lang={locale}>{title(continuing)}</span>
            </span>
          </button>
        ) : (
          <p className="mini-help">{labels.allDone}</p>
        )}
      </div>
      <section className="mtp-cats" aria-label={labels.lessonList}>
        <h2 className="mini-label">{labels.lessons}</h2>
        {catalog.map((category) => (
          <details
            key={category.id}
            className="mtp-cat"
            open={openCats.has(category.id)}
            onToggle={(event) => {
              const isOpen = event.currentTarget.open;
              setOpenCats((set) => {
                const next = new Set(set);
                if (isOpen) next.add(category.id);
                else next.delete(category.id);
                return next;
              });
            }}
          >
            <summary>
              <ChevronDownIcon />
              <span lang={locale}>{categoryName(category)}</span>
              <span className="mtp-count">
                {format(labels.categoryCount, {
                  done: num(countDone(category.lessons, progress, layoutId)),
                  total: num(category.lessons.length),
                })}
              </span>
            </summary>
            <ul className="mtp-lessons">
              {category.lessons.map((lesson) => {
                const entry = progress.done[layoutId]?.[lesson.id];
                const done = isDone(progress, layoutId, lesson.id);
                return (
                  <li key={lesson.id}>
                    <button
                      type="button"
                      className="mtp-lesson"
                      onClick={() => begin(lesson, 'list')}
                    >
                      <span lang={locale}>{title(lesson)}</span>
                      {done && entry && (
                        <span className="mtp-lesson-state mtp-lesson-state--done">
                          ✓ {labels.done} ·{' '}
                          {format(labels.best, { wpm: num(entry.bestWpm) })}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </details>
        ))}
      </section>
      <section className="mtp-credits">
        <h2>{labels.creditsTitle}</h2>
        <p className="mini-help mini-help--small">{labels.credits}</p>
      </section>
      {settingsPanel(true)}
    </div>
  );
}
