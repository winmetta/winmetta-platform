import { describe, expect, it } from 'vitest';
import {
  bucketMisses,
  chartSection,
  clear,
  detail,
  firstKey,
  helpOpen,
  listJump,
  listOpen,
  itemDone,
  lessonDone,
  lessonReset,
  lessonStart,
  settingChange,
  tab,
} from './events';
import { lessonIds } from './lessons';
import { sectionIds } from './reference';

const FIXED = new Set([
  'keyboard',
  'chart',
  'practice',
  'convert',
  'layouts',
  'screen',
  'physical',
  'legend',
  'keys',
  'true',
  'false',
  '0',
  '1-2',
  '3+',
  ...lessonIds,
  ...sectionIds,
  'basics',
  'how',
  'sentences',
  'compare',
  'glossary',
]);

describe('typing events', () => {
  it('buckets mistakes', () => {
    expect([0, 1, 2, 3, 40].map(bucketMisses)).toEqual([
      '0',
      '1-2',
      '1-2',
      '3+',
      '3+',
    ]);
  });

  it('builds the documented events', () => {
    expect(tab('chart')).toEqual({
      name: 'typing_tab',
      data: { view: 'chart' },
    });
    expect(firstKey('practice', 'physical').data).toEqual({
      view: 'practice',
      source: 'physical',
    });
    expect(detail('chart').name).toBe('typing_detail');
    expect(itemDone('tones', 2).data).toEqual({
      lesson: 'tones',
      misses: '1-2',
    });
    expect(settingChange('legend', false).data).toEqual({
      setting: 'legend',
      on: 'false',
    });
    expect(clear().data).toEqual({});
  });

  it('carries only values from a fixed list', () => {
    const all = [
      listOpen('tones'),
      listJump('words'),
      helpOpen('basics'),
      helpOpen('how'),
      helpOpen('sentences'),
      helpOpen('compare'),
      helpOpen('glossary'),
      tab('keyboard'),
      tab('chart'),
      tab('practice'),
      firstKey('keyboard', 'screen'),
      firstKey('practice', 'physical'),
      detail('keyboard'),
      detail('chart'),
      ...lessonIds.flatMap((id) => [
        lessonStart(id),
        lessonDone(id),
        lessonReset(id),
        itemDone(id, 0),
        itemDone(id, 9),
      ]),
      ...sectionIds.map((id) => chartSection(id)),
      settingChange('legend', false),
      settingChange('keys', true),
      clear(),
    ];
    for (const event of all) {
      expect(event.name).toMatch(/^typing_[a-z_]+$/);
      for (const [key, value] of Object.entries(event.data))
        expect(FIXED.has(value), `${event.name}.${key}=${value}`).toBe(true);
    }
  });
});
