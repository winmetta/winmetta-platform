import { describe, expect, it } from 'vitest';
import {
  LAYOUTS,
  LAYOUT_ORDER,
  defaultLayout,
  detectOs,
  needsComputerKeyboard,
  outputFor,
  type KeyCode,
  type LayoutId,
} from './os-layouts';

const IDS = Object.keys(LAYOUTS) as LayoutId[];
const CODES = Object.keys(LAYOUTS['mac-myanmar'].keys) as KeyCode[];
/** The Myanmar block (U+1000 to U+109F), printable ASCII, and the typographic marks macOS puts on the Option layer. */
const ALLOWED = /^[က-႟ -~–‘’•…™©®×—−]*$/u;

describe('layout tables', () => {
  it('lists every layout once, in a stable order', () => {
    expect([...LAYOUT_ORDER].sort()).toEqual([...IDS].sort());
    expect(LAYOUT_ORDER[0]).toBe('windows-visual');
  });

  it('has the same 47 keys on every layout', () => {
    expect(CODES).toHaveLength(47);
    for (const id of IDS) {
      expect(Object.keys(LAYOUTS[id].keys).sort(), id).toEqual(
        [...CODES].sort(),
      );
    }
  });

  it('types only Myanmar letters and plain punctuation', () => {
    for (const id of IDS) {
      for (const code of CODES) {
        for (const value of LAYOUTS[id].keys[code]) {
          expect(ALLOWED.test(value ?? ''), `${id} ${code} ${value}`).toBe(
            true,
          );
        }
      }
    }
  });

  it('keeps Unicode canonical order inside multi-character keys', () => {
    // macOS Myanmar - QWERTY types ေ+ာ+် from one key, and the vowel sign E after a consonant is not reordered.
    expect(outputFor('mac-qwerty', 'BracketRight')).toBe('ော်');
    expect(outputFor('mac-qwerty', 'KeyW')).toBe('ို');
  });

  it('shares one table between the two Windows layouts', () => {
    expect(LAYOUTS['windows-visual'].keys).toBe(
      LAYOUTS['windows-phonetic'].keys,
    );
  });

  it('gives macOS Myanmar and Windows the same Base and Shift characters on every key', () => {
    for (const code of CODES) {
      for (const shift of [false, true]) {
        expect(
          outputFor('mac-myanmar', code, { shift }),
          `${code} ${shift}`,
        ).toBe(outputFor('windows-visual', code, { shift }));
      }
    }
  });

  it('matches the keys checked by hand against the macOS Keyboard Viewer and kbdlayout.info', () => {
    expect(outputFor('windows-visual', 'KeyQ')).toBe('ဆ');
    expect(outputFor('windows-visual', 'KeyQ', { shift: true })).toBe('ဈ');
    expect(outputFor('mac-myanmar', 'KeyA')).toBe('ေ');
    expect(outputFor('mac-myanmar', 'KeyF', { shift: true })).toBe('္');
    expect(outputFor('windows-visual', 'KeyJ')).toBe('ြ');
    expect(outputFor('mac-myanmar', 'Semicolon')).toBe('း');
    expect(outputFor('windows-phonetic', 'Backquote')).toBe('ၐ');
  });

  it('types the phonetic letters on macOS Myanmar - QWERTY', () => {
    expect(outputFor('mac-qwerty', 'KeyK')).toBe('က');
    expect(outputFor('mac-qwerty', 'KeyF')).toBe('္');
    expect(outputFor('mac-qwerty', 'KeyL')).toBe('လ');
    expect(outputFor('mac-qwerty', 'KeyZ', { shift: true })).toBe('င်္');
  });

  it('answers for the Option layer on macOS only', () => {
    expect(outputFor('mac-myanmar', 'KeyI', { option: true })).toBe('င်္');
    expect(outputFor('windows-visual', 'KeyI', { option: true })).toBe('');
    expect(outputFor('mac-myanmar', 'KeyA', { option: true })).toBe('');
  });

  it('returns null for a key the layouts do not have', () => {
    expect(outputFor('windows-visual', 'F5')).toBeNull();
    expect(outputFor('mac-myanmar', 'Space')).toBeNull();
  });

  it('marks every layout as unverified for the order of the vowel sign ေ', () => {
    for (const id of IDS) expect(LAYOUTS[id].typingOrder).toBe('unverified');
  });
});

describe('operating system and default layout', () => {
  it('detects the common systems', () => {
    expect(detectOs({ platform: 'Win32' })).toBe('windows');
    expect(detectOs({ uaPlatform: 'Windows' })).toBe('windows');
    expect(detectOs({ platform: 'MacIntel', maxTouchPoints: 0 })).toBe('mac');
    expect(
      detectOs({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)' }),
    ).toBe('ios');
    expect(detectOs({ userAgent: 'Mozilla/5.0 (Linux; Android 15)' })).toBe(
      'android',
    );
    expect(detectOs({ platform: 'Linux x86_64' })).toBe('other');
    expect(detectOs({})).toBe('other');
  });

  it('treats a "Mac" with a touch screen as an iPad', () => {
    expect(detectOs({ platform: 'MacIntel', maxTouchPoints: 5 })).toBe('ios');
  });

  it('defaults to macOS Myanmar on macOS and iOS, and Windows Visual order everywhere else', () => {
    expect(defaultLayout('mac')).toBe('mac-myanmar');
    expect(defaultLayout('ios')).toBe('mac-myanmar');
    expect(defaultLayout('windows')).toBe('windows-visual');
    expect(defaultLayout('android')).toBe('windows-visual');
    expect(defaultLayout('other')).toBe('windows-visual');
  });

  it('asks phones, but not tablets or computers, for a computer keyboard', () => {
    expect(
      needsComputerKeyboard({
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)',
      }),
    ).toBe(true);
    expect(
      needsComputerKeyboard({
        userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) Mobile Safari',
      }),
    ).toBe(true);
    expect(
      needsComputerKeyboard({
        userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel Tablet) Safari',
      }),
    ).toBe(false);
    expect(
      needsComputerKeyboard({ platform: 'MacIntel', maxTouchPoints: 5 }),
    ).toBe(false);
    expect(needsComputerKeyboard({ platform: 'Win32' })).toBe(false);
    expect(needsComputerKeyboard({})).toBe(false);
  });
});
