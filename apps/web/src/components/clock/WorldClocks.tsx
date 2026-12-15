// The world clocks under the Clock (docs/world-clock.md §2): one compact card per added zone, and the
// Add clock panel. The zone id is stored and used to read the time but never shown. Names stay on the
// device and never reach analytics.
import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { track } from '../../lib/analytics';
import { dayPhase } from '../../lib/clock/daynight';
import {
  worldAdd,
  worldLimit,
  worldRemove,
  worldRename,
  worldSearch,
  type ClockEvent,
} from '../../lib/clock/events';
import { formatClock, type ClockOptions } from '../../lib/clock/format';
import type { Look } from '../../lib/clock/platform';
import type { ClockState, WorldClock } from '../../lib/clock/schema';
import {
  entryForZone,
  pickerLabel,
  searchEntries,
} from '../../lib/clock/world-list';
import type { WorldZone } from '../../lib/clock/world-zones-build';
import {
  cleanName,
  compareZones,
  describeDifference,
  isKnownZone,
  limitName,
  maxClocks,
  sortByOffset,
} from '../../lib/clock/world';
import { CheckIcon, InfoIcon, PencilIcon, PlusIcon, TrashIcon } from '../icons';
import { ClockFullScreenButton } from './ClockFullScreen';
import type { Labels } from './ClockIsland';

type Change = (patch: Partial<ClockState>, event?: ClockEvent) => void;

const send = (event: ClockEvent) => track(event.name, event.data);

/** Focus something that is rendered after the next update (a form just closed). */
const focusLater = (id: string) =>
  window.requestAnimationFrame(() => document.getElementById(id)?.focus());

/** Focus the Add clock button, or Edit when the limit has removed it. */
const focusToolbar = () =>
  window.requestAnimationFrame(() =>
    (
      document.getElementById('clock-add-toggle') ??
      document.getElementById('clock-edit-toggle')
    )?.focus(),
  );

const newId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

/** The optional location name a visitor gave the clock. */
export function rowTitle(clock: WorldClock): string | undefined {
  return clock.name;
}

/** A small icon-only button for a repeated row action; the accessible name says what and for which clock. */
function IconButton({
  id,
  label,
  onClick,
  danger,
  children,
}: {
  id?: string;
  label: string;
  onClick: () => void;
  danger?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      id={id}
      className={`clock-icon-button${danger ? ' clock-icon-button--danger' : ''}`}
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

/** A name field with Save and Cancel, used to rename a clock. */
function NameForm({
  id,
  initial,
  labels,
  onSave,
  onCancel,
}: {
  id: string;
  initial: string;
  labels: Labels;
  onSave: (name: string) => void;
  onCancel: () => void;
}) {
  const [value, setValue] = useState(initial);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.focus(), []);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSave(cleanName(value));
  };
  return (
    <form className="clock-name-form" onSubmit={submit}>
      <label className="sr-only" htmlFor={id}>
        {labels.clockNameLabel}
      </label>
      <input
        ref={ref}
        id={id}
        className="mini-field mini-field--small"
        autoComplete="off"
        value={value}
        onChange={(e) => setValue(limitName(e.target.value))}
        onKeyDown={(e) => e.key === 'Escape' && onCancel()}
      />
      <button
        type="submit"
        className="mini-button mini-button--small mini-button--primary"
      >
        {labels.clockSave}
      </button>
      <button
        type="button"
        className="mini-button mini-button--small mini-button--quiet"
        onClick={onCancel}
      >
        {labels.clockCancel}
      </button>
    </form>
  );
}

