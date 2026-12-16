// Full-screen presentation and Screen Wake Lock lifecycle for the Clock mini app.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Labels } from './ClockIsland';
import { ExitIcon, ExpandIcon } from '../icons';
import { useClockWakeLock } from './useClockWakeLock';

export type ClockFullScreenController = ReturnType<typeof useClockFullScreen>;

export function ClockFullScreenButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="mini-button mini-button--small clock-fullscreen-toggle"
      aria-label={label}
      onClick={onClick}
    >
      <ExpandIcon />
      <span>{label}</span>
    </button>
  );
}

export function useClockFullScreen() {
  const [active, setActive] = useState(false);
  const [warningOpen, setWarningOpen] = useState(false);
  const [showExit, setShowExit] = useState(false);
  const exitTimer = useRef<number | undefined>(undefined);
  useClockWakeLock(active);

  const revealExit = useCallback(() => {
    setShowExit(true);
    if (exitTimer.current) window.clearTimeout(exitTimer.current);
    exitTimer.current = window.setTimeout(() => setShowExit(false), 6000);
  }, []);

  const exit = useCallback(() => {
    setActive(false);
    setShowExit(false);
    if (exitTimer.current) window.clearTimeout(exitTimer.current);
    window.requestAnimationFrame(() =>
      document
        .querySelector<HTMLButtonElement>('.clock-fullscreen-toggle')
        ?.focus(),
    );
  }, []);

  useFullScreenInteractions(active, revealExit, exit);

  useEffect(
    () => () => {
      if (exitTimer.current) window.clearTimeout(exitTimer.current);
    },
    [],
  );

  return {
    active,
    showExit,
    warningOpen,
    request: () => setWarningOpen(true),
    confirm: () => {
      setWarningOpen(false);
      setActive(true);
    },
    cancel: () => setWarningOpen(false),
    exit,
  };
}

function useFullScreenInteractions(
  active: boolean,
  revealExit: () => void,
  exit: () => void,
) {
  useEffect(() => {
    if (!active) return;
    const revealOnPointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Element &&
        event.target.closest('.clock-fullscreen-exit')
      )
        return;
      revealExit();
    };
    const exitOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      exit();
    };
    document.addEventListener('pointerdown', revealOnPointerDown);
    document.addEventListener('keydown', exitOnEscape);
    return () => {
      document.removeEventListener('pointerdown', revealOnPointerDown);
      document.removeEventListener('keydown', exitOnEscape);
    };
  }, [active, exit, revealExit]);
}

export function ClockFullScreenControls({
  controller,
  labels,
}: {
  controller: ClockFullScreenController;
  labels: Labels;
}) {
  return (
    <>
      {controller.active && controller.showExit && (
        <button
          type="button"
          className="mini-button clock-fullscreen-exit"
          onClick={controller.exit}
        >
          <ExitIcon />
          <span>{labels.clockExitFullScreen}</span>
        </button>
      )}
      <FullScreenWarningDialog controller={controller} labels={labels} />
    </>
  );
}

function FullScreenWarningDialog({
  controller,
  labels,
}: {
  controller: ClockFullScreenController;
  labels: Labels;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (controller.warningOpen && dialog.current && !dialog.current.open)
      dialog.current.showModal();
    if (!controller.warningOpen && dialog.current?.open) dialog.current.close();
  }, [controller.warningOpen]);

  return (
    <dialog
      ref={dialog}
      className="clock-fullscreen-dialog"
      aria-labelledby="clock-fullscreen-warning-title"
      data-clock-fullscreen-warning
      onCancel={(event) => {
        event.preventDefault();
        controller.cancel();
      }}
    >
      <p id="clock-fullscreen-warning-title">{labels.clockFullScreenWarning}</p>
      <div className="clock-fullscreen-dialog-actions">
        <button
          type="button"
          className="mini-button mini-button--primary"
          onClick={controller.confirm}
        >
          <ExpandIcon />
          <span>{labels.clockEnterFullScreen}</span>
        </button>
        <button
          type="button"
          className="mini-button mini-button--quiet"
          onClick={controller.cancel}
        >
          {labels.clockCancel}
        </button>
      </div>
    </dialog>
  );
}
