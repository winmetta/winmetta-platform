import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import { build } from 'vite';

// The shared Burmese field (docs/myanmar-input.md §4), on a page the spec builds itself with Vite:
// no site page uses it yet. Analytics is stubbed to record every event the field sends.
let bundle = '';
let styles = '';
test.beforeAll(async () => {
  const output = await build({
    configFile: false,
    logLevel: 'silent',
    define: { 'process.env.NODE_ENV': '"production"' },
    oxc: { jsx: { runtime: 'automatic' } },
    build: {
      write: false,
      minify: false,
      cssCodeSplit: false,
      lib: {
        entry: fileURLToPath(
          new URL('./fixtures/input-field-entry.tsx', import.meta.url),
        ),
        formats: ['iife'],
        name: 'InputFieldTest',
      },
    },
  });
  const outputs = Array.isArray(output) ? output : [output];
  const first = outputs[0];
  if (!first || !('output' in first)) throw new Error('bundle failed');
  bundle = first.output.find((chunk) => chunk.type === 'chunk')?.code ?? '';
  styles = first.output
    .flatMap((chunk) =>
      chunk.type === 'asset' && chunk.fileName.endsWith('.css')
        ? [String(chunk.source)]
        : [],
    )
    .join('\n');
});

async function open(page: Page, saved?: object) {
  await page.addInitScript((value) => {
    const w = window as unknown as Record<string, unknown>;
    w.sent = [];
    w.umami = {
      track: (name: string, data: unknown) =>
        (w.sent as unknown[]).push({ name, data }),
    };
    if (value) localStorage.setItem('winmetta.input', JSON.stringify(value));
  }, saved);
  // A real origin, so localStorage works (a blank page has none).
  await page.route('http://app.test/', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><main id="root"></main>',
    }),
  );
  await page.goto('http://app.test/');
  await page.addStyleTag({ content: styles });
  await page.addScriptTag({ content: bundle });
  await expect(page.locator('#field')).toBeVisible();
}

const sent = (page: Page) =>
  page.evaluate(() => (window as unknown as { sent: unknown[] }).sent);
const last = (page: Page) =>
  page.evaluate(() => {
    const changes = (window as unknown as { changes: { unicode: string }[] })
      .changes;
    return changes[changes.length - 1]?.unicode;
  });

test('Auto-correct converts Zawgyi and says so', async ({ page }) => {
  await open(page);
  await page.locator('#field').fill('ျမန္မာ');
  await expect.poll(() => last(page)).toBe('မြန်မာ');
  await expect(
    page.getByText('Converted from Zawgyi to Unicode.'),
  ).toBeVisible();
  await expect(page.locator('#field')).toHaveClass(/font-zawgyi/);
  await expect(page.locator('[data-using]')).toContainText('မြန်မာ');
});

test('Auto-correct leaves Pāḷi stacks alone and says nothing', async ({
  page,
}) => {
  await open(page);
  await page.locator('#field').fill('ဓမ္မ');
  await expect.poll(() => last(page)).toBe('ဓမ္မ');
  await expect(page.getByText(/Not sure if this is Unicode/)).toHaveCount(0);
});

test('Win Innwa: Shift+F stacks, and the app gets Unicode', async ({
  page,
}) => {
  await open(page, { method: 'win-innwa', stackKey: true });
  await expect(page.locator('#field')).toHaveClass(/font-win-innwa/);
  await page.locator('#field').focus();
  await page.keyboard.type('"r');
  await page.keyboard.press('Shift+F');
  await page.keyboard.press('r');
  await expect(page.locator('#field')).toHaveValue('"r®');
  await expect.poll(() => last(page)).toBe('ဓမ္မ');
  await expect(page.locator('[data-using]')).toContainText('ဓမ္မ');
});

test('the picker changes the setting and converts what is in the box', async ({
  page,
}) => {
  await open(page, { method: 'unicode', stackKey: true });
  await page.locator('#field').fill('ဓမ္မ');
  await page.getByRole('button', { name: 'Win Innwa' }).click();
  await expect(page.locator('#field')).toHaveValue('"r®');
  expect(
    await page.evaluate(() => localStorage.getItem('winmetta.input')),
  ).toBe('{"method":"win-innwa","stackKey":true}');
  await page.getByRole('button', { name: 'Unicode', exact: true }).click();
  await expect(page.locator('#field')).toHaveValue('ဓမ္မ');
});

