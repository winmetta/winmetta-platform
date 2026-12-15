// The Clock (docs/clock.md): the time, the zone line, sunrise and sunset, and the Settings panel. English
// labels in both locales on purpose; warnings, alerts and notices can differ. Nothing leaves the browser.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { MessageKey } from '../../i18n/messages';
import { track } from '../../lib/analytics';
import { ChevronDownIcon, CloseIcon, GearIcon, InfoIcon } from '../icons';
import {
  locationError,
  locationSet,
  lookChange,
  settingChange,
  settingsReset,
  worldRename,
  type ClockEvent,
  type LocationError,
  type SettingName,
  type SettingValue,
} from '../../lib/clock/events';
import { dayPhase } from '../../lib/clock/daynight';
import { formatClock, type ClockOptions } from '../../lib/clock/format';
import {
  detectLook,
  type Look,
  type NavigatorInfo,
} from '../../lib/clock/platform';
import {
  defaultState,
  type ClockState,
  type LookChoice,
} from '../../lib/clock/schema';
import {
  roundCoordinate,
  validLatitude,
  validLongitude,
} from '../../lib/clock/sun';
import SunPanel from './SunPanel';
import WorldClocks, { HomeLabel } from './WorldClocks';
import { ClockFullScreenControls, useClockFullScreen } from './ClockFullScreen';
import { useSun } from './useSun';
import { loadState, saveState } from './storage';

/** Every `clock*` message, passed in by the page (English in both locales, except alerts). */
export type Labels = Record<Extract<MessageKey, `clock${string}`>, string>;
type Message = { kind: 'status' | 'error'; text: string };

/** The current time, repainted on each second and caught up when a sleeping tab wakes. */
function useNow(): number | undefined {
  // Empty until mounted: the server's time and zone are not the visitor's.
  const [now, setNow] = useState<number>();
  useEffect(() => {
    let timeout: number;
    const tick = () => {
      const at = Date.now();
      setNow(at);
      timeout = window.setTimeout(tick, 1000 - (at % 1000) + 20);
    };
    tick();
    const wake = () => {
      if (document.visibilityState !== 'visible') return;
      window.clearTimeout(timeout);
      tick();
    };
    document.addEventListener('visibilitychange', wake);
    return () => {
      window.clearTimeout(timeout);
      document.removeEventListener('visibilitychange', wake);
    };
  }, []);
  return now;
}

const optionsOf = (state: ClockState): ClockOptions => ({
  hours: state.hours,
  seconds: state.seconds,
  date: state.date,
  zone: state.zone,
});

