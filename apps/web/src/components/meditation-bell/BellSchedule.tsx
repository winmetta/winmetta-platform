import { DateTime } from 'luxon';
import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import {
  dayName,
  format12Hour,
  formatUntil,
  summarizeDays,
} from '../../lib/meditation-bell/format';
import {
  dayOfWeekday,
  days,
  weekdays,
  weekend,
  type Day,
} from '../../lib/meditation-bell/days';
import {
  addBell,
  daysLikeBell,
  deleteBell,
  editBell,
  unifyLikeBells,
  maxLabelLength,
  maxRings,
  nextBell,
  type Bell,
  type BellError,
} from '../../lib/meditation-bell/schedule';
import {
  bellId,
  CsvImport,
  exportSchedule,
  type ScheduleFileAction,
} from './ScheduleCsv';
import { maxCsvBellsPerDay } from '../../lib/meditation-bell/csv';
import type { BellState } from '../../lib/meditation-bell/schema';
import * as events from '../../lib/meditation-bell/events';
import { sounds } from '../../lib/meditation-bell/sounds';
import { fill, type Labels } from './labels';
import {
  BackIcon,
  ClearIcon,
  DownloadIcon,
  PlusIcon,
  UploadIcon,
  HelpIcon,
  StopIcon,
  VolumeIcon,
} from './icons';
import { PlayProgress } from './PlayProgress';
import { usePreview } from './use-preview';

export interface ScheduleConfirmation {
  message: string;
  action: string;
  confirm: () => void;
  cancel?: () => void;
}

interface DayButtonsProps {
  label: string | undefined;
  selected: readonly Day[];
  choose: (day: Day) => void;
  /** The day holding the next bell: gets a dot and a spoken note. */
  marked?: Day;
  markedNote?: string;
  invalid?: boolean;
}

function DayButtons({
  label,
  selected,
  choose,
  marked,
  markedNote,
  invalid,
}: DayButtonsProps) {
  return (
    <div
      className="bell-days"
      role="group"
      aria-label={label}
      data-invalid={invalid || undefined}
    >
      {days.map((day) => (
        <button
          key={day}
          type="button"
          className="bell-choice"
          aria-label={
            day === marked && markedNote
              ? `${dayName(day)}, ${markedNote}`
              : dayName(day)
          }
          aria-pressed={selected.includes(day)}
          onClick={() => choose(day)}
        >
          {day}
          {day === marked && (
            <span className="bell-day-dot" aria-hidden="true" />
          )}
        </button>
      ))}
    </div>
  );
}

type FormError = { field: 'time' | 'days' | 'label' | 'rings'; text: string };

function describeError(error: BellError, labels: Labels): FormError {
  switch (error.kind) {
    case 'duplicate':
      return {
        field: 'time',
        text: fill(labels.bellScheduleDuplicate ?? '', {
          time: format12Hour(error.time),
          day: dayName(error.day),
        }),
      };
    case 'no-time':
    case 'invalid-time':
      return { field: 'time', text: labels.bellErrAlarmNone ?? '' };
    case 'no-day':
      return { field: 'days', text: labels.bellScheduleNeedsDay ?? '' };
    case 'label-too-long':
      return { field: 'label', text: labels.bellScheduleLongLabel ?? '' };
    case 'invalid-rings':
      return { field: 'rings', text: labels.bellScheduleInvalidRings ?? '' };
  }
}

interface EditorProps {
  labels: Labels;
  soundNames: Record<string, string>;
  initial: Omit<Bell, 'id'>;
  initialDays: Day[];
  editing: boolean;
  close: () => void;
  save: (draft: Omit<Bell, 'id'>, selected: Day[]) => FormError | undefined;
  remove: () => void;
  unlock: () => Promise<boolean>;
}

