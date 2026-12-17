import { expect, test, type Page } from '@playwright/test';

// The Pāḷi Dictionary mini app (docs/pali-dictionary.md), answered by the mock. `?mock=` scenarios
// work only in a build made with PUBLIC_PALI_MOCK_SCENARIOS=true.
const PATH = '/en/mini-apps/pali-dictionary/';
const scenarios = process.env.PUBLIC_PALI_MOCK_SCENARIOS === 'true';
// The post-deploy run (BASE_URL) meets the live site, which answers from the real dictionary shards, not
// the sample entries the other tests are written for.
const live = Boolean(process.env.BASE_URL);
const SAMPLES =
  'the live site answers from the real dictionary; see the real-data test';

// Typing before the page has hydrated would be lost, so wait for it.
async function open(page: Page, path = PATH, method?: string) {
  await page.addInitScript((saved) => {
    const w = window as unknown as Record<string, unknown>;
    w.sent = [];
    w.umami = {
      track: (name: string, data: unknown) =>
        (w.sent as unknown[]).push({ name, data }),
    };
    if (saved)
      localStorage.setItem(
        'winmetta.input',
        JSON.stringify({ method: saved, stackKey: true }),
      );
  }, method);
  await page.goto(path);
  await expect(page.locator('[data-ready="true"]')).toBeVisible();
}

const lookUp = (page: Page) =>
  page.getByRole('button', { name: 'Look up' }).click();

test('long input moves actions below until a shorter lookup or clear', async ({
  page,
}) => {
  test.skip(live, SAMPLES);
  await open(page);
  const input = page.locator('#dictionary-input');
  const lookup = page.getByRole('button', { name: 'Look up' });
  const below = async () => {
    const field = (await input.boundingBox())!;
    const button = (await lookup.boundingBox())!;
    return button.y >= field.y + field.height;
  };
  await input.fill('ဓမ္မ');
  await expect.poll(below).toBe(false);
  await input.fill('ဓမ္မ'.repeat(80));
  await expect.poll(below).toBe(true);
  await input.fill('ဓမ္မ');
  await expect.poll(below).toBe(true);
  await lookup.click();
  await expect.poll(below).toBe(false);
  await input.fill('ဓမ္မ'.repeat(80));
  await expect.poll(below).toBe(true);
  await page.getByRole('button', { name: 'Clear', exact: true }).click();
  await expect.poll(below).toBe(false);
  await expect(input).toHaveValue('');
  await input.fill('ဓမ္မ');
  await lookup.click();
  await input.fill('');
  await page.getByRole('button', { name: 'Clear', exact: true }).click();
  await input.fill('ဓမ္မ'.repeat(80));
  await expect.poll(below).toBe(true);
});

test('an example word fills the box and finds three dictionaries', async ({
  page,
}) => {
  test.skip(live, SAMPLES);
  await open(page);
  const hint = page.getByText('Select any word in an answer', { exact: false });
  await expect(hint).toBeVisible();
  await page.getByRole('button', { name: 'ဓမ္မ', exact: true }).click();
  await expect(page.locator('#dictionary-input')).toHaveValue('ဓမ္မ');
  await lookUp(page);
  await expect(
    page.getByRole('heading', { name: 'ဓမ္မ', level: 2, exact: true }),
  ).toBeVisible();
  await expect(page.getByText('Sample entries.')).toBeVisible();
  // An exact match says nothing: only a loose or prefix match gets a note.
  await expect(page.getByText('Exact match')).toHaveCount(0);
  await expect(page.getByText('3 dictionaries')).toBeVisible();
  await expect(page.getByText('Read by OCR', { exact: true })).toBeVisible();
  await expect(page.getByText('Volume 1 · page 11')).toBeVisible();
  const entry = page
    .locator('article')
    .filter({ hasText: 'Volume 1 · page 11' });
  await expect(entry.locator('footer')).toContainText('Volume 1 · page 11');
  await expect(entry.locator('footer')).toBeVisible();
  expect(await entry.evaluate((node) => node.lastElementChild?.tagName)).toBe(
    'FOOTER',
  );
});