export default function ClockIsland({ labels }: { labels: Labels }) {
  const [state, setState] = useState<ClockState>(defaultState);
  const [detected, setDetected] = useState<Look>('flat');
  const [zoneId, setZoneId] = useState<string>();
  const [message, setMessage] = useState<Message>();
  const [showResetNotice, setShowResetNotice] = useState(false);
  const resetNoticeTimer = useRef<number | undefined>(undefined);
  const settingsRef = useRef<HTMLDivElement>(null);
  const [locating, setLocating] = useState(false);
  const [open, setOpen] = useState(false);
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const fullScreen = useClockFullScreen();
  const now = useNow();
  const { place, sun } = useSun(now, state.location, zoneId);
  // The latest state, for callbacks that run later (the location prompt can stay open for a while).
  const latest = useRef(state);
  latest.current = state;

  useEffect(() => () => window.clearTimeout(resetNoticeTimer.current), []);

  useEffect(() => {
    if (!open) return;
    const reduce = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    settingsRef.current?.scrollIntoView({
      block: 'end',
      behavior: reduce ? 'auto' : 'smooth',
    });
  }, [open]);

  useEffect(() => {
    const result = loadState();
    setState(result.state);
    if (result.state.location) {
      setLatitude(String(result.state.location.latitude));
      setLongitude(String(result.state.location.longitude));
    }
    if (result.problem === 'broken')
      setMessage({ kind: 'error', text: labels.clockSaveBroken });
    if (result.problem === 'blocked')
      setMessage({ kind: 'error', text: labels.clockNoStorage });
    setDetected(detectLook(navigator as unknown as NavigatorInfo));
    setZoneId(Intl.DateTimeFormat().resolvedOptions().timeZone);
  }, [labels]);

  const send = (event: ClockEvent) => track(event.name, event.data);

  function change(patch: Partial<ClockState>, event?: ClockEvent) {
    const next = { ...latest.current, ...patch };
    latest.current = next;
    setState(next);
    if (!saveState(next))
      setMessage({ kind: 'error', text: labels.clockNoStorage });
    if (event) send(event);
  }

  const choose = (name: SettingName, value: SettingValue) =>
    settingChange(name, value);
  const toggle = (name: 'seconds' | 'date' | 'sun') => {
    const on = !state[name];
    change({ [name]: on }, choose(name, on ? 'on' : 'off'));
  };

  function fail(reason: LocationError, text: string) {
    setMessage({ kind: 'error', text });
    send(locationError(reason));
  }

  function useDeviceLocation() {
    if (!navigator.geolocation) {
      fail('unavailable', labels.clockLocationUnavailable);
      return;
    }
    setMessage(undefined);
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        const place = {
          latitude: roundCoordinate(position.coords.latitude),
          longitude: roundCoordinate(position.coords.longitude),
        };
        setLatitude(String(place.latitude));
        setLongitude(String(place.longitude));
        change(
          { location: { how: 'device', ...place } },
          locationSet('device'),
        );
        setMessage({ kind: 'status', text: labels.clockLocationSaved });
      },
      (error) => {
        setLocating(false);
        if (error.code === 1) fail('denied', labels.clockLocationDenied);
        else fail('unavailable', labels.clockLocationUnavailable);
      },
      { maximumAge: 3_600_000, timeout: 15_000 },
    );
  }

  function saveTypedLocation() {
    const lat = Number(latitude.trim().replace(',', '.'));
    const lon = Number(longitude.trim().replace(',', '.'));
    if (
      !latitude.trim() ||
      !longitude.trim() ||
      !validLatitude(lat) ||
      !validLongitude(lon)
    ) {
      fail('invalid', labels.clockLocationInvalid);
      return;
    }
    const place = {
      latitude: roundCoordinate(lat),
      longitude: roundCoordinate(lon),
    };
    setLatitude(String(place.latitude));
    setLongitude(String(place.longitude));
    change({ location: { how: 'manual', ...place } }, locationSet('manual'));
    setMessage({ kind: 'status', text: labels.clockLocationSaved });
  }

  function useApproximate() {
    setLatitude('');
    setLongitude('');
    change({ location: undefined }, locationSet('approximate'));
    setMessage({ kind: 'status', text: labels.clockLocationApproximateSet });
  }

  function closeSettings() {
    setOpen(false);
    document.getElementById('clock-settings-toggle')?.focus();
  }

  function reset() {
    // Resets the display settings and the location; the clocks and names the visitor added stay.
    const next = {
      ...defaultState(),
      clocks: latest.current.clocks,
      homeName: latest.current.homeName,
    };
    latest.current = next;
    setState(next);
    setLatitude('');
    setLongitude('');
    if (!saveState(next)) {
      setMessage({ kind: 'error', text: labels.clockNoStorage });
      setShowResetNotice(false);
    } else {
      setMessage(undefined);
      setShowResetNotice(true);
      window.clearTimeout(resetNoticeTimer.current);
      resetNoticeTimer.current = window.setTimeout(
        () => setShowResetNotice(false),
        3000,
      );
    }
    send(settingsReset());
  }

  const look: Look = state.look === 'auto' ? detected : state.look;
  const options = optionsOf(state);
  const parts = now === undefined ? undefined : formatClock(now, options);
  // Dark means night and light means day, by the real sun where the visitor is (docs/clock.md §3).
  // Until the clock has mounted the card is plain, so a light card does not flash at night.
  const phase = now === undefined ? 'pending' : dayPhase(now, place, zoneId);

  // Announced politely once a minute: never every second.
  const minute = now === undefined ? undefined : Math.floor(now / 60_000);
  const announcement = useMemo(() => {
    if (minute === undefined) return '';
    const p = formatClock(minute * 60_000, {
      hours: state.hours,
      seconds: false,
      date: false,
      zone: 'offset',
    });
    return `${p.time}${p.meridiem ? ` ${p.meridiem}` : ''}`;
  }, [minute, state.hours]);

  const lookNames: Record<Look, string> = {
    soft: labels.clockLookSoft,
    tonal: labels.clockLookTonal,
    flat: labels.clockLookFlat,
  };
  const lookName = (value: Look) => lookNames[value];
  const homeCard = (editMode: boolean) => (
    <section
      className="clock"
      data-look={look}
      data-phase={phase}
      data-testid="clock"
      aria-label={labels.clockCurrentTime}
    >
      {state.clocks.length > 0 ? (
        <HomeLabel
          name={state.homeName}
          labels={labels}
          editMode={editMode}
          offset={parts?.offset}
          onSave={(name) => change({ homeName: name }, worldRename('home'))}
        />
      ) : (
        parts && (
          <div className="clock-head">
            <p className="clock-offset" data-testid="clock-offset">
              {parts.offset}
            </p>
          </div>
        )
      )}
      {parts && (
        <>
          {parts.date && <p className="clock-date">{parts.date}</p>}
          <p className="clock-time" data-testid="clock-time">
            <span>{parts.time}</span>
            {parts.meridiem && (
              <span className="clock-meridiem">{parts.meridiem}</span>
            )}
          </p>
          {parts.zone && (
            <p className="clock-zone" data-testid="clock-zone">
              {parts.zone}
            </p>
          )}
          <p className="clock-difference" data-testid="clock-difference">
            {labels.clockCurrentTime}
          </p>
        </>
      )}
      {state.sun && now !== undefined && (
        <SunPanel
          hours={state.hours}
          location={state.location}
          place={place}
          sun={sun}
          labels={labels}
        />
      )}
    </section>
  );
  return (
    <div
      className={`clock-app${fullScreen.active ? ' clock-app--fullscreen' : ''}`}
    >
      <WorldClocks
        state={state}
        now={now}
        options={options}
        look={look}
        homeZone={zoneId}
        labels={labels}
        change={change}
        homeCard={homeCard}
        onRequestFullScreen={fullScreen.request}
      />
      <ClockFullScreenControls controller={fullScreen} labels={labels} />

      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>
      {message && (
        <p
          className={message.kind === 'error' ? 'mini-error' : 'mini-notice'}
          role={message.kind === 'error' ? 'alert' : 'status'}
          data-testid="clock-message"
          data-clock-message
        >
          {message.text}
        </p>
      )}

      {/* Always last: the Settings button sits below everything else, above the footer (design-guide.md §9). */}
      <div className="clock-settings" ref={settingsRef}>
        {open && (
          <div id="clock-panel" className="clock-panel">
            <button
              type="button"
              className="clock-panel-close"
              aria-label={labels.clockCloseSettings}
              onClick={closeSettings}
            >
              <CloseIcon />
            </button>
            <div className="mini-stack">
              <div className="clock-field">
                <label className="mini-label" htmlFor="clock-look">
                  {labels.clockLook}
                </label>
                <select
                  id="clock-look"
                  className="mini-field mini-field--small"
                  value={state.look}
                  onChange={(e) => {
                    const value = e.target.value as LookChoice;
                    change({ look: value }, lookChange(value));
                  }}
                >
                  <option value="auto">
                    {labels.clockLookAuto} ({lookName(detected)})
                  </option>
                  {(['soft', 'tonal', 'flat'] as const).map((value) => (
                    <option key={value} value={value}>
                      {lookName(value)}
                    </option>
                  ))}
                </select>
                <p className="mini-help">{labels.clockLookHelp}</p>
              </div>

              <div className="clock-field">
                <label className="mini-label" htmlFor="clock-hours">
                  {labels.clockHours}
                </label>
                <select
                  id="clock-hours"
                  className="mini-field mini-field--small"
                  value={state.hours}
                  onChange={(e) => {
                    const hours = e.target.value === '24' ? 24 : 12;
                    change(
                      { hours },
                      choose('hours', hours === 24 ? '24' : '12'),
                    );
                  }}
                >
                  <option value="12">{labels.clockHours12}</option>
                  <option value="24">{labels.clockHours24}</option>
                </select>
              </div>

              <Switch
                label={labels.clockSeconds}
                on={state.seconds}
                labels={labels}
                onClick={() => toggle('seconds')}
              />
              <Switch
                label={labels.clockDate}
                on={state.date}
                labels={labels}
                onClick={() => toggle('date')}
              />

              <div className="clock-field">
                <label className="mini-label" htmlFor="clock-zone">
                  {labels.clockZone}
                </label>
                <select
                  id="clock-zone"
                  className="mini-field mini-field--small"
                  value={state.zone}
                  onChange={(e) => {
                    const zone = e.target.value as ClockState['zone'];
                    change({ zone }, choose('zone', zone));
                  }}
                >
                  <option value="long">{labels.clockZoneLong}</option>
                  <option value="short">{labels.clockZoneShort}</option>
                  <option value="offset">{labels.clockZoneOffset}</option>
                </select>
                <p className="mini-help">{labels.clockZoneHelp}</p>
              </div>

              <Switch
                label={labels.clockSun}
                on={state.sun}
                labels={labels}
                onClick={() => toggle('sun')}
              />

              <fieldset className="clock-location">
                <legend className="mini-label">{labels.clockLocation}</legend>
                <p className="mini-help">{labels.clockLocationHelp}</p>
                <div className="clock-location-fields">
                  <div>
                    <label className="mini-label" htmlFor="clock-latitude">
                      {labels.clockLatitude}
                    </label>
                    <input
                      id="clock-latitude"
                      className="mini-field mini-field--small"
                      inputMode="decimal"
                      autoComplete="off"
                      value={latitude}
                      onChange={(e) => setLatitude(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="mini-label" htmlFor="clock-longitude">
                      {labels.clockLongitude}
                    </label>
                    <input
                      id="clock-longitude"
                      className="mini-field mini-field--small"
                      inputMode="decimal"
                      autoComplete="off"
                      value={longitude}
                      onChange={(e) => setLongitude(e.target.value)}
                    />
                  </div>
                </div>
                <div className="clock-location-actions">
                  <button
                    type="button"
                    className="mini-button mini-button--small"
                    onClick={saveTypedLocation}
                  >
                    {labels.clockSaveLocation}
                  </button>
                  <button
                    type="button"
                    className="mini-button mini-button--small"
                    disabled={locating}
                    onClick={useDeviceLocation}
                  >
                    {labels.clockUseMyLocation}
                  </button>
                  <button
                    type="button"
                    className="mini-button mini-button--small"
                    disabled={!state.location}
                    onClick={useApproximate}
                  >
                    {labels.clockUseApproximate}
                  </button>
                </div>
              </fieldset>

              <div className="clock-reset-row">
                <button
                  type="button"
                  className="mini-button mini-button--small mini-button--danger"
                  onClick={reset}
                >
                  {labels.clockReset}
                </button>
                {showResetNotice && (
                  <span
                    className="clock-reset-notice"
                    role="status"
                    aria-live="polite"
                    data-testid="clock-reset-message"
                  >
                    <InfoIcon />
                    {labels.clockSettingsReset}
                  </span>
                )}
              </div>
            </div>
          </div>
        )}
        <button
          type="button"
          id="clock-settings-toggle"
          className="mini-button mini-button--small clock-settings-toggle"
          aria-expanded={open}
          aria-controls={open ? 'clock-panel' : undefined}
          onClick={() => setOpen((value) => !value)}
        >
          <GearIcon />
          <span>{labels.clockSettings}</span>
          <ChevronDownIcon />
        </button>
      </div>
    </div>
  );
}

/** The app's On/Off switch: the track, then the words On or Off, with the label before it. */
function Switch({
  label,
  on,
  labels,
  onClick,
}: {
  label: string;
  on: boolean;
  labels: Labels;
  onClick: () => void;
}) {
  return (
    <div className="clock-switch-row">
      <button
        type="button"
        role="switch"
        aria-label={label}
        aria-checked={on}
        className="mini-button mini-button--small clock-switch"
        onClick={onClick}
      >
        <span className="clock-switch-track" aria-hidden="true" />
        {on ? labels.clockOn : labels.clockOff}
      </button>
      <span className="mini-label">{label}</span>
    </div>
  );
}
