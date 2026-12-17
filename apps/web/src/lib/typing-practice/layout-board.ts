// The on-screen keyboard of the Layouts view (docs/typing-practice.md section 10): the shape of a US
// ANSI keyboard, with what each key is called on the keycap. What a key types comes from `os-layouts.ts`.
// Widths are in quarter keys, so every row adds up to 60 (a full row is 15 keys), and a key is 4 wide.
import type { KeyCode, Platform } from './os-layouts';

export interface BoardKey {
  /** `KeyboardEvent.code` of the physical key. */
  code: string;
  /** Whether the layout types something on it (otherwise it is a modifier or an editing key). */
  typing: boolean;
  /** What the keycap says: the US letter or sign, or a word such as `tab`. */
  cap: string;
  /** Width in quarter keys. */
  width: number;
}

export const BOARD_WIDTH = 60;

/** The US keycap for each key the layouts type on. */
const LEGEND: Readonly<Record<KeyCode, string>> = {
  Backquote: '`',
  Digit1: '1',
  Digit2: '2',
  Digit3: '3',
  Digit4: '4',
  Digit5: '5',
  Digit6: '6',
  Digit7: '7',
  Digit8: '8',
  Digit9: '9',
  Digit0: '0',
  Minus: '-',
  Equal: '=',
  KeyQ: 'Q',
  KeyW: 'W',
  KeyE: 'E',
  KeyR: 'R',
  KeyT: 'T',
  KeyY: 'Y',
  KeyU: 'U',
  KeyI: 'I',
  KeyO: 'O',
  KeyP: 'P',
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  KeyA: 'A',
  KeyS: 'S',
  KeyD: 'D',
  KeyF: 'F',
  KeyG: 'G',
  KeyH: 'H',
  KeyJ: 'J',
  KeyK: 'K',
  KeyL: 'L',
  Semicolon: ';',
  Quote: "'",
  KeyZ: 'Z',
  KeyX: 'X',
  KeyC: 'C',
  KeyV: 'V',
  KeyB: 'B',
  KeyN: 'N',
  KeyM: 'M',
  Comma: ',',
  Period: '.',
  Slash: '/',
};

const typing = (code: KeyCode): BoardKey => ({
  code,
  typing: true,
  cap: LEGEND[code],
  width: 4,
});

const other = (code: string, cap: string, width: number): BoardKey => ({
  code,
  typing: false,
  cap,
  width,
});

const typingRow = (codes: readonly KeyCode[]): BoardKey[] => codes.map(typing);

/** The bottom row: Windows has a Windows key and a menu key, macOS has control, option and command. */
function bottomRow(platform: Platform): BoardKey[] {
  const space = (width: number) => other('Space', '', width);
  if (platform === 'mac') {
    return [
      other('ControlLeft', 'control', 5),
      other('AltLeft', 'option', 5),
      other('MetaLeft', 'command', 6),
      space(28),
      other('MetaRight', 'command', 6),
      other('AltRight', 'option', 5),
      other('ControlRight', 'control', 5),
    ];
  }
  return [
    other('ControlLeft', 'Ctrl', 5),
    other('MetaLeft', 'Win', 5),
    other('AltLeft', 'Alt', 5),
    space(25),
    other('AltRight', 'Alt', 5),
    other('MetaRight', 'Win', 5),
    other('ContextMenu', 'Menu', 5),
    other('ControlRight', 'Ctrl', 5),
  ];
}

/** Five rows of a US ANSI keyboard (without the function row). */
export function boardRows(platform: Platform): BoardKey[][] {
  return [
    [
      ...typingRow([
        'Backquote',
        'Digit1',
        'Digit2',
        'Digit3',
        'Digit4',
        'Digit5',
        'Digit6',
        'Digit7',
        'Digit8',
        'Digit9',
        'Digit0',
        'Minus',
        'Equal',
      ]),
      other('Backspace', 'delete', 8),
    ],
    [
      other('Tab', 'tab', 6),
      ...typingRow([
        'KeyQ',
        'KeyW',
        'KeyE',
        'KeyR',
        'KeyT',
        'KeyY',
        'KeyU',
        'KeyI',
        'KeyO',
        'KeyP',
        'BracketLeft',
        'BracketRight',
      ]),
      { ...typing('Backslash'), width: 6 },
    ],
    [
      other('CapsLock', 'caps lock', 7),
      ...typingRow([
        'KeyA',
        'KeyS',
        'KeyD',
        'KeyF',
        'KeyG',
        'KeyH',
        'KeyJ',
        'KeyK',
        'KeyL',
        'Semicolon',
        'Quote',
      ]),
      other('Enter', 'enter', 9),
    ],
    [
      other('ShiftLeft', 'shift', 9),
      ...typingRow([
        'KeyZ',
        'KeyX',
        'KeyC',
        'KeyV',
        'KeyB',
        'KeyN',
        'KeyM',
        'Comma',
        'Period',
        'Slash',
      ]),
      other('ShiftRight', 'shift', 11),
    ],
    bottomRow(platform),
  ];
}

/** A sign or mark on its own is drawn on a dotted circle so it can be seen. */
const MARK_START = /^[ါ-ှ]/u;

/** What a key shows: the characters it types, with a dotted circle when it starts with a mark. */
export function capGlyph(output: string): string {
  return MARK_START.test(output) ? `◌${output}` : output;
}

/** `U+1031 U+102C`, for a screen reader or a tooltip. */
export function codepoints(text: string): string {
  return [...text]
    .map(
      (c) =>
        'U+' +
        (c.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, '0'),
    )
    .join(' ');
}