test('recent words come back after a reload and clearing them asks first', async ({
  page,
}) => {
  test.skip(live, SAMPLES);
  await open(page);
  await page.getByRole('button', { name: 'ဓမ္မ', exact: true }).click();
  await lookUp(page);
  await expect(page.getByText('3 dictionaries')).toBeVisible();
  await page.reload();
  const recent = page.getByRole('group', { name: 'Recent:' });
  await expect(recent).toBeVisible();
  await expect(
    recent.getByText('Select any word in an answer', { exact: false }),
  ).toHaveCount(0);
  await recent.getByRole('button', { name: 'ဓမ္မ', exact: true }).click();
  await expect(page.locator('#dictionary-input')).toHaveValue('ဓမ္မ');
  await expect(page.getByText('3 dictionaries')).toBeVisible();
  await page.getByRole('button', { name: 'Clear history' }).click();
  await expect(
    page.getByRole('group', { name: 'Clear your recent words?' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(recent).toBeVisible();
  await page.getByRole('button', { name: 'Clear history' }).click();
  await page
    .getByRole('group', { name: 'Clear your recent words?' })
    .getByRole('button', { name: 'Clear' })
    .click();
  await expect(recent).toBeHidden();
});

test('a long history shows three lines and can be expanded and folded', async ({
  page,
}) => {
  test.skip(live, SAMPLES);
  const words = Array.from({ length: 60 }, (_, i) => `ဓမ္မ${i}`);
  await page.addInitScript((list) => {
    localStorage.setItem(
      'winmetta.pali-dictionary.history',
      JSON.stringify(list),
    );
  }, words);
  await open(page);
  const recent = page.getByRole('group', { name: 'Recent:' });
  const more = recent.getByRole('button', { name: 'Show all 60' });
  await expect(more).toHaveAttribute('aria-expanded', 'false');
  const height = async () =>
    (await recent.locator('.mini-history__words').boundingBox())!.height;
  const folded = await height();
  expect(folded).toBeLessThanOrEqual(124);
  await more.click();
  await expect(
    recent.getByRole('button', { name: 'Show fewer' }),
  ).toHaveAttribute('aria-expanded', 'true');
  expect(await height()).toBeGreaterThan(folded);
  await recent.getByRole('button', { name: 'Show fewer' }).click();
  expect(await height()).toBeLessThanOrEqual(124);
});

test('a long recent word is truncated visually but remains selectable in full', async ({
  page,
}) => {
  test.skip(live, SAMPLES);
  const word = 'ဓမ္မ'.repeat(50);
  await page.addInitScript((saved) => {
    localStorage.setItem(
      'winmetta.pali-dictionary.history',
      JSON.stringify([saved]),
    );
  }, word);
  await open(page);
  const button = page
    .getByRole('group', { name: 'Recent:' })
    .getByRole('button', { name: word });
  const text = button.locator('span');
  await expect(text).toHaveCSS('text-overflow', 'ellipsis');
  expect(
    await text.evaluate((node) => node.scrollWidth > node.clientWidth),
  ).toBe(true);
  await button.click();
  await expect(page.locator('#dictionary-input')).toHaveValue(word);
});

test('selecting a word in an answer offers to look it up or put it in the box', async ({
  page,
}) => {
  test.skip(live, SAMPLES);
  await open(page);
  await page.getByRole('button', { name: 'ဓမ္မ', exact: true }).click();
  await lookUp(page);
  // The sample definitions are Latin placeholders, so pick the Burmese-script headword.
  const definition = page.getByRole('heading', { name: 'ဓမ္မ', level: 2 });
  const select = () =>
    definition.evaluate((node) => {
      const range = document.createRange();
      range.selectNodeContents(node);
      const selection = document.getSelection()!;
      selection.removeAllRanges();
      selection.addRange(range);
    });
  await page.locator('#dictionary-input').fill('ဗုဒ္ဓ');
  await select();
  const bar = page.getByRole('toolbar');
  await expect(bar).toBeVisible();
  await bar.getByRole('button', { name: 'Replace' }).click();
  await expect(bar).toBeHidden();
  await expect(page.locator('#dictionary-input')).toHaveValue('ဓမ္မ');
  await select();
  await page
    .getByRole('toolbar')
    .getByRole('button', { name: 'Add to box' })
    .click();
  await expect(page.locator('#dictionary-input')).toHaveValue('ဓမ္မဓမ္မ');
  await select();
  await page
    .getByRole('toolbar')
    .getByRole('button', { name: 'Look up' })
    .click();
  await expect(page.getByRole('toolbar')).toBeHidden();
});

test('an index entry has a note and a link to the book at that page', async ({
  page,
}) => {
  test.skip(live, SAMPLES);
  await open(page);
  await page.locator('#dictionary-input').fill('ပိဋက');
  await lookUp(page);
  await expect(
    page.getByText('This book has no definition for this word.'),
  ).toBeVisible();
  const link = page.getByRole('link', { name: 'Open the book at page 374' });
  // The note holds the link, and the volume and page line is a link to the same page.
  await expect(
    page.locator('.mini-notice').getByRole('link', { name: /Open the book/ }),
  ).toBeVisible();
  await expect(
    page.getByRole('link', { name: 'Volume 03 · page 374' }),
  ).toHaveAttribute('href', /\.pdf#page=374$/);
  await expect(
    page.getByRole('link', { name: 'Volume 03 · page 374' }),
  ).toHaveCSS('text-decoration-line', 'none');
  await expect(link).toHaveAttribute('href', /\.pdf#page=374$/);
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(link).toHaveCSS('text-decoration-line', 'none');
  await expect(link).toHaveCSS('font-size', '14px');
  await expect(link.locator('svg[aria-hidden="true"]')).toBeVisible();
  await expect(link.locator('span + svg')).toBeVisible();
  const textBox = await link.locator('span').boundingBox();
  const iconBox = await link.locator('svg').boundingBox();
  expect(textBox).not.toBeNull();
  expect(iconBox).not.toBeNull();
  expect(
    Math.abs(
      textBox!.y + textBox!.height / 2 - (iconBox!.y + iconBox!.height / 2),
    ),
  ).toBeLessThan(1);
  const entry = page.locator('article').filter({ has: link });
  await expect(entry.locator('footer')).toContainText('Volume 03 · page 374');
  await expect(entry.locator('footer a svg[aria-hidden="true"]')).toBeVisible();
});

test('a source without a mapped page links to its book', async ({ page }) => {
  test.skip(live, SAMPLES);
  await open(page);
  await page.locator('#dictionary-input').fill('ဉာဏ');
  await lookUp(page);
  const link = page.getByRole('link', { name: 'Sample reference book' });
  await expect(link).toHaveAttribute('href', /\.pdf$/);
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(link).toHaveCSS('text-decoration-line', 'none');
  await expect(link.locator('svg[aria-hidden="true"]')).toBeVisible();
});

test('a lookup puts the word in the address, which reopens it and follows back and forward', async ({
  page,
}) => {
  test.skip(live, SAMPLES);
  await open(page);
  const word = (q: string) => `q=${encodeURIComponent(q)}`;
  await page.locator('#dictionary-input').fill('ဓမ္မ');
  await lookUp(page);
  await expect(page).toHaveURL(new RegExp(word('ဓမ္မ')));
  await page.locator('#dictionary-input').fill('ဗုဒ္ဓ');
  await lookUp(page);
  await expect(page).toHaveURL(new RegExp(word('ဗုဒ္ဓ')));
  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'ဗုဒ္ဓ', level: 2, exact: true }),
  ).toBeVisible();
  await expect(page.locator('#dictionary-input')).toHaveValue('ဗုဒ္ဓ');
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(word('ဓမ္မ')));
  await expect(
    page.getByRole('heading', { name: 'ဓမ္မ', level: 2, exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Clear', exact: true }).click();
  await expect(page).not.toHaveURL(/q=/);
});

test('Win Innwa typing: Shift+F stacks, and the word is found', async ({
  page,
}) => {
  test.skip(live, SAMPLES);
  await open(page, PATH, 'win-innwa');
  await page.locator('#dictionary-input').focus();
  await page.keyboard.type('"r');
  await page.keyboard.press('Shift+F');
  await page.keyboard.press('r');
  await page.keyboard.press('Enter');
  await expect(
    page.getByRole('heading', { name: 'ဓမ္မ', level: 2, exact: true }),
  ).toBeVisible();
});

test('an entry with an English gloss shows it first, tagged English, then the Pāḷi words', async ({
  page,
}) => {
  test.skip(live, SAMPLES);
  await open(page);
  await page.locator('#dictionary-input').fill('ကျောင်း');
  await lookUp(page);
  const card = page.locator('article', { hasText: 'a monastery' });
  await expect(card.locator('p[lang="en"]')).toHaveText('a monastery');
  const paliWords = card.locator('span[lang="my"]');
  await expect(paliWords).toHaveText('ဝိဟာရ (ပ), သေနာသန (န)');
  await expect(card.getByText('Pāḷi:')).toBeVisible();
  await expect(card.getByText('Page 70')).toBeVisible();
  // The Pāḷi words come once, in the labelled line.
  await expect(card.getByText('ဝိဟာရ')).toHaveCount(1);
});

test('the sources list links a source to its PDF in the library, and only when it has one', async ({
  page,
}) => {
  await open(page);
  await page.getByText('About all available sources').click();
  const item = (id: string) =>
    page.locator('li', { has: page.locator(`code:text-is("${id}")`) });
  // A single-file edition: one link to the PDF.
  const single = item('u-hoke-sein').getByRole('link', { name: 'Book (PDF)' });
  await expect(single).toHaveAttribute('href', /\.pdf$/);
  // A multi-volume book: a link per volume.
  const volumes = item('pitaka-lamnyun').getByRole('link');
  await expect(volumes).toHaveCount(3);
  await expect(volumes.first()).toHaveText('01');
  await expect(volumes.first()).toHaveAttribute('href', /\.pdf$/);
  // The reverse dictionary has no PDF in the library.
  await expect(item('u-hoke-sein-mep').getByRole('link')).toHaveCount(0);
});

test('a word with no entry says so', async ({ page }) => {
  test.skip(live, SAMPLES);
  await open(page);
  await page.locator('#dictionary-input').fill('ဘောဇ');
  await lookUp(page);
  await expect(page.getByText(/No entry for ဘောဇ/)).toBeVisible();
});

test('"Also matches" looks the near word up', async ({ page }) => {
  test.skip(live, SAMPLES);
  await open(page);
  await page.locator('#dictionary-input').fill('ဓမ္မ');
  await lookUp(page);
  await page.getByRole('button', { name: 'ဓမ္မပဒ', exact: true }).click();
  await expect(page.locator('#dictionary-input')).toHaveValue('ဓမ္မပဒ');
  await expect(
    page.getByRole('heading', { name: 'ဓမ္မပဒ', level: 2, exact: true }),
  ).toBeVisible();
});

test('a shared link looks the word up', async ({ page }) => {
  await open(page, `${PATH}?q=${encodeURIComponent('သတ္တ')}`);
  await expect(
    page.getByRole('heading', { name: 'သတ္တ', level: 2, exact: true }),
  ).toBeVisible();
  await expect(page.locator('#dictionary-input')).toHaveValue('သတ္တ');
});

test('refuses a word that is too long', async ({ page }) => {
  await open(page);
  await page.locator('#dictionary-input').fill('ဓ'.repeat(300));
  await lookUp(page);
  await expect(page.getByText(/too long for one word/)).toBeVisible();
});

test('counts use without sending the word', async ({ page }) => {
  test.skip(live, SAMPLES);
  await open(page);
  await page.getByRole('button', { name: 'ဓမ္မ', exact: true }).click();
  await lookUp(page);
  await expect(
    page.getByRole('heading', { name: 'ဓမ္မ', level: 2, exact: true }),
  ).toBeVisible();
  const sent = (await page.evaluate(
    () => (window as unknown as { sent: unknown[] }).sent,
  )) as { name: string; data: Record<string, string> }[];
  const names = sent.map((event) => event.name);
  expect(names).toContain('pali_example');
  expect(names).toContain('pali_lookup');
  expect(sent.find((event) => event.name === 'pali_lookup')?.data).toEqual({
    method: 'auto-correct',
    length: '1-5',
    match: 'exact',
    results: '2-3',
    via: 'mock',
  });
  expect(JSON.stringify(sent)).not.toMatch(/[က-႟]/u);
  expect(JSON.stringify(sent)).not.toContain('sample');
});

test('an error keeps a way to try again', async ({ page }) => {
  test.skip(!scenarios, 'needs PUBLIC_PALI_MOCK_SCENARIOS=true at build');
  await open(page, `${PATH}?mock=error`);
  await page.locator('#dictionary-input').fill('ဓမ္မ');
  await lookUp(page);
  await expect(
    page.getByText('The dictionary could not be reached.'),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
});

test('is translated in Burmese and listed in the privacy page', async ({
  page,
}) => {
  await open(page, '/my/mini-apps/pali-dictionary/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'my');
  await expect(
    page.getByRole('button', { name: 'ရှာ', exact: true }),
  ).toBeVisible();
  await page.goto('/en/privacy/');
  await expect(page.getByText(/Pāḷi Dictionary feature use/)).toBeVisible();
});

test('the live site answers from the real dictionary', async ({ page }) => {
  test.skip(!live, 'checked on the deployed site only');
  await open(page);
  await page.locator('#dictionary-input').fill('ဓမ္မ');
  await lookUp(page);
  await expect(
    page.getByRole('heading', { name: 'ဓမ္မ', level: 2, exact: true }),
  ).toBeVisible();
  // An exact match says nothing: only a loose or prefix match gets a note.
  await expect(page.getByText('Exact match')).toHaveCount(0);
  await expect(page.getByText(/\d+ dictionaries/)).toBeVisible();
  await expect(page.getByText('Sample entries.')).toHaveCount(0);
  const sent = (await page.evaluate(
    () => (window as unknown as { sent: unknown[] }).sent,
  )) as { name: string; data: Record<string, string> }[];
  expect(sent.find((event) => event.name === 'pali_lookup')?.data.via).toBe(
    'cdn',
  );
  expect(JSON.stringify(sent)).not.toMatch(/[က-႟]/u);
});
