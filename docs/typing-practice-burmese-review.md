# MLR Burmese Typing: Burmese text review

This is a review package for a native Burmese reader. It collects every Burmese message of the MLR Burmese Typing mini app (`/my/mini-apps/burmese-typing/`) exactly as it is in `apps/web/src/i18n/messages/my.json` today, next to the English text. Nothing here has been rewritten; the Burmese is Unicode and is copied as is. The Help guides are longer and live in a separate repository; see section 7.

## What the app does

MLR Burmese Typing teaches **MLR** (Myanmar Lossless Romanization), a way of writing Burmese with ordinary keyboard keys: `ka` is က, `kha` is ခ, `aung` is အောင်. Every Burmese letter has a key, and MLR turns back into the same Burmese without loss. The app has three views: **Keyboard only** (an on-screen Burmese keyboard that types as you press keys), **Chart** (every letter, vowel, tone, medial, stacked letter and word with its MLR keys) and **Practice** (lessons that show a letter or word to type). A **Help** dialog explains how MLR works. Everything runs in the reader's browser; what is typed is never sent anywhere.

## How to review

Fill in the **Review** column of each row with one of:

- **OK**: the Burmese is correct and natural.
- **change to ...**: write the Burmese you would use instead.
- **unclear**: you cannot tell what the sentence is meant to say; add a note.

Please check meaning, spelling, politeness level and whether a reader who knows little English would understand it. The English meanings of the eight example sentences in the Help dialog (section 6 note) and the Burmese sentences themselves are also new; please check the sentences (`apps/web/src/lib/typing-practice/sentences.ts`) as well. Everything here was written by an AI assistant and has never been checked by a Burmese speaker.

## How to read the tables

- `{link}`, `{lesson}`, `{total}`, `{done}`, `{keys}` and `{key}` are placeholders the app fills in (a link, a lesson name, a number, one or more keys such as `ka`). Keep them in the Burmese text.
- **Type** is _Translated_ when the Burmese differs from the English, and _English by design_ when the Burmese is the English word or phrase on purpose (for example the product name MLR, or the Shift key). If a row is _English by design_ you only need to say whether you agree, or give a Burmese alternative.
- MLR key examples in the text (`ka`, `x`, `ngx`, `.`, `:`) are typed keys, not Burmese words; they stay in Latin letters.
- Some chart words (ဗျည်းတွဲ for medials, ထပ်ဗျည်း for stacked letters, ကဝဂ်/စဝဂ်/ဋဝဂ်/တဝဂ်/ပဝဂ် for the consonant groups) are the traditional grammar terms. Please confirm they are the ones a learner would recognise.
- "Creaky tone" and "high tone" appear in English inside Burmese sentences in the Chart intro (`typingRefIntroTones`) on purpose, because they are the names used in the MLR guides. Say if you prefer Burmese names.


## 1. Page, intro and privacy

