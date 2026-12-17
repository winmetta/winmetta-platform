// The Myanmar keyboard layouts that Windows and macOS ship, as data (docs/typing-practice.md section 10). A layout says which
// character each physical key types, so a practice view can show the keyboard and recognise a key press by
// `KeyboardEvent.code` (the physical key) without the learner having the layout installed. Nothing here knows
// about lessons, MLR or the screen: it is the layer a later phone layout can sit beside.
//
// Provenance (checked 2026-12-16, US ANSI keys only):
//  - macOS: read from this Mac's system with UCKeyTranslate for the input sources `com.apple.keylayout.Myanmar` and
//    `com.apple.keylayout.Myanmar-QWERTY`, for the Base, Shift, Option and Option+Shift states.
//  - Windows: the table for KBDMYAN.DLL on kbdlayout.info (https://kbdlayout.info/KBDMYAN/shiftstates), Base and
//    Shift states. Its Ctrl+Alt (AltGr) states type Latin letters, so they are left out. The page shows no dead
//    keys and no ligature keys.
//  - macOS "Myanmar" and both Windows layouts have the same Base and Shift characters on all 47 keys. Windows
//    "Myanmar (Visual order)" and "Myanmar (Phonetic order)" share one key table, so the key table cannot tell them
//    apart. How each orders the vowel sign ေ is NOT verified (sources disagree), which is why `typingOrder` says so.
//
// Each value is `[base, shift, option, optionShift]`; a trailing missing entry, or an empty string, means the key types
// nothing in that state. A value can be several characters (macOS types ေ+ာ with one key in the QWERTY layout).

export type LayoutId =
  'windows-visual' | 'windows-phonetic' | 'mac-myanmar' | 'mac-qwerty';

export type KeyCode =
  | 'Backquote'
  | 'Digit1'
  | 'Digit2'
  | 'Digit3'
  | 'Digit4'
  | 'Digit5'
  | 'Digit6'
  | 'Digit7'
  | 'Digit8'
  | 'Digit9'
  | 'Digit0'
  | 'Minus'
  | 'Equal'
  | 'KeyQ'
  | 'KeyW'
  | 'KeyE'
  | 'KeyR'
  | 'KeyT'
  | 'KeyY'
  | 'KeyU'
  | 'KeyI'
  | 'KeyO'
  | 'KeyP'
  | 'BracketLeft'
  | 'BracketRight'
  | 'Backslash'
  | 'KeyA'
  | 'KeyS'
  | 'KeyD'
  | 'KeyF'
  | 'KeyG'
  | 'KeyH'
  | 'KeyJ'
  | 'KeyK'
  | 'KeyL'
  | 'Semicolon'
  | 'Quote'
  | 'KeyZ'
  | 'KeyX'
  | 'KeyC'
  | 'KeyV'
  | 'KeyB'
  | 'KeyN'
  | 'KeyM'
  | 'Comma'
  | 'Period'
  | 'Slash';

export type Modifiers = { shift?: boolean; option?: boolean };

/** The characters a key types in the Base, Shift, Option and Option+Shift states. */
export type KeyOutputs = readonly [
  base: string,
  shift?: string,
  option?: string,
  optionShift?: string,
];

export type KeyTable = Readonly<Record<KeyCode, KeyOutputs>>;

export type Platform = 'windows' | 'mac';

/** `unverified`: the typing order of the vowel sign ေ has not been tested on this layout. */
export type TypingOrder = 'unverified' | 'stored-order';

export interface OsLayout {
  id: LayoutId;
  platform: Platform;
  /** The name the operating system shows in its keyboard list. */
  osName: string;
  keys: KeyTable;
  /** Whether the Option layer exists (macOS) or the layout has only Base and Shift (Windows). */
  hasOption: boolean;
  /** Whether what this layout stores for ေ is known; see the header. */
  typingOrder: TypingOrder;
}