function BellEditor({
  labels,
  soundNames,
  initial,
  initialDays,
  editing,
  close,
  save,
  remove,
  unlock,
}: EditorProps) {
  const [draft, setDraft] = useState(initial);
  const { playing, preview, stop } = usePreview(unlock);
  const [selected, setSelected] = useState(initialDays);
  const [error, setError] = useState<FormError>();
  const back = labels.bellScheduleBack;
  const update = (next: Partial<typeof draft>) => {
    setDraft((current) => ({ ...current, ...next }));
    setError(undefined);
  };
  const chooseDays = (next: Day[]) => {
    setSelected(next);
    setError(undefined);
  };
  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(save({ ...draft, label: draft.label.trim() }, selected));
  };
  const showError = (field: FormError['field']) =>
    error?.field === field ? (
      <p className="bell-error" id="bell-schedule-error" role="alert">
        {error.text}
      </p>
    ) : null;

  return (
    <div className="bell-schedule-screen">
      <div className="bell-schedule-heading">
        <button
          type="button"
          className="bell-button"
          aria-label={back}
          onClick={close}
        >
          <BackIcon />
        </button>
        <h2>{editing ? labels.bellScheduleEdit : labels.bellScheduleAdd}</h2>
      </div>
      <form className="bell-schedule-form" onSubmit={submit}>
        <div className="bell-input-row">
          <label htmlFor="bell-schedule-time">{labels.bellScheduleTime}</label>
          <input
            id="bell-schedule-time"
            className="bell-field"
            type="time"
            value={draft.time}
            aria-required="true"
            aria-invalid={error?.field === 'time'}
            aria-describedby={
              error?.field === 'time' ? 'bell-schedule-error' : undefined
            }
            onChange={(event) => update({ time: event.target.value })}
          />
          {showError('time')}
        </div>
        <div className="bell-input-row">
          <label htmlFor="bell-schedule-label">
            {labels.bellScheduleLabel}
          </label>
          <input
            id="bell-schedule-label"
            className="bell-field"
            maxLength={maxLabelLength}
            aria-invalid={error?.field === 'label'}
            value={draft.label}
            onChange={(event) => update({ label: event.target.value })}
          />
          {showError('label')}
        </div>
        <fieldset className="bell-input-row">
          <legend>{labels.bellScheduleDays}</legend>
          <DayButtons
            label={labels.bellScheduleDays}
            selected={selected}
            invalid={error?.field === 'days'}
            choose={(day) =>
              chooseDays(
                selected.includes(day)
                  ? selected.filter((item) => item !== day)
                  : [...selected, day],
              )
            }
          />
          <div className="bell-schedule-shortcuts">
            <button
              type="button"
              className="bell-button"
              onClick={() => chooseDays([...days])}
            >
              {labels.bellScheduleEveryDay}
            </button>
            <button
              type="button"
              className="bell-button"
              onClick={() => chooseDays([...weekdays])}
            >
              {labels.bellScheduleWeekdays}
            </button>
            <button
              type="button"
              className="bell-button"
              onClick={() => chooseDays([...weekend])}
            >
              {labels.bellScheduleWeekend}
            </button>
          </div>
          {showError('days')}
        </fieldset>
        <div className="bell-row">
          <label htmlFor="bell-schedule-sound">
            {labels.bellScheduleSound}
          </label>
          <select
            id="bell-schedule-sound"
            className="bell-field"
            value={draft.sound}
            onChange={(event) => update({ sound: event.target.value })}
          >
            {sounds.map((sound) => (
              <option key={sound.id} value={sound.id}>
                {soundNames[sound.id]}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="bell-button"
            aria-label={`${playing ? labels.bellStop : labels.bellPlay}: ${labels.bellScheduleSound}`}
            onClick={() =>
              playing ? stop() : preview('test', draft.sound, draft.rings)
            }
          >
            {playing ? <StopIcon /> : <VolumeIcon />}
            <span>{playing ? labels.bellStop : labels.bellPlay}</span>
            {playing && <PlayProgress seconds={playing.seconds} />}
          </button>
        </div>
        <div className="bell-input-row">
          <p className="bell-row-help" id="bell-schedule-rings-help">
            {labels.bellScheduleRingsHelp}
          </p>
          <div
            className="bell-choices"
            role="group"
            aria-label={labels.bellRings}
            aria-describedby="bell-schedule-rings-help"
            data-invalid={error?.field === 'rings' || undefined}
          >
            {Array.from({ length: maxRings }, (_, i) => i + 1).map((count) => (
              <button
                key={count}
                type="button"
                className="bell-choice"
                aria-pressed={draft.rings === count}
                onClick={() => update({ rings: count })}
              >
                {count}x
              </button>
            ))}
          </div>
          {showError('rings')}
        </div>
        <div className="bell-actions bell-schedule-actions">
          <button type="submit" className="bell-button bell-button--start">
            {labels.bellScheduleSave}
          </button>
          <button type="button" className="bell-button" onClick={close}>
            {labels.bellScheduleCancel}
          </button>
        </div>
        {editing && (
          <button
            type="button"
            className="bell-button bell-button--danger"
            onClick={remove}
          >
            {labels.bellScheduleDelete}
          </button>
        )}
      </form>
    </div>
  );
}

function daysText(selected: readonly Day[], labels: Labels): string {
  const summary = summarizeDays(selected);
  if (summary.kind === 'every') return labels.bellScheduleEveryDay ?? '';
  if (summary.kind === 'weekdays') return labels.bellScheduleWeekdays ?? '';
  if (summary.kind === 'weekend') return labels.bellScheduleWeekend ?? '';
  return summary.text;
}

interface KeepAwakeDialogProps {
  labels: Labels;
  open: boolean;
  confirm: () => void;
  cancel: () => void;
}

/** The (?) icon that opens a help note. The note has its own cross, and closing returns focus here. */
function HelpToggle({
  id,
  label,
  open,
  toggle,
}: {
  id: string;
  label: string | undefined;
  open: boolean;
  toggle: () => void;
}) {
  return (
    <button
      type="button"
      id={`${id}-toggle`}
      className="bell-help-icon"
      aria-label={label}
      aria-expanded={open}
      aria-controls={id}
      onClick={toggle}
    >
      <HelpIcon />
    </button>
  );
}

// Help text may mark a word with **double asterisks**: it is shown in bold.
function boldMarked(text: string | undefined) {
  return text
    ?.split('**')
    .map((part, i) => (i % 2 === 1 ? <strong key={i}>{part}</strong> : part));
}

function HelpNote({
  id,
  paragraphs,
  closeLabel,
  close,
}: {
  id: string;
  paragraphs: (string | undefined)[];
  closeLabel: string | undefined;
  close: () => void;
}) {
  return (
    <div className="bell-panel bell-help-note" id={id}>
      {paragraphs.map((text) => (
        <p key={text} className="bell-schedule-hint">
          {boldMarked(text)}
        </p>
      ))}
      <button
        type="button"
        className="bell-panel-close"
        aria-label={closeLabel}
        onClick={() => {
          close();
          document.getElementById(`${id}-toggle`)?.focus();
        }}
      >
        <ClearIcon />
      </button>
    </div>
  );
}

/** Explains the cost of keeping the screen on before the switch is turned on. */
function KeepAwakeDialog({
  labels,
  open,
  confirm,
  cancel,
}: KeepAwakeDialogProps) {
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
      aria-labelledby="bell-wake-warning"
      onCancel={(event) => {
        event.preventDefault();
        cancel();
      }}
    >
      <p id="bell-wake-warning">{labels.bellWakeWarning}</p>
      <div className="bell-actions">
        <button
          type="button"
          className="bell-button bell-button--start"
          onClick={confirm}
        >
          {labels.bellWakeConfirm}
        </button>
        <button type="button" className="bell-button" onClick={cancel}>
          {labels.bellScheduleCancel}
        </button>
      </div>
    </dialog>
  );
}

interface NextBellCardProps {
  labels: Labels;
  on: boolean;
  next: ReturnType<typeof nextBell>;
  now: number;
}

/** Whether the schedule is running and which bell rings next, across the whole week. */
function NextBellCard({ labels, on, next, now }: NextBellCardProps) {
  if (!on)
    return (
      <p className="bell-next bell-next--off" data-testid="bell-next">
        {labels.bellScheduleOffNote}
      </p>
    );
  const current = DateTime.fromMillis(now);
  const away = next
    ? DateTime.fromMillis(next.at)
        .startOf('day')
        .diff(current.startOf('day'), 'days').days
    : 0;
  const when =
    away < 1
      ? labels.bellNextToday
      : away < 2
        ? labels.bellNextTomorrow
        : next?.day;
  return (
    <div className="bell-next" data-testid="bell-next">
      <p className="bell-running" role="status">
        <span className="bell-dot" aria-hidden="true" />
        {labels.bellRunning}
      </p>
      {next ? (
        <>
          <p className="bell-next-line">
            <span>{labels.bellNextBell}: </span>
            <strong>
              {when} {format12Hour(next.bell.time)}
            </strong>
            {next.bell.label && (
              <span className="bell-next-label">
                <span className="bell-next-sep" aria-hidden="true">
                  {' '}
                  ·{' '}
                </span>
                {next.bell.label}
              </span>
            )}
          </p>
          <p className="bell-next-in">
            {fill(labels.bellNextIn ?? '', {
              time: formatUntil(next.at - now),
            })}
          </p>
        </>
      ) : (
        <p className="bell-next-line">{labels.bellNextNone}</p>
      )}
    </div>
  );
}

interface Props extends ScheduleFileAction {
  bell: BellState;
  soundNames: Record<string, string>;
  keepAwake: boolean;
  setKeepAwake: (on: boolean) => void;
  switchSchedule: () => void;
  unlock: () => Promise<boolean>;
  /** Tells the parent when the import or add/edit screen is open. */
  onSubscreen?: (open: boolean) => void;
}

type Screen =
  { kind: 'list' } | { kind: 'import' } | { kind: 'edit'; bell?: Bell };

export default function BellSchedule({
  labels,
  soundNames,
  bell,
  keepAwake,
  setKeepAwake,
  switchSchedule,
  unlock,
  update,
  confirm,
  notify,
  send,
  onSubscreen,
}: Props) {
  const [day, setDay] = useState<Day>('Mon');
  // Start on today. Not in the initial state: the server render has no clock, so that would not hydrate.
  useEffect(() => setDay(dayOfWeekday(DateTime.now().weekday)), []);
  const [screen, setScreen] = useState<Screen>({ kind: 'list' });
  const [askWake, setAskWake] = useState(false);
  const [wakeHelp, setWakeHelp] = useState(false);
  const [filesHelp, setFilesHelp] = useState(false);
  const requestedStorage = useRef(false);
  const { week, on } = bell.schedule;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(timer);
  }, [on]);
  const next = on ? nextBell(week, DateTime.fromMillis(now)) : undefined;

  // This is a best-effort request, including for the first successful CSV import.
  useEffect(() => {
    if (requestedStorage.current || !days.some((day) => week[day].length))
      return;
    requestedStorage.current = true;
    void navigator.storage?.persist?.().catch(() => undefined);
  }, [week]);

  useEffect(() => {
    onSubscreen?.(screen.kind !== 'list');
  }, [screen.kind, onSubscreen]);

  const close = () => setScreen({ kind: 'list' });

  function save(
    draft: Omit<Bell, 'id'>,
    selected: Day[],
  ): FormError | undefined {
    const original = screen.kind === 'edit' ? screen.bell : undefined;
    const next = { ...draft, id: original?.id ?? bellId() };
    const result = original
      ? editBell(unifyLikeBells(week, original), next, selected)
      : addBell(week, next, selected);
    if ('error' in result) return describeError(result.error, labels);
    if (selected.some((day) => result.week[day].length > maxCsvBellsPerDay))
      return { field: 'days', text: labels.bellScheduleDayLimit ?? '' };
    update(result.week);
    send(events.scheduleEdit(original ? 'edit' : 'add', selected.length));
    notify(labels.bellScheduleSaved ?? '');
    if (!selected.includes(day) && selected[0]) setDay(selected[0]);
    close();
  }

  if (screen.kind === 'edit') {
    const original = screen.bell;
    return (
      <BellEditor
        labels={labels}
        soundNames={soundNames}
        initial={
          original ?? {
            time: '',
            label: '',
            sound: bell.endBell.sound,
            rings: bell.endBell.rings,
          }
        }
        initialDays={original ? daysLikeBell(week, original) : [day]}
        editing={Boolean(original)}
        close={close}
        save={save}
        unlock={unlock}
        remove={() => {
          if (!original) return;
          confirm({
            message: labels.bellScheduleConfirmDelete ?? '',
            action: labels.bellScheduleDelete ?? '',
            confirm: () => {
              update(deleteBell(unifyLikeBells(week, original), original.id));
              send(
                events.scheduleEdit(
                  'delete',
                  daysLikeBell(week, original).length,
                ),
              );
              notify(labels.bellScheduleDeleted ?? '');
              close();
            },
          });
        }}
      />
    );
  }

  if (screen.kind === 'import') {
    return (
      <CsvImport
        labels={labels}
        close={close}
        week={week}
        fallbackSound={bell.endBell.sound}
        update={update}
        confirm={confirm}
        notify={notify}
        send={send}
      />
    );
  }

  return (
    <div className="bell-schedule-screen">
      <div className="bell-schedule-heading">
        <h2>{labels.bellWeeklySchedule}</h2>
        <button
          type="button"
          role="switch"
          aria-label={labels.bellWeeklySchedule}
          aria-checked={on}
          className="bell-button bell-switch"
          onClick={switchSchedule}
        >
          <span className="bell-switch-track" aria-hidden="true" />
          {on ? labels.bellScheduleOn : labels.bellOff}
        </button>
      </div>
      <NextBellCard labels={labels} on={on} next={next} now={now} />
      <DayButtons
        label={labels.bellScheduleDays}
        selected={[day]}
        choose={setDay}
        marked={next?.day}
        markedNote={labels.bellNextBell}
      />
      <div aria-live="polite">
        {week[day].length ? (
          <ul className="bell-schedule-list">
            {week[day].map((entry) => (
              <li key={entry.id}>
                <button
                  className="bell-schedule-entry"
                  type="button"
                  onClick={() => setScreen({ kind: 'edit', bell: entry })}
                >
                  <span className="bell-entry-days">
                    {daysText(daysLikeBell(week, entry), labels)}
                  </span>
                  <time dateTime={entry.time}>{format12Hour(entry.time)}</time>
                  <span className="bell-entry-text">
                    <span className="bell-entry-label">{entry.label}</span>
                    <span className="bell-entry-side">
                      {entry.rings > 1 && (
                        <span className="bell-entry-rings">{entry.rings}×</span>
                      )}
                      {next?.day === day && next.bell.id === entry.id && (
                        <span className="bell-next-tag">
                          {labels.bellNextTag}
                        </span>
                      )}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="bell-schedule-empty">
            {fill(labels.bellScheduleEmpty ?? '', { day: dayName(day) })}
          </p>
        )}
      </div>
      <div className="bell-schedule-files">
        <button
          className="bell-button"
          type="button"
          onClick={() => setScreen({ kind: 'edit' })}
        >
          <PlusIcon />
          {labels.bellScheduleAddShort}
        </button>
        <button
          className="bell-button"
          type="button"
          onClick={() => setScreen({ kind: 'import' })}
        >
          <UploadIcon />
          {labels.bellCsvImport}
        </button>
        <button
          className="bell-button"
          type="button"
          onClick={() => exportSchedule(week, { labels, notify, send })}
        >
          <DownloadIcon />
          {labels.bellCsvExport}
        </button>
        <HelpToggle
          id="bell-files-help"
          label={labels.bellFilesHelpLabel}
          open={filesHelp}
          toggle={() => setFilesHelp((open) => !open)}
        />
      </div>
      {filesHelp && (
        <HelpNote
          id="bell-files-help"
          closeLabel={labels.bellCloseSettings}
          paragraphs={[
            labels.bellFilesHelpAdd,
            labels.bellFilesHelpEdit,
            labels.bellFilesHelpImport,
            labels.bellFilesHelpExport,
          ]}
          close={() => setFilesHelp(false)}
        />
      )}
      <div className="bell-wake">
        <button
          type="button"
          role="switch"
          aria-labelledby="bell-wake-label"
          aria-checked={keepAwake}
          disabled={!on && !keepAwake}
          className="bell-button bell-switch"
          onClick={() => (keepAwake ? setKeepAwake(false) : setAskWake(true))}
        >
          <span className="bell-switch-track" aria-hidden="true" />
          {keepAwake ? labels.bellScheduleOn : labels.bellOff}
        </button>
        <span id="bell-wake-label">{labels.bellScheduleWake}</span>
        <HelpToggle
          id="bell-wake-help"
          label={labels.bellWakeHelpLabel}
          open={wakeHelp}
          toggle={() => setWakeHelp((open) => !open)}
        />
      </div>
      {wakeHelp && (
        <HelpNote
          id="bell-wake-help"
          closeLabel={labels.bellCloseSettings}
          paragraphs={[
            labels.bellWakeHelp,
            labels.bellWakeHelpOn,
            labels.bellWakeHelpLeave,
          ]}
          close={() => setWakeHelp(false)}
        />
      )}
      <KeepAwakeDialog
        labels={labels}
        open={askWake}
        confirm={() => {
          setKeepAwake(true);
          setAskWake(false);
        }}
        cancel={() => setAskWake(false)}
      />
    </div>
  );
}
