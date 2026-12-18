import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { canonical, collect, wordsIn } from './build-words.mjs';

describe('canonical', () => {
  it('puts the asat before the dot below', () => {
    assert.equal(
      canonical('\u101B\u1004\u1037\u103A'),
      '\u101B\u1004\u103A\u1037',
    );
  });
});

describe('wordsIn', () => {
  it('splits alternatives and keeps the signs ၌ ၍ ၎', () => {
    assert.deepEqual(
      wordsIn('\u1000\u103B\u103D\u1014\u103A\u102F\u1015\u103A / \u1004\u102B')
        .kept,
      ['\u1000\u103B\u103D\u1014\u103A\u102F\u1015\u103A', '\u1004\u102B'],
    );
    assert.deepEqual(wordsIn('\u104C/\u104D/\u104E').kept, [
      '\u104C',
      '\u104D',
      '\u104E',
    ]);
  });

  it('drops anything that is not a Burmese word', () => {
    const { kept, dropped } = wordsIn('\u1000 abc \u1041\u1042 \u104B');
    assert.deepEqual(kept, ['\u1000']);
    assert.deepEqual(dropped, ['abc', '\u1041\u1042', '\u104B']);
  });
});

describe('collect', () => {
  const line = (page, x, y, en, my) => ({
    page,
    bbox: [x, y, x + 40, y + 20],
    en,
    my,
  });

  it('pairs a word with the gloss on its row and skips a repeated word', () => {
    const lines = [
      line(1, 10, 100, '', '\u1015\u102B\u1038'),
      line(1, 100, 100, 'Cheek', ''),
      line(4, 10, 100, '', '\u1015\u102B\u1038'),
      line(4, 100, 100, 'Cheek again', ''),
    ];
    const { byTheme, duplicates } = collect(lines);
    assert.deepEqual(byTheme.get('reading-1'), [
      { my: '\u1015\u102B\u1038', en: 'Cheek', page: 1 },
    ]);
    assert.deepEqual(byTheme.get('reading-2'), []);
    assert.equal(duplicates.length, 1);
  });
});
