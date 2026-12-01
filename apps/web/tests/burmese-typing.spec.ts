import { expect, test, type Page } from '@playwright/test';

// The Typing Burmese using MLR mini app (docs/typing-practice.md).
const PATH = '/en/mini-apps/burmese-typing/';

// Pressing keys before the page has hydrated would be lost, so wait for it.
async function open(page: Page, path = PATH) {
  await page.goto(path);
  await expect(page.locator('[data-ready="true"]')).toBeVisible();
}

const output = (page: Page) => page.locator('.tp-text');

test('typing on the screen keys turns MLR into Burmese', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'က (k)' }).click();
  await expect(page.getByRole('button', { name: 'ဟ (h)' })).toHaveClass(
    /tp-key--next/,
  );
  await page.getByRole('button', { name: 'ဟ (h)' }).click();
  // MLR v2: a consonant needs a vowel letter, so `kh` waits in Latin until `a` comes.
  await expect(output(page)).toHaveText('kh');
  await page.getByRole('button', { name: 'အ (a)' }).click();
  await expect(output(page)).toHaveText('ခ');
  await page.getByRole('button', { name: 'အ (a)' }).click();
  await expect(output(page)).toHaveText('ခါ');
});

test('an IME-only key explains the explicit spelling and types nothing', async ({
  page,
}) => {
  await open(page);
  await page.getByRole('button', { name: 'စ (c)' }).click();
  await expect(page.locator('.tp-detail')).toContainText(
    'MLR writes this letter as sa',
  );
  await expect(page.getByRole('button', { name: 'စ (s)' })).toHaveClass(
    /tp-key--next/,
  );
  await page.keyboard.press('v');
  await expect(page.locator('.tp-detail')).toContainText('bha');
  await expect(page.locator('.tp-empty')).toBeVisible();
});

test('all six lessons are listed as buttons and one is selected', async ({
  page,
}) => {
  await open(page);
  await page.getByRole('button', { name: 'Practice' }).click();
  const list = page.getByRole('group', { name: 'Lesson' });
  await expect(list.getByRole('button')).toHaveCount(6);
  await expect(
    list.getByRole('button', { name: 'Consonants' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await list.getByRole('button', { name: 'Tones' }).click();
  await expect(list.getByRole('button', { name: 'Tones' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(
    list.getByRole('button', { name: 'Consonants' }),
  ).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.tp-target-glyph')).toHaveText('ကား');
});

test('the physical keyboard types too, and Backspace deletes', async ({
  page,
}) => {
  await open(page);
  await page.keyboard.type('myaa');
  await expect(output(page)).toHaveText('မျာ');
  await page.keyboard.press('Backspace');
  await expect(output(page)).toHaveText('မျ');
});

test('the detail panel shows the key and its code point', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'က (k)' }).click();
  await expect(page.locator('.tp-detail')).toContainText('Keys: ka');
  await expect(page.locator('.tp-detail')).toContainText('U+1000');
  await expect(page.getByRole('switch', { name: /Sound hints/ })).toHaveCount(
    0,
  );
});

test('the key legend is on by default and can be turned off', async ({
  page,
}) => {
  await open(page);
  const legend = page.locator('.tp-board .tp-legend').first();
  await expect(legend).toBeVisible();
  await page.getByRole('switch', { name: /Key legend/ }).click();
  await expect(legend).toBeHidden();
});

test('the chart lights up the keys for a letter', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Chart' }).click();
  await page.getByRole('button', { name: 'ခ (kha)' }).click();
  await expect(page.locator('.tp-detail')).toContainText('Keys: kha');
  await expect(page.locator('.tp-key--next')).toHaveCount(3);
});

test('practice highlights the next key and refuses a wrong one', async ({
  page,
}) => {
  await open(page);
  await page.getByRole('button', { name: 'Practice' }).click();
  await expect(page.locator('.tp-target-glyph')).toHaveText('က');
  await page.getByRole('button', { name: 'ဟ (h)' }).click();
  await expect(page.getByText('Not that one. Press k.')).toBeVisible();
  await page.getByRole('button', { name: 'က (k)' }).click();
  await page.getByRole('button', { name: 'အ (a)' }).click();
  await expect(page.getByText('Got it')).toBeVisible();
  await expect(page.locator('.tp-target-glyph')).toHaveText('ခ', {
    timeout: 3000,
  });
});

test('counts what is used without sending what is typed', async ({ page }) => {
  await page.addInitScript(() => {
    const sent: { name: string; data: unknown }[] = [];
    (window as unknown as Record<string, unknown>).sentEvents = sent;
    (window as unknown as Record<string, unknown>).umami = {
      track: (name: string, data: unknown) => sent.push({ name, data }),
    };
  });
  await open(page);
  await page.getByRole('button', { name: 'က (k)' }).click();
  await page.getByRole('button', { name: 'Clear' }).click();
  await page.getByRole('button', { name: 'Practice' }).click();
  await page.getByRole('button', { name: 'က (k)' }).click();
  await page.getByRole('button', { name: 'အ (a)' }).click();
  await expect(page.getByText('Got it')).toBeVisible();
  const sent = await page.evaluate(
    () => (window as unknown as { sentEvents: unknown[] }).sentEvents,
  );
  const names = sent.map((e) => (e as { name: string }).name);
  for (const name of [
    'typing_first_key',
    'typing_detail',
    'typing_clear',
    'typing_tab',
    'typing_lesson_start',
    'typing_item_done',
  ])
    expect(names, name).toContain(name);
  expect(JSON.stringify(sent)).not.toMatch(/[က-႟]/u);
});

test('the page works in Burmese and keeps its title bar', async ({ page }) => {
  await open(page, '/my/mini-apps/burmese-typing/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'my');
  await expect(page.locator('[data-mini-bar] h1')).toContainText(
    'MLR ဖြင့် မြန်မာစာ ရိုက်ခြင်း',
  );
});

test('the intro links MLR to its repository', async ({ page }) => {
  await open(page, '/en/mini-apps/burmese-typing/');
  await expect(page.locator('[data-mini-bar] h1')).toContainText(
    'Typing Burmese using MLR',
  );
  await expect(
    page.getByRole('link', { name: 'MLR (Myanmar Lossless Romanization)' }),
  ).toHaveAttribute('href', 'https://github.com/winmetta/mlr');
});
