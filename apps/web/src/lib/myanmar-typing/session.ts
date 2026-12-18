// One practice run (docs/typing-lessons.md section 3.2). Every key goes into the typed keys, right or wrong, and
// Backspace removes the last one. The run can only finish when the typed keys equal the plan, so a finished run is
// always 100% correct in its final text. Speed is code points / 5 / minutes, from the first key to the last.
import { samePress, type KeyPress } from './planner';

export interface Session {
  /** The plan: the key presses that type the target. */
  plan: readonly KeyPress[];
  /** Length of the target in code points, the basis of the speed. */
  codePoints: number;
  typed: KeyPress[];
  /** Wrong keys pressed on the way, including ones later fixed. */
  wrong: number;
  startedAt: number | null;
  finishedAt: number | null;
}

export function startSession(
  plan: readonly KeyPress[],
  target: string,
): Session {
  return {
    plan,
    codePoints: Array.from(target).length,
    typed: [],
    wrong: 0,
    startedAt: null,
    finishedAt: null,
  };
}

/** True while every typed key matches the plan at its position. */
export function isOnTrack(session: Session): boolean {
  return session.typed.every((press, i) => samePress(press, session.plan[i]!));
}

export function isFinished(session: Session): boolean {
  return session.finishedAt !== null;
}

/** The next key to press, or null when a wrong key must be removed first or the run is done. */
export function nextKey(session: Session): KeyPress | null {
  if (isFinished(session) || !isOnTrack(session)) return null;
  return session.plan[session.typed.length] ?? null;
}

/** Adds a key press at time `now` (milliseconds). Keys after the end of the plan and after finishing are ignored. */
export function press(session: Session, key: KeyPress, now: number): Session {
  if (isFinished(session) || session.typed.length >= session.plan.length) {
    return session;
  }
  const at = session.typed.length;
  const right = samePress(key, session.plan[at]!);
  const typed = [...session.typed, key];
  const next: Session = {
    ...session,
    typed,
    wrong: session.wrong + (right ? 0 : 1),
    startedAt: session.startedAt ?? now,
  };
  if (typed.length === next.plan.length && isOnTrack(next)) {
    next.finishedAt = now;
  }
  return next;
}

export function backspace(session: Session): Session {
  if (isFinished(session) || session.typed.length === 0) return session;
  return { ...session, typed: session.typed.slice(0, -1) };
}

/** Words per minute for `codePoints` typed in `milliseconds`: (code points / 5) / minutes. 0 when no time passed. */
export function wordsPerMinute(
  codePoints: number,
  milliseconds: number,
): number {
  if (milliseconds <= 0 || codePoints <= 0) return 0;
  return codePoints / 5 / (milliseconds / 60000);
}

/** The speed of a finished run, or null while it is not finished. */
export function sessionWpm(session: Session): number | null {
  if (session.startedAt === null || session.finishedAt === null) return null;
  return wordsPerMinute(
    session.codePoints,
    session.finishedAt - session.startedAt,
  );
}
