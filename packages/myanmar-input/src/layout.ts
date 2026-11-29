// The on-screen keyboard's layout: Windows' "Myanmar (Visual order)" Unicode keyboard (KBDMYAN,
// the Myanmar layout that ships with Windows), as published by Microsoft at
// https://learn.microsoft.com/en-us/globalization/keyboards/kbdmyan_2.html . The keys are facts about
// which key gives which character; no code is copied. Each key has the character it types plain and
// with Shift, in the physical order of a US keyboard.
//
// "Visual order" means a ေ (and a ြ) is typed before its consonant, as it looks. `typeVirtual` puts
// it after the consonant, so the text is valid Unicode whatever the method.

export interface LayoutKey {
  /** The character typed plain. */
  base: string;
  /** The character typed with Shift. */
  shift: string;
}

const pairs = (text: string): LayoutKey[] =>
  text
    .split(' ')
    .map((pair) => ({ base: [...pair][0] ?? '', shift: [...pair][1] ?? '' }));

/** Four rows, from the number row to the bottom letter row. Each pair is plain then Shift. */
export const WINDOWS_LAYOUT: readonly (readonly LayoutKey[])[] = [
  pairs('ၐဎ ၁ဍ ၂ၒ ၃ဋ ၄ၓ ၅ၔ ၆ၕ ၇ရ ၈* ၉( ၀) -_ =+'),
  pairs('ဆဈ တဝ နဣ မ၎ အဤ ပ၌ ကဥ င၍ သဿ စဏ ဟဧ ဩဪ'),
  pairs('ေဗ ျှ ိီ ်္ ါွ ့ံ ြဲ ုဒ ူဓ းဂ \'" ၏ၑ'),
  pairs('ဖဇ ထဌ ခဃ လဠ ဘယ ညဉ ာဦ ,၊ .။ /?'),
];

// A consonant a leading vowel sign belongs to: the letters ka to a, and great sa.
const CONSONANT = /^[\u1000-\u1021\u103F]$/;
// ေ and ြ typed before their consonant, when nothing in front of them could own them.
const LEADING_SIGNS =
  // eslint-disable-next-line no-misleading-character-class -- marks are matched as plain code points
  /(?<![\u1000-\u1021\u103B-\u103E\u1039])[\u1031\u103C]{1,2}$/;

/**
 * What to type for `key` after `before` (the text before the caret): the text, and how many characters
 * before the caret it replaces. A consonant typed after a leading ေ or ြ goes in front of it, so the
 * Windows layout's visual order gives valid Unicode (ေ then က becomes ကေ). Every other key types itself.
 */
export function typeVirtual(
  before: string,
  key: string,
): { text: string; replace: number } {
  if (!CONSONANT.test(key)) return { text: key, replace: 0 };
  const signs = LEADING_SIGNS.exec(before)?.[0];
  if (!signs) return { text: key, replace: 0 };
  // Canonical order: medial ra (ြ) comes before ေ.
  const ordered = [...signs].sort().reverse().join('');
  return { text: key + ordered, replace: signs.length };
}
