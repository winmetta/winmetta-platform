// Analytics events of the MLR Burmese Typing mini app (docs/typing-practice.md §7, analytics.md §3). Every
// property is a fixed word or a bucket: never what the reader typed, the practice item they were on, a key
// they pressed, an exact count, or anything about their text. Pure builders; the island passes the result
// to `track`.
import type { LessonId } from './lessons';
import type { SectionId } from './reference';

export type TypingEvent = { name: string; data: Record<string, string> };

export type View = 'keyboard' | 'chart' | 'practice' | 'convert' | 'layouts';
export type Source = 'screen' | 'physical';
export type MissBucket = '0' | '1-2' | '3+';

export function bucketMisses(misses: number): MissBucket {
  if (misses <= 0) return '0';
  return misses <= 2 ? '1-2' : '3+';
}

/** The reader changed tab. */
export const tab = (view: View): TypingEvent => ({
  name: 'typing_tab',
  data: { view },
});

/** The first key pressed in a view during a page view (not every key). */
export const firstKey = (view: View, source: Source): TypingEvent => ({
  name: 'typing_first_key',
  data: { view, source },
});

/** A letter was opened in the detail panel (a key hovered or tapped, or a chart cell tapped). */
export const detail = (from: 'keyboard' | 'chart'): TypingEvent => ({
  name: 'typing_detail',
  data: { from },
});

/** The reader opened a section of the Chart view. */
export const chartSection = (section: SectionId): TypingEvent => ({
  name: 'typing_chart_section',
  data: { section },
});

/** The reader switched the Convert view between Burmese to MLR and MLR to Burmese. */
export const convertDirection = (
  direction: 'toMlr' | 'toBurmese',
): TypingEvent => ({
  name: 'typing_convert_direction',
  data: { direction },
});

/** The reader copied a conversion result (never the text itself). */
export const convertCopy = (direction: 'toMlr' | 'toBurmese'): TypingEvent => ({
  name: 'typing_convert_copy',
  data: { direction },
});

/** A Help topic was shown (docs/typing-practice.md §3b). */
export const helpOpen = (topic: string): TypingEvent => ({
  name: 'typing_help_open',
  data: { topic },
});

/** The reader opened the list of a lesson's examples, or picked one to practise from (docs/typing-practice.md §5). */
export const listOpen = (lesson: LessonId): TypingEvent => ({
  name: 'typing_list_open',
  data: { lesson },
});

export const listJump = (lesson: LessonId): TypingEvent => ({
  name: 'typing_list_jump',
  data: { lesson },
});

export const lessonStart = (lesson: LessonId): TypingEvent => ({
  name: 'typing_lesson_start',
  data: { lesson },
});

/** One practice item typed through. */
export const itemDone = (lesson: LessonId, misses: number): TypingEvent => ({
  name: 'typing_item_done',
  data: { lesson, misses: bucketMisses(misses) },
});

/** The reader started a lesson over from the first item. */
export const lessonReset = (lesson: LessonId): TypingEvent => ({
  name: 'typing_lesson_reset',
  data: { lesson },
});

export const lessonDone = (lesson: LessonId): TypingEvent => ({
  name: 'typing_lesson_done',
  data: { lesson },
});

export const settingChange = (
  setting: 'legend' | 'keys',
  on: boolean,
): TypingEvent => ({
  name: 'typing_setting_change',
  data: { setting, on: String(on) },
});

export const clear = (): TypingEvent => ({ name: 'typing_clear', data: {} });
