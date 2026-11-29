import { describe, expect, it } from 'vitest';
import { WINDOWS_LAYOUT, typeVirtual } from './layout.ts';

describe('WINDOWS_LAYOUT', () => {
  it('has the four rows of the Windows Myanmar (Visual order) keyboard', () => {
    expect(WINDOWS_LAYOUT.map((row) => row.length)).toEqual([13, 12, 12, 10]);
  });

  it('puts the home row where Windows does', () => {
    const home = WINDOWS_LAYOUT[2]!;
    expect(home.map((key) => key.base).join('')).toBe("ေျိ်ါ့ြုူး'၏");
    expect(home.map((key) => key.shift).join('')).toBe('ဗှီ္ွံဲဒဓဂ"ၑ');
  });

  it('gives every key a character in both states', () => {
    for (const row of WINDOWS_LAYOUT)
      for (const key of row) {
        expect(key.base).not.toBe('');
        expect(key.shift).not.toBe('');
      }
  });
});

describe('typeVirtual', () => {
  it('types an ordinary key as itself', () => {
    expect(typeVirtual('မ', 'ာ')).toEqual({ text: 'ာ', replace: 0 });
    expect(typeVirtual('', 'ေ')).toEqual({ text: 'ေ', replace: 0 });
  });

  it('puts a consonant before a leading ေ', () => {
    expect(typeVirtual('ေ', 'တ')).toEqual({ text: 'တေ', replace: 1 });
    expect(typeVirtual('ဓ\u1039မ ေ', 'က')).toEqual({ text: 'ကေ', replace: 1 });
  });

  it('orders a leading ြ and ေ the Unicode way', () => {
    expect(typeVirtual('ေြ', 'က')).toEqual({ text: 'ကြေ', replace: 2 });
    expect(typeVirtual('ြေ', 'က')).toEqual({ text: 'ကြေ', replace: 2 });
  });

  it('leaves a ေ that already follows a consonant alone', () => {
    expect(typeVirtual('မေ', 'တ')).toEqual({ text: 'တ', replace: 0 });
    expect(typeVirtual('မ္မေ', 'တ')).toEqual({ text: 'တ', replace: 0 });
  });

  it('does not move a ေ for a key that is not a consonant', () => {
    expect(typeVirtual('ေ', 'ာ')).toEqual({ text: 'ာ', replace: 0 });
  });
});
