import { describe, expect, it } from 'vitest';
import { LAYOUT_ORDER } from '../typing-practice/os-layouts';
import {
  bucketDone,
  bucketWpm,
  bucketWrong,
  layoutChange,
  lessonFinish,
  lessonLeave,
  lessonStart,
  open,
  progressAction,
  settingChange,
  type PracticeEvent,
} from './events';
import { LESSONS } from './lesson-data';
import { CATEGORY_IDS } from './lessons';

const FIXED = new Set<string>([
  ...LAYOUT_ORDER,
  ...CATEGORY_IDS,
  ...LESSONS.map((lesson) => lesson.id),
  'list',
  'continue',
  'repeat',
  'next',
  'link',
  'back',
  'skip',
  'complete',
  'below-speed',
  'under-5',
  '5-9',
  '10-14',
  '15-19',
  '20-plus',
  '0',
  '1-2',
  '3-5',
  '6-plus',
  '0-24',
  '25-49',
  '50-74',
  '75-99',
  'dark',
  'hints',
  'true',
  'false',
  'export',
  'import',
  'import-failed',
  'reset',
]);

describe('myanmar typing events', () => {
  it('buckets speed, wrong keys and progress', () => {
    expect([0, 4.9, 5, 9.9, 10, 15, 19.9, 20, 80].map(bucketWpm)).toEqual([
      'under-5',
      'under-5',
      '5-9',
      '5-9',
      '10-14',
      '15-19',
      '15-19',
      '20-plus',
      '20-plus',
    ]);
    expect([0, 1, 2, 3, 5, 6, 90].map(bucketWrong)).toEqual([
      '0',
      '1-2',
      '1-2',
      '3-5',
      '3-5',
      '6-plus',
      '6-plus',
    ]);
    expect(
      [
        [0, 40],
        [9, 40],
        [10, 40],
        [20, 40],
        [30, 40],
        [39, 40],
        [0, 0],
      ].map(([typed, total]) => bucketDone(typed!, total!)),
    ).toEqual(['0-24', '0-24', '25-49', '50-74', '75-99', '75-99', '0-24']);
  });

  it('names every event for the plan and carries only fixed values', () => {
    const events: PracticeEvent[] = [
      open('windows-visual'),
      layoutChange('mac-qwerty'),
      lessonStart('vowels', 'vowels-03', 'continue'),
      lessonStart('consonants', 'consonants-01', 'list'),
      lessonFinish('endings', 'endings-12', 'below-speed', 13.7, 4),
      lessonFinish('numbers', 'numbers-01', 'complete', 31, 0),
      lessonLeave('medials', 'medials-02', 'skip', 17, 40),
      lessonLeave('medials', 'medials-02', 'back', 31, 40),
      settingChange('dark', true),
      settingChange('hints', false),
      progressAction('export'),
      progressAction('import'),
      progressAction('import-failed'),
      progressAction('reset'),
    ];
    expect(events.map((event) => event.name)).toEqual([
      'mtp_open',
      'mtp_layout_change',
      'mtp_lesson_start',
      'mtp_lesson_start',
      'mtp_lesson_finish',
      'mtp_lesson_finish',
      'mtp_lesson_leave',
      'mtp_lesson_leave',
      'mtp_setting_change',
      'mtp_setting_change',
      'mtp_progress',
      'mtp_progress',
      'mtp_progress',
      'mtp_progress',
    ]);
    for (const event of events) {
      for (const value of Object.values(event.data)) {
        expect(FIXED.has(value), `${event.name}: ${value}`).toBe(true);
      }
    }
  });
});
