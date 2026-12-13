import { describe, expect, it } from 'vitest';
import { detectLook, type NavigatorInfo } from './platform';

const cases: [string, NavigatorInfo, string][] = [
  [
    'Windows Chrome by client hint',
    { userAgentData: { platform: 'Windows' } },
    'flat',
  ],
  [
    'Android Chrome by client hint',
    { userAgentData: { platform: 'Android' } },
    'tonal',
  ],
  [
    'macOS Chrome by client hint',
    { userAgentData: { platform: 'macOS' } },
    'soft',
  ],
  [
    'Linux Chrome by client hint',
    { userAgentData: { platform: 'Linux' }, userAgent: 'X11; Linux x86_64' },
    'flat',
  ],
  [
    'iPhone Safari',
    {
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1',
      platform: 'iPhone',
    },
    'soft',
  ],
  [
    'iPad asking for the desktop site',
    {
      userAgent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15',
      platform: 'MacIntel',
      maxTouchPoints: 5,
    },
    'soft',
  ],
  [
    'Mac Safari',
    {
      userAgent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15',
      platform: 'MacIntel',
      maxTouchPoints: 0,
    },
    'soft',
  ],
  [
    'Android Firefox',
    {
      userAgent: 'Mozilla/5.0 (Android 15; Mobile; rv:130.0) Firefox/130.0',
      platform: 'Linux armv81',
    },
    'tonal',
  ],
  [
    'Windows Firefox',
    {
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:130.0) Gecko/20100101 Firefox/130.0',
      platform: 'Win32',
    },
    'flat',
  ],
  [
    'Linux Firefox',
    {
      userAgent: 'Mozilla/5.0 (X11; Linux x86_64; rv:130.0) Firefox/130.0',
      platform: 'Linux x86_64',
    },
    'flat',
  ],
  ['nothing reported', {}, 'flat'],
];

describe('detectLook', () => {
  it.each(cases)('%s', (_name, info, look) => {
    expect(detectLook(info)).toBe(look);
  });
});
