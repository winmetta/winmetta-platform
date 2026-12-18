import { describe, expect, it } from 'vitest';
import { hasZawgyiMarker } from '@winmetta/myanmar-convert/zawgyi';
import { LAYOUT_ORDER } from '../typing-practice/os-layouts';
import { CATEGORY_LABELS, LESSONS } from './lesson-data';
import { CATEGORY_IDS, isOffered, lessonTarget, unitsFor } from './lessons';
import { layoutsThatCanType } from './planner';

const MYANMAR = /^[\u1000-\u109F ]+$/u;
// A sign that must follow a consonant is never first, and the asat comes before the dot below (အင့် is င ် ့).
const BAD_ORDER = [
  /(^| )[\u102B-\u103E]/u,
  /\u1037\u103A/u,
  /[\u103C]\u103B/u,
  /[\u103D]\u103B|[\u103D]\u103C/u,
  /\u103E[\u103B-\u103D]/u,
  /\u102F\u102D|\u1037\u1036|\u1038[\u102B-\u1037]/u,
];

describe('lesson data', () => {
  it('has unique ids of the form category-number, in a known category', () => {
    const ids = LESSONS.map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const l of LESSONS) {
      expect(CATEGORY_IDS).toContain(l.category);
      expect(l.id).toMatch(new RegExp(`^${l.category}-\\d{2}$`));
      expect(CATEGORY_LABELS[l.category], l.category).toBeDefined();
    }
  });

  it('numbers each category from 01 without gaps', () => {
    for (const category of CATEGORY_IDS) {
      const ids = LESSONS.filter((l) => l.category === category).map(
        (l) => l.id,
      );
      expect(ids).toEqual(
        ids.map((_, i) => `${category}-${String(i + 1).padStart(2, '0')}`),
      );
    }
  });

  it('has items that are Myanmar text only, without repeats within a lesson', () => {
    for (const l of LESSONS) {
      for (const layout of LAYOUT_ORDER) {
        const units = unitsFor(l, layout);
        expect(new Set(units).size, `${l.id} ${layout}`).toBe(units.length);
        for (const unit of units) expect(unit, l.id).toMatch(MYANMAR);
      }
      if (!l.keys) expect(l.units.length, l.id).toBeGreaterThan(0);
    }
  });

  it('is Unicode in canonical order, never Zawgyi', () => {
    for (const l of LESSONS) {
      for (const layout of LAYOUT_ORDER) {
        const target = lessonTarget(l, layout);
        expect(hasZawgyiMarker(target), l.id).toBe(false);
        for (const bad of BAD_ORDER) expect(target, l.id).not.toMatch(bad);
      }
    }
  });

  it('has a stacked letter or kinzi in every stacking item', () => {
    for (const l of LESSONS.filter((x) => x.category === 'stacking')) {
      for (const unit of l.units) expect(unit, l.id).toContain('\u1039');
    }
  });

  it('spells the Pāḷi words and ordinals as the books do', () => {
    const items = new Set(LESSONS.flatMap((l) => l.units));
    for (const word of [
      '\u101E\u1004\u103A\u1039\u1003\u102C', // သင်္ဃာ
      '\u1015\u1009\u1039\u1005\u1019', // ပဉ္စမ
      '\u1015\u100F\u1039\u100D\u102D\u1010', // ပဏ္ဍိတ
      '\u1017\u102F\u1012\u1039\u1013', // ဗုဒ္ဓ
    ]) {
      expect(items.has(word), word).toBe(true);
    }
  });

  it('can be typed on all four layouts wherever it is offered', () => {
    for (const l of LESSONS) {
      for (const layout of LAYOUT_ORDER) {
        if (!isOffered(l, layout)) continue;
        expect(
          layoutsThatCanType(lessonTarget(l, layout)),
          `${l.id} ${layout}`,
        ).toContain(layout);
      }
    }
  });

  it('offers every lesson that is not a key-position lesson on every layout', () => {
    for (const l of LESSONS.filter((x) => !x.keys)) {
      for (const layout of LAYOUT_ORDER) {
        expect(isOffered(l, layout), `${l.id} ${layout}`).toBe(true);
      }
    }
  });

  it('offers every key-position lesson on at least one layout, and each layout enough of them', () => {
    const keyLessons = LESSONS.filter((x) => x.keys);
    expect(keyLessons.length).toBeGreaterThanOrEqual(20);
    for (const l of keyLessons) {
      expect(
        LAYOUT_ORDER.some((layout) => isOffered(l, layout)),
        l.id,
      ).toBe(true);
    }
    for (const layout of LAYOUT_ORDER) {
      const offered = keyLessons.filter((l) => isOffered(l, layout));
      expect(offered.length, layout).toBeGreaterThanOrEqual(15);
    }
  });

  it('has a practice text of a sensible length where it is offered', () => {
    for (const l of LESSONS) {
      for (const layout of LAYOUT_ORDER) {
        if (!isOffered(l, layout)) continue;
        const length = Array.from(lessonTarget(l, layout)).length;
        expect(length, `${l.id} ${layout}`).toBeGreaterThanOrEqual(20);
        expect(length, `${l.id} ${layout}`).toBeLessThanOrEqual(110);
      }
    }
  });

  it('types every consonant of the chart with every vowel and ending group', () => {
    const chart = LESSONS.filter((x) => x.source === 'Standard 33-letter chart')
      .flatMap((x) => x.units)
      .filter((u) => Array.from(u).length === 1);
    expect(new Set(chart).size).toBe(33);
    for (const category of ['vowels', 'endings'] as const) {
      const sweeps = LESSONS.filter(
        (x) => x.category === category && x.drill === 'sweep',
      );
      expect(sweeps.length, category).toBeGreaterThan(0);
      const first = new Set(sweeps.flatMap((x) => x.units.map((u) => u[0])));
      expect([...first].sort(), category).toEqual([...new Set(chart)].sort());
    }
  });

  it('uses the tall ါ after the round letters ခ ဂ င ဒ ပ ဝ and ာ after the others', () => {
    const units = new Set(
      LESSONS.filter((x) => x.drill === 'sweep').flatMap((x) => x.units),
    );
    for (const good of [
      '\u1000\u102C', // ကာ
      '\u1001\u102B', // ခါ
      '\u1001\u102B\u1038', // ခါး
      '\u1001\u1031\u102B\u103A', // ခေါ်
      '\u1015\u1031\u102B\u1000\u103A', // ပေါက်
      '\u1000\u1031\u102C\u1004\u103A', // ကောင်
      '\u1004\u1031\u102B\u1004\u103A', // ငေါင်
    ]) {
      expect(units.has(good), good).toBe(true);
    }
    for (const bad of [
      '\u1001\u102C', // ခာ
      '\u1001\u1031\u102C\u103A', // ခော်
      '\u1000\u102B', // ကါ
      '\u1000\u1031\u102B\u1000\u103A', // ကေါက်
    ]) {
      expect(units.has(bad), bad).toBe(false);
    }
  });

  it('starts with three keyboard basics lessons: home row, Shift and the space bar', () => {
    const basics = LESSONS.filter((x) => x.category === 'basics');
    expect(basics.map((l) => l.id)).toEqual([
      'basics-01',
      'basics-02',
      'basics-03',
    ]);
    expect(basics.map((l) => l.keys?.shift)).toEqual([false, true, false]);
    expect(LESSONS[0]?.category).toBe('basics');
    for (const l of basics) {
      expect(l.title.my, l.id).not.toMatch(/\u1037\u103A/u);
    }
  });

  it('puts medials on consonants and keeps the class medial items', () => {
    for (const l of LESSONS.filter((x) => x.category === 'medials')) {
      for (const unit of l.units) {
        expect(unit, l.id).toMatch(/^[\u1000-\u1021][\u103B-\u103E]+$/u);
      }
    }
  });

  it('computes what a key-position lesson types on each layout', () => {
    const byKeys = (first: string, shift: boolean) =>
      LESSONS.find(
        (l) =>
          l.category === 'consonants' &&
          l.keys?.codes[0] === first &&
          l.keys.shift === shift,
      )!;
    // Home row, left: ေ ျ ိ ် ါ on the Windows layouts and macOS Myanmar.
    expect(unitsFor(byKeys('KeyA', false), 'windows-visual')).toEqual([
      '\u1000\u1031',
      '\u1000\u103B',
      '\u1000\u102D',
      '\u1000\u103A',
      '\u1000\u102B',
    ]);
    // Home row, right, base: ့ ြ ု ူ း, the keys H J K L ;.
    expect(unitsFor(byKeys('KeyH', false), 'mac-myanmar')).toEqual([
      '\u1000\u1037',
      '\u1000\u103C',
      '\u1000\u102F',
      '\u1000\u1030',
      '\u1000\u1038',
    ]);
    // Right middle finger with Shift has one letter on the Myanmar layouts, so it is not offered there.
    expect(isOffered(byKeys('KeyI', true), 'windows-visual')).toBe(false);
    expect(isOffered(byKeys('KeyI', true), 'mac-myanmar')).toBe(false);
  });

  it('has a source, a title in both languages and is verified', () => {
    for (const l of LESSONS) {
      expect(l.source, l.id).not.toBe('');
      expect(l.title.en, l.id).not.toBe('');
      expect(l.title.my, l.id).toMatch(/[\u1000-\u109F]/u);
      expect(l.verified, l.id).toBe(true);
    }
  });
});