| Key | Where shown | English | Burmese (current) | Type | Review |
| --- | --- | --- | --- | --- | --- |
| `miniAppTypingName` | Card title on the Mini Apps list and the page heading | MLR Burmese Typing | MLR မြန်မာစာ ရိုက်ခြင်း | Translated |  |
| `miniAppTypingDescription` | Card text on the Mini Apps list and page description | Learn which keys type which Burmese letters, with an on-screen keyboard to guide you. | မည်သည့်ခလုတ်က မည်သည့်မြန်မာအက္ခရာကို ရိုက်ထုတ်သည်ကို ဖန်သားပြင်ပေါ်ရှိ ကီးဘုတ်ဖြင့် လေ့လာပါ။ | Translated |  |
| `typingIntro` | Short explanation at the top of the page; {link} is the next row | {link} is a way of writing Burmese with ordinary keys. Every Burmese letter has one fixed spelling, and the text can be turned back into Burmese without losing anything. For example, ka is က, kaa: is ကား and aung is အောင်. A consonant needs a vowel letter after it, so type the consonant, then a. Tap a key to see what it types, browse the consonant chart, or practise one lesson at a time. | {link} သည် ပုံမှန်ကီးဘုတ်ခလုတ်များဖြင့် မြန်မာစာ ရေးသည့်နည်း ဖြစ်သည်။ မြန်မာအက္ခရာတိုင်းတွင် သတ်မှတ်ထားသော စာလုံးပေါင်းတစ်မျိုးသာ ရှိပြီး မူရင်းမြန်မာစာသို့ ဘာမျှမဆုံးရှုံးဘဲ ပြန်ပြောင်းနိုင်သည်။ ဥပမာ - ka သည် က၊ kaa: သည် ကား၊ aung သည် အောင် ဖြစ်သည်။ ဗျည်းတစ်လုံးနောက်တွင် သရအက္ခရာတစ်လုံး လိုအပ်သဖြင့် ဗျည်းကို ရိုက်ပြီး a ကို ရိုက်ပါ။ ခလုတ်တစ်ခုကို နှိပ်၍ ၎င်းရိုက်ထုတ်သည်ကို ကြည့်ပါ၊ ဗျည်းဇယားကို ကြည့်ပါ၊ သို့မဟုတ် သင်ခန်းစာတစ်ခုချင်း လေ့ကျင့်ပါ။ | Translated |  |
| `typingIntroLink` | The linked words at the start of the intro (goes to the MLR specification) | MLR (Myanmar Lossless Romanization) | MLR (Myanmar Lossless Romanization) | English by design |  |
| `typingNeedsJs` | Message shown when JavaScript is off | MLR Burmese Typing needs JavaScript. Please turn it on in your browser. | MLR မြန်မာစာ ရိုက်ခြင်း အတွက် JavaScript လိုအပ်ပါသည်။ သင့်ဘရောက်ဇာတွင် ဖွင့်ပေးပါ။ | Translated |  |
| `privacyTypingAnalytics` | Paragraph on the Privacy page about the app | MLR Burmese Typing runs entirely in your browser: what you type on its keyboard is not sent anywhere. Your choices for the key legend and for showing the keys in practice, and how far you got in each practice lesson, are saved on this device only. When analytics is enabled, we count feature use in MLR Burmese Typing, such as which view and lesson are opened and how many mistakes a practice item took, as fixed labels and ranges. Analytics never receives what you type or which item you were practising. | MLR မြန်မာစာ ရိုက်ခြင်းသည် သင့်ဘရောက်ဇာထဲတွင်သာ လုံးဝ အလုပ်လုပ်သည်။ ၎င်း၏ ကီးဘုတ်ပေါ်တွင် သင်ရိုက်သည့်စာကို မည်သည့်နေရာသို့မျှ မပို့ပါ။ ခလုတ်ပေါ်ရှိ အက္ခရာနှင့် လေ့ကျင့်ရာတွင် ခလုတ်များ ပြခြင်း ရွေးချယ်မှုများနှင့် သင်ခန်းစာတစ်ခုချင်းတွင် မည်မျှရောက်ပြီဟူသော အချက်ကို ဤစက်ပေါ်တွင်သာ သိမ်းဆည်းသည်။ အန်နာလစ်တစ်ကို ဖွင့်ထားလျှင် မည်သည့်မြင်ကွင်းနှင့် သင်ခန်းစာကို ဖွင့်သည်၊ လေ့ကျင့်ခန်းတစ်ခုတွင် အမှားမည်မျှ ရှိသည်ကဲ့သို့သော မြန်မာစာ ရိုက်လေ့ကျင့်ရန် အသုံးပြုမှုကို သတ်မှတ်ထားသော အညွှန်းများနှင့် အပိုင်းအခြားများအဖြစ် ရေတွက်သည်။ သင်ရိုက်သည့်စာ သို့မဟုတ် သင်လေ့ကျင့်နေသည့် ကိစ္စကို အန်နာလစ်တစ်က မည်သည့်အခါမျှ မရရှိပါ။ | Translated |  |

## 2. Views, keyboard and typed text

