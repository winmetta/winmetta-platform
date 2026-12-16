import { describe, expect, it } from 'vitest';
import { SOURCES, compareSources, sourcesToShow } from './sources-info';

describe('source order', () => {
  it('lists the requested order, with the Tipiṭaka Abhidhāna last', () => {
    expect(SOURCES.map((s) => s.sourceId)).toEqual([
      'u-hoke-sein-mep',
      'u-hoke-sein',
      'pali-abhidhana-chok',
      'dhatuattha-pankone',
      'visuddharama-abhidhana',
      'pali-dhatu-abhidhana',
      'pitaka-lamnyun',
      'pitaka-thayokson',
      'sutethana-thayokpya',
      'pitaka-vatthu-lamnyun',
      'tipitaka-abhidhana',
    ]);
  });

  it('puts unknown sources before the last one and keeps their dataset order', () => {
    const rank = (id: string) => ({ x: 2, y: 1 })[id as 'x'] ?? 99;
    const ids = ['tipitaka-abhidhana', 'x', 'u-hoke-sein', 'y'];
    expect(ids.sort((a, b) => compareSources(a, b, rank))).toEqual([
      'u-hoke-sein',
      'y',
      'x',
      'tipitaka-abhidhana',
    ]);
  });

  it('adds a source in the answer that the list does not know', () => {
    const shown = sourcesToShow([
      { sourceId: 'u-hoke-sein', title: 'x' },
      { sourceId: 'new-one', title: 'New', author: 'A' },
    ]);
    expect(shown).toHaveLength(SOURCES.length + 1);
    expect(shown.at(-1)?.sourceId).toBe('tipitaka-abhidhana');
    expect(shown.at(-2)).toEqual({
      sourceId: 'new-one',
      title: 'New',
      author: 'A',
      scope: '',
    });
  });
});
