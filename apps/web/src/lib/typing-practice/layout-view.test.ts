import { describe, expect, it } from 'vitest';
import { MAX_TYPED, backspace, pressKey, textOf } from './layout-session';
import { boardRows, capGlyph, codepoints, BOARD_WIDTH } from './layout-board';
import { defaultLayoutSettings, parseLayoutSettings } from './layout-settings';
import { LAYOUTS, outputFor, type KeyCode } from './os-layouts';

describe('typing on a layout', () => {
  it('adds what each key types, in the order the keys were pressed', () => {
    let typed = pressKey('windows-visual', [], 'KeyU'); // က
    typed = pressKey('windows-visual', typed, 'KeyA'); // ေ
    expect(textOf(typed)).toBe('ကေ');
  });

  it('uses the Shift and Option layers', () => {
    expect(
      textOf(pressKey('windows-visual', [], 'KeyQ', { shift: true })),
    ).toBe('ဈ');
    expect(textOf(pressKey('mac-myanmar', [], 'KeyI', { option: true }))).toBe(
      'င်္',
    );
  });

  it('keeps several characters from one key together, so Backspace removes them as one', () => {
    const typed = pressKey(
      'mac-qwerty',
      pressKey('mac-qwerty', [], 'KeyK'),
      'BracketRight',
    );
    expect(textOf(typed)).toBe('ကော်');
    expect(textOf(backspace(typed))).toBe('က');
  });

  it('types a space, and ignores keys that type nothing', () => {
    expect(textOf(pressKey('windows-visual', [], 'Space'))).toBe(' ');
    expect(pressKey('windows-visual', [], 'F5')).toEqual([]);
    expect(pressKey('windows-visual', [], 'KeyA', { option: true })).toEqual(
      [],
    );
  });

  it('keeps only the last MAX_TYPED entries and backspaces an empty text safely', () => {
    let typed: readonly string[] = [];
    for (let i = 0; i < MAX_TYPED + 5; i++)
      typed = pressKey('windows-visual', typed, 'KeyU');
    expect(typed).toHaveLength(MAX_TYPED);
    expect(backspace([])).toEqual([]);
  });
});

describe('the board', () => {
  it('has five rows of exactly one keyboard width, for both platforms', () => {
    for (const platform of ['windows', 'mac'] as const) {
      const rows = boardRows(platform);
      expect(rows).toHaveLength(5);
      for (const row of rows) {
        expect(
          row.reduce((sum, key) => sum + key.width, 0),
          platform,
        ).toBe(BOARD_WIDTH);
      }
    }
  });

  it('has a typing key for every key a layout knows, once', () => {
    const typingCodes = boardRows('windows')
      .flat()
      .filter((k) => k.typing)
      .map((k) => k.code);
    expect(new Set(typingCodes).size).toBe(typingCodes.length);
    expect([...typingCodes].sort()).toEqual(
      Object.keys(LAYOUTS['mac-myanmar'].keys).sort(),
    );
    for (const code of typingCodes) {
      expect(outputFor('windows-visual', code as KeyCode), code).not.toBeNull();
    }
  });

  it('draws a lone mark on a dotted circle and leaves letters alone', () => {
    expect(capGlyph('ေ')).toBe('◌ေ');
    expect(capGlyph('ို')).toBe('◌ို');
    expect(capGlyph('က')).toBe('က');
    expect(capGlyph('င်္')).toBe('င်္');
  });

  it('lists code points', () => {
    expect(codepoints('ော')).toBe('U+1031 U+102C');
  });
});

describe('saved choices', () => {
  it('falls back to no layout and a light keyboard', () => {
    expect(parseLayoutSettings(null)).toEqual(defaultLayoutSettings);
    expect(parseLayoutSettings('not json')).toEqual(defaultLayoutSettings);
    expect(parseLayoutSettings('7')).toEqual(defaultLayoutSettings);
  });

  it('reads valid values and ignores invalid ones one at a time', () => {
    expect(parseLayoutSettings('{"layout":"mac-qwerty","dark":true}')).toEqual({
      layout: 'mac-qwerty',
      dark: true,
    });
    expect(parseLayoutSettings('{"layout":"dvorak","dark":"yes"}')).toEqual(
      defaultLayoutSettings,
    );
    expect(parseLayoutSettings('{"layout":"windows-phonetic"}')).toEqual({
      layout: 'windows-phonetic',
      dark: false,
    });
  });
});
