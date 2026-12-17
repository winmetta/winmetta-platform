// The Layouts view of MLR Burmese Typing (docs/typing-practice.md section 10): pick the Myanmar keyboard layout
// the computer has, press keys, and see what each one types. It reads the physical key (`event.code`), so the
// reader does not need the layout installed. Nothing typed leaves the browser.
import { useEffect, useMemo, useRef, useState } from 'react';
import { format } from '../i18n/messages';
import { convert } from '../lib/typing-practice/convert';
import {
  boardRows,
  capGlyph,
  codepoints,
} from '../lib/typing-practice/layout-board';
import {
  backspace,
  pressKey,
  textOf,
  type Typed,
} from '../lib/typing-practice/layout-session';
import {
  defaultLayoutSettings,
  loadLayoutSettings,
  saveLayoutSettings,
  type LayoutSettings,
} from '../lib/typing-practice/layout-settings';
import {
  LAYOUTS,
  LAYOUT_ORDER,
  defaultLayout,
  detectOs,
  needsComputerKeyboard,
  outputFor,
  type LayoutId,
} from '../lib/typing-practice/os-layouts';
import { CloseIcon } from './icons';
import '../styles/typing-layouts.css';

export interface LayoutLabels {
  intro: string;
  pick: string;
  /** The Windows-only note about the unverified order of the vowel sign. */
  windowsNote: string;
  phone: string;
  dark: string;
  darkHelp: string;
  /** Has a {layout} placeholder. */
  board: string;
  output: string;
  outputEmpty: string;
  /** The label above the MLR spelling of what was typed. */
  mlr: string;
  /** Has an {at} placeholder: the position of the first character MLR cannot write. */
  unwritableAt: string;
  unwritable: string;
  backspace: string;
  clear: string;
  switchOn: string;
  switchOff: string;
  shift: string;
  space: string;
}

const PLATFORM_NAME = { windows: 'Windows', mac: 'macOS' } as const;
const PLATFORMS = ['windows', 'mac'] as const;

/** The key row words that are on a keycap in the reader's language: the rest stay as the keyboard prints them. */
const capWord = (cap: string, code: string, labels: LayoutLabels): string =>
  code.startsWith('Shift') ? labels.shift : cap;

