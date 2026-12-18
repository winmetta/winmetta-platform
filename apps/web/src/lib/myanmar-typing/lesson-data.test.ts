import { describe, expect, it } from 'vitest';
import { hasZawgyiMarker } from '@winmetta/myanmar-convert/zawgyi';
import { LAYOUT_ORDER } from '../typing-practice/os-layouts';
import { CATEGORY_LABELS, LESSONS } from './lesson-data';
import { CATEGORY_IDS, lessonTarget } from './lessons';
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
      expect(l.units.length, l.id).toBeGreaterThan(0);
      expect(new Set(l.units).size, l.id).toBe(l.units.length);
      for (const unit of l.units) expect(unit, l.id).toMatch(MYANMAR);
    }
  });

  it('is Unicode in canonical order, never Zawgyi', () => {
    for (const l of LESSONS) {
      const target = lessonTarget(l);
      expect(hasZawgyiMarker(target), l.id).toBe(false);
      for (const bad of BAD_ORDER) expect(target, l.id).not.toMatch(bad);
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

  it('can be typed on all four layouts', () => {
    for (const l of LESSONS) {
      expect(layoutsThatCanType(lessonTarget(l)), l.id).toEqual([
        ...LAYOUT_ORDER,
      ]);
    }
  });

  it('has a practice text of a sensible length', () => {
    for (const l of LESSONS) {
      const length = Array.from(lessonTarget(l)).length;
      expect(length, l.id).toBeGreaterThanOrEqual(20);
      expect(length, l.id).toBeLessThanOrEqual(110);
    }
  });

  it('has a source, a title in both languages and is not yet verified', () => {
    for (const l of LESSONS) {
      expect(l.source, l.id).not.toBe('');
      expect(l.title.en, l.id).not.toBe('');
      expect(l.title.my, l.id).toMatch(/[\u1000-\u109F]/u);
      expect(l.verified, l.id).toBe(false);
    }
  });
});
