// The sample senses of the mock. They are real records of the public data repository
// (winmetta/english-myanmar-dictionary-data, CC BY-SA 4.0), copied by hand from its `data/entries` files
// on 2026-12-09 (a handful, so the page can be built and tested before a release exists). Not a release:
// the page says "sample" while these are shown.
import type { Sense } from './contract';

export const MOCK_RELEASE = 'v0.0.0-sample';

export const senses: readonly Sense[] = [
  {
    id: '626164-0',
    headword: 'bad',
    index: 0,
    pos: 'adjective',
    english: 'unpleasant, harmful, or of low quality',
    burmese: 'ဆိုးသော',
    explanation: 'မနှစ်မြို့ဖွယ်ဖြစ်သော၊ အန္တရာယ်ရှိသော သို့မဟုတ် အရည်အသွေးနိမ့်သော',
    note: 'Common, neutral everyday adjective used broadly for things, situations, or quality.',
    status: 'unreviewed',
  },
  {
    id: '626164-1',
    headword: 'bad',
    index: 1,
    pos: 'adjective',
    english: 'not skilled at something',
    burmese: 'ညံ့သော',
    explanation: 'တစ်စုံတစ်ခုတွင် မကျွမ်းကျင်သော',
    note: "Everyday, neutral-to-informal usage; commonly followed by 'at' and a noun or gerund.",
    status: 'unreviewed',
  },
  {
    id: '62616e6b-0',
    headword: 'bank',
    index: 0,
    pos: 'noun',
    english: 'a business that keeps and lends money',
    burmese: 'ဘဏ်',
    explanation: 'ငွေကို သိမ်းဆည်းပြီး ချေးငှားပေးသည့် စီးပွားရေးလုပ်ငန်း',
    note: 'Neutral everyday term for a financial institution. Applies only to this financial sense, not to other meanings such as a river bank.',
    status: 'unreviewed',
  },
  {
    id: '62616e6b-1',
    headword: 'bank',
    index: 1,
    pos: 'noun',
    english: 'the sloping land at the edge of a river',
    burmese: 'ကမ်းပါး',
    explanation: 'မြစ်တစ်ခု၏ အစွန်းနားရှိ ဆင်ခြေလျှောမြေပြင်',
    note: 'This term can imply a bank or embankment; check the word used for a lake shore.',
    status: 'editorial_draft_needs_native_review',
  },
  {
    id: '746865-0',
    headword: 'the',
    index: 0,
    pos: 'article',
    english:
      'used before a noun to refer to a specific or already known person or thing',
    burmese: 'ထို',
    explanation:
      'ပြောသူနှင့် နားထောင်သူ နှစ်ဦးစလုံး သိပြီးသား သို့မဟုတ် တိကျသော အရာတစ်ခုကို ညွှန်းဆိုရာတွင် နာမ်ရှေ့၌ သုံးသော စကားလုံး',
    note: 'Definite article; often not translated directly into Burmese.',
    status: 'unreviewed',
  },
  {
    id: '7761746572-0',
    headword: 'water',
    index: 0,
    pos: 'noun',
    english:
      'a clear liquid that falls as rain and is needed for drinking and washing',
    burmese: 'ရေ',
    explanation: 'မိုးအဖြစ် ရွာကျပြီး သောက်သုံးရန်နှင့် ဆေးကြောရန် လိုအပ်သော ကြည်လင်သည့် အရည်',
    note: 'Everyday neutral noun; uncountable in this general sense.',
    status: 'unreviewed',
  },
  {
    id: '7761746572-1',
    headword: 'water',
    index: 1,
    pos: 'verb',
    english: 'to pour water onto plants or soil',
    burmese: 'ရေလောင်းသည်',
    explanation: 'အပင်များ သို့မဟုတ် မြေဆီလွှာပေါ်သို့ ရေလောင်းသည်',
    note: 'Everyday, neutral verb used in gardening and caring for plants.',
    status: 'unreviewed',
  },
];

/** Example words offered on the empty page (all in the sample). */
export const EXAMPLES = ['bad', 'bank', 'water'] as const;
