import { describe, expect, it } from 'vitest';
import { queryOf, withQuery } from './url';

const PAGE = 'https://app.winmetta.org/en/mini-apps/pali-dictionary/';

describe('queryOf', () => {
  it('reads the word, trimmed', () => {
    expect(queryOf('?q=%E1%80%93%E1%80%99%E1%80%B9%E1%80%99')).toBe('ဓမ္မ');
    expect(queryOf('?q=%20%20')).toBe('');
    expect(queryOf('')).toBe('');
  });
});

describe('withQuery', () => {
  it('puts the word in the address', () => {
    const next = withQuery(PAGE, 'ဓမ္မ')!;
    expect(next.startsWith('/en/mini-apps/pali-dictionary/?q=')).toBe(true);
    expect(queryOf(new URL(next, PAGE).search)).toBe('ဓမ္မ');
  });

  it('replaces an earlier word and keeps other parameters and the fragment', () => {
    const next = withQuery(`${PAGE}?mock=slow&q=a#top`, 'ဗုဒ္ဓ')!;
    const url = new URL(next, PAGE);
    expect(url.searchParams.get('mock')).toBe('slow');
    expect(queryOf(url.search)).toBe('ဗုဒ္ဓ');
    expect(url.hash).toBe('#top');
  });

  it('says nothing when the address already has the word', () => {
    expect(
      withQuery(`${PAGE}?q=${encodeURIComponent('ဓမ္မ')}`, 'ဓမ္မ'),
    ).toBeNull();
    expect(withQuery(PAGE, '')).toBeNull();
  });

  it('removes the word when it is empty', () => {
    expect(withQuery(`${PAGE}?q=a&mock=slow`, '')).toBe(
      '/en/mini-apps/pali-dictionary/?mock=slow',
    );
  });
});
