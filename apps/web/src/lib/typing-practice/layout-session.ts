// What the Layouts view has typed (docs/typing-practice.md section 10). Each key press adds what that key types
// on the chosen layout, in the order the keys were pressed, and Backspace takes away the last key's characters.
// It does not reorder anything: whether a real layout reorders the vowel sign ေ is unverified.
import { outputFor, type LayoutId, type Modifiers } from './os-layouts';

/** One entry per key pressed, so Backspace removes what the last key typed (one key can type several characters). */
export type Typed = readonly string[];

export const MAX_TYPED = 200;

/** The text typed so far. */
export const textOf = (typed: Typed): string => typed.join('');

/** Press a physical key. A key that types nothing in this state, or one the layout does not know, changes nothing. */
export function pressKey(
  layout: LayoutId,
  typed: Typed,
  code: string,
  mods: Modifiers = {},
): Typed {
  const output = code === 'Space' ? ' ' : outputFor(layout, code, mods);
  if (!output) return typed;
  const next = [...typed, output];
  return next.length > MAX_TYPED ? next.slice(next.length - MAX_TYPED) : next;
}

export function backspace(typed: Typed): Typed {
  return typed.slice(0, -1);
}