/** `Myanmar` on macOS and both Windows layouts: the same Base and Shift characters on every key. */
const MYANMAR_KEYS: KeyTable = {
  Backquote: ['\u1050', '\u100E', '`', '~'], // ၐ  ဎ  `  ~
  Digit1: ['\u1041', '\u100D', '1', '!'], // ၁  ဍ  1  !
  Digit2: ['\u1042', '\u1052', '2', '@'], // ၂  ၒ  2  @
  Digit3: ['\u1043', '\u100B', '3', '#'], // ၃  ဋ  3  #
  Digit4: ['\u1044', '\u1053', '4', '$'], // ၄  ၓ  4  $
  Digit5: ['\u1045', '\u1054', '5', '%'], // ၅  ၔ  5  %
  Digit6: ['\u1046', '\u1055', '6', '^'], // ၆  ၕ  6  ^
  Digit7: ['\u1047', '\u101B', '7', '&'], // ၇  ရ  7  &
  Digit8: ['\u1048', '*', '8', '\u2022'], // ၈  *  8  •
  Digit9: ['\u1049', '(', '9'], // ၉  (  9
  Digit0: ['\u1040', ')', '0'], // ၀  )  0
  Minus: ['-', '_'], // -  _
  Equal: ['=', '+'], // =  +
  KeyQ: ['\u1006', '\u1008'], // ဆ  ဈ
  KeyW: ['\u1010', '\u101D'], // တ  ဝ
  KeyE: ['\u1014', '\u1023'], // န  ဣ
  KeyR: ['\u1019', '\u104E', '\u00AE'], // မ  ၎  ®
  KeyT: ['\u1021', '\u1024'], // အ  ဤ
  KeyY: ['\u1015', '\u104C'], // ပ  ၌
  KeyU: ['\u1000', '\u1025'], // က  ဥ
  KeyI: ['\u1004', '\u104D', '\u1004\u103A\u1039'], // င  ၍  င◌်◌္
  KeyO: ['\u101E', '\u103F'], // သ  ဿ
  KeyP: ['\u1005', '\u100F'], // စ  ဏ
  BracketLeft: ['\u101F', '\u1027', '[', '{'], // ဟ  ဧ  [  {
  BracketRight: ['\u1029', '\u102A', ']', '}'], // ဩ  ဪ  ]  }
  Backslash: ['\u104F', '\u1051', '\\', '|'], // ၏  ၑ  \  |
  KeyA: ['\u1031', '\u1017'], // ◌ေ  ဗ
  KeyS: ['\u103B', '\u103E'], // ◌ျ  ◌ှ
  KeyD: ['\u102D', '\u102E'], // ◌ိ  ◌ီ
  KeyF: ['\u103A', '\u1039'], // ◌်  ◌္
  KeyG: ['\u102B', '\u103D', '\u00A9'], // ◌ါ  ◌ွ  ©
  KeyH: ['\u1037', '\u1036'], // ◌့  ◌ံ
  KeyJ: ['\u103C', '\u1032', '\u1056', '\u1057'], // ◌ြ  ◌ဲ  ◌ၖ  ◌ၗ
  KeyK: ['\u102F', '\u1012'], // ◌ု  ဒ
  KeyL: ['\u1030', '\u1013'], // ◌ူ  ဓ
  Semicolon: ['\u1038', '\u1002', ';', ':'], // ◌း  ဂ  ;  :
  Quote: ["'", '"'], // '  "
  KeyZ: ['\u1016', '\u1007'], // ဖ  ဇ
  KeyX: ['\u1011', '\u100C'], // ထ  ဌ
  KeyC: ['\u1001', '\u1003'], // ခ  ဃ
  KeyV: ['\u101C', '\u1020', '\u1058', '\u1059'], // လ  ဠ  ◌ၘ  ◌ၙ
  KeyB: ['\u1018', '\u101A'], // ဘ  ယ
  KeyN: ['\u100A', '\u1009'], // ည  ဉ
  KeyM: ['\u102C', '\u1026'], // ◌ာ  ဦ
  Comma: [',', '\u104A'], // ,  ၊
  Period: ['.', '\u104B', '\u2026'], // .  ။  …
  Slash: ['/', '?'], // /  ?
};

