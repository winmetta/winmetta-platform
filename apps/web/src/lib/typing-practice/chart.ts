// The consonant chart: the traditional grid of five groups (ka-gyi, sa-lone …), built from the spec so the
// glyph and the MLR key in every cell are the codec's own.
import { spec } from '@winmetta/mlr';

export interface ChartCell {
  glyph: string;
  mlr: string;
}

export interface ChartRow {
  /** Fixed id, also the message key suffix. */
  id: 'velar' | 'palatal' | 'retroflex' | 'dental' | 'labial' | 'other';
  cells: readonly ChartCell[];
}

const GROUPS: readonly [ChartRow['id'], number, number][] = [
  ['velar', 0x1000, 0x1004],
  ['palatal', 0x1005, 0x100a],
  ['retroflex', 0x100b, 0x100f],
  ['dental', 0x1010, 0x1014],
  ['labial', 0x1015, 0x1019],
  ['other', 0x101a, 0x1020],
];

export function chartRows(): ChartRow[] {
  const entries = Object.entries(spec.consonants.explicit)
    // MLR v2 writes a consonant with a vowel letter after it: `ka` is က.
    .map(([key, glyph]) => ({
      mlr: `${key}a`,
      glyph,
      cp: glyph.codePointAt(0) ?? 0,
    }))
    .sort((a, b) => a.cp - b.cp);
  return GROUPS.map(([id, from, to]) => ({
    id,
    cells: entries
      .filter((e) => e.cp >= from && e.cp <= to)
      .map(({ glyph, mlr }) => ({ glyph, mlr })),
  }));
}
