import { expect, test } from '@playwright/test';
import { siteOrigin, chooseLanguage } from './site';

const locales = [
  {
    code: 'en',
    home: 'Learn the Dhamma with Win Metta',
    about: 'About Win Metta',
    privacy: 'Privacy',
  },
  {
    code: 'my',
    home: 'Win Metta နှင့်အတူ ဓမ္မကို လေ့လာပါ',
    about: 'Win Metta အကြောင်း',
    privacy: 'ကိုယ်ရေးအချက်အလက် မူဝါဒ',
  },
] as const;

for (const l of locales) {
  test.describe(`${l.code} pages`, () => {
    test('Home links to the library and About', async ({ page }) => {
      await page.goto(`/${l.code}/`);
      await expect(page.locator('h1')).toHaveText(l.home);
      const start = page.locator('section[aria-labelledby="start"]');
      // Library, Study Apps, Posts, Classes, Retreats and Study Groups, plus Mini Apps and Donate
      // while those are on.
      await expect(start.getByRole('link')).toHaveCount(
        6 +
          Number(process.env.PUBLIC_MINI_APPS === 'true') +
          Number(process.env.PUBLIC_DONATE === 'true'),
      );
      await start.locator(`a[href="/${l.code}/dhamma-library/"]`).click();
      await expect(page).toHaveURL(new RegExp(`/${l.code}/dhamma-library/$`));
    });

    test('the Beta pill in the header opens the beta note on About', async ({
      page,
    }) => {
      await page.goto(`/${l.code}/dhamma-library/`);
      const pill = page.locator('header a.beta-pill');
      await expect(pill).toBeVisible();
      await expect(pill).toHaveText('Beta');
      await pill.click();
      await expect(page).toHaveURL(new RegExp(`/${l.code}/about/#beta$`));
      await expect(page.locator('section#beta')).toBeVisible();
    });

    test('footer links open About and Privacy', async ({ page }) => {
      await page.goto(`/${l.code}/`);
      const footer = page.locator('footer');
      await footer.locator(`a[href="/${l.code}/about/"]`).click();
      await expect(page).toHaveURL(new RegExp(`/${l.code}/about/$`));
      await expect(page.locator('h1')).toHaveText(l.about);
      await expect(page.locator('html')).toHaveAttribute('lang', l.code);
      await expect(page.locator('footer a[aria-current="page"]')).toHaveCount(
        1,
      );
      await page
        .locator('footer')
        .locator(`a[href="/${l.code}/privacy/"]`)
        .click();
      await expect(page.locator('h1')).toHaveText(l.privacy);
      await expect(
        page.locator('main a[href^="mailto:hello@winmetta.org"]'),
      ).toBeVisible();
    });

    test('the footer is on the library pages too', async ({ page }) => {
      await page.goto(`/${l.code}/dhamma-library/`);
      await expect(
        page.locator(`footer a[href="/${l.code}/about/"]`),
      ).toBeVisible();
      await expect(
        page.locator(`footer a[href="/${l.code}/privacy/"]`),
      ).toBeVisible();
    });
  });
}

test('About is self-contained: legal facts, no link to winmetta.org', async ({
  page,
}) => {
  await page.goto('/en/about/');
  await expect(page.locator('main')).toContainText('42-2837605');
  await expect(page.locator('main a[href*="winmetta.org/"]')).toHaveCount(0);
});

test('About explains Myanmar, its names, script and Pāḷi in both languages', async ({
  page,
}) => {
  const topics = [
    {
      code: 'en',
      heading: 'Myanmar and its languages',
      text: 'Myanmar, Burma and Burmese',
    },
    { code: 'my', heading: 'မြန်မာနိုင်ငံနှင့် ၎င်း၏ ဘာသာစကားများ', text: 'ဆဋ္ဌသင်္ဂါယနာ' },
  ];
  for (const t of topics) {
    await page.goto(`/${t.code}/about/`);
    const section = page.locator('section[aria-labelledby="myanmar"]');
    await expect(section.getByRole('heading', { level: 2 })).toHaveText(
      t.heading,
    );
    await expect(section.getByRole('heading', { level: 3 })).toHaveCount(5);
    await expect(section).toContainText(t.text);
    await expect(
      section.locator('ul a[href^="https://en.wikipedia.org/wiki/"]'),
    ).toHaveCount(7);
  }
});

