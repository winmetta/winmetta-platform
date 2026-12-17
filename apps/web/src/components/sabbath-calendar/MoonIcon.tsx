import { moonPath, type MoonDay } from '../../lib/sabbath-calendar/moon';

/** The moon of one day: an outlined disc with the lit part filled, from a thin crescent to full and back. */
export function MoonIcon({ day }: { day: MoonDay }) {
  const lit = moonPath(day);
  return (
    <svg
      className="sabbath-moon"
      data-phase={day.moonPhase}
      viewBox="0 0 20 20"
      aria-hidden="true"
      focusable="false"
    >
      {lit && <path d={lit} fill="currentColor" />}
      <circle
        cx="10"
        cy="10"
        r="9"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    </svg>
  );
}
