// Common Burmese sentences for the Help dialog's Sentences tab (docs/typing-practice.md §3b): the Burmese in
// Unicode beside the MLR keys that type it, so a reader sees the difference. The MLR is never written here:
// the page asks the codec (`encode`), so it cannot disagree with the standard. The English meaning is a plain
// gloss, shown in both languages.
import { encode } from '@winmetta/mlr';

export interface Sentence {
  /** The Burmese, in Unicode, without spaces (Burmese text is usually written that way). */
  my: string;
  /** What it means. */
  en: string;
}

export const SENTENCES: readonly Sentence[] = [
  { my: 'မင်္ဂလာပါ', en: 'Hello' },
  { my: 'နေကောင်းလား။', en: 'How are you?' },
  { my: 'ကျေးဇူးတင်ပါတယ်။', en: 'Thank you.' },
  { my: 'မြန်မာစာသင်နေပါတယ်။', en: 'I am learning Burmese.' },
  { my: 'ဘုရားရှိခိုးပါတယ်။', en: 'I pay respects to the Buddha.' },
  { my: 'မေတ္တာပို့ပါတယ်။', en: 'I send loving-kindness.' },
  { my: 'ဓမ္မစကားနားထောင်ပါမယ်။', en: 'I will listen to the Dhamma talk.' },
  { my: 'သာဓု၊ သာဓု၊ သာဓု။', en: 'Sadhu, sadhu, sadhu (well done).' },
];

/** Each sentence with its MLR keys. */
export const sentenceRows = (): { my: string; en: string; mlr: string }[] =>
  SENTENCES.map((sentence) => ({ ...sentence, mlr: encode(sentence.my) }));
