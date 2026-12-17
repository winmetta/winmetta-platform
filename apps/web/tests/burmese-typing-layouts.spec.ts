import { expect, test, type Page } from '@playwright/test';

// The Layouts view of MLR Burmese Typing (docs/typing-practice.md section 10).
const PATH = '/en/mini-apps/mlr-burmese-typing/';

async function openLayouts(page: Page) {
  await page.goto(PATH);
  await expect(page.locator('[data-ready="true"]')).toBeVisible();
  await page.getByRole('button', { name: 'Layouts' }).click();
}

const typed = (page: Page) => page.locator('.tl .tl-text');
const choose = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).click();

// Phones are asked for a computer keyboard, so the keyboard tests run on the desktop project only.
test.describe('with a computer keyboard', () => {
  test.skip(({ isMobile }) => isMobile, 'a phone gets a notice instead');

  test('a key types what the chosen layout says, and Backspace deletes it', async ({
    page,
  }) => {
    await openLayouts(page);
    await choose(page, 'Myanmar (Visual order)');
    await page.keyboard.press('u'); // က
    await page.keyboard.press('a'); // ေ
    await expect(typed(page)).toHaveText('ကေ');
    await page.keyboard.press('Shift+Q'); // ဈ
    await expect(typed(page)).toHaveText('ကေဈ');
    await page.keyboard.press('Backspace');
    await expect(typed(page)).toHaveText('ကေ');
  });

  test('Space after clicking an on-screen key types a space', async ({
    page,
  }) => {
    await openLayouts(page);
    await choose(page, 'Myanmar (Visual order)');
    await page.locator('.tl-board button[aria-label^="A "]').click();
    await page.keyboard.press('Space');
    await expect(typed(page)).toHaveText('ေ ');
  });

  test('the typed text is also shown as MLR', async ({ page }) => {
    await openLayouts(page);
    await choose(page, 'Myanmar (Visual order)');
    await page.keyboard.press('u');
    await page.keyboard.press('a');
    await expect(page.locator('.tl .tl-mlr')).toHaveText('ke');
  });

  test('the on-screen delete key removes the last key press', async ({
    page,
  }) => {
    await openLayouts(page);
    await choose(page, 'Myanmar (Visual order)');
    await page.keyboard.press('u');
    await page.keyboard.press('a');
    await page.getByRole('button', { name: 'Delete last' }).click();
    await expect(typed(page)).toHaveText('က');
  });

  test('the same key types something else on macOS Myanmar - QWERTY', async ({
    page,
  }) => {
    await openLayouts(page);
    await choose(page, 'Myanmar – QWERTY');
    await page.keyboard.press('k'); // က
    await page.keyboard.press('f'); // ္
    await page.keyboard.press('l'); // လ
    await expect(typed(page)).toHaveText('က္လ');
  });

  test('the Option layer is used on macOS layouts only', async ({ page }) => {
    await openLayouts(page);
    await choose(page, 'Myanmar');
    await page.keyboard.press('Alt+i'); // kinzi on macOS Myanmar
    await expect(typed(page)).toHaveText('င်္');
    await page.getByRole('button', { name: 'Clear' }).click();
    await choose(page, 'Myanmar (Visual order)');
    await page.keyboard.press('Alt+i');
    await expect(typed(page)).toHaveText('Press a key to start.');
  });

  test('the Windows note shows on the Windows layouts only', async ({
    page,
  }) => {
    await openLayouts(page);
    const note = page.getByText('Not yet tested on Windows.');
    await choose(page, 'Myanmar (Phonetic order)');
    await expect(note).toBeVisible();
    await choose(page, 'Myanmar');
    await expect(note).toBeHidden();
  });

  test('the keyboard is white by default, can be dark, and remembers it', async ({
    page,
  }) => {
    await openLayouts(page);
    const board = page.locator('.tl-board');
    await expect(board).not.toHaveClass(/tl-board--dark/);
    await page.getByRole('switch', { name: /Dark keyboard/ }).click();
    await expect(board).toHaveClass(/tl-board--dark/);
    await page.reload();
    await expect(page.locator('[data-ready="true"]')).toBeVisible();
    await page.getByRole('button', { name: 'Layouts' }).click();
    await expect(board).toHaveClass(/tl-board--dark/);
  });

  test('a pressed key is marked on the keyboard', async ({ page }) => {
    await openLayouts(page);
    await choose(page, 'Myanmar (Visual order)');
    await page.keyboard.down('KeyU');
    await expect(page.locator('.tl-key--down')).toHaveCount(1);
    await page.keyboard.up('KeyU');
    await expect(page.locator('.tl-key--down')).toHaveCount(0);
  });

  test('the Layouts view works in Burmese', async ({ page }) => {
    await page.goto('/my/mini-apps/mlr-burmese-typing/');
    await expect(page.locator('[data-ready="true"]')).toBeVisible();
    await page.getByRole('button', { name: 'ကီးဘုတ်ပုံစံ' }).click();
    await expect(page.locator('.tl-board')).toBeVisible();
  });
});

test.describe('on a phone', () => {
  test.use({
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  });

  test('the Layouts view asks for a computer keyboard', async ({ page }) => {
    await openLayouts(page);
    await expect(
      page.getByText('This practice needs a computer keyboard.'),
    ).toBeVisible();
    await expect(page.locator('.tl-board')).toHaveCount(0);
  });
});
