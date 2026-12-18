import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildLine } from './extract-pdf.mjs';

const bbox = [0, 0, 10, 10];

describe('buildLine', () => {
  it('converts Win Innwa segments to Unicode and keeps English apart', () => {
    const line = buildLine(
      1,
      [
        { font: 'latin', text: 'Cheek  - ' },
        { font: 'innwa', text: 'yg;' },
      ],
      bbox,
    );
    assert.deepEqual(line, {
      page: 1,
      bbox,
      en: 'Cheek -',
      my: '\u1015\u102B\u1038',
      problems: [],
    });
  });

  it('drops the private-use check box that Wingdings text carries', () => {
    const line = buildLine(1, [{ font: 'latin', text: '\uF0FC I- ' }], bbox);
    assert.equal(line.en, 'I-');
  });

  it('does not flag a line that is only a bullet symbol', () => {
    const line = buildLine(1, [{ font: 'innwa', text: '\u2663' }], bbox);
    assert.deepEqual(line.problems, []);
  });

  it('reads Innwa digits as Burmese digits', () => {
    const line = buildLine(1, [{ font: 'innwa', text: '123' }], bbox);
    assert.equal(line.my, '\u1041\u1042\u1043');
    assert.deepEqual(line.problems, []);
  });
});