| Key | Where shown | English | Burmese (current) | Type | Review |
| --- | --- | --- | --- | --- | --- |
| `typingViewLabel` | Screen-reader label of the three view tabs | View | မြင်ကွင်း | Translated |  |
| `typingTabKeyboard` | View tab 1 | Keyboard only | ကီးဘုတ်သာ | Translated |  |
| `typingTabChart` | View tab 2 | Chart | ဇယား | Translated |  |
| `typingTabPractice` | View tab 3 | Practice | လေ့ကျင့်ရန် | Translated |  |
| `typingOutput` | Screen-reader label of the typed-text box | Typed text | ရိုက်ထားသော စာ | Translated |  |
| `typingOutputEmpty` | Placeholder in the empty typed-text box | Press a key to start. | စတင်ရန် ခလုတ်တစ်ခု နှိပ်ပါ။ | Translated |  |
| `typingBackspace` | Button that deletes the last key | Delete last | နောက်ဆုံးကို ဖျက်ရန် | Translated |  |
| `typingClear` | Button that clears all typed text | Clear | ရှင်းရန် | Translated |  |
| `typingShift` | Shift key label on the on-screen keyboard | Shift | Shift | English by design |  |
| `typingSpace` | Space key label on the on-screen keyboard | Space | နေရာလွတ် | Translated |  |
| `typingKeyboardLabel` | Screen-reader label of the on-screen keyboard | Burmese keyboard | မြန်မာ ကီးဘုတ် | Translated |  |

## 3. Letter details and Settings

| Key | Where shown | English | Burmese (current) | Type | Review |
| --- | --- | --- | --- | --- | --- |
| `typingDetailTitle` | Heading of the letter details panel | Letter details | အက္ခရာ အသေးစိတ် | Translated |  |
| `typingDetailEmpty` | Text in the panel before a letter is chosen | Tap a key or a chart letter to see how to type it. | ရိုက်နည်းကို ကြည့်ရန် ခလုတ် သို့မဟုတ် ဇယားရှိ အက္ခရာတစ်ခုကို နှိပ်ပါ။ | Translated |  |
| `typingDetailKeys` | Panel line listing the keys of a letter | Keys: {keys} | ခလုတ်များ - {keys} | Translated |  |
| `typingDetailPartial` | Panel line when only part of the keys are pressed | Press {keys} to type this letter. | ဤအက္ခရာကို ရိုက်ရန် {keys} ကို နှိပ်ပါ။ | Translated |  |
| `typingDetailAlias` | Panel line when the letter has a different standard MLR spelling | MLR spells this {keys}. | MLR တွင် {keys} ဟု ရေးသည်။ | Translated |  |
| `typingSettings` | Settings button and dialog heading | Settings | ဆက်တင်များ | Translated |  |
| `typingSettingsClose` | Close button of Settings | Close | ပိတ်ရန် | Translated |  |
| `typingSettingsKeyboard` | Settings group heading | Keyboard | ကီးဘုတ် | Translated |  |
| `typingLegendSetting` | Settings switch name | Key legend | ခလုတ်ပေါ်ရှိ အက္ခရာ | Translated |  |
| `typingLegendHelp` | Settings switch explanation | Shows the Latin letter in the corner of each key on the on-screen keyboard. Turn it off to see Burmese letters only. | ဖန်သားပြင်ပေါ်ရှိ ကီးဘုတ်၏ ခလုတ်တစ်ခုချင်း ထောင့်တွင် လက်တင်အက္ခရာကို ပြသည်။ ပိတ်ထားလျှင် မြန်မာအက္ခရာများကိုသာ မြင်ရမည်။ | Translated |  |
| `typingSettingsPractice` | Settings group heading | Practice | လေ့ကျင့်ခြင်း | Translated |  |
| `typingKeysSetting` | Settings switch name (Practice) | Show keys | ခလုတ်များ ပြခြင်း | Translated |  |
| `typingKeysHelp` | Settings switch explanation | Shows the MLR keys to type under the letter or word in Practice, so you can follow on a physical keyboard. Turn it off to find the keys from the highlighted key alone. | လေ့ကျင့်ခန်းတွင် အက္ခရာ သို့မဟုတ် စကားလုံးအောက်၌ ရိုက်ရမည့် MLR ခလုတ်များကို ပြသည်၊ ထို့ကြောင့် စက်ပစ္စည်း၏ ကီးဘုတ်ဖြင့် လိုက်ရိုက်နိုင်သည်။ ပိတ်ထားလျှင် အလင်းပေးထားသော ခလုတ်ကိုသာ ကြည့်၍ ရှာရမည်။ | Translated |  |
| `typingSwitchOn` | Switch state | On | ဖွင့် | Translated |  |
| `typingSwitchOff` | Switch state | Off | ပိတ် | Translated |  |

## 4. Chart

