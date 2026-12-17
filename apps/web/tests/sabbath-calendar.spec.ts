import { expect, test, type Page } from '@playwright/test';
import { storageKey } from '../src/lib/sabbath-calendar/storage';

// Sabbath and Holy Days (docs/sabbath-calendar.md §8). The page is built always and listed only with
// PUBLIC_MINI_APPS. The device date is fixed: 16 December 2026 (Nadaw waxing 7 in the watat year 1388, so
// the 17th is a Sabbath and the 16th is its eve under both rules).
const today = new Date(2026, 11, 16, 12, 0, 0);

const ready = async (page: Page) => {
  await page.clock.install({ time: today });
  await page.goto('/en/mini-apps/sabbath-calendar/');
  await expect(page.getByTestId('sabbath')).toBeVisible();
};

const sabbathDates = (page: Page) =>
  page
    .locator('td.sabbath-day[data-sabbath]')
    .evaluateAll((cells) => cells.map((c) => c.getAttribute('data-date')));

test('shows the device month with Myanmar dates, Sabbath days, the eve and today', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // The analytics build loads a tracker from another host, which CI cannot reach; a failed
  // resource load is not an app error.
  page.on(
    'console',
    (m) =>
      m.type() === 'error' &&
      !m.text().startsWith('Failed to load resource') &&
      errors.push(m.text()),
  );
  await ready(page);
  await expect(
    page.getByRole('heading', { name: 'December 2026' }),
  ).toBeVisible();
  await expect(page.getByTestId('sabbath-years')).toHaveText(
    'Myanmar year 1388, Sasana year 2570, watat (leap) year',
  );
  expect(await sabbathDates(page)).toEqual([
    '2026-12-02',
    '2026-12-09',
    '2026-12-17',
    '2026-12-24',
  ]);
  const todayCell = page.locator('td[data-date="2026-12-16"]');
  await expect(todayCell).toHaveAttribute('data-today', 'true');
  await expect(todayCell).toHaveAttribute('data-eve', 'true');
  // A screen reader hears the full date, the Myanmar date and the marks.
  await expect(todayCell).toContainText(
    'Wednesday 16 December 2026; Nadaw, Waxing 7; Sabbath eve; Today',
  );
  await expect(page.locator('td[data-date="2026-12-17"]')).toContainText(
    'Nadaw, Waxing 8; Sabbath',
  );
  expect(errors).toEqual([]);
});

test('the Myanmar and Sasana years use Burmese digits in Burmese', async ({
  page,
}) => {
  await page.clock.install({ time: today });
  await page.goto('/my/mini-apps/sabbath-calendar/');
  await expect(page.getByTestId('sabbath-years')).toContainText(
    'မြန်မာနှစ် ၁၃၈၈၊ သာသနာနှစ် ၂၅၇၀၊',
  );
});

test('the Sunday and Saturday columns are marked as the week end', async ({
  page,
}) => {
  await ready(page);
  // 2026-12-06 is a Sunday, 12-12 a Saturday, 12-16 a Wednesday.
  for (const date of ['2026-12-06', '2026-12-12', '2026-12-13'])
    await expect(page.locator(`td[data-date="${date}"]`)).toHaveAttribute(
      'data-weekend',
      'true',
    );
  await expect(page.locator('td[data-date="2026-12-16"]')).not.toHaveAttribute(
    'data-weekend',
    /.*/,
  );
  await expect(page.locator('th[data-weekend]')).toHaveCount(2);
  // A week-end cell has a different background from a weekday cell.
  const bg = (date: string) =>
    page
      .locator(`td[data-date="${date}"]`)
      .evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(await bg('2026-12-06')).not.toBe(await bg('2026-12-16'));
});

test('lists the next Sabbath days from today', async ({ page }) => {
  await ready(page);
  const items = page.getByTestId('sabbath-next-list').locator('li');
  await expect(items.first()).toHaveAttribute('data-date', '2026-12-17');
  await expect(items.first()).toContainText('Tomorrow');
  await expect(items.nth(1)).toHaveAttribute('data-date', '2026-12-24');
  await expect(items.first()).toContainText('Thu, 17 December 2026');
  await expect(
    page.getByTestId('sabbath-days').locator('li').first(),
  ).toContainText('Tue, 1 December 2026');
  await expect(items.nth(1)).toContainText('In 8 days');
});

