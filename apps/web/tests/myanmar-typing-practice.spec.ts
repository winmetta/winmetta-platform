import { expect, test, type Page } from '@playwright/test';
import { catalogFor } from '../src/lib/myanmar-typing/catalog';
import { lessonTarget } from '../src/lib/myanmar-typing/lessons';
import { planKeys, type KeyPress } from '../src/lib/myanmar-typing/planner';
import { progressKey } from '../src/lib/myanmar-typing/progress';

// Myanmar Typing Practice (docs/typing-lessons.md). The keys to press come from the same planner the app uses.
const PATH = '/en/mini-apps/myanmar-typing-practice/';
const LAYOUT = 'mac-qwerty';
const first = catalogFor(LAYOUT)[0]!.lessons[0]!;
const second = catalogFor(LAYOUT)[0]!.lessons[1]!;

async function open(page: Page, path = PATH) {
  await page.addInitScript(
    ([key, layout]: [string, string]) => {
      if (localStorage.getItem(key) === null) {
        localStorage.setItem(
          key,
          JSON.stringify({
            version: 1,
            layout,
            dark: false,
            hints: true,
            done: {},
            last: null,
          }),
        );
      }
    },
    [progressKey, LAYOUT] as [string, string],
  );
  await page.goto(path);
  await expect(page.locator('.mtp[data-ready="true"]')).toBeVisible();
}

async function typeKeys(page: Page, keys: readonly KeyPress[]) {
  for (const key of keys) {
    if (key.shift) await page.keyboard.down('Shift');
    if (key.option) await page.keyboard.down('Alt');
    await page.keyboard.press(key.code);
    if (key.option) await page.keyboard.up('Alt');
    if (key.shift) await page.keyboard.up('Shift');
  }
}

// Phones get a notice instead of the practice (it needs a computer keyboard).
test.beforeEach(({ isMobile }, testInfo) => {
  test.skip(
    isMobile && !testInfo.title.includes('phone'),
    'needs a computer keyboard',
  );
});

const planFor = () => planKeys(lessonTarget(first, LAYOUT), LAYOUT)!;

test('lists the lessons and Continue opens the first one', async ({ page }) => {
  await open(page);
  await expect(page.locator('[data-mini-bar] h1')).toContainText(
    'Myanmar Typing Practice',
  );
  await expect(page.getByRole('button', { name: /^Continue/ })).toBeVisible();
  await expect(page.getByText(/0 of \d+ done/).first()).toBeVisible();
  await page.getByRole('button', { name: /^Continue/ }).click();
  await expect(page.getByText('Type this')).toBeVisible();
  // The hint lights the first key to press.
  await expect(page.locator('.tl-key--next').first()).toBeVisible();
});

test('a wrong key is kept until removed, and the lesson completes at 100%', async ({
  page,
}) => {
  await open(page);
  await page.getByRole('button', { name: /^Continue/ }).click();
  const plan = planFor();
  // Press a key that is not the first one (the Z key is not in the first lesson's keys on this layout).
  await page.keyboard.press('Digit0');
  await expect(page.getByText(/Wrong keys: 1/)).toBeVisible();
  await expect(page.getByText(/Press Backspace/)).toBeVisible();
  await page.keyboard.press('Backspace');
  await expect(page.getByText(/Press Backspace/)).toHaveCount(0);
  await typeKeys(page, plan);
  const dialog = page.getByRole('dialog', { name: 'Lesson complete' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText(/Wrong keys: 1/)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByText(/✓ Done/)).toBeVisible();
  // The completion is saved on the device, per layout.
  const saved = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)!),
    progressKey,
  );
  expect(Object.keys(saved.done[LAYOUT])).toEqual([first.id]);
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
  await page.getByRole('button', { name: /^Continue/ }).click();
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('switch', { name: /Show the next key/ }).click();
  await typeKeys(page, planFor());
  await expect(
    page.getByRole('heading', { name: 'Lesson complete' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Repeat' }).click();
  // The breadcrumb's first part leads back to the list.
  await expect(
    page.getByRole('navigation', { name: 'You are here' }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Lessons' }).click();
  const sent = await page.evaluate(
    () => (window as unknown as { sentEvents: unknown[] }).sentEvents,
  );
  const names = sent.map((e) => (e as { name: string }).name);
  for (const name of [
    'mtp_open',
    'mtp_setting_change',
    'mtp_lesson_start',
    'mtp_lesson_finish',
    'mtp_lesson_leave',
  ])
    expect(names, name).toContain(name);
  expect(JSON.stringify(sent)).not.toMatch(/[က-႟]/u);
});

test('the page works in Burmese', async ({ page }) => {
  await open(page, '/my/mini-apps/myanmar-typing-practice/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'my');
  await expect(page.locator('[data-mini-bar] h1')).toContainText(
    'မြန်မာစာ ရိုက်လေ့ကျင့်ခန်း',
  );
  await expect(page.getByRole('button', { name: /^ဆက်လေ့ကျင့်ရန်/ })).toBeVisible();
});

test('exports, imports and resets progress', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: /^Continue/ }).click();
  await typeKeys(page, planFor());
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Settings' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export' }).click();
  expect((await download).suggestedFilename()).toBe(
    'myanmar-typing-progress.json',
  );
  await page.getByRole('button', { name: 'Reset progress' }).click();
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await page.getByRole('button', { name: 'Yes, reset' }).click();
  await expect(page.getByText('Progress reset.')).toBeVisible();
  await expect(page.getByText(/✓ Done/)).toHaveCount(0);
  await page.locator('input[type="file"]').setInputFiles({
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from('not json'),
  });
  await expect(page.getByText(/not a progress file/)).toBeVisible();
});

test('each lesson has its own address, and Back returns to the list', async ({
  page,
}) => {
  await open(page);
  await page.getByRole('button', { name: /^Continue/ }).click();
  await expect(page).toHaveURL(new RegExp(`#lesson=${first.id}$`));
  await page.goBack();
  await expect(page).not.toHaveURL(/#lesson=/);
  await expect(page.getByRole('button', { name: /^Continue/ })).toBeVisible();
  await page.goForward();
  await expect(page.getByText('Type this')).toBeVisible();
});

test('a lesson address opens that lesson, in either language', async ({
  page,
}) => {
  await open(page, `${PATH}#lesson=${first.id}`);
  await expect(page.getByText('Type this')).toBeVisible();
  await open(page, `/my/mini-apps/myanmar-typing-practice/#lesson=${first.id}`);
  await expect(page.getByText('ဤစာကို ရိုက်ပါ')).toBeVisible();
  // An unknown lesson shows the list.
  await open(page, `${PATH}#lesson=nope`);
  await expect(page.getByRole('button', { name: /^Continue/ })).toBeVisible();
});

test('Enter on the result moves on to the next lesson', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: /^Continue/ }).click();
  await typeKeys(page, planFor());
  await expect(
    page.getByRole('dialog', { name: 'Lesson complete' }),
  ).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp(`#lesson=${second.id}$`));
  await expect(page.getByText('Type this')).toBeVisible();
});

test('a phone sees the notice instead of the lessons', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'phone only');
  await open(page);
  await expect(page.getByRole('note')).toContainText('computer keyboard');
  await expect(page.getByRole('button', { name: /^Continue/ })).toHaveCount(0);
});