| Key | Where shown | English | Burmese (current) | Type | Review |
| --- | --- | --- | --- | --- | --- |
| `typingChartHelp` | Hint at the top of the Chart | Tap a letter to see which keys to press. | နှိပ်ရမည့် ခလုတ်များကို ကြည့်ရန် အက္ခရာတစ်ခုကို နှိပ်ပါ။ | Translated |  |
| `typingRefChart` | Heading of the Chart | Chart | ဇယား | Translated |  |
| `typingRefSections` | Screen-reader label of the Chart section list | Chart sections | ဇယား အပိုင်းများ | Translated |  |
| `typingRefSectionLetters` | Chart section name | Letters on their own | သီးသန့်အက္ခရာများ | Translated |  |
| `typingRefSectionExtras` | Chart section name | Digits, spacing and marks | ဂဏန်း၊ နေရာခြားခြင်းနှင့် အမှတ်အသားများ | Translated |  |
| `typingRefSectionBuild` | Chart section name | Build a syllable | ဝဏ္ဏတစ်ခု တည်ဆောက်ရန် | Translated |  |
| `typingRefIntroConsonants` | Chart section intro, consonants | Every consonant is typed with a vowel letter after it: ka is က, kha is ခ. | ဗျည်းတိုင်းကို နောက်တွင် သရအက္ခရာတစ်လုံးဖြင့် ရိုက်သည် - ka သည် က၊ kha သည် ခ ဖြစ်သည်။ | Translated |  |
| `typingRefIntroVowels` | Chart section intro, vowels | The vowel or ending goes after the consonant. Shown after k: kaa is ကာ, kaung is ကောင်. | သရ သို့မဟုတ် အဆုံးသတ်ကို ဗျည်းနောက်တွင် ထည့်သည်။ k နောက်တွင် ပြထားသည် - kaa သည် ကာ၊ kaung သည် ကောင် ဖြစ်သည်။ | Translated |  |
| `typingRefIntroTones` | Chart section intro, tones | Add . for the creaky tone and : for the high tone. The plain tone has no mark. a, i and u spell it with a longer key (a, aa, aa:). | creaky tone အတွက် . ကို၊ high tone အတွက် : ကို ထည့်သည်။ ပုံမှန်အသံတွင် အမှတ်အသား မရှိပါ။ a၊ i၊ u တို့ကို ပိုရှည်သော ခလုတ်ဖြင့် ရေးသည် (a၊ aa၊ aa:)။ | Translated |  |
| `typingRefIntroMedials` | Chart section intro, medials | ya, ra and wa go between the consonant and the vowel. The ha-medials and a few onsets start with their own letters. | ယပင့် (ya)၊ ရရစ် (ra)၊ ဝဆွဲ (wa) တို့သည် ဗျည်းနှင့် သရကြားတွင် ဝင်သည်။ ဟထိုးနှင့် အချို့သော စတင်သံများသည် ကိုယ်ပိုင်စာလုံးများဖြင့် စသည်။ | Translated |  |
| `typingRefIntroStacking` | Chart section intro, stacking | x stacks the next consonant under the last one, ngx makes a kinzi, f writes an asat and M writes ံ. | x သည် နောက်ဗျည်းကို အောက်သို့ ထပ်ပေးသည်၊ ngx သည် ကင်းဆီး၊ f သည် အသတ်၊ M သည် ံ ကို ရေးသည်။ | Translated |  |
| `typingRefIntroLetters` | Chart section intro, letters | Capital letters write whole independent vowels and special words. They are typed on their own. | စာလုံးကြီးများသည် သီးသန့်သရများနှင့် အထူးစကားလုံးများကို တစ်လုံးလုံးဖြင့် ရေးသည်။ တစ်ခုချင်း သီးသန့် ရိုက်ရသည်။ | Translated |  |
| `typingRefIntroWords` | Chart section intro, words | Real words, typed one syllable after another. Tap one to see its keys. | စကားလုံးအစစ်များကို ဝဏ္ဏတစ်ခုပြီးတစ်ခု ရိုက်ပုံ ပြထားသည်။ တစ်ခုကို နှိပ်၍ ခလုတ်များ ကြည့်ပါ။ | Translated |  |
| `typingRefIntroExtras` | Chart section intro, extras | Digits type as themselves, \| and , are the Myanmar full stop and comma, and - keeps two syllables apart. | ဂဏန်းများကို ထိုအတိုင်း ရိုက်သည်၊ \| နှင့် , တို့သည် မြန်မာ ပုဒ်မနှင့် ပုဒ်ဖြတ် ဖြစ်ပြီး - သည် ဝဏ္ဏနှစ်ခုကို ခွဲထားသည်။ | Translated |  |
| `typingRefIntroBuild` | Chart section intro, build | Choose a consonant, a medial, a vowel or ending and a tone to see the syllable and the keys that spell it. | ဗျည်း၊ ဗျည်းတွဲ၊ သရ သို့မဟုတ် အဆုံးသတ်နှင့် အသံကို ရွေးပါ၊ ထိုအခါ ဝဏ္ဏနှင့် ၎င်းကို ရေးသော ခလုတ်များ မြင်ရမည်။ | Translated |  |
| `typingRefGroupOpen` | Chart group heading, open | Open vowels | ဖွင့်သရများ | Translated |  |
| `typingRefGroupNasal` | Chart group heading, nasal | Nasal endings | နှာသံ အဆုံးသတ်များ | Translated |  |
| `typingRefGroupStopped` | Chart group heading, stopped | Stopped endings | တိတ်သံ အဆုံးသတ်များ | Translated |  |
| `typingRefGroupVariants` | Chart group heading, variants | Spelling variants | အစားထိုး စာလုံးပေါင်းများ | Translated |  |
| `typingRefGroupAfter` | Chart group heading, after | After the consonant | ဗျည်းနောက် | Translated |  |
| `typingRefGroupOnsets` | Chart group heading, onsets | ha-medials and other onsets | ဟထိုးနှင့် အခြား စတင်သံများ | Translated |  |
| `typingRefGroupStacks` | Chart group heading, stacks | Stacked letters | ထပ်ဗျည်းများ | Translated |  |
| `typingRefGroupMarks` | Chart group heading, marks | Asat, anusvara and more | အသတ်၊ အနုစွာရနှင့် အခြား | Translated |  |
| `typingRefGroupIndependent` | Chart group heading, independent | Independent vowels | သီးသန့်သရများ | Translated |  |
| `typingRefGroupSpecial` | Chart group heading, special | Special words | အထူးစကားလုံးများ | Translated |  |
| `typingRefGroupWordsDhamma` | Chart group heading, wordsdhamma | Dhamma words | ဓမ္မစကားလုံးများ | Translated |  |
| `typingRefGroupWordsEveryday` | Chart group heading, wordseveryday | Everyday words | နေ့စဉ်သုံး စကားလုံးများ | Translated |  |
| `typingRefGroupWordsPhrases` | Chart group heading, wordsphrases | Greetings and phrases | နှုတ်ဆက်စကားနှင့် စကားစုများ | Translated |  |
| `typingRefGroupDigits` | Chart group heading, digits | Digits | ဂဏန်းများ | Translated |  |
| `typingRefGroupSpacing` | Chart group heading, spacing | Separator and punctuation | ခွဲခြားခြင်းနှင့် ပုဒ်ဖြတ်အမှတ်အသား | Translated |  |
| `typingRefTonehead` | Column heading of the tones table | Vowel or ending | သရ သို့မဟုတ် အဆုံးသတ် | Translated |  |
| `typingRefToneCreaky` | Column heading of the tones table | Creaky ( . ) | Creaky ( . ) | English by design |  |
| `typingRefTonePlain` | Column heading of the tones table | Plain | ပုံမှန် | Translated |  |
| `typingRefToneHigh` | Column heading of the tones table | High ( : ) | High ( : ) | English by design |  |
| `typingRefBConsonant` | Builder field label | Consonant | ဗျည်း | Translated |  |
| `typingRefBMedial` | Builder field label | Medial | ဗျည်းတွဲ | Translated |  |
| `typingRefBVowel` | Builder field label | Vowel or ending | သရ သို့မဟုတ် အဆုံးသတ် | Translated |  |
| `typingRefBTone` | Builder field label | Tone | အသံ | Translated |  |
| `typingRefBNone` | Builder choice meaning "no medial" | None | မရှိ | Translated |  |
| `typingRefBShow` | Builder button that lights the keys | Tap to show the keys on the keyboard | ကီးဘုတ်ပေါ်တွင် ခလုတ်များ ပြရန် နှိပ်ပါ | Translated |  |
| `typingRefBInvalid` | Builder message when the choices are not a syllable | This combination is not a syllable. | ဤပေါင်းစပ်မှုသည် ဝဏ္ဏမဟုတ်ပါ။ | Translated |  |
| `typingGroupVelar` | Consonant group heading, by place of sound | Velar | ကဝဂ် | Translated |  |
| `typingGroupPalatal` | Consonant group heading, by place of sound | Palatal | စဝဂ် | Translated |  |
| `typingGroupRetroflex` | Consonant group heading, by place of sound | Retroflex | ဋဝဂ် | Translated |  |
| `typingGroupDental` | Consonant group heading, by place of sound | Dental | တဝဂ် | Translated |  |
| `typingGroupLabial` | Consonant group heading, by place of sound | Labial | ပဝဂ် | Translated |  |
| `typingGroupOther` | Consonant group heading, by place of sound | Others | အခြား | Translated |  |

