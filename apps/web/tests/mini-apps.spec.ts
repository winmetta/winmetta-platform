import { expect, test } from '@playwright/test';

// Mini apps (docs/meditation-bell.md §2). Built always; linked and indexable only with PUBLIC_MINI_APPS.
const enabled = process.env.PUBLIC_MINI_APPS === 'true';
const feedback = process.env.PUBLIC_FEEDBACK === 'true';

test('the listing shows a tile per mini app, each linking to its page', async ({
  page,
}) => {
  await page.goto('/en/mini-apps/');
  await expect(page.locator('h1')).toHaveText('Mini Apps');
  const tiles = page.locator('ul.mini-grid > li');
  await expect(tiles).toHaveCount(8);
  const links = page.locator('a.mini-tile');
  await expect(links).toHaveCount(8);
  await expect(links.nth(0)).toHaveAttribute(
    'href',
    '/en/mini-apps/meditation-bell/',
  );
  await expect(links.nth(0)).toContainText('Meditation Bell');
  await expect(links.nth(1)).toHaveAttribute(
    'href',
    '/en/mini-apps/myanmar-typing-practice/',
  );
  await expect(links.nth(1)).toContainText('Myanmar Typing Practice');
  await expect(links.nth(2)).toHaveAttribute(
    'href',
    '/en/mini-apps/mlr-burmese-typing/',
  );
  await expect(links.nth(2)).toContainText('MLR Burmese Typing');
  await expect(links.nth(3)).toHaveAttribute(
    'href',
    '/en/mini-apps/burmese-text-converter/',
  );
  await expect(links.nth(3)).toContainText('Burmese Text Converter');
  await expect(links.nth(4)).toHaveAttribute('href', '/en/mini-apps/clock/');
  await expect(links.nth(4)).toContainText('Clock');
  await expect(links.nth(5)).toHaveAttribute(
    'href',
    '/en/mini-apps/sabbath-calendar/',
  );
  await expect(links.nth(5)).toContainText('Sabbath and Holy Days');
  await expect(links.nth(6)).toHaveAttribute(
    'href',
    '/en/mini-apps/english-myanmar-dictionary/',
  );
  await expect(links.nth(6)).toContainText('English–Myanmar Dictionary');
  await expect(links.nth(7)).toHaveAttribute(
    'href',
    '/en/mini-apps/pali-dictionary/',
  );
  await expect(links.nth(7)).toContainText('Pāḷi Dictionary');
  // Normal site page: it keeps the header and footer.
  await expect(page.locator('.site-header')).toBeVisible();
});

test('the listing is fully translated in Burmese', async ({ page }) => {
  await page.goto('/my/mini-apps/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'my');
  await expect(page.locator('h1')).toHaveText('အက်ပ်ငယ်များ (Mini Apps)');
});

test('the menu links the listing only when mini apps are on', async ({
  page,
}) => {
  await page.goto('/en/about/');
  await expect(page.locator('#site-nav a[href="/en/mini-apps/"]')).toHaveCount(
    enabled ? 1 : 0,
  );
});

test('noindex until mini apps are on', async ({ page }) => {
  for (const path of [
    '/en/mini-apps/',
    '/en/mini-apps/meditation-bell/',
    '/en/mini-apps/burmese-text-converter/',
  ]) {
    await page.goto(path);
    const robots = page.locator('meta[name="robots"]');
    if (enabled && process.env.PUBLIC_ALLOW_INDEXING === 'true')
      await expect(robots).toHaveCount(0);
    else if (!enabled)
      await expect(robots).toHaveAttribute('content', /noindex/);
  }
});

test('the bell page has its own layout, back link, language switch and canonical', async ({
  page,
}) => {
  await page.goto('/en/mini-apps/meditation-bell/');
  await expect(page.locator('.site-header, .site-footer')).toHaveCount(0);
  const back = page.locator('[data-mini-bar] a[href="/en/mini-apps/"]');
  await expect(back).toBeVisible();
  await expect(back).toHaveAccessibleName('Mini Apps');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Meditation Bell',
  );
  await expect(page.locator('[data-mini-bar] h1 img')).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    /\/en\/mini-apps\/meditation-bell\/$/,
  );
  await page.locator('.bell-language summary').click();
  const myanmar = page.locator('[data-mini-bar] a[data-locale="my"]');
  await expect(myanmar).toHaveText('မြန်မာ');
  await expect(myanmar).toHaveAttribute('lang', 'my');
  await expect(myanmar).toHaveAccessibleName('Myanmar');
  await myanmar.click();
  await expect(page).toHaveURL(/\/my\/mini-apps\/meditation-bell\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'my');
});