/** Windows `KBDMYAN.DLL` (Visual order and Phonetic order share this table): Base and Shift only. */
const WINDOWS_KEYS: KeyTable = {
  Backquote: ['\u1050', '\u100E'], // ၐ  ဎ
  Digit1: ['\u1041', '\u100D'], // ၁  ဍ
  Digit2: ['\u1042', '\u1052'], // ၂  ၒ
  Digit3: ['\u1043', '\u100B'], // ၃  ဋ
  Digit4: ['\u1044', '\u1053'], // ၄  ၓ
  Digit5: ['\u1045', '\u1054'], // ၅  ၔ
  Digit6: ['\u1046', '\u1055'], // ၆  ၕ
  Digit7: ['\u1047', '\u101B'], // ၇  ရ
  Digit8: ['\u1048', '*'], // ၈  *
  Digit9: ['\u1049', '('], // ၉  (
  Digit0: ['\u1040', ')'], // ၀  )
  Minus: ['-', '_'], // -  _
  Equal: ['=', '+'], // =  +
  KeyQ: ['\u1006', '\u1008'], // ဆ  ဈ
  KeyW: ['\u1010', '\u101D'], // တ  ဝ
  KeyE: ['\u1014', '\u1023'], // န  ဣ
  KeyR: ['\u1019', '\u104E'], // မ  ၎
  KeyT: ['\u1021', '\u1024'], // အ  ဤ
  KeyY: ['\u1015', '\u104C'], // ပ  ၌
  KeyU: ['\u1000', '\u1025'], // က  ဥ
  KeyI: ['\u1004', '\u104D'], // င  ၍
  KeyO: ['\u101E', '\u103F'], // သ  ဿ
  KeyP: ['\u1005', '\u100F'], // စ  ဏ
  BracketLeft: ['\u101F', '\u1027'], // ဟ  ဧ
  BracketRight: ['\u1029', '\u102A'], // ဩ  ဪ
  Backslash: ['\u104F', '\u1051'], // ၏  ၑ
  KeyA: ['\u1031', '\u1017'], // ◌ေ  ဗ
  KeyS: ['\u103B', '\u103E'], // ◌ျ  ◌ှ
  KeyD: ['\u102D', '\u102E'], // ◌ိ  ◌ီ
  KeyF: ['\u103A', '\u1039'], // ◌်  ◌္
  KeyG: ['\u102B', '\u103D'], // ◌ါ  ◌ွ
  KeyH: ['\u1037', '\u1036'], // ◌့  ◌ံ
  KeyJ: ['\u103C', '\u1032'], // ◌ြ  ◌ဲ
  KeyK: ['\u102F', '\u1012'], // ◌ု  ဒ
  KeyL: ['\u1030', '\u1013'], // ◌ူ  ဓ
  Semicolon: ['\u1038', '\u1002'], // ◌း  ဂ
  Quote: ["'", '"'], // '  "
  KeyZ: ['\u1016', '\u1007'], // ဖ  ဇ
  KeyX: ['\u1011', '\u100C'], // ထ  ဌ
  KeyC: ['\u1001', '\u1003'], // ခ  ဃ
  KeyV: ['\u101C', '\u1020'], // လ  ဠ
  KeyB: ['\u1018', '\u101A'], // ဘ  ယ
  KeyN: ['\u100A', '\u1009'], // ည  ဉ
  KeyM: ['\u102C', '\u1026'], // ◌ာ  ဦ
  Comma: [',', '\u104A'], // ,  ၊
  Period: ['.', '\u104B'], // .  ။
  Slash: ['/', '?'], // /  ?
};

