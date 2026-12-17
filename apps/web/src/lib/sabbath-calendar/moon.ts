// The moon symbol of a day (docs/sabbath-calendar.md §2): how much of the disc is lit, and the outline of the lit
// part, so the symbol grows from a thin crescent to the full moon and shrinks back to nothing as the days pass.
// Pure functions; the island draws the result as an SVG.
export type MoonDay = {
  moonPhase: 'waxing' | 'full' | 'waning' | 'new';
  fortnightDay: number;
};

/** A fortnight counted as 15 steps: waxing day 8 is about half lit, waning day 14 a thin sliver. */
const STEPS = 15;

/** The lit fraction of the disc, 0 (new moon) to 1 (full moon). */
export const moonLit = ({ moonPhase, fortnightDay }: MoonDay): number => {
  if (moonPhase === 'full') return 1;
  if (moonPhase === 'new') return 0;
  const day = Math.min(Math.max(fortnightDay, 1), STEPS - 1);
  return moonPhase === 'waxing' ? day / STEPS : 1 - day / STEPS;
};

/**
 * The lit part as an SVG path in a 20 x 20 box (disc of radius 9). The right side is lit while waxing and
 * the left side while waning. An empty string means nothing is lit (new moon); a full moon is the whole disc.
 */
export const moonPath = (day: MoonDay): string => {
  const lit = moonLit(day);
  if (lit <= 0) return '';
  if (lit >= 1) return 'M10 1A9 9 0 1 1 10 19A9 9 0 1 1 10 1Z';
  const radius = 9;
  const rx = Math.abs(1 - 2 * lit) * radius;
  const crescent = lit < 0.5;
  // Edge of the lit side from top to bottom, then back along the terminator.
  const outer = day.moonPhase === 'waxing' ? 1 : 0;
  const inner = crescent ? 1 - outer : outer;
  return `M10 1A9 9 0 0 ${outer} 10 19A${rx.toFixed(2)} 9 0 0 ${inner} 10 1Z`;
};