test('the Pāḷi keys tray types into the box and keeps the caret there', async ({
  page,
}) => {
  await open(page);
  await page.locator('#field').fill('ဓ');
  await page.getByText('Pāḷi keys').click();
  await page.getByRole('button', { name: '◌္မ' }).click();
  await expect(page.locator('#field')).toHaveValue('ဓ္မ');
  await expect(page.locator('#field')).toBeFocused();
  await expect.poll(() => last(page)).toBe('ဓ္မ');
});

test('only fixed labels reach the tracker, never the text', async ({
  page,
}) => {
  await open(page, { method: 'win-innwa', stackKey: true });
  await page.locator('#field').focus();
  await page.keyboard.type('"r');
  await page.getByText('Pāḷi keys').click();
  await page.getByRole('button', { name: '◌္က' }).click();
  await page.getByRole('button', { name: 'Auto-correct' }).click();
  const events = (await sent(page)) as {
    name: string;
    data: Record<string, unknown>;
  }[];
  expect(events.map((e) => e.name)).toEqual([
    'input_keys_use',
    'input_method_change',
  ]);
  expect(events[0]?.data).toEqual({ app: 'test-app', kind: 'stack' });
  expect(events[1]?.data).toEqual({ method: 'auto-correct', via: 'field' });
  const everything = JSON.stringify(events);
  for (const text of ['"r', 'ဓ', 'မ', 'က'])
    expect(everything).not.toContain(text);
});

test('the info button explains the three choices', async ({ page }) => {
  await open(page);
  const info = page.getByRole('button', { name: 'About the typing choices' });
  await expect(info).toHaveAttribute('aria-expanded', 'false');
  await info.click();
  await expect(info).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByText('typed in the wrong order')).toBeVisible();
  await expect(page.getByText('exactly as typed')).toBeVisible();
  await expect(
    page.getByText('English keyboard with a Win Innwa'),
  ).toBeVisible();
  await info.click();
  await expect(page.getByText('exactly as typed')).toBeHidden();
  // The explanation also has its own cross, and focus returns to the info button.
  await info.click();
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(page.getByText('exactly as typed')).toBeHidden();
  await expect(info).toBeFocused();
});

test('Auto-correct fixes a leading vowel in Unicode and in Zawgyi', async ({
  page,
}) => {
  await open(page);
  await page.locator('#field').fill('ေတ');
  await expect.poll(() => last(page)).toBe('တေ');
});

test('says "Shown in Win Innwa" only in Win Innwa', async ({ page }) => {
  await open(page);
  await expect(page.getByText(/^Shown in/)).toHaveCount(0);
  await page.getByRole('button', { name: 'Win Innwa' }).click();
  await expect(page.getByText('Shown in "Win Innwa" font')).toBeVisible();
});

test('the on-screen keyboard types the Windows layout and fixes ေ order', async ({
  page,
}) => {
  await open(page);
  await page.getByText('Myanmar (Unicode) keyboard', { exact: true }).click();
  // Windows Visual order: ေ is typed before its consonant.
  await page.getByRole('button', { name: '◌ေ' }).click();
  await page.getByRole('button', { name: 'တ', exact: true }).click();
  await expect(page.locator('#field')).toHaveValue('တေ');
  await expect(page.locator('#field')).toBeFocused();
  // Shift gives the second character of a key, once.
  await page.getByRole('button', { name: 'Shift', exact: true }).click();
  await page.getByRole('button', { name: 'ဈ' }).click();
  await expect(page.locator('#field')).toHaveValue('တေဈ');
  await page.getByRole('button', { name: 'ဆ', exact: true }).click();
  await expect(page.locator('#field')).toHaveValue('တေဈဆ');
  await page.getByRole('button', { name: 'Backspace' }).click();
  await expect(page.locator('#field')).toHaveValue('တေဈ');
  await expect.poll(() => last(page)).toBe('တေဈ');
});

test('the on-screen keyboard is hidden in Win Innwa', async ({ page }) => {
  await open(page, { method: 'win-innwa', stackKey: true });
  await expect(
    page.getByText('Myanmar (Unicode) keyboard', { exact: true }),
  ).toHaveCount(0);
});
