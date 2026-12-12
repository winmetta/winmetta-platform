import { describe, expect, it } from 'vitest';
import { decode } from '@winmetta/mlr';
import { EXAMPLES, convert } from './convert';

describe('convert', () => {
  it('turns Burmese into MLR and back', () => {
    const mlr = convert('toMlr', 'ကျေးဇူးတင်ပါတယ်');
    expect(mlr).toEqual({ ok: true, text: 'kye:zuu:tingpaatae' });
    expect(convert('toBurmese', 'kye:zuu:tingpaatae')).toEqual({
      ok: true,
      text: 'ကျေးဇူးတင်ပါတယ်',
    });
  });

  it('treats empty input as an empty result, not an error', () => {
    expect(convert('toMlr', '')).toEqual({ ok: true, text: '' });
    expect(convert('toBurmese', '')).toEqual({ ok: true, text: '' });
  });

  it('keeps line breaks and spaces', () => {
    const burmese = 'နေကောင်းလား\nဟုတ်ကဲ့';
    const result = convert('toMlr', burmese);
    expect(result.ok).toBe(true);
    if (result.ok) expect(decode(result.text)).toBe(burmese);
  });

  it('reports where MLR is not valid', () => {
    // A consonant with no vowel letter after it.
    expect(convert('toBurmese', 'k')).toEqual({ ok: false, at: 1 });
    expect(convert('toBurmese', 'ka k')).toEqual({ ok: false, at: 4 });
  });

  it('the two example lists match each other', () => {
    EXAMPLES.toMlr.forEach((burmese, i) => {
      expect(convert('toMlr', burmese)).toEqual({
        ok: true,
        text: EXAMPLES.toBurmese[i],
      });
      expect(convert('toBurmese', EXAMPLES.toBurmese[i] ?? '')).toEqual({
        ok: true,
        text: burmese,
      });
    });
  });
});