/** `Myanmar - QWERTY` on macOS: Latin-letter-like keys (k is က) and several multi-character keys. */
const MAC_QWERTY_KEYS: KeyTable = {
  Backquote: ['\u104C', '\u104D', '`', '~'], // ၌  ၍  `  ~
  Digit1: ['\u1041', '!', '1', '\u2026'], // ၁  !  1  …
  Digit2: ['\u1042', '@', '2', '\u00A9'], // ၂  @  2  ©
  Digit3: ['\u1043', '#', '3', '\u00AE'], // ၃  #  3  ®
  Digit4: ['\u1044', '$', '4', '\u2122'], // ၄  $  4  ™
  Digit5: ['\u1045', '%', '5', '\u2019'], // ၅  %  5  ’
  Digit6: ['\u1046', '^', '6', '\u2018'], // ၆  ^  6  ‘
  Digit7: ['\u1047', '&', '7', '\u2013'], // ၇  &  7  –
  Digit8: ['\u1048', '*', '8', '\u2022'], // ၈  *  8  •
  Digit9: ['\u1049', '(', '9', '\u2014'], // ၉  (  9  —
  Digit0: ['\u1040', ')', '0', '\u00D7'], // ၀  )  0  ×
  Minus: ['-', '_', '_', '\u2212'], // -  _  _  −
  Equal: ['=', '+', '=', '+'], // =  +  =  +
  KeyQ: ['\u103A', '\u104F', '\u1056', '\u1057'], // ◌်  ၏  ◌ၖ  ◌ၗ
  KeyW: ['\u102D\u102F', '', '\u1058', '\u1059'], // ◌ိ◌ု  -  ◌ၘ  ◌ၙ
  KeyE: ['\u1031', '\u1032', '\u1027'], // ◌ေ  ◌ဲ  ဧ
  KeyR: ['\u101B', '\u103C', '\u1052', '\u1053'], // ရ  ◌ြ  ၒ  ၓ
  KeyT: ['\u1010', '\u1011', '\u100B', '\u100C'], // တ  ထ  ဋ  ဌ
  KeyY: ['\u101A', '\u103B'], // ယ  ◌ျ
  KeyU: ['\u102F', '\u1030', '\u1025', '\u1026'], // ◌ု  ◌ူ  ဥ  ဦ
  KeyI: ['\u102D', '\u102E', '\u1023', '\u1024'], // ◌ိ  ◌ီ  ဣ  ဤ
  KeyO: ['\u1031\u102C', '\u1029'], // ◌ေ◌ာ  ဩ
  KeyP: ['\u1015', '\u1016'], // ပ  ဖ
  BracketLeft: ['\u1036', '', '[', '{'], // ◌ံ  -  [  {
  BracketRight: ['\u1031\u102C\u103A', '\u102A', ']', '}'], // ◌ေ◌ာ◌်  ဪ  ]  }
  Backslash: ['\u104E', '\\', '\\', '|'], // ၎  \  \  |
  KeyA: ['\u102C', '\u102B', '\u1021'], // ◌ာ  ◌ါ  အ
  KeyS: ['\u101E', '\u103F', '', '\u1051'], // သ  ဿ  -  ၑ
  KeyD: ['\u1012', '\u1013', '\u100D', '\u100E'], // ဒ  ဓ  ဍ  ဎ
  KeyF: ['\u1039', '\u103A'], // ◌္  ◌်
  KeyG: ['\u1002', '\u1003'], // ဂ  ဃ
  KeyH: ['\u101F', '\u103E'], // ဟ  ◌ှ
  KeyJ: ['\u1007', '\u1008'], // ဇ  ဈ
  KeyK: ['\u1000', '\u1001'], // က  ခ
  KeyL: ['\u101C', '\u1020', '\u1054', '\u1055'], // လ  ဠ  ၔ  ၕ
  Semicolon: ['\u1009', '\u100A', ';', ':'], // ဉ  ည  ;  :
  Quote: ['\u1038', '"', "'", '"'], // ◌း  "  '  "
  KeyZ: ['\u1004', '\u1004\u103A\u1039'], // င  င◌်◌္
  KeyX: ['\u1021'], // အ
  KeyC: ['\u1005', '\u1006'], // စ  ဆ
  KeyV: ['\u101D', '\u103D'], // ဝ  ◌ွ
  KeyB: ['\u1017', '\u1018'], // ဗ  ဘ
  KeyN: ['\u1014', '\u100F', '\u1009'], // န  ဏ  ဉ
  KeyM: ['\u1019', '\u1036'], // မ  ◌ံ
  Comma: ['\u1037', ','], // ◌့  ,
  Period: ['\u104A', '.', '.', '\u104B'], // ၊  .  .  ။
  Slash: ['\u104B', '?'], // ။  ?
};

