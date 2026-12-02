import { describe, expect, it } from 'vitest';
import { decode, encode } from '@winmetta/mlr';
import vectors from '../../../../../packages/mlr/spec/test-vectors.json';
import { face } from './layout';
import {
  build,
  buildFamilies,
  consonantOptions,
  curated,
  sectionGroups,
  sectionIds,
  toneRows,
  type SectionId,
} from './reference';

const vectorMlr = new Set(vectors.roundTrip.map((v) => v.mlr));
const everyCell = () =>
  sectionIds.flatMap((id: SectionId) =>
    sectionGroups(id).flatMap((g) => g.cells),
  );

describe('chart sections', () => {
  it('has a non-empty group list for every section but the tones and the builder', () => {
    for (const id of sectionIds)
      if (id !== 'tones' && id !== 'build')
        expect(sectionGroups(id).length, id).toBeGreaterThan(0);
  });

  it('shows only what the codec gives for each cell', () => {
    for (const c of [
      ...everyCell(),
      ...toneRows().flatMap((r) => [r.creaky, r.plain, r.high]),
    ])
      if (c) {
        expect(decode(c.mlr), c.mlr).toBe(c.glyph);
        expect(c.glyph, c.mlr).not.toBe('');
      }
  });

  it("shows the codec's own spelling in every cell", () => {
    for (const c of everyCell()) expect(encode(c.glyph), c.glyph).toBe(c.mlr);
    for (const r of toneRows())
      for (const c of [r.creaky, r.plain, r.high])
        if (c) expect(encode(c.glyph), c.glyph).toBe(c.mlr);
  });

  it('only asks for keys that type something in the app', () => {
    for (const c of everyCell())
      for (const ch of c.mlr) {
        const kind = face(ch)?.kind;
        expect(kind, `${c.mlr}: ${ch}`).toBeDefined();
        expect(kind, `${c.mlr}: ${ch}`).not.toBe('alias');
      }
  });

  it('takes the curated stacking, letters and spacing from the spec vectors', () => {
    for (const [name, list] of Object.entries(curated))
      if (name !== 'words')
        for (const mlr of list) expect(vectorMlr.has(mlr), mlr).toBe(true);
  });

  it('spells every word the way the codec writes it, with no duplicates', () => {
    expect(new Set(curated.words).size).toBe(curated.words.length);
    for (const mlr of curated.words) expect(encode(decode(mlr)), mlr).toBe(mlr);
  });

  it('writes every consonant, tone and family the spec has', () => {
    expect(sectionGroups('consonants').flatMap((g) => g.cells)).toHaveLength(
      33,
    );
    const rows = toneRows();
    expect(rows.length).toBeGreaterThan(10);
    const a = rows.find((r) => r.family === 'aa');
    expect([a?.creaky?.mlr, a?.plain?.mlr, a?.high?.mlr]).toEqual([
      'ka',
      'kaa',
      'kaa:',
    ]);
    const ae = rows.find((r) => r.family === 'ae');
    expect(ae?.creaky?.mlr).toBe('kae.');
  });
});

describe('the syllable builder', () => {
  it('joins consonant, medial, vowel and tone', () => {
    const built = build({
      consonant: 'k',
      medial: 'y',
      family: 'a',
      tone: 'high',
    });
    expect(built?.mlr).toBe('kyaa:');
    expect(built?.glyph).toBe('ကျား');
    expect(built?.parts).toEqual({ consonant: 'k', medial: 'y', rhyme: 'aa:' });
  });

  it('writes the tall aa after ခ and refuses a tone a rhyme does not have', () => {
    expect(
      build({ consonant: 'kh', medial: '', family: 'a', tone: 'plain' })?.glyph,
    ).toBe('ခါ');
    expect(
      build({ consonant: 'k', medial: '', family: 'oy', tone: 'high' }),
    ).toBeNull();
  });

  it('gives a valid, canonical syllable for every consonant and rhyme', () => {
    for (const c of consonantOptions())
      for (const f of buildFamilies())
        for (const tone of f.tones) {
          const built = build({
            consonant: c.key,
            medial: '',
            family: f.id,
            tone,
          });
          // `h` + `wut` reads as the onset `hw` + `ut`, so the builder shows its note for those.
          if (c.key !== 'h')
            expect(built, `${c.key} ${f.id} ${tone}`).not.toBeNull();
          if (built) expect(decode(encode(built.glyph))).toBe(built.glyph);
        }
  });
});