export default function LayoutTyper({
  labels,
  active,
}: {
  labels: LayoutLabels;
  /** Only the open view listens to the keyboard. */
  active: boolean;
}) {
  const [settings, setSettings] = useState<LayoutSettings>(
    defaultLayoutSettings,
  );
  const [guess, setGuess] = useState<LayoutId>('windows-visual');
  const [phone, setPhone] = useState(false);
  const [typed, setTyped] = useState<Typed>([]);
  const [shift, setShift] = useState(false);
  const [option, setOption] = useState(false);
  const [down, setDown] = useState<ReadonlySet<string>>(new Set());
  const [last, setLast] = useState('');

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
    setGuess(defaultLayout(detectOs(hints)));
    setPhone(needsComputerKeyboard(hints));
    setSettings(loadLayoutSettings());
  }, []);

  const layoutId = settings.layout ?? guess;
  const layout = LAYOUTS[layoutId];
  const rows = useMemo(() => boardRows(layout.platform), [layout.platform]);

  const update = (next: LayoutSettings) => {
    setSettings(next);
    saveLayoutSettings(next);
  };

  // Keep the latest layout and modifiers visible to the listeners without re-adding them on every key.
  const live = useRef({ layoutId, shift, option });
  live.current = { layoutId, shift, option };

  useEffect(() => {
    if (!active || phone) return;
    const editable = (target: EventTarget | null) =>
      target instanceof HTMLElement &&
      target.closest('select, input, textarea, [contenteditable]') !== null;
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
      if (event.altKey && !LAYOUTS[live.current.layoutId].hasOption) return;
      if (event.code === 'Backspace') {
        event.preventDefault();
        setTyped(backspace);
        setLast('');
        return;
      }
      const id = live.current.layoutId;
      const m = { shift: event.shiftKey, option: event.altKey };
      const output =
        event.code === 'Space' ? ' ' : outputFor(id, event.code, m);
      if (!output) return;
      // A control button that has focus keeps its own Space and Enter; a key on the board does not (a click
      // leaves it focused), so every other key is typed here.
      if (
        event.target instanceof HTMLButtonElement &&
        !event.target.closest('.tl-board') &&
        (event.code === 'Space' || event.code === 'Enter')
      )
        return;
      event.preventDefault();
      setTyped((typedNow) => pressKey(id, typedNow, event.code, m));
      setLast(output);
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
  }, [active, phone]);

  const choose = (id: LayoutId) => {
    update({ ...settings, layout: id });
    setTyped([]);
    setLast('');
  };

  const deleteLast = () => {
    setTyped(backspace);
    setLast('');
  };

  const clickKey = (code: string) => {
    const m = { shift, option };
    const output = code === 'Space' ? ' ' : outputFor(layoutId, code, m);
    if (!output) return;
    setTyped((typedNow) => pressKey(layoutId, typedNow, code, m));
    setLast(output);
  };

  const text = textOf(typed);
  const mlr = useMemo(() => convert('toMlr', text), [text]);

  return (
    <div className="tl">
      <p className="mini-help">{labels.intro}</p>
      {phone ? (
        <p className="mini-help tl-phone" role="note">
          {labels.phone}
        </p>
      ) : (
        <>
          <div className="tl-pick">
            <span className="mini-label">{labels.pick}</span>
            {PLATFORMS.map((platform) => (
              <div key={platform} className="tl-platform">
                <span className="tl-platform-name" id={`tl-${platform}`}>
                  {PLATFORM_NAME[platform]}
                </span>
                <div
                  className="mini-choices"
                  role="group"
                  aria-labelledby={`tl-${platform}`}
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
          <section className="mini-panel tp-output">
            <span className="mini-label">{labels.output}</span>
            <div className="tl-text" lang="my" aria-live="polite">
              {text === '' ? (
                <span className="tl-empty">{labels.outputEmpty}</span>
              ) : (
                text
              )}
            </div>
            <span className="mini-label tl-mlr-label">{labels.mlr}</span>
            <div className="tl-mlr" lang="en" aria-live="polite">
              {!mlr.ok ? (
                <span className="tl-empty">
                  {mlr.at === null
                    ? labels.unwritable
                    : format(labels.unwritableAt, { at: String(mlr.at) })}
                </span>
              ) : (
                mlr.text
              )}
            </div>
            <div className="mini-actions-row">
              <button
                type="button"
                className="mini-button mini-button--small mini-button--danger"
                onClick={() => {
                  setTyped([]);
                  setLast('');
                }}
                disabled={typed.length === 0}
              >
                <CloseIcon />
                <span>{labels.clear}</span>
              </button>
            </div>
            {last !== '' && (
              <p className="tl-last" lang="my" aria-hidden="true">
                {capGlyph(last)} · {codepoints(last)}
              </p>
            )}
          </section>
          <div
            className={settings.dark ? 'tl-board tl-board--dark' : 'tl-board'}
            role="group"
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
                  const pressed = down.has(key.code);
                  const className =
                    'tl-key' +
                    (key.typing ? '' : ' tl-key--mod') +
                    (pressed ? ' tl-key--down' : '') +
                    (key.typing && !output ? ' tl-key--empty' : '');
                  const style = { gridColumn: `span ${key.width}` };
                  if (key.code === 'Space') {
                    return (
                      <button
                        key={key.code}
                        type="button"
                        className={className}
                        style={style}
                        tabIndex={-1}
                        aria-label={labels.space}
                        onClick={() => clickKey('Space')}
                      />
                    );
                  }
                  if (key.code === 'Backspace') {
                    return (
                      <button
                        key={key.code}
                        type="button"
                        className={className}
                        style={style}
                        tabIndex={-1}
                        aria-label={labels.backspace}
                        onClick={deleteLast}
                      >
                        {key.cap}
                      </button>
                    );
                  }
                  if (!key.typing) {
                    return (
                      <span
                        key={`${key.code}${i}`}
                        className={className}
                        style={style}
                        aria-hidden="true"
                      >
                        {capWord(key.cap, key.code, labels)}
                      </span>
                    );
                  }
                  return (
                    <button
                      key={key.code}
                      type="button"
                      className={className}
                      style={style}
                      tabIndex={-1}
                      lang="my"
                      aria-label={`${key.cap} ${output ? capGlyph(output) : ''}`}
                      onClick={() => clickKey(key.code)}
                    >
                      <span className="tl-glyph">
                        {output ? capGlyph(output) : ''}
                      </span>
                      <span className="tl-cap" aria-hidden="true">
                        {key.cap}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
          <div className="tl-setting">
            <button
              type="button"
              role="switch"
              aria-checked={settings.dark}
              className="tp-switch"
              onClick={() => update({ ...settings, dark: !settings.dark })}
            >
              <span className="tp-switch-track" aria-hidden="true" />
              <span>
                {labels.dark}:{' '}
                {settings.dark ? labels.switchOn : labels.switchOff}
              </span>
            </button>
            <p className="mini-help mini-help--small">{labels.darkHelp}</p>
          </div>
        </>
      )}
    </div>
  );
}