test('Privacy states what the site does and shows a Latin-digit date', async ({
  page,
}) => {
  await page.goto('/my/privacy/');
  await expect(page.locator('main')).toContainText('bunny.net');
  await expect(page.locator('main')).toContainText('2026');
  await page.goto('/en/privacy/');
  const feedback = process.env.PUBLIC_FEEDBACK === 'true';
  const ipLogging = process.env.PUBLIC_ANALYTICS_IP_LOGGING === 'true';
  const bookSearch = process.env.PUBLIC_BOOK_SEARCH === 'true';
  const reviews = process.env.PUBLIC_DICTIONARY_REVIEWS === 'true';
  await expect(page.getByRole('heading', { level: 2 })).toHaveCount(
    10 +
      Number(feedback) +
      Number(ipLogging) +
      Number(bookSearch) +
      Number(reviews),
  );
  await expect(page.locator('main')).toContainText('December 15, 2026');
  await expect(page.locator('main')).toContainText('Website analytics');
  await expect(page.locator('#privacyAnalyticsIpTitle')).toHaveCount(
    Number(ipLogging),
  );
  await expect(page.locator('main')).toContainText('stats.app.winmetta.org');
});

test('the main site uses the light palette with a dark system preference', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/en/about/');
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'light');
  await expect(page.locator('body')).toHaveCSS(
    'background-color',
    'rgb(255, 255, 255)',
  );
});

test('language switch keeps the page and canonical URLs are per page', async ({
  page,
}) => {
  await page.goto('/en/privacy/');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    `${siteOrigin}/en/privacy/`,
  );
  await expect(page.locator('link[hreflang="my"]')).toHaveAttribute(
    'href',
    `${siteOrigin}/my/privacy/`,
  );
  await chooseLanguage(page, 'my');
  await expect(page).toHaveURL(/\/my\/privacy\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'my');
});

test('new pages fit a 320px screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  for (const path of ['/my/', '/my/about/', '/my/privacy/']) {
    await page.goto(path);
    await expect(page.locator('h1')).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  }
});

test('privacy page discloses that search words appear in the page address', async ({
  page,
}) => {
  await page.goto('/en/privacy/');
  await expect(
    page.getByRole('heading', { name: 'Search words in the page address' }),
  ).toBeVisible();
  await expect(
    page
      .locator('section[aria-labelledby=privacySearchUrlTitle]')
      .getByText('request logs'),
  ).toBeVisible();
  await page.goto('/my/privacy/');
  await expect(
    page.getByRole('heading', {
      name: 'စာမျက်နှာလိပ်စာ (URL) ထဲရှိ ရှာဖွေစကားလုံးများ',
    }),
  ).toBeVisible();
});

test.describe('hosting files', () => {
  test('an unknown address shows the bilingual 404 page', async ({ page }) => {
    const response = await page.goto('/en/no-such-page/');
    expect(response?.status()).toBe(404);
    await expect(page.locator('section[lang="en"] h2')).toHaveText(
      'Page not found',
    );
    await expect(page.locator('section[lang="my"] h2')).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex',
    );
    await page.locator('a[hreflang="my"]').click();
    await expect(page).toHaveURL(/\/my\/$/);
  });

  test('robots.txt and the sitemap follow the indexing switch', async ({
    page,
    request,
  }) => {
    // Works against a local build (indexing off) and the public site (indexing on).
    await page.goto('/en/');
    const noindex = (await page.locator('meta[name="robots"]').count()) > 0;
    const robots = await (await request.get('/robots.txt')).text();
    const sitemap = await request.get('/sitemap-index.xml');
    expect(sitemap.ok()).toBe(true);
    if (noindex) {
      // Crawlers must still be able to fetch the pages to see their noindex tag.
      expect(robots).toContain('Allow: /');
      expect(robots).not.toContain('Disallow');
      expect(robots).not.toContain('Sitemap:');
    } else {
      expect(robots).toContain('Allow: /');
      expect(robots).toContain('sitemap-index.xml');
    }
  });
});
