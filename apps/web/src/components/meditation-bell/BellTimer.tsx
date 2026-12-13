// The meditation bell's Timer (docs/meditation-bell.md §3): a countdown or an alarm, the start and
// end bell settings and a manual bell. Buttons and labels are English in both locales on purpose
// (§7.1): do not "fix" that. Only alerts, notices and errors are translated.
import { DateTime } from 'luxon';
import { useCallback, useEffect, useRef, useState } from 'react';
import { nextAlarm } from '../../lib/meditation-bell/alarm';
import { track } from '../../lib/analytics';
import * as events from '../../lib/meditation-bell/events';
import {
  format12Hour,
  formatCountdown,
} from '../../lib/meditation-bell/format';
import {
  bellCount,
  maxRings,
  type Week,
} from '../../lib/meditation-bell/schedule';
import {
  defaultRingColor,
  defaultRingStyle,
  defaultState,
  ringColors,
  ringStyles,
  storageKey,
  type BellState,
  type RingStyle,
} from '../../lib/meditation-bell/schema';
import { sounds } from '../../lib/meditation-bell/sounds';
import * as timers from '../../lib/meditation-bell/timer';
import {
  AlarmIcon,
  BellIcon,
  GearIcon,
  CalendarIcon,
  CountdownIcon,
  ChevronIcon,
  ClearIcon,
  PauseIcon,
  PlayIcon,
  ResetIcon,
  StopIcon,
  VolumeIcon,
} from './icons';
import BellClock from './BellClock';
import BellSchedule, { type ScheduleConfirmation } from './BellSchedule';
import { fill, type Labels } from './labels';
import { useWeeklyBells } from './use-weekly-bells';
import { checkpointChange, loadState, saveState } from './storage';
import { audioIsUnlocked, keepScreenOn, ring, unlockAudio } from './web-player';
import { PlayProgress } from './PlayProgress';
import { usePreview, type Playing, type PreviewRole } from './use-preview';

interface Props {
  labels: Labels;
  /** Display name of each sound id. */
  soundNames: Record<string, string>;
}

const presets = [3, 5, 10, 15, 20, 30, 45, 60] as const;
const defaultMinutes = 20;

interface Notice {
  id: number;
  text: string;
}

/** The local clock time `HH:MM` of a moment, for the "Ring at" field. */
const clockOf = (ms: number) => DateTime.fromMillis(ms).toFormat('HH:mm');

type SoundSettings = Pick<BellState, 'startBell' | 'endBell'>;

interface PanelProps {
  labels: Labels;
  soundNames: Record<string, string>;
  bell: SoundSettings & Pick<BellState, 'ringStyle' | 'ringColor'>;
  preview: (role: PreviewRole, sound: string, rings?: number) => void;
  stop: () => void;
  playing: Playing | undefined;
  /** The Start button bell only applies to the Timer: the Schedule page leaves it out. */
  showStart: boolean;
  /** The ring's look only applies to the Timer: the Schedule page leaves it out. */
  showRing: boolean;
  setRing: (choice: Pick<BellState, 'ringStyle' | 'ringColor'>) => void;
  close: () => void;
  change: (
    next: Partial<SoundSettings>,
    role: 'start' | 'end',
    sound: string,
    rings?: number,
  ) => void;
}

/** The saved ring style and colour, or the defaults for a save that has none. */
const ringLook = (bell: Pick<BellState, 'ringStyle' | 'ringColor'>) => ({
  style: bell.ringStyle ?? defaultRingStyle,
  color: bell.ringColor ?? defaultRingColor,
});

const ringStyleLabel = {
  ticks: 'bellRingTicks',
  line: 'bellRingLine',
} as const;

const ringColorLabel = {
  ocean: 'bellColorOcean',
  forest: 'bellColorForest',
  amber: 'bellColorAmber',
  rose: 'bellColorRose',
} as const;

