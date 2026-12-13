// Which look suits the device (docs/clock.md §3). Pure: the page passes in what the browser reports.
// Nothing here asks for high-entropy client hints, and a look chosen in Settings always wins.
export const looks = ['soft', 'tonal', 'flat'] as const;
export type Look = (typeof looks)[number];

export interface NavigatorInfo {
  userAgentData?: { platform?: string };
  userAgent?: string;
  platform?: string;
  maxTouchPoints?: number;
}

/** Soft for iPhone, iPad and Mac, Tonal for Android, Flat for Windows and anything else. */
export function detectLook(info: NavigatorInfo): Look {
  const hinted = info.userAgentData?.platform?.toLowerCase();
  if (hinted) {
    if (hinted === 'android') return 'tonal';
    if (hinted === 'macos' || hinted === 'ios') return 'soft';
    if (hinted === 'windows') return 'flat';
  }
  const agent = info.userAgent ?? '';
  if (/Android/i.test(agent)) return 'tonal';
  if (/iPhone|iPad|iPod/i.test(agent)) return 'soft';
  if (/Windows/i.test(agent)) return 'flat';
  // iPadOS asks for the desktop site and says it is a Mac, but a Mac has no touch screen.
  if (/Mac/i.test(info.platform ?? agent)) return 'soft';
  return 'flat';
}
