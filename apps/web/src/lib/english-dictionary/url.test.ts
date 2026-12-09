import { describe, expect, it } from 'vitest';
import { placeOf, shareUrl, withPlace } from './url';

const PAGE =
  'https://app.winmetta.org/en/mini-apps/english-myanmar-dictionary/';

describe('placeOf', () => {
  it('reads a word, a letter and page, or nothing', () => {
    expect(placeOf('?q=%20bad%20')).toEqual({ kind: 'lookup', q: 'bad' });
    expect(placeOf('?letter=S&page=3')).toEqual({
      kind: 'browse',
      letter: 's',
      page: 3,
    });
    expect(placeOf('?letter=s&page=x')).toEqual({
      kind: 'browse',
      letter: 's',
      page: 1,
    });
    expect(placeOf('?letter=%20')).toEqual({ kind: 'home' });
    expect(placeOf('')).toEqual({ kind: 'home' });
  });
  it('lets a word win over a letter', () => {
    expect(placeOf('?q=bad&letter=s').kind).toBe('lookup');
  });
});

describe('withPlace', () => {
  it('writes the place and leaves other parameters alone', () => {
    expect(
      withPlace(`${PAGE}?mock=error`, { kind: 'lookup', q: ' bad ' }),
    ).toBe('/en/mini-apps/english-myanmar-dictionary/?mock=error&q=bad');
    expect(
      withPlace(`${PAGE}?q=bad`, { kind: 'browse', letter: 's', page: 3 }),
    ).toBe('/en/mini-apps/english-myanmar-dictionary/?letter=s&page=3');
    expect(
      withPlace(`${PAGE}?letter=s&page=3`, {
        kind: 'browse',
        letter: 's',
        page: 1,
      }),
    ).toBe('/en/mini-apps/english-myanmar-dictionary/?letter=s');
    expect(withPlace(`${PAGE}?q=bad`, { kind: 'home' })).toBe(
      '/en/mini-apps/english-myanmar-dictionary/',
    );
  });
  it('returns null when the address already says it', () => {
    expect(withPlace(`${PAGE}?q=bad`, { kind: 'lookup', q: 'bad' })).toBeNull();
    expect(withPlace(PAGE, { kind: 'home' })).toBeNull();
  });
});

describe('shareUrl', () => {
  it('keeps only the word', () => {
    expect(shareUrl(`${PAGE}?letter=s&mock=error#x`, 'bad')).toBe(
      `${PAGE}?q=bad`,
    );
  });
});