/** The label above the current-location clock, shown when there are other clocks. */
export function HomeLabel({
  name,
  labels,
  editMode,
  offset,
  onSave,
}: {
  name: string | undefined;
  labels: Labels;
  /** The pencil shows only while the visitor is editing the clocks. */
  editMode: boolean;
  /** `GMT -08:00`, at the end of the line. */
  offset?: string;
  onSave: (name: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const title = name ?? labels.clockHomeName;
  if (editing) {
    return (
      <NameForm
        id="clock-home-name"
        initial={name ?? title}
        labels={labels}
        onSave={(next) => {
          setEditing(false);
          onSave(next);
          focusLater('clock-home-rename');
        }}
        onCancel={() => {
          setEditing(false);
          focusLater('clock-home-rename');
        }}
      />
    );
  }
  return (
    <div className="clock-head">
      {title && (
        <p className="clock-label" data-testid="clock-home-label">
          {title}
        </p>
      )}
      {offset && (
        <p className="clock-offset" data-testid="clock-offset">
          {offset}
        </p>
      )}
      {editMode && (
        <IconButton
          id="clock-home-rename"
          label={`${labels.clockRename} ${title || labels.clockHomeName}`}
          onClick={() => setEditing(true)}
        >
          <PencilIcon />
        </IconButton>
      )}
    </div>
  );
}

function ClockRow({
  clock,
  now,
  options,
  look,
  homeZone,
  labels,
  editMode,
  onRename,
  onRemove,
}: {
  clock: WorldClock;
  now: number;
  options: ClockOptions;
  look: Look;
  homeZone: string | undefined;
  labels: Labels;
  editMode: boolean;
  onRename: (name: string) => void;
  onRemove: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const known = isKnownZone(clock.zone);
  const zoneName = entryForZone(clock.zone)?.name;
  const title = rowTitle(clock);
  const accessibleTitle = title || zoneName || labels.clockZoneGone;
  const parts = known ? formatClock(now, options, clock.zone) : undefined;
  const difference =
    known && homeZone ? compareZones(now, homeZone, clock.zone) : undefined;
  const phase = known ? dayPhase(now, undefined, clock.zone) : 'day';
  const minute = Math.floor(now / 60_000) * 60_000;
  const spoken =
    known &&
    formatClock(
      minute,
      { hours: options.hours, seconds: false, date: false, zone: 'offset' },
      clock.zone,
    );
  const renameId = `clock-rename-${clock.id}`;
  const done = () => {
    setEditing(false);
    focusLater(renameId);
  };
  return (
    <section
      className="clock clock-row"
      data-look={look}
      data-phase={phase}
      data-testid="clock-world-row"
      aria-label={accessibleTitle}
    >
      {editing ? (
        <NameForm
          id={`clock-name-${clock.id}`}
          initial={clock.name ?? ''}
          labels={labels}
          onSave={(name) => {
            onRename(name);
            done();
          }}
          onCancel={done}
        />
      ) : (
        <div className="clock-head">
          {title && (
            <p className="clock-label" data-testid="clock-world-label">
              {title}
            </p>
          )}
          {parts && (
            <p className="clock-offset" data-testid="clock-world-offset">
              {parts.offset}
            </p>
          )}
          {editMode && (
            <span className="clock-actions">
              <IconButton
                id={renameId}
                label={`${labels.clockRename} ${accessibleTitle}`}
                onClick={() => setEditing(true)}
              >
                <PencilIcon />
              </IconButton>
              <IconButton
                danger
                label={`${labels.clockRemove} ${title}`}
                onClick={onRemove}
              >
                <TrashIcon />
              </IconButton>
            </span>
          )}
        </div>
      )}
      {parts ? (
        <>
          {parts.date && <p className="clock-date">{parts.date}</p>}
          <p className="clock-time" aria-hidden="true">
            <span>{parts.time}</span>
            {parts.meridiem && (
              <span className="clock-meridiem">{parts.meridiem}</span>
            )}
          </p>
          {parts.zone && <p className="clock-zone">{parts.zone}</p>}
          {difference && (
            <p className="clock-difference">{describeDifference(difference)}</p>
          )}
          <p className="sr-only" role="status" aria-live="polite">
            {spoken && `${title} ${spoken.time} ${spoken.meridiem}`.trim()}
          </p>
        </>
      ) : (
        <p className="clock-zone">{labels.clockZoneGone}</p>
      )}
    </section>
  );
}

/** Search box, matching entries, an optional name and Add. */
function AddPanel({
  count,
  labels,
  onAdd,
  onClose,
}: {
  count: number;
  labels: Labels;
  onAdd: (entry: WorldZone, name: string, how: 'search' | 'list') => void;
  onClose: () => void;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<WorldZone>();
  const [how, setHow] = useState<'search' | 'list'>('list');
  const [name, setName] = useState('');
  const [showSearchHelp, setShowSearchHelp] = useState(false);
  const offsetTime = Date.now();
  const matches = searchEntries(query, offsetTime);

  // Keyboard and screen-reader users land in the search box when the panel opens.
  useEffect(() => {
    const reduce = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    formRef.current?.scrollIntoView({
      block: 'start',
      behavior: reduce ? 'auto' : 'smooth',
    });
    document.getElementById('clock-add-search')?.focus({ preventScroll: true });
  }, []);

  const pick = (entry: WorldZone) => {
    setPicked(entry);
    setName(entry.name);
    setHow(query.trim() ? 'search' : 'list');
    window.requestAnimationFrame(() =>
      document.getElementById('clock-add-name')?.focus(),
    );
  };
  // Only whether a search found anything is counted, once the visitor leaves the box: never the text.
  const reportSearch = () => {
    if (query.trim()) send(worldSearch(matches.length ? 'some' : 'none'));
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (picked) onAdd(picked, cleanName(name), how);
  };
  return (
    <form ref={formRef} className="clock-panel clock-add" onSubmit={submit}>
      <div className="mini-stack">
        <div className="clock-field">
          <div className="clock-search-label">
            <label className="mini-label" htmlFor="clock-add-search">
              {labels.clockSearch}
            </label>
            <button
              type="button"
              className="clock-search-help-toggle"
              aria-label={labels.clockSearchHelpLabel}
              aria-expanded={showSearchHelp}
              aria-controls="clock-search-help"
              onClick={() => setShowSearchHelp((open) => !open)}
            >
              <InfoIcon />
            </button>
          </div>
          <p
            className="mini-help clock-search-help"
            id="clock-search-help"
            hidden={!showSearchHelp}
          >
            {labels.clockSearchHelp}
          </p>
          <input
            id="clock-add-search"
            className="mini-field"
            type="search"
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onBlur={reportSearch}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && matches[0]) {
                e.preventDefault();
                pick(matches[0]);
              } else if (e.key === 'Enter') e.preventDefault();
              if (e.key === 'Escape') onClose();
            }}
          />
        </div>
        {matches.length === 0 ? (
          <p className="mini-help" role="status">
            {labels.clockSearchNone}
          </p>
        ) : (
          <ul className="clock-options" aria-label={labels.clockPick}>
            {matches.map((entry) => (
              <li key={entry.zone}>
                <button
                  type="button"
                  className="clock-option"
                  aria-pressed={picked?.zone === entry.zone}
                  onClick={() => pick(entry)}
                >
                  {pickerLabel(entry, offsetTime)}
                </button>
              </li>
            ))}
          </ul>
        )}
        {picked && (
          <div className="clock-field">
            <label className="mini-label" htmlFor="clock-add-name">
              {labels.clockNameLabel}
            </label>
            <input
              id="clock-add-name"
              className="mini-field"
              autoComplete="off"
              value={name}
              onChange={(e) => setName(limitName(e.target.value))}
            />
            <p className="mini-help">{labels.clockNameHelp}</p>
          </div>
        )}
        <p className="mini-help">{labels.clockCreditGeoNames}</p>
        <div className="clock-location-actions">
          <button
            type="submit"
            className="mini-button mini-button--small mini-button--primary"
            disabled={!picked || count >= maxClocks}
          >
            <PlusIcon />
            {labels.clockAdd}
          </button>
          <button
            type="button"
            className="mini-button mini-button--small mini-button--quiet"
            onClick={onClose}
          >
            {labels.clockCancel}
          </button>
        </div>
      </div>
    </form>
  );
}

/** Asks before a clock is removed: a native modal dialog, Esc and Cancel keep the clock. */
function ConfirmRemove({
  title,
  labels,
  onConfirm,
  onCancel,
}: {
  title: string | undefined;
  labels: Labels;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const open = title !== undefined;
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);
  return (
    <dialog
      ref={dialog}
      className="clock-dialog"
      aria-labelledby="clock-remove-title"
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
    >
      <p id="clock-remove-title" className="clock-dialog-title">
        {labels.clockRemoveQuestion}
      </p>
      <p className="clock-dialog-name">{title}</p>
      <p className="mini-help">{labels.clockRemoveHelp}</p>
      <div className="clock-location-actions">
        <button
          type="button"
          className="mini-button mini-button--small mini-button--danger"
          onClick={onConfirm}
        >
          <TrashIcon />
          {labels.clockRemove}
        </button>
        <button
          type="button"
          className="mini-button mini-button--small"
          onClick={onCancel}
        >
          {labels.clockCancel}
        </button>
      </div>
    </dialog>
  );
}

export default function WorldClocks({
  state,
  now,
  options,
  look,
  homeZone,
  labels,
  change,
  homeCard,
  onRequestFullScreen,
}: {
  state: ClockState;
  now: number | undefined;
  options: ClockOptions;
  look: Look;
  homeZone: string | undefined;
  labels: Labels;
  change: Change;
  /** The current-location clock, shown among the others in time order. */
  homeCard: (editMode: boolean) => ReactNode;
  onRequestFullScreen: () => void;
}) {
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(false);
  const [removing, setRemoving] = useState<WorldClock>();
  // Edit mode needs something to edit: it ends by itself when the last added clock goes.
  const editMode = editing && state.clocks.length > 0;
  // The current-location clock counts towards the limit.
  const count = state.clocks.length + 1;
  const full = count >= maxClocks;
  // Earliest date and time first, the current-location clock included; before mount, only it.
  const ordered: { zone: string | undefined; clock?: WorldClock }[] =
    now === undefined
      ? [{ zone: homeZone }]
      : sortByOffset(now, [
          { zone: homeZone },
          ...state.clocks.map((clock) => ({ zone: clock.zone, clock })),
        ]);

  function add(entry: WorldZone, name: string, how: 'search' | 'list') {
    const clock: WorldClock = {
      id: newId(),
      zone: entry.zone,
      ...(name ? { name } : {}),
    };
    change({ clocks: [...state.clocks, clock] }, worldAdd(count + 1, how));
    if (count + 1 >= maxClocks) send(worldLimit());
    setAdding(false);
    focusToolbar();
  }
  const rename = (id: string, name: string) => {
    change(
      {
        clocks: state.clocks.map((c) =>
          c.id === id ? { ...c, name: name || undefined } : c,
        ),
      },
      worldRename('world'),
    );
  };
  const remove = (id: string) => {
    change({ clocks: state.clocks.filter((c) => c.id !== id) }, worldRemove());
    setRemoving(undefined);
    // Edit mode ends with the last added clock, so a clock added later does not start in it.
    if (state.clocks.length === 1) setEditing(false);
    focusToolbar();
  };

  return (
    <div className="clock-world">
      {ordered.map((item) =>
        item.clock ? (
          <ClockRow
            key={item.clock.id}
            clock={item.clock}
            now={now!}
            options={options}
            look={look}
            homeZone={homeZone}
            labels={labels}
            editMode={editMode}
            onRename={(name) => rename(item.clock!.id, name)}
            onRemove={() => setRemoving(item.clock)}
          />
        ) : (
          <Fragment key="home">{homeCard(editMode)}</Fragment>
        ),
      )}
      {adding && !full && (
        <AddPanel
          count={count}
          labels={labels}
          onAdd={add}
          onClose={() => {
            setAdding(false);
            focusToolbar();
          }}
        />
      )}
      {full && (
        <p className="mini-help" data-testid="clock-limit">
          {labels.clockLimitReached}
        </p>
      )}
      {!adding && (
        <div className="clock-world-actions">
          {!editMode && (
            <ClockFullScreenButton
              label={labels.clockFullScreen}
              onClick={onRequestFullScreen}
            />
          )}
          {!full && (
            <button
              type="button"
              id="clock-add-toggle"
              className="mini-button mini-button--small"
              onClick={() => setAdding(true)}
            >
              <PlusIcon />
              {labels.clockAddClock}
            </button>
          )}
          {state.clocks.length > 0 && (
            <button
              type="button"
              id="clock-edit-toggle"
              className="mini-button mini-button--small"
              aria-pressed={editMode}
              onClick={() => setEditing(!editMode)}
            >
              {editMode ? <CheckIcon /> : <PencilIcon />}
              {editMode ? labels.clockDone : labels.clockEdit}
            </button>
          )}
        </div>
      )}
      <ConfirmRemove
        title={
          removing &&
          (rowTitle(removing) ||
            entryForZone(removing.zone)?.name ||
            labels.clockZoneGone)
        }
        labels={labels}
        onConfirm={() => removing && remove(removing.id)}
        onCancel={() => {
          setRemoving(undefined);
          focusToolbar();
        }}
      />
    </div>
  );
}