test('the language switch keeps the query and fragment', async ({ page }) => {
  await page.goto('/en/mini-apps/meditation-bell/?x=1#top');
  await page.locator('.bell-language summary').click();
  await page.locator('[data-mini-bar] a[data-locale="my"]').click();
  await expect(page).toHaveURL(/\/my\/mini-apps\/meditation-bell\/\?x=1#top$/);
});

test('leaving asks first while something is running, and not otherwise', async ({
  page,
}) => {
  await page.goto('/en/mini-apps/meditation-bell/');
  const back = page.locator('[data-mini-bar] a[href="/en/mini-apps/"]');
  // Nothing set: no question.
  await back.click();
  await expect(page).toHaveURL(/\/en\/mini-apps\/$/);
  // Something set: declining stays, accepting leaves.
  await page.goto('/en/mini-apps/meditation-bell/');
  // The bell island writes the flag once it is ready, so wait for it before setting our own.
  await expect(
    page.locator('[data-bell-timer][data-ready="true"]'),
  ).toBeVisible();
  await page.evaluate(() => {
    document.body.dataset.miniAppBusy = 'true';
  });
  const messages: string[] = [];
  page.once('dialog', (dialog) => {
    messages.push(dialog.message());
    void dialog.dismiss();
  });
  await back.click();
  await expect(page).toHaveURL(/\/en\/mini-apps\/meditation-bell\/$/);
  expect(messages).toHaveLength(1);
  await page.evaluate(() => {
    document.body.dataset.miniAppBusy = 'false';
  });
  await back.click();
  await expect(page).toHaveURL(/\/en\/mini-apps\/$/);
});

test('the footer Feedback button opens the dialog with the mini app filled in', async ({
  page,
}) => {
  test.skip(!feedback, 'needs PUBLIC_FEEDBACK');
  await page.goto('/en/mini-apps/meditation-bell/');
  const button = page.locator('.mini-footer a[data-feedback="general"]');
  await expect(button).toHaveAccessibleName('Send feedback');
  await button.click();
  const dialog = page.locator('[data-feedback-dialog]');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('[data-feedback-about]')).toContainText(
    'Meditation Bell',
  );
});

test('the feedback box lets a reader show love, once, sending only a count', async ({
  page,
}) => {
  test.skip(!feedback, 'needs PUBLIC_FEEDBACK');
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    w.sent = [];
    w.umami = {
      track: (name: string, data: unknown) =>
        (w.sent as unknown[]).push({ name, data }),
    };
  });
  await page.goto('/en/mini-apps/meditation-bell/');
  await page.locator('.mini-footer a[data-feedback="general"]').click();
  const love = page.getByRole('button', { name: 'I find this app useful' });
  await love.click();
  await expect(page.getByText('Thank you for the love!')).toBeVisible();
  await expect(love).toBeHidden();
  const events = (await page.evaluate(
    () => (window as unknown as { sent: { name: string }[] }).sent,
  )) as { name: string; data?: unknown }[];
  expect(events.filter((e) => e.name === 'mini_app_love')).toEqual([
    { name: 'mini_app_love', data: { app: 'mini-apps/meditation-bell/' } },
  ]);
});

test('the site footer feedback box has no love button', async ({ page }) => {
  test.skip(!feedback, 'needs PUBLIC_FEEDBACK');
  await page.goto('/en/');
  await page.locator('a[data-feedback="general"]').first().click();
  await expect(
    page.getByRole('button', { name: 'I find this app useful' }),
  ).toBeHidden();
});

test('the footer has no Feedback button when feedback is off', async ({
  page,
}) => {
  test.skip(feedback, 'feedback is on');
  await page.goto('/en/mini-apps/meditation-bell/');
  await expect(page.locator('.mini-footer a[data-feedback]')).toHaveCount(0);
});

test('the home page presents the mini apps only when they are on', async ({
  page,
}) => {
  for (const code of ['en', 'my']) {
    await page.goto(`/${code}/`);
    const section = page.locator('section[aria-labelledby="home-mini-apps"]');
    if (!enabled) {
      await expect(section).toHaveCount(0);
      continue;
    }
    await expect(
      section.locator(`a[href="/${code}/mini-apps/meditation-bell/"]`),
    ).toBeVisible();
  }
});

test('the footer has the Win Metta logo, linking to the home page in the reader’s language', async ({
  page,
}) => {
  for (const code of ['en', 'my']) {
    await page.goto(`/${code}/mini-apps/meditation-bell/`);
    const logo = page.locator('.mini-footer a.mini-footer-logo');
    await expect(logo).toHaveAttribute('href', `/${code}/`);
    await expect(logo).toHaveAccessibleName(/Win Metta/);
    await expect(logo.locator('img')).toBeVisible();
  }
});
