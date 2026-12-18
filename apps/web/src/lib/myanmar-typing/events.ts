// Analytics events of the Myanmar Typing Practice mini app (docs/typing-lessons.md section 10, analytics.md §3).
// Every property is a fixed word, a lesson or category id from the fixed lesson list, or a bucket: never what
// the learner typed, a key, an exact speed or count, or a time. Pure builders; the island passes the result to
// `track`.
import type { LayoutId } from '../typing-practice/os-layouts';
import type { CategoryId, Outcome } from './lessons';

export type PracticeEvent = { name: string; data: Record<string, string> };

/** How a lesson was opened. */
export type StartVia = 'list' | 'continue' | 'repeat' | 'next' | 'link';
export type LeaveHow = 'back' | 'skip';
export type ProgressAction = 'export' | 'import' | 'import-failed' | 'reset';
export type WpmBucket = 'under-5' | '5-9' | '10-14' | '15-19' | '20-plus';
export type WrongBucket = '0' | '1-2' | '3-5' | '6-plus';
export type DoneBucket = '0-24' | '25-49' | '50-74' | '75-99';

export function bucketWpm(wpm: number): WpmBucket {
  if (wpm < 5) return 'under-5';
  if (wpm < 10) return '5-9';
  if (wpm < 15) return '10-14';
  return wpm < 20 ? '15-19' : '20-plus';
}

export function bucketWrong(wrong: number): WrongBucket {
  if (wrong <= 0) return '0';
  if (wrong <= 2) return '1-2';
  return wrong <= 5 ? '3-5' : '6-plus';
}

/** How far through the text the learner was, in quarters; a finished run is never "left". */
export function bucketDone(typed: number, total: number): DoneBucket {
  const share = total > 0 ? typed / total : 0;
  if (share < 0.25) return '0-24';
  if (share < 0.5) return '25-49';
  return share < 0.75 ? '50-74' : '75-99';
}

/** The page opened, with the keyboard it chose or the learner had saved. */
export const open = (layout: LayoutId): PracticeEvent => ({
  name: 'mtp_open',
  data: { layout },
});

export const layoutChange = (layout: LayoutId): PracticeEvent => ({
  name: 'mtp_layout_change',
  data: { layout },
});

export const lessonStart = (
  category: CategoryId,
  lesson: string,
  via: StartVia,
): PracticeEvent => ({
  name: 'mtp_lesson_start',
  data: { category, lesson, via },
});

export const lessonFinish = (
  category: CategoryId,
  lesson: string,
  result: Outcome,
  wpm: number,
  wrong: number,
): PracticeEvent => ({
  name: 'mtp_lesson_finish',
  data: {
    category,
    lesson,
    result,
    wpm: bucketWpm(wpm),
    wrong: bucketWrong(wrong),
  },
});

/** The learner left a lesson before finishing it, by going back to the list or by skipping it. */
export const lessonLeave = (
  category: CategoryId,
  lesson: string,
  how: LeaveHow,
  typed: number,
  total: number,
): PracticeEvent => ({
  name: 'mtp_lesson_leave',
  data: { category, lesson, how, done: bucketDone(typed, total) },
});

export const settingChange = (
  setting: 'dark' | 'hints',
  on: boolean,
): PracticeEvent => ({
  name: 'mtp_setting_change',
  data: { setting, on: String(on) },
});

export const progressAction = (action: ProgressAction): PracticeEvent => ({
  name: 'mtp_progress',
  data: { action },
});