## 5. Practice

| Key | Where shown | English | Burmese (current) | Type | Review |
| --- | --- | --- | --- | --- | --- |
| `typingLessonLabel` | Label of the lesson choice | Lesson | သင်ခန်းစာ | Translated |  |
| `typingLessonConsonants` | Lesson name | Consonants | ဗျည်းများ | Translated |  |
| `typingLessonRhymes` | Lesson name | Vowels and endings | သရနှင့် အဆုံးသတ်များ | Translated |  |
| `typingLessonTones` | Lesson name | Tones | အသံ အနိမ့်အမြင့် | Translated |  |
| `typingLessonMedials` | Lesson name | Medials | ဗျည်းတွဲများ | Translated |  |
| `typingLessonStacking` | Lesson name | Stacked letters | ထပ်ဗျည်းများ | Translated |  |
| `typingLessonWords` | Lesson name | Words | စကားလုံးများ | Translated |  |
| `typingTarget` | Heading above the practice letter | Type this | ဤအက္ခရာကို ရိုက်ပါ | Translated |  |
| `typingProgress` | Practice progress, for example "3 of 99" | {done} of {total} | {total} ခုအနက် {done} | Translated |  |
| `typingWrong` | Message after a wrong key; {key} is the key to press | Not that one. Press {key}. | ထိုခလုတ် မဟုတ်ပါ။ {key} ကို နှိပ်ပါ။ | Translated |  |
| `typingGotIt` | Message after a right key | Got it | မှန်ပါသည် | Translated |  |
| `typingLessonDone` | Message when a lesson is finished | Lesson finished. | သင်ခန်းစာ ပြီးပါပြီ။ | Translated |  |
| `typingPracticeAgain` | Button after a finished lesson | Practise again | ထပ်မံ လေ့ကျင့်ရန် | Translated |  |
| `typingStartOver` | Button that restarts the lesson | Start over | ပြန်စရန် | Translated |  |
| `typingListOpen` | Button under the practice item that opens the list of all items | All examples | ဥပမာအားလုံး | Translated |  |
| `typingListTitle` | Heading of that list; {lesson} is a lesson name, {total} a number | {lesson}: {total} examples | {lesson} - ဥပမာ {total} ခု | Translated |  |
| `typingListHelp` | Hint under the list heading | Tap an example to practise from there. Done ones are ticked and the next one is outlined. | ဥပမာတစ်ခုကို နှိပ်၍ ထိုနေရာမှ စတင်လေ့ကျင့်ပါ။ ပြီးသည်များကို အမှန်ခြစ်ပြပြီး နောက်တစ်ခုကို ဘောင်ခတ်ပြထားသည်။ | Translated |  |
| `typingListDone` | Screen-reader word on a finished item | done | ပြီးပြီ | Translated |  |
| `typingListNext` | Screen-reader word on the next item | next | နောက်တစ်ခု | Translated |  |
| `typingListClose` | Close button of the list | Close | ပိတ်ရန် | Translated |  |