/** The countdown ring's style (a toggle) and colour (swatches), saved with the other settings. */
function RingChoices({
  labels,
  bell,
  setRing,
}: Pick<PanelProps, 'labels' | 'bell' | 'setRing'>) {
  const { style, color } = ringLook(bell);
  return (
    <>
      <div className="bell-row bell-row--ring">
        <p className="font-semibold" id="bell-ring-style">
          {labels.bellRingStyle}
        </p>
        <div
          className="bell-swatches"
          role="group"
          aria-labelledby="bell-ring-style"
        >
          {ringStyles.map((choice) => (
            <button
              key={choice}
              type="button"
              className="bell-choice bell-swatch"
              aria-pressed={style === choice}
              onClick={() => setRing({ ringStyle: choice })}
            >
              {labels[ringStyleLabel[choice]]}
            </button>
          ))}
        </div>
      </div>
      <div className="bell-row bell-row--ring">
        <p className="font-semibold" id="bell-ring-color">
          {labels.bellRingColor}
        </p>
        <div
          className="bell-swatches"
          role="group"
          aria-labelledby="bell-ring-color"
        >
          {ringColors.map((choice) => (
            <button
              key={choice}
              type="button"
              className="bell-choice bell-swatch"
              data-color={choice}
              aria-pressed={color === choice}
              onClick={() => setRing({ ringColor: choice })}
            >
              <span className="bell-swatch__dot" aria-hidden="true" />
              {labels[ringColorLabel[choice]]}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

function SettingsPanel({
  labels,
  soundNames,
  bell,
  preview,
  stop,
  playing,
  showStart,
  showRing,
  setRing,
  close,
  change,
}: PanelProps) {
  return (
    <div id="bell-panel" className="bell-panel">
      <button
        type="button"
        className="bell-panel-close"
        aria-label={labels.bellCloseSettings}
        onClick={close}
      >
        <ClearIcon />
      </button>
      {showRing && (
        <RingChoices labels={labels} bell={bell} setRing={setRing} />
      )}
      {showStart && (
        <div className="bell-row">
          <label htmlFor="bell-start-sound" className="font-semibold">
            {labels.bellStartBell}
          </label>
          <p className="bell-row-help" id="bell-start-help">
            {labels.bellStartBellHelp}
          </p>
          <select
            id="bell-start-sound"
            aria-describedby="bell-start-help"
            className="bell-field"
            value={bell.startBell.sound}
            onChange={(e) =>
              change(
                { startBell: { sound: e.target.value } },
                'start',
                e.target.value,
              )
            }
          >
            <option value="off">{labels.bellOff}</option>
            {sounds.map((s) => (
              <option key={s.id} value={s.id}>
                {soundNames[s.id]}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="bell-button"
            disabled={bell.startBell.sound === 'off'}
            aria-label={`${playing?.role === 'start' ? labels.bellStop : labels.bellPlay}: ${labels.bellStartBell}`}
            onClick={() =>
              playing?.role === 'start'
                ? stop()
                : preview('start', bell.startBell.sound)
            }
          >
            {playing?.role === 'start' ? <StopIcon /> : <VolumeIcon />}
            <span>
              {playing?.role === 'start' ? labels.bellStop : labels.bellPlay}
            </span>
            {playing?.role === 'start' && (
              <PlayProgress seconds={playing.seconds} />
            )}
          </button>
        </div>
      )}
      <div className="bell-row">
        <label htmlFor="bell-end-sound" className="font-semibold">
          {labels.bellEndBell}
        </label>
        <p className="bell-row-help" id="bell-end-help">
          {labels.bellEndBellHelp}
        </p>
        <select
          id="bell-end-sound"
          aria-describedby="bell-end-help"
          className="bell-field"
          value={bell.endBell.sound}
          onChange={(e) =>
            change(
              {
                endBell: { ...bell.endBell, sound: e.target.value },
              },
              'end',
              e.target.value,
              bell.endBell.rings,
            )
          }
        >
          {sounds.map((s) => (
            <option key={s.id} value={s.id}>
              {soundNames[s.id]}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="bell-button"
          aria-label={`${playing?.role === 'end' ? labels.bellStop : labels.bellPlay}: ${labels.bellEndBell}`}
          onClick={() =>
            playing?.role === 'end'
              ? stop()
              : preview('end', bell.endBell.sound, bell.endBell.rings)
          }
        >
          {playing?.role === 'end' ? <StopIcon /> : <VolumeIcon />}
          <span>
            {playing?.role === 'end' ? labels.bellStop : labels.bellPlay}
          </span>
          {playing?.role === 'end' && (
            <PlayProgress seconds={playing.seconds} />
          )}
        </button>
        <p className="bell-row-help" id="bell-rings-help">
          {labels.bellRingsHelp}
        </p>
        <div
          className="bell-choices"
          role="group"
          aria-label={labels.bellRings}
          aria-describedby="bell-rings-help"
        >
          {Array.from({ length: maxRings }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              type="button"
              className="bell-choice"
              aria-pressed={bell.endBell.rings === n}
              onClick={() =>
                change(
                  { endBell: { ...bell.endBell, rings: n } },
                  'end',
                  bell.endBell.sound,
                  n,
                )
              }
            >
              {n}x
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

interface DisplayProps {
  labels: Labels;
  timer: timers.Timer;
  now: number;
  visible: boolean;
  status: string | undefined;
  alarmText: string;
  ringStyle: RingStyle;
}

interface SoundPromptProps {
  labels: Labels;
  open: boolean;
  enable: () => void;
}

/** A modal the user has to answer: scheduled bells stay silent until a tap unlocks the sound. */
function SoundPrompt({ labels, open, enable }: SoundPromptProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);
  return (
    <dialog
      ref={dialog}
      className="bell-sound-dialog"
      aria-labelledby="bell-sound-prompt"
      onCancel={(event) => event.preventDefault()}
    >
      <p id="bell-sound-prompt">{labels.bellScheduleAudioPrompt}</p>
      <button
        type="button"
        className="bell-button bell-button--start"
        onClick={enable}
      >
        <VolumeIcon />
        {labels.bellScheduleEnableSound}
      </button>
    </dialog>
  );
}

function CountdownDigits({ left }: { left: number }) {
  const [whole, fraction] = formatCountdown(left, true).split('.');
  return (
    <>
      {whole}
      <span className="bell-fraction">.{fraction}</span>
    </>
  );
}

const round = (n: number) => Math.round(n * 100) / 100;

/** 60 ticks around the ring, a longer one every fifth. The SVG is turned so the first is at the top. */
const ringTicks = Array.from({ length: 60 }, (_, i) => {
  const major = i % 5 === 0;
  const angle = (i * 6 * Math.PI) / 180;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  const [inner, outer] = [major ? 43 : 46, 54];
  return {
    id: i,
    major,
    line: {
      x1: round(60 + inner * cos),
      y1: round(60 + inner * sin),
      x2: round(60 + outer * cos),
      y2: round(60 + outer * sin),
    },
  };
});

/** The ring: 60 ticks, one lit per sixtieth of the length still to run, or one smooth line. */
function RingGraphic({
  style,
  progress,
}: {
  style: RingStyle;
  progress: number;
}) {
  const lit = Math.ceil(progress * ringTicks.length);
  const circumference = 2 * Math.PI * 52;
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true" focusable="false">
      {style === 'line' ? (
        <>
          <circle cx="60" cy="60" r="52" className="bell-ring__track" />
          <circle
            cx="60"
            cy="60"
            r="52"
            className="bell-ring__bar"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - progress)}
          />
        </>
      ) : (
        ringTicks.map((tick, i) => (
          <line
            key={tick.id}
            {...tick.line}
            className="bell-ring__tick"
            data-major={tick.major || undefined}
            data-left={i < lit || undefined}
          />
        ))
      )}
    </svg>
  );
}

/** Repaint the readout independently from the timer controls and the scheduler. */
function Display({
  labels,
  timer,
  now,
  visible,
  status,
  alarmText,
  ringStyle,
}: DisplayProps) {
  const endAt = timer.status === 'running' && visible ? timer.endAt : null;
  const [frame, setFrame] = useState<{ endAt: number; now: number }>();
  useEffect(() => {
    if (endAt === null) return;
    let request: number;
    const paint = () => {
      const at = Date.now();
      setFrame({ endAt, now: at });
      if (at < endAt) request = window.requestAnimationFrame(paint);
    };
    request = window.requestAnimationFrame(paint);
    return () => window.cancelAnimationFrame(request);
  }, [endAt]);
  const left = timers.msLeft(
    timer,
    frame && frame.endAt === endAt ? Math.max(frame.now, now) : now,
  );
  const mode = timer.mode;
  const running = timer.status === 'running';
  const paused = timer.status === 'paused';
  // A paused alarm has no ring time: Resume works it out again from the time left.
  const alarmEnd = paused ? undefined : (timer.endAt ?? undefined);
  const progress = timer.lengthMs > 0 ? Math.min(1, left / timer.lengthMs) : 0;
  return (
    <div className="bell-display" data-status={timer.status}>
      {mode === 'countdown' ? (
        <div
          className="bell-ring"
          role="timer"
          aria-label={labels.bellRingAria}
        >
          <RingGraphic style={ringStyle} progress={progress} />
          <div className="bell-ring__readout">
            <span
              className="bell-ring__time"
              data-testid="bell-time"
              data-long={Math.ceil(left / 1000) >= 6000 || undefined}
            >
              <CountdownDigits left={left} />
            </span>
          </div>
          <p
            className="bell-status bell-ring__status"
            data-testid="bell-status"
          >
            {status}
          </p>
        </div>
      ) : (
        <div className="bell-clock">
          <AlarmIcon />
          <span className="bell-clock__time" data-testid="bell-time">
            {alarmEnd
              ? format12Hour(clockOf(alarmEnd))
              : alarmText && !paused
                ? format12Hour(alarmText)
                : '––:––'}
          </span>
          {(running || paused) && (
            <span
              className="bell-clock__remaining"
              role="timer"
              aria-label={labels.bellRingAria}
            >
              <CountdownDigits left={left} />
            </span>
          )}
          {!running && (
            <p className="bell-status" data-testid="bell-status">
              {timer.status === 'idle' && !alarmText
                ? labels.bellAlarmPrompt
                : status}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

interface PresetsProps {
  labels: Labels;
  alarm: boolean;
  selected: number;
  choose: (minutes: number) => void;
}

function Presets({ labels, alarm, selected, choose }: PresetsProps) {
  return (
    <div className="bell-preset-group">
      <p className="font-semibold">
        {alarm ? labels.bellAlarmPresets : labels.bellPresets}
      </p>
      <div className="bell-presets">
        {presets.map((minutes) => (
          <button
            key={minutes}
            type="button"
            className="bell-choice"
            aria-pressed={selected === minutes}
            aria-label={fill(
              alarm
                ? (labels.bellPresetPlus ?? '')
                : (labels.bellPresetMinutes ?? ''),
              { n: minutes },
            )}
            onClick={() => choose(minutes)}
          >
            {alarm ? `+${minutes}` : minutes}
          </button>
        ))}
      </div>
    </div>
  );
}

interface FieldProps {
  labels: Labels;
  mode: timers.TimerMode;
  active: boolean;
  minutesText: string;
  customOn: boolean;
  alarmText: string;
  error: { field: 'minutes' | 'alarm'; text: string } | undefined;
  onMinutes: (text: string) => void;
  onUseCustom: () => void;
  onAlarm: (text: string) => void;
}

/** Custom minutes (countdown) or the "Ring at" time (alarm), with its error beside it. */
function TimeField({
  labels,
  mode,
  active,
  minutesText,
  customOn,
  alarmText,
  error,
  onMinutes,
  onUseCustom,
  onAlarm,
}: FieldProps) {
  return mode === 'countdown' ? (
    <div className="bell-input-row">
      <label htmlFor="bell-minutes" className="font-semibold">
        {labels.bellCustomMinutes}
      </label>
      <div className="bell-custom-row">
        <button
          type="button"
          role="switch"
          aria-label={labels.bellUseCustomMinutes}
          aria-checked={customOn}
          className="bell-button bell-switch"
          disabled={active}
          onClick={onUseCustom}
        >
          <span className="bell-switch-track" aria-hidden="true" />
          {customOn ? labels.bellScheduleOn : labels.bellOff}
        </button>
        <input
          id="bell-minutes"
          className="bell-field"
          inputMode="numeric"
          autoComplete="off"
          value={minutesText}
          disabled={active}
          aria-invalid={error?.field === 'minutes'}
          aria-describedby={
            error?.field === 'minutes' ? 'bell-error' : undefined
          }
          onChange={(e) => onMinutes(e.target.value)}
        />
      </div>
      {error?.field === 'minutes' && (
        <p id="bell-error" className="bell-error" role="alert">
          {error.text}
        </p>
      )}
    </div>
  ) : (
    <div className="bell-input-row">
      <label htmlFor="bell-alarm" className="font-semibold">
        {labels.bellRingAt}
      </label>
      <input
        id="bell-alarm"
        className="bell-field"
        type="time"
        value={alarmText}
        disabled={active}
        aria-invalid={error?.field === 'alarm'}
        aria-describedby={error?.field === 'alarm' ? 'bell-error' : undefined}
        onChange={(e) => onAlarm(e.target.value)}
      />
      {error?.field === 'alarm' && (
        <p id="bell-error" className="bell-error" role="alert">
          {error.text}
        </p>
      )}
    </div>
  );
}

const timerStatusLabel = {
  running: undefined,
  paused: 'bellStatusPaused',
  finished: 'bellStatusRang',
  missed: 'bellStatusMissed',
  idle: 'bellStatusReady',
} as const;

function selectedPreset(
  timer: timers.Timer,
  countdownSource: 'preset' | 'custom',
  alarmPreset?: number,
) {
  if (timer.status !== 'idle') return -1;
  if (timer.mode === 'alarm') return alarmPreset ?? -1;
  return countdownSource === 'preset'
    ? Math.round(timer.lengthMs / 60_000)
    : -1;
}

const send = (event?: events.BellEvent) => {
  if (event) track(event.name, event.data);
};

export default function BellTimer(props: Props) {
  const [resetVersion, setResetVersion] = useState(0);
  const reset = useCallback(
    () => setResetVersion((version) => version + 1),
    [],
  );

  return <BellTimerSession key={resetVersion} {...props} reset={reset} />;
}

function BellTimerSession({
  labels,
  soundNames,
  reset,
}: Props & { reset: () => void }) {
  const [bell, setBell] = useState<BellState>(defaultState);
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [notices, setNotices] = useState<Notice[]>([]);
  const [panel, setPanel] = useState(false);
  const settings = useRef<HTMLDivElement>(null);
  // The panel opens above the toggle and pushes it down: scroll so every setting is in view.
  useEffect(() => {
    if (!panel) return;
    const reduce = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    settings.current?.scrollIntoView({
      block: 'end',
      behavior: reduce ? 'auto' : 'smooth',
    });
  }, [panel]);
  const [view, setView] = useState<'timer' | 'schedule'>('timer');
  const [subscreen, setSubscreen] = useState(false);
  const [audioReady, setAudioReady] = useState(audioIsUnlocked);
  const [soundPromptShut, setSoundPromptShut] = useState(false);
  const [confirmation, setConfirmation] = useState<ScheduleConfirmation>();
  const confirmationButton = useRef<HTMLButtonElement>(null);
  const confirmationDialog = useRef<HTMLDialogElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const [minutesText, setMinutesText] = useState(String(defaultMinutes));
  const [alarmText, setAlarmText] = useState('');
  const [error, setError] = useState<{
    field: 'minutes' | 'alarm';
    text: string;
  }>();
  const [countdownSource, setCountdownSource] = useState<'preset' | 'custom'>(
    'preset',
  );
  const [alarmPreset, setAlarmPreset] = useState<number>();
  const nextId = useRef(1);
  const bellRef = useRef(bell);
  const lastRead = useRef<string | null | undefined>(undefined);
  const storageWarningShown = useRef(false);

  const notify = useCallback((text: string) => {
    const id = nextId.current++;
    setNotices((list) => [...list, { id, text }]);
    window.setTimeout(
      () => setNotices((list) => list.filter((n) => n.id !== id)),
      4000,
    );
  }, []);

  const timer =
    bell.timer ??
    timers.createTimer('countdown', timers.minutesToMs(defaultMinutes));
  const mode = timer.mode;
  const running = timer.status === 'running';
  const active = running || timer.status === 'paused';
  const keepAwake = bell.schedule.keepAwake ?? false;
  const keepScreen = running || (bell.schedule.on && keepAwake);
  const busy = active || bell.schedule.on;

  const updateBell = useCallback(
    (update: (current: BellState) => BellState) => {
      const next = update(bellRef.current);
      const saved = saveState(next, lastRead.current);
      if (saved.status === 'changed') {
        bellRef.current = defaultState();
        reset();
        return false;
      }
      if (saved.status === 'saved') lastRead.current = saved.raw;
      if (saved.status === 'blocked' && !storageWarningShown.current) {
        storageWarningShown.current = true;
        notify(labels.bellNoticeBlocked ?? '');
      }
      bellRef.current = next;
      setBell(next);
      return true;
    },
    [labels, notify, reset],
  );

  const setTimer = useCallback(
    (next: timers.Timer | null) =>
      updateBell((current) => ({ ...current, timer: next })),
    [updateBell],
  );

  /** Keep a choice for next time: the countdown choice (whole minutes, 1 to 960) or the open tab. */
  const remember = useCallback(
    (
      choice: Partial<
        Pick<
          BellState,
          'presetMinutes' | 'customMinutes' | 'customActive' | 'view'
        >
      >,
    ) => {
      const now = bellRef.current;
      if (
        (Object.keys(choice) as (keyof typeof choice)[]).every(
          (key) => now[key] === choice[key],
        )
      )
        return;
      updateBell((current) => ({ ...current, ...choice }));
    },
    [updateBell],
  );

  const unlock = useCallback(async () => {
    const ready = await unlockAudio();
    setAudioReady(ready);
    return ready;
  }, []);

  const ask = (next: ScheduleConfirmation) => {
    previousFocus.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    setConfirmation(next);
  };

  const dismissConfirmation = (confirmed: boolean) => {
    if (!confirmation) return;
    setConfirmation(undefined);
    if (confirmed) confirmation.confirm();
    else confirmation.cancel?.();
    const origin = previousFocus.current;
    window.requestAnimationFrame(() => {
      if (origin?.getClientRects().length) origin.focus();
    });
  };

  // A confirmation is a modal: the page behind waits for the answer.
  useEffect(() => {
    if (!confirmation) return;
    const dialog = confirmationDialog.current;
    if (dialog && !dialog.open) dialog.showModal();
    confirmationButton.current?.focus();
  }, [confirmation]);

  const setKeepAwake = (keepAwake: boolean) =>
    updateBell((current) => ({
      ...current,
      schedule: { ...current.schedule, keepAwake },
    }));

  const updateWeek = (week: Week) => {
    updateBell((current) => ({
      ...current,
      schedule: { ...current.schedule, week, checkedAt: Date.now() },
    }));
  };

  useWeeklyBells({
    loaded,
    audioReady,
    on: bell.schedule.on,
    getSchedule: () => bellRef.current.schedule,
    checkpoint: (checkedAt) =>
      updateBell((current) => ({
        ...current,
        schedule: { ...current.schedule, checkedAt },
      })),
    missed: (time, day) =>
      notify(fill(labels.bellScheduleMissed ?? '', { time, day })),
    send,
  });

  // Load the saved state once the page is in the browser (not during the static build).
  useEffect(() => {
    const result = loadState();
    lastRead.current = result.raw;
    const saved = result.state.timer;
    const { presetMinutes, customMinutes, customActive } = result.state;
    // An idle timer shows the length chosen last time, not the default.
    const length = customActive ? customMinutes : presetMinutes;
    if (
      length &&
      (!saved || (saved.mode === 'countdown' && saved.status === 'idle'))
    )
      result.state.timer = timers.createTimer(
        'countdown',
        timers.minutesToMs(length),
      );
    bellRef.current = result.state;
    setBell(result.state);
    if (result.problem === 'broken') notify(labels.bellNoticeBroken ?? '');
    if (result.problem === 'blocked') {
      storageWarningShown.current = true;
      notify(labels.bellNoticeBlocked ?? '');
    }

    if (result.state.view) setView(result.state.view);
    if (customMinutes) setMinutesText(String(customMinutes));
    if (customActive) setCountdownSource('custom');
    if (saved?.mode === 'alarm' && saved.endAt !== null)
      setAlarmText(clockOf(saved.endAt));
    setLoaded(true);

    const sync = (event: StorageEvent) => {
      if (
        (event.key !== storageKey && event.key !== null) ||
        event.storageArea !== window.localStorage ||
        event.newValue === lastRead.current
      )
        return;
      const checkedAt = checkpointChange(
        lastRead.current ?? null,
        event.newValue,
      );
      if (checkedAt !== undefined) {
        lastRead.current = event.newValue;
        const current = bellRef.current;
        bellRef.current = {
          ...current,
          schedule: { ...current.schedule, checkedAt },
        };
      } else {
        bellRef.current = defaultState();
        reset();
      }
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [labels, notify, reset]);

  /** Has the end passed? Rings, or reports a bell missed while the page was asleep or closed. */
  const check = useCallback(() => {
    const at = Date.now();
    setNow(at);
    const current = bellRef.current.timer;
    if (!current) return;
    const result = timers.tick(current, at);
    if (!result.event) return;
    if (!setTimer(result.timer)) return;
    send(events.timerEnd(current.mode, result.event));
    if (result.event === 'rang') {
      void ring(bellRef.current.endBell.sound, bellRef.current.endBell.rings);
    } else if (current.endAt !== null) {
      notify(
        fill(labels.bellNoticeMissed ?? '', {
          time: format12Hour(clockOf(current.endAt)),
        }),
      );
    }
  }, [labels, notify, setTimer]);

  useEffect(() => {
    if (!loaded || timer.status !== 'running' || timer.endAt === null) return;
    const timeout = window.setTimeout(
      check,
      Math.max(0, timer.endAt - Date.now()),
    );
    return () => window.clearTimeout(timeout);
  }, [loaded, timer.endAt, timer.status, check]);

  useEffect(() => {
    if (!loaded) return;
    check();
    const interval = window.setInterval(() => {
      if (bellRef.current.timer?.status === 'running') check();
    }, 1000);
    const wake = () => {
      if (document.visibilityState === 'visible') check();
    };
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('focus', check);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('focus', check);
    };
  }, [loaded, check]);

  useEffect(() => {
    const wake = () => void keepScreenOn(keepScreen);
    wake();
    document.addEventListener('visibilitychange', wake);
    return () => {
      document.removeEventListener('visibilitychange', wake);
      void keepScreenOn(false);
    };
  }, [keepScreen]);

  useEffect(() => {
    document.body.dataset.miniAppBusy = String(busy);
    return () => {
      delete document.body.dataset.miniAppBusy;
    };
  }, [busy]);

  const endedBy = (how: events.EndHow) => {
    if (active) send(events.timerEnd(mode, how));
  };

  const chooseMode = (next: timers.TimerMode) => {
    if (next === mode || active) return;
    setError(undefined);
    if (next === 'alarm') {
      setTimer(timers.createTimer('alarm', timers.minutesToMs(defaultMinutes)));
    } else {
      const minutes =
        countdownSource === 'custom'
          ? timers.parseMinutes(minutesText)
          : bellRef.current.presetMinutes;
      setTimer(
        timers.createTimer(
          'countdown',
          timers.minutesToMs(minutes ?? defaultMinutes),
        ),
      );
    }
  };

  const choosePreset = (minutes: number) => {
    void unlock();
    endedBy('reset');
    setError(undefined);
    if (mode === 'alarm') {
      setAlarmPreset(minutes);
      setAlarmText(clockOf(Date.now() + minutes * 60_000));
      setTimer(timers.createTimer('alarm', timers.minutesToMs(minutes)));
    } else {
      setCountdownSource('preset');
      remember({ presetMinutes: minutes, customActive: false });
      setTimer(timers.createTimer('countdown', timers.minutesToMs(minutes)));
    }
  };

  /** The switch before the custom box: count down the custom number (on) or the last preset (off). */
  const switchCustom = () => {
    if (countdownSource === 'custom') {
      const minutes = bellRef.current.presetMinutes ?? defaultMinutes;
      setError(undefined);
      setCountdownSource('preset');
      remember({ customActive: false });
      setTimer(timers.createTimer('countdown', timers.minutesToMs(minutes)));
      return;
    }
    const minutes = timers.parseMinutes(minutesText);
    if (minutes === undefined) {
      return setError({ field: 'minutes', text: labels.bellErrMinutes ?? '' });
    }
    void unlock();
    endedBy('reset');
    setError(undefined);
    setCountdownSource('custom');
    remember({ customMinutes: minutes, customActive: true });
    setTimer(timers.createTimer('countdown', timers.minutesToMs(minutes)));
  };

  const changeCustom = (text: string) => {
    setMinutesText(text);
    setError(undefined);
    const minutes = timers.parseMinutes(text);
    if (minutes === undefined) return;
    remember({ customMinutes: minutes });
    if (countdownSource !== 'custom') return;
    setTimer(timers.createTimer('countdown', timers.minutesToMs(minutes)));
  };

  const begin = () => {
    void unlock();
    const at = Date.now();
    let lengthMs: number;
    if (mode === 'countdown') {
      const minutes =
        countdownSource === 'custom'
          ? timers.parseMinutes(minutesText)
          : Math.max(1, Math.round(timer.lengthMs / 60_000));
      if (minutes === undefined) {
        return setError({
          field: 'minutes',
          text: labels.bellErrMinutes ?? '',
        });
      }
      lengthMs = timers.minutesToMs(minutes);
    } else {
      if (!alarmText)
        return setError({
          field: 'alarm',
          text: labels.bellErrAlarmNone ?? '',
        });
      const result = nextAlarm(alarmText, DateTime.fromMillis(at));
      if (!result.ok) {
        const key =
          result.reason === 'too-far' ? 'bellErrAlarmFar' : 'bellErrAlarmNone';
        return setError({ field: 'alarm', text: labels[key] ?? '' });
      }
      lengthMs = result.msUntil;
    }
    setError(undefined);
    const start = () => {
      const currentTime = Date.now();
      const started = updateBell((current) => ({
        ...current,
        timer: timers.start(
          timers.createTimer(mode, lengthMs),
          mode === 'alarm' ? at : currentTime,
        ),
        schedule: current.schedule.on
          ? { ...current.schedule, on: false }
          : current.schedule,
      }));
      if (!started) return;
      setNow(currentTime);
      void unlock();
      const startSound = bell.startBell.sound;
      if (startSound !== 'off') void ring(startSound, 1);
      if (bell.schedule.on)
        send(events.scheduleSwitch(false, bellCount(bell.schedule.week)));
      const source =
        mode === 'countdown'
          ? countdownSource
          : alarmPreset === undefined
            ? 'time'
            : 'preset';
      send(events.timerStart(mode, lengthMs, source, startSound !== 'off'));
    };
    if (bell.schedule.on) {
      ask({
        message: labels.bellConflictStart ?? '',
        action: labels.bellConflictStartAction ?? '',
        confirm: () => {
          send(events.conflict('start_timer', 'confirm'));
          start();
        },
        cancel: () => send(events.conflict('start_timer', 'cancel')),
      });
    } else {
      start();
    }
  };

  const switchSchedule = () => {
    const turnOn = !bell.schedule.on;
    const apply = () => {
      if (turnOn) void unlock();
      const current = bellRef.current.timer;
      const stop =
        turnOn &&
        (current?.status === 'running' || current?.status === 'paused');
      if (stop) send(events.timerEnd(current.mode, 'reset'));
      updateBell((state) => ({
        ...state,
        timer: stop ? timers.reset(current) : current,
        schedule: { ...state.schedule, on: turnOn, checkedAt: Date.now() },
      }));
      send(events.scheduleSwitch(turnOn, bellCount(bell.schedule.week)));
      notify(
        (turnOn ? labels.bellScheduleEnabled : labels.bellScheduleDisabled) ??
          '',
      );
    };
    if (turnOn && active) {
      ask({
        message: labels.bellConflictSchedule ?? '',
        action: labels.bellConflictScheduleAction ?? '',
        confirm: () => {
          send(events.conflict('schedule_on', 'confirm'));
          apply();
        },
        cancel: () => send(events.conflict('schedule_on', 'cancel')),
      });
    } else {
      apply();
    }
  };

  const resetTimer = () => {
    endedBy(mode === 'alarm' ? 'cleared' : 'reset');
    setError(undefined);
    if (mode === 'alarm') {
      setTimer(timers.createTimer('alarm', timers.minutesToMs(defaultMinutes)));
      setAlarmText('');
      setAlarmPreset(undefined);
    } else {
      setTimer(timers.reset(timer));
    }
  };

  const { playing, preview, stop } = usePreview(unlock);
  useEffect(() => {
    if (!panel && playing?.role !== 'now') stop();
  }, [panel, playing?.role, stop]);

  /** Rings the Alarm bell's sound and count now; while it rings the button is Stop. */
  const ringNow = () => {
    if (playing?.role === 'now') {
      stop();
      return;
    }
    preview('now', bell.endBell.sound, bell.endBell.rings);
    send(events.ringNow(view));
  };

  const change = (
    patch: Partial<SoundSettings>,
    role: 'start' | 'end',
    sound: string,
    rings?: number,
  ) => {
    if (!updateBell((current) => ({ ...current, ...patch }))) return;
    stop();
    send(events.soundChange(role, sound, rings));
    notify(labels.bellNoticeSaved ?? '');
  };

  const statusKey = timerStatusLabel[timer.status];
  const status = statusKey ? labels[statusKey] : '';
  const selectedMinutes = selectedPreset(timer, countdownSource, alarmPreset);

  return (
    <div
      className="bell-app"
      data-bell-timer
      data-ready={loaded}
      data-ring-color={ringLook(bell).color}
    >
      <div
        className="bell-views"
        role="group"
        aria-label={labels.bellViewLabel}
        inert={Boolean(confirmation)}
      >
        <button
          type="button"
          className="bell-button"
          aria-controls="bell-timer-view"
          aria-pressed={view === 'timer'}
          onClick={() => {
            setView('timer');
            remember({ view: 'timer' });
          }}
        >
          <CountdownIcon />
          {labels.bellTimerHeading}
        </button>
        <button
          type="button"
          className="bell-button"
          aria-controls="bell-schedule-view"
          aria-pressed={view === 'schedule'}
          aria-label={
            bell.schedule.on
              ? `${labels.bellScheduleHeading}, ${labels.bellRunning}`
              : undefined
          }
          onClick={() => {
            setView('schedule');
            remember({ view: 'schedule' });
          }}
        >
          <CalendarIcon />
          {labels.bellScheduleHeading}
          {bell.schedule.on && <span className="bell-dot" aria-hidden="true" />}
        </button>
      </div>

      {confirmation && (
        <dialog
          ref={confirmationDialog}
          className="bell-sound-dialog"
          role="alertdialog"
          aria-labelledby="bell-confirmation-message"
          onCancel={(event) => {
            event.preventDefault();
            dismissConfirmation(false);
          }}
        >
          <p id="bell-confirmation-message">{confirmation.message}</p>
          <div className="bell-actions">
            <button
              type="button"
              className="bell-button bell-button--start"
              onClick={() => dismissConfirmation(true)}
            >
              {confirmation.action}
            </button>
            <button
              ref={confirmationButton}
              type="button"
              className="bell-button"
              onClick={() => dismissConfirmation(false)}
            >
              {labels.bellScheduleCancel}
            </button>
          </div>
        </dialog>
      )}
      <SoundPrompt
        labels={labels}
        open={bell.schedule.on && !audioReady && loaded && !soundPromptShut}
        enable={() => void unlock().then(() => setSoundPromptShut(true))}
      />
      <div className="bell-alerts" role="status" aria-live="polite">
        {notices.map((n) => (
          <p key={n.id} className="bell-notice">
            <span>{n.text}</span>
            <button
              type="button"
              className="bell-button"
              aria-label={labels.bellDismiss}
              onClick={() => setNotices((l) => l.filter((x) => x.id !== n.id))}
            >
              <ClearIcon />
            </button>
          </p>
        ))}
      </div>

      <section
        id="bell-timer-view"
        className="bell-timer-view"
        aria-label={labels.bellTimerHeading}
        hidden={view !== 'timer'}
        inert={Boolean(confirmation)}
      >
        <div className="bell-top">
          <button
            type="button"
            className="bell-button"
            disabled={active}
            onClick={() =>
              chooseMode(mode === 'countdown' ? 'alarm' : 'countdown')
            }
          >
            {mode === 'countdown' ? <AlarmIcon /> : <CountdownIcon />}
            {mode === 'countdown'
              ? labels.bellModeAlarm
              : labels.bellModeCountdown}
          </button>
        </div>

        <Display
          labels={labels}
          timer={timer}
          now={now}
          visible={view === 'timer'}
          status={status}
          alarmText={alarmText}
          ringStyle={ringLook(bell).style}
        />

        <BellClock />

        <Presets
          labels={labels}
          alarm={mode === 'alarm'}
          selected={selectedMinutes}
          choose={choosePreset}
        />

        <TimeField
          labels={labels}
          mode={mode}
          active={active}
          minutesText={minutesText}
          customOn={countdownSource === 'custom'}
          alarmText={alarmText}
          error={error}
          onMinutes={changeCustom}
          onUseCustom={switchCustom}
          onAlarm={(text) => {
            setAlarmText(text);
            setAlarmPreset(undefined);
            setError(undefined);
          }}
        />

        <div className="bell-actions">
          {running ? (
            <button
              type="button"
              className="bell-button bell-button--start"
              onClick={() => setTimer(timers.pause(timer, Date.now()))}
            >
              <PauseIcon />
              {labels.bellPause}
            </button>
          ) : timer.status === 'paused' ? (
            <button
              type="button"
              className="bell-button bell-button--start"
              onClick={() => {
                void unlock();
                const at = Date.now();
                setNow(at);
                setTimer(timers.resume(timer, at));
              }}
            >
              <PlayIcon />
              {labels.bellResume}
            </button>
          ) : (
            <button
              type="button"
              className="bell-button bell-button--start"
              onClick={begin}
            >
              <PlayIcon />
              {labels.bellStart}
            </button>
          )}
          <button type="button" className="bell-button" onClick={resetTimer}>
            <ResetIcon />
            {labels.bellReset}
          </button>
        </div>
      </section>
      <section
        id="bell-schedule-view"
        className="bell-schedule-view"
        aria-label={labels.bellScheduleHeading}
        hidden={view !== 'schedule'}
        inert={Boolean(confirmation)}
      >
        <BellSchedule
          {...{
            labels,
            soundNames,
            bell,
            keepAwake,
            setKeepAwake,
            switchSchedule,
            unlock,
            notify,
            send,
          }}
          onSubscreen={setSubscreen}
          update={updateWeek}
          confirm={ask}
        />
      </section>

      {!(view === 'schedule' && subscreen) && (
        <>
          <button
            type="button"
            className="bell-button bell-button--ring-now"
            onClick={ringNow}
            disabled={Boolean(confirmation)}
          >
            {playing?.role === 'now' ? <StopIcon /> : <BellIcon />}
            {playing?.role === 'now' ? labels.bellStop : labels.bellRingNow}
            {playing?.role === 'now' && (
              <PlayProgress seconds={playing.seconds} />
            )}
          </button>
          <p className="bell-help">{labels.bellHelp}</p>
          <div className="bell-settings" ref={settings}>
            {panel && (
              <SettingsPanel
                labels={labels}
                soundNames={soundNames}
                bell={bell}
                change={change}
                preview={preview}
                stop={stop}
                playing={playing}
                showStart={view !== 'schedule'}
                showRing={view !== 'schedule'}
                setRing={(choice) =>
                  updateBell((current) => ({ ...current, ...choice }))
                }
                close={() => {
                  setPanel(false);
                  document.getElementById('bell-settings-toggle')?.focus();
                }}
              />
            )}
            <button
              type="button"
              id="bell-settings-toggle"
              className="bell-button"
              aria-expanded={panel}
              aria-controls={panel ? 'bell-panel' : undefined}
              onClick={() => setPanel((p) => !p)}
            >
              <GearIcon />
              <span>{labels.bellBells}</span>
              <ChevronIcon />
            </button>
          </div>
        </>
      )}
    </div>
  );
}