test('moves between months with the buttons, from the keyboard, and with Today', async ({
  page,
}) => {
  await ready(page);
  await page.getByTestId('sabbath-next').focus();
  await page.keyboard.press('Enter');
  await expect(
    page.getByRole('heading', { name: 'January 2027' }),
  ).toBeVisible();
  await page.getByTestId('sabbath-previous').click();
  await page.getByTestId('sabbath-previous').click();
  await expect(
    page.getByRole('heading', { name: 'November 2026' }),
  ).toBeVisible();
  await page.getByTestId('sabbath-today-button').click();
  await expect(
    page.getByRole('heading', { name: 'December 2026' }),
  ).toBeVisible();
});

test('the six-day rule adds the 14th, is remembered, and says which days it uses', async ({
  page,
}) => {
  await ready(page);
  await expect(page.getByTestId('sabbath-rule-four')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByTestId('sabbath-rule-help')).toContainText(
    'the 8th day of the waxing moon',
  );
  await page.getByTestId('sabbath-rule-six').click();
  expect(await sabbathDates(page)).toEqual([
    '2026-12-02',
    '2026-12-08',
    '2026-12-09',
    '2026-12-17',
    '2026-12-23',
    '2026-12-24',
  ]);
  await expect(page.getByTestId('sabbath-rule-help')).toContainText(
    'the 14th day',
  );
  expect(
    await page.evaluate((key) => localStorage.getItem(key), storageKey),
  ).toBe('{"version":1,"rule":"six"}');
  await page.reload();
  await expect(page.getByTestId('sabbath-rule-six')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(await sabbathDates(page)).toHaveLength(6);
});

test('ignores a damaged saved value and uses the four-day rule', async ({
  page,
}) => {
  await page.addInitScript(
    ([key]) => localStorage.setItem(key!, '{broken'),
    [storageKey],
  );
  await ready(page);
  await expect(page.getByTestId('sabbath-rule-four')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('marks the full-moon holy days with their names', async ({ page }) => {
  await ready(page);
  await page.getByLabel('Month', { exact: true }).selectOption('7');
  await page.getByLabel('Year', { exact: true }).fill('2024');
  await page.getByLabel('Year', { exact: true }).press('Enter');
  await expect(page.getByRole('heading', { name: 'July 2024' })).toBeVisible();
  const full = page.locator('td[data-date="2024-07-20"]');
  await expect(full).toHaveAttribute('data-holy', 'true');
  await expect(full).toContainText('Waso full moon');
  await expect(page.getByTestId('sabbath-days')).toContainText(
    'Waso full moon',
  );
});

test('says so at the edges of 1900 to 2100 and for a year outside them', async ({
  page,
}) => {
  await ready(page);
  await page.getByLabel('Year', { exact: true }).fill('1900');
  await page.getByLabel('Year', { exact: true }).press('Enter');
  await page.getByLabel('Month', { exact: true }).selectOption('1');
  await expect(page.getByTestId('sabbath-previous')).toBeDisabled();
  await expect(page.getByTestId('sabbath-edge')).toContainText(
    'first month the calendar can show',
  );
  await page.getByLabel('Year', { exact: true }).fill('2100');
  await page.getByLabel('Year', { exact: true }).press('Enter');
  await page.getByLabel('Month', { exact: true }).selectOption('12');
  await expect(page.getByTestId('sabbath-next')).toBeDisabled();
  await expect(page.getByTestId('sabbath-edge')).toContainText(
    'last month the calendar can show',
  );
  await page.getByLabel('Year', { exact: true }).fill('1850');
  await page.getByLabel('Year', { exact: true }).press('Enter');
  await expect(page.getByTestId('sabbath-message')).toContainText(
    'covers the years 1900 to 2100',
  );
  await expect(
    page.getByRole('heading', { name: 'December 2100' }),
  ).toBeVisible();
});

test('carries the honest note about calculated dates and pending teacher review', async ({
  page,
}) => {
  await ready(page);
  const note = page.getByRole('region', { name: 'About these dates' });
  await expect(note).toContainText('Cool-Emerald');
  await expect(note).toContainText('not an official calendar');
  await expect(note).toContainText('awaiting confirmation by teachers');
});

test('works in Burmese with Burmese month and Myanmar date names', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install({ time: today });
  await page.goto('/my/mini-apps/sabbath-calendar/');
  await expect(page.getByRole('heading', { name: 'ဒီဇင်ဘာ 2026' })).toBeVisible();
  await expect(page.locator('td[data-date="2026-12-17"]')).toContainText(
    'လဆန်း ၈ ရက်',
  );
  await expect(page.locator('h1')).toContainText('ဥပုသ်နေ့ ပြက္ခဒိန်');
  expect(errors).toEqual([]);
});

test('does not overflow a 320 px screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await ready(page);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test('sends only fixed words to the tracker, never a date or year', async ({
  page,
}) => {
  await page.addInitScript(() => {
    (window as unknown as { __events: unknown[] }).__events = [];
    (window as unknown as { umami: unknown }).umami = {
      track: (name: string, data: unknown) =>
        (window as unknown as { __events: unknown[] }).__events.push({
          name,
          data,
        }),
    };
  });
  await ready(page);
  await page.getByTestId('sabbath-next').click();
  await page.getByTestId('sabbath-rule-six').click();
  await page.getByLabel('Year', { exact: true }).fill('1850');
  await page.getByLabel('Year', { exact: true }).press('Enter');
  await page
    .getByRole('link', { name: 'How Sabbath days and years work' })
    .click();
  await page.getByRole('link', { name: /Sasana year/ }).click();
  const events = await page.evaluate(
    () => (window as unknown as { __events: unknown[] }).__events,
  );
  const text = JSON.stringify(events);
  expect(text).toContain('sabbath_month_change');
  expect(text).toContain('sabbath_rule_change');
  expect(text).toContain('sabbath_range_edge');
  expect(text).toContain('sabbath_help_open');
  expect(text).toContain('sasana-year');
  expect(text).not.toMatch(/\d/);
  expect(text).not.toMatch(/2026|2027|1850|December|January/);
});

test('opens the help article from the link and closes it with Back', async ({
  page,
}) => {
  await ready(page);
  const dialog = page.locator('#sabbath-help');
  await expect(dialog).toBeHidden();
  await page
    .getByRole('link', { name: 'How Sabbath days and years work' })
    .click();
  await expect(dialog).toBeVisible();
  await expect(
    dialog.getByRole('heading', { name: /Sasana year/ }),
  ).toBeVisible();
  await dialog.getByRole('link', { name: /Sasana year/ }).click();
  await expect(page).toHaveURL(/#help=sasana-year$/);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('opens a help topic straight from the address', async ({ page }) => {
  await page.goto('/en/mini-apps/sabbath-calendar/#help=watat');
  await expect(page.locator('#sabbath-help')).toBeVisible();
  // Closing a dialog opened by a direct load keeps the page and drops the hash.
  await page.keyboard.press('Escape');
  await expect(page.locator('#sabbath-help')).toBeHidden();
  await expect(page).toHaveURL(/\/sabbath-calendar\/$/);
});

test('uses three-letter English weekday headers and full Burmese weekdays and digits in the Burmese lists', async ({
  page,
}) => {
  await page.clock.install({ time: today });
  await page.goto('/my/mini-apps/sabbath-calendar/');
  await page.getByTestId('sabbath').waitFor();
  await expect(page.locator('th[data-weekend]').first()).toContainText('Sun');
  await expect(
    page.getByTestId('sabbath-days').locator('li').first(),
  ).toContainText('အင်္ဂါ၊ ၁ ဒီဇင်ဘာ ၂၀၂၆');
  await expect(
    page.getByTestId('sabbath-next-list').locator('li').first(),
  ).toContainText('ကြာသပတေး၊ ၁၇ ဒီဇင်ဘာ ၂၀၂၆');
});

test('explains the history and the twelve months with their customs', async ({
  page,
}) => {
  await page.goto('/en/mini-apps/sabbath-calendar/#help=months');
  const section = page.locator('#help-months');
  await expect(section).toBeVisible();
  await expect(section).toContainText('Tagu (တန်ခူး), March to April');
  await expect(section).toContainText('Tabaung (တပေါင်း)');
  await expect(section.locator('p')).toHaveCount(13);
  await expect(page.locator('#help-history')).toContainText('638 CE');
});

test('shows the months as a bold list and a table, with အင်္ဂလိပ်လ in Burmese', async ({
  page,
}) => {
  await page.goto('/en/mini-apps/sabbath-calendar/#help=months');
  const section = page.locator('#help-months');
  await expect(section.locator('p strong')).toHaveCount(12);
  const table = section.getByRole('table', {
    name: 'The twelve months at a glance',
  });
  await expect(table.locator('tbody tr')).toHaveCount(12);
  await expect(
    table.getByRole('row', { name: /Waso .*June–July/ }),
  ).toBeVisible();

  await page.goto('/my/mini-apps/sabbath-calendar/#help=months');
  const my = page.locator('#help-months');
  await expect(my).toContainText('အင်္ဂလိပ်လ');
  await expect(my).not.toContainText('ဂရီဂိုရီယန်လ');
  await expect(my.locator('table tbody tr')).toHaveCount(12);
  await expect(my.locator('p strong').first()).toHaveText('တန်ခူး');
});
