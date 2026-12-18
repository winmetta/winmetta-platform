// The registry of mini apps (docs/meditation-bell.md §2). The listing page, the sitemap and a
// later desktop or mobile shell read this one file, so adding a mini app is one entry plus its
// page.
import type { MessageKey } from '../i18n/messages';

/**
 * The listing page and the bell are always built but stay unlinked, noindex and out of the
 * sitemap until this is on (docs/implementation-plan.md §5E).
 */
export const miniAppsEnabled = import.meta.env.PUBLIC_MINI_APPS === 'true';

/**
 * The review features of the English–Myanmar Dictionary (opt-in card, Settings rows, Rate buttons, the
 * Privacy paragraph) need the review endpoint, /api/reviews (docs/english-myanmar-dictionary.md §7, applied
 * 2026-12-11). Off where it does not exist; `npm run dev` turns it on with a local stand-in.
 */
export const dictionaryReviewsEnabled =
  import.meta.env.PUBLIC_DICTIONARY_REVIEWS === 'true';

/**
 * The Burmese → English direction of the English–Myanmar Dictionary (docs/english-myanmar-dictionary.md §13).
 * It needs the release's `reverse/` files on the CDN (or the mock, in dev); off by default, so the page
 * has no direction switch until the files are published.
 */
export const dictionaryReverseEnabled =
  import.meta.env.PUBLIC_DICTIONARY_REVERSE === 'true';

export type MiniAppStatus = 'beta' | 'live' | 'coming';

export interface MiniApp {
  /** Stable id: analytics, storage keys and the icon file name. */
  id: string;
  /** The last URL segment: /<locale>/mini-apps/<slug>/. */
  slug: string;
  /** File name (without .svg) in src/assets/mini-apps/; MiniAppIcon.astro resolves it. */
  icon: string;
  name: MessageKey;
  description: MessageKey;
  status: MiniAppStatus;
}

/** Listing order on the mini apps page and the home page. */
export const miniApps: readonly MiniApp[] = [
  {
    id: 'meditation-bell',
    slug: 'meditation-bell',
    icon: 'meditation-bell',
    name: 'miniAppBellName',
    description: 'miniAppBellDescription',
    status: 'beta',
  },
  {
    id: 'myanmar-typing-practice',
    slug: 'myanmar-typing-practice',
    icon: 'myanmar-typing-practice',
    name: 'miniAppMtpName',
    description: 'miniAppMtpDescription',
    status: 'beta',
  },
  {
    id: 'mlr-burmese-typing',
    slug: 'mlr-burmese-typing',
    icon: 'mlr-burmese-typing',
    name: 'miniAppTypingName',
    description: 'miniAppTypingDescription',
    status: 'beta',
  },
  {
    id: 'burmese-text-converter',
    slug: 'burmese-text-converter',
    icon: 'burmese-text-converter',
    name: 'miniAppConverterName',
    description: 'miniAppConverterDescription',
    status: 'beta',
  },
  {
    id: 'clock',
    slug: 'clock',
    icon: 'clock',
    name: 'miniAppClockName',
    description: 'miniAppClockDescription',
    status: 'beta',
  },
  {
    id: 'sabbath-calendar',
    slug: 'sabbath-calendar',
    icon: 'sabbath-calendar',
    name: 'miniAppSabbathName',
    description: 'miniAppSabbathDescription',
    status: 'beta',
  },
  {
    id: 'english-myanmar-dictionary',
    slug: 'english-myanmar-dictionary',
    icon: 'english-myanmar-dictionary',
    name: 'miniAppEnglishDictionaryName',
    description: 'miniAppEnglishDictionaryDescription',
    status: 'beta',
  },
  {
    id: 'pali-dictionary',
    slug: 'pali-dictionary',
    icon: 'pali-dictionary',
    name: 'miniAppPaliDictionaryName',
    description: 'miniAppPaliDictionaryDescription',
    status: 'beta',
  },
];

export const miniAppBySlug = (slug: string): MiniApp | undefined =>
  miniApps.find((app) => app.slug === slug);

/** A `coming` app has a tile but no page and no link. */
export const hasPage = (app: MiniApp): boolean => app.status !== 'coming';