## 6. Help dialog

| Key | Where shown | English | Burmese (current) | Type | Review |
| --- | --- | --- | --- | --- | --- |
| `typingHelpTitle` | Heading of the Help dialog | Help | အကူအညီ | Translated |  |
| `typingHelpClose` | Close button of the Help dialog | Close | ပိတ်ရန် | Translated |  |
| `typingHelpTabs` | Screen-reader label of the Help tabs (not visible) | Help topics | အကူအညီ ခေါင်းစဉ်များ | Translated |  |
| `typingHelpTabBasics` | Help tab 1 | Text basics | စာသားအခြေခံ | Translated |  |
| `typingHelpTabHow` | Help tab 2 | How MLR works | MLR အလုပ်လုပ်ပုံ | Translated |  |
| `typingHelpTabCompare` | Help tab 3 | Compare | နှိုင်းယှဉ်ချက် | Translated |  |
| `typingHelpTabSentences` | Help tab (between How MLR works and Compare) | Sentences | ဝါကျများ | Translated |  |
| `typingSentencesIntro` | Text above the sentences table | Common Burmese sentences in Unicode, with the MLR keys that type each one. | အသုံးများသော မြန်မာဝါကျများကို မြန်မာယူနီကုဒ်ဖြင့် ရေးထားပြီး တစ်ခုချင်းကို ရိုက်ရန် MLR ခလုတ်များနှင့် ယှဉ်၍ ပြထားသည်။ | Translated |  |
| `typingSentencesMeaning` | Column heading of the sentences table | Meaning | အဓိပ္ပာယ် | Translated |  |
| `typingSentencesBurmese` | Column heading | Burmese | မြန်မာ | Translated |  |
| `typingSentencesMlr` | Column heading | MLR keys | MLR ခလုတ်များ | Translated |  |
| `typingHelpTabGlossary` | Help tab 4 | Glossary | ဝေါဟာရစာရင်း | Translated |  |
| `typingHelpGithub` | Link at the end of each Help tab (opens GitHub) | Read the full MLR specification on GitHub | MLR စံနှုန်းအပြည့်အစုံကို GitHub တွင် ဖတ်ရန် | Translated |  |
| `typingHelpLearn` | Label before the Help links under the intro | Learn: | လေ့လာရန်- | Translated |  |
| `typingHelpTryTitle` | Heading of the round-trip box in "How MLR works" | Try it | စမ်းကြည့်ပါ | Translated |  |
| `typingHelpTryInput` | Label of the Burmese input box | Type Burmese | မြန်မာစာ ရိုက်ပါ | Translated |  |
| `typingHelpTryMlr` | Label of the MLR result | MLR | MLR | English by design |  |
| `typingHelpTryBack` | Label of the result when MLR is turned back into Burmese | Back to Burmese | မြန်မာစာသို့ ပြန်ပြောင်းခြင်း | Translated |  |
| `typingHelpTrySame` | Shown when the round trip gives back exactly what was typed | The same as what you typed | ရိုက်ထားသည်နှင့် အတူတူပင် | Translated |  |
| `typingHelpTryCannot` | Error when the text has a character MLR cannot write | MLR cannot write one of these characters. Try Burmese or Pāḷi letters. | MLR ဖြင့် ဤစာလုံးတစ်လုံး မရေးနိုင်ပါ။ မြန်မာ သို့မဟုတ် ပါဠိအက္ခရာများကို စမ်းကြည့်ပါ။ | Translated |  |
| `typingHelpTryExamples` | Label of the example buttons | Examples | ဥပမာများ | Translated |  |
| `typingRefLearn` | Link in the Chart that opens the Help tab "How MLR works" | How does MLR work? | MLR က မည်သို့ အလုပ်လုပ်သနည်း။ | Translated |  |

## 7. The Help guides

The four Help tabs show guides that are Markdown files in the `winmetta/mlr` repository, copied into this app. The Burmese versions are in `mlr/docs/my/` (copied to `winmetta-platform/packages/mlr/docs/my/`). They are long and are reviewed there, not in this table:

| Tab | English | Burmese (to review) |
| --- | --- | --- |
| Text basics | `mlr/docs/text-basics.md` | `mlr/docs/my/text-basics.md` |
| How MLR works | `mlr/docs/how-it-works.md` | `mlr/docs/my/how-it-works.md` |
| Compare | `mlr/docs/compare.md` | `mlr/docs/my/compare.md` |
| Glossary | `mlr/docs/glossary.md` | `mlr/docs/my/glossary.md` |

All four Burmese guides were written by an AI assistant and have never been checked by a Burmese speaker. Please also check the facts in the Compare guide about how other systems (MLCTS, ALA-LC, Burglish and Google Input, Zawgyi, Win Innwa, Myanmar Unicode) write Burmese.

## After the review

Send the filled-in table back. Each change goes into `apps/web/src/i18n/messages/my.json` (and the guides into `mlr/docs/my/`); then remove the "flagged for review" notes in `docs/typing-practice.md` §8.