export const LAYOUTS: Readonly<Record<LayoutId, OsLayout>> = {
  'windows-visual': {
    id: 'windows-visual',
    platform: 'windows',
    osName: 'Myanmar (Visual order)',
    keys: WINDOWS_KEYS,
    hasOption: false,
    typingOrder: 'unverified',
  },
  'windows-phonetic': {
    id: 'windows-phonetic',
    platform: 'windows',
    osName: 'Myanmar (Phonetic order)',
    keys: WINDOWS_KEYS,
    hasOption: false,
    typingOrder: 'unverified',
  },
  'mac-myanmar': {
    id: 'mac-myanmar',
    platform: 'mac',
    osName: 'Myanmar',
    keys: MYANMAR_KEYS,
    hasOption: true,
    typingOrder: 'unverified',
  },
  'mac-qwerty': {
    id: 'mac-qwerty',
    platform: 'mac',
    osName: 'Myanmar \u2013 QWERTY',
    keys: MAC_QWERTY_KEYS,
    hasOption: true,
    typingOrder: 'unverified',
  },
};

/** The order the layouts are offered in: the platform's own layouts together, the default first. */
export const LAYOUT_ORDER: readonly LayoutId[] = [
  'windows-visual',
  'windows-phonetic',
  'mac-myanmar',
  'mac-qwerty',
];

/** What `code` types on layout `id` with the given modifiers: '' when it types nothing, null for a key the layout has no entry for. */
export function outputFor(
  id: LayoutId,
  code: string,
  mods: Modifiers = {},
): string | null {
  const entry = (LAYOUTS[id].keys as Readonly<Record<string, KeyOutputs>>)[
    code
  ];
  if (!entry) return null;
  const index = (mods.option ? 2 : 0) + (mods.shift ? 1 : 0);
  if (index >= 2 && !LAYOUTS[id].hasOption) return '';
  return entry[index] ?? '';
}

export type Os = 'windows' | 'mac' | 'ios' | 'android' | 'other';

export interface PlatformHints {
  /** `navigator.userAgentData?.platform` */
  uaPlatform?: string;
  /** `navigator.platform` */
  platform?: string;
  /** `navigator.userAgent` */
  userAgent?: string;
  /** `navigator.maxTouchPoints` */
  maxTouchPoints?: number;
}

/**
 * Best guess at the operating system. It only chooses a default: the page always lets the reader pick a layout.
 * A Mac with a touch screen does not exist, so "Mac" with touch points is an iPad in desktop mode.
 */
export function detectOs(hints: PlatformHints): Os {
  const text = [hints.uaPlatform, hints.platform, hints.userAgent]
    .filter(Boolean)
    .join(' ');
  if (/iphone|ipad|ipod/i.test(text)) return 'ios';
  if (/android/i.test(text)) return 'android';
  if (/mac/i.test(text)) return (hints.maxTouchPoints ?? 0) > 1 ? 'ios' : 'mac';
  if (/win/i.test(text)) return 'windows';
  return 'other';
}

/** macOS and iOS get macOS Myanmar; Windows and anything unknown get Windows Visual order. */
export function defaultLayout(os: Os): LayoutId {
  return os === 'mac' || os === 'ios' ? 'mac-myanmar' : 'windows-visual';
}

/**
 * Phones show a notice instead of the practice view for now (docs/typing-practice.md section 10), because the
 * layouts here are for a computer keyboard. A tablet may have a keyboard attached, so it is not a phone.
 */
export function needsComputerKeyboard(hints: PlatformHints): boolean {
  const text = [hints.uaPlatform, hints.platform, hints.userAgent]
    .filter(Boolean)
    .join(' ');
  return (
    /iphone|ipod/i.test(text) || (/android/i.test(text) && /mobile/i.test(text))
  );
}
