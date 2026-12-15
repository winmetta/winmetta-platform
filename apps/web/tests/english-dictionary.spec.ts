import { expect, test, type Page, type Route } from '@playwright/test';

// The English–Myanmar Dictionary mini app (docs/english-myanmar-dictionary.md), answered by its mock
// (a few real sample senses). `?mock=` scenarios work only in a build made with
// PUBLIC_ENGLISH_DICT_MOCK_SCENARIOS=true; the review features only with PUBLIC_DICTIONARY_REVIEWS=true,
// and the review endpoint is stubbed here (it does not exist yet).
const PATH = '/en/mini-apps/english-myanmar-dictionary/';
const scenarios = process.env.PUBLIC_ENGLISH_DICT_MOCK_SCENARIOS === 'true';
const reviewsOn = process.env.PUBLIC_DICTIONARY_REVIEWS === 'true';
const live = Boolean(process.env.BASE_URL);
const SAMPLES = 'the live site is not built with the sample data';
const KEY = 'winmetta.english-myanmar-dictionary.';
const SUGGESTION = 'ကမ်းစပ်';

interface Seen {
  events: { name: string; data?: Record<string, unknown> }[];
  /** Requests to any host other than the site itself, with their bodies. */
  outside: string[];
  reviewPosts: Record<string, unknown>[];
}

// Typing before the page has hydrated would be lost, so wait for it. The tracker is stood in for by a
// recorder, and every request to another host is kept, so a leak by either route is seen.
async function open(page: Page, path = PATH): Promise<Seen> {
  const seen: Seen = { events: [], outside: [], reviewPosts: [] };
  await page.exposeFunction('__record', (name: string, data: unknown) =>
    seen.events.push({ name, data: data as Record<string, unknown> }),
  );
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    w.umami = {
      track: (name: string, data: unknown) =>
        (w.__record as (n: string, d: unknown) => void)(name, data),
    };
  });
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.hostname !== '127.0.0.1')
      seen.outside.push(`${request.url()} ${request.postData() ?? ''}`);
  });
  await page.goto(path);
  await expect(page.locator('[data-ready="true"]')).toBeVisible();
  return seen;
}

/** A review service that answers like the real one will: a challenge, then a check of the proof. */
async function stubReviews(
  page: Page,
  seen: Seen,
  mode: { challenge?: number; post?: number } = {},
) {
  await page.route('**/api/reviews/challenge', (route: Route) =>
    mode.challenge
      ? route.fulfill({ status: mode.challenge, body: '{}' })
      : route.fulfill({
          contentType: 'application/json',
          body: JSON.stringify({ token: 'stub-token', bits: 6 }),
        }),
  );
  await page.route('**/api/reviews', async (route: Route) => {
    seen.reviewPosts.push(
      JSON.parse(route.request().postData() ?? '{}') as Record<string, unknown>,
    );
    await route.fulfill({ status: mode.post ?? 200, body: '{}' });
  });
}

const lookUp = (page: Page) =>
  page.getByRole('button', { name: 'Look up' }).click();
const stored = (page: Page, name: string) =>
  page.evaluate((key) => localStorage.getItem(key), `${KEY}${name}`);

test.describe('lookup and browsing', () => {
  test.skip(live, SAMPLES);

  test('an example word finds its senses without attribution in each definition panel', async ({
    page,
  }) => {
    await open(page);
    await expect(page.locator('.mini-notice').first()).toContainText(
      'translated with Google Gemini and have not yet been checked by a person',
    );
    await expect(page.getByText('only a few sample words')).toBeVisible();
    await page.getByRole('button', { name: 'bad', exact: true }).click();
    await expect(page.locator('#eng-dict-input')).toHaveValue('bad');
    await expect(
      page.getByRole('heading', { name: 'bad', level: 2 }),
    ).toBeVisible();
    await expect(page.locator('article')).toHaveCount(2);
    await expect(page.locator('article').first()).toContainText('ဆိုးသော');
    await expect(page.locator('article').first()).not.toContainText(
      'Translated with Google Gemini · not yet checked by a person',
    );
    // Never "AI", never "verified" or "reviewed" for an unchecked meaning.
    const text = await page.locator('main').innerText();
    expect(text).not.toMatch(/\bAI\b|verified|Checked by a person/);
    await expect(page).toHaveURL(/\?q=bad$/);
  });

  test('matches ignore case, offer "Also matches", and say when nothing is found', async ({
    page,
  }) => {
    await open(page);
    await page.locator('#eng-dict-input').fill('WATER');
    await lookUp(page);
    await expect(
      page.getByRole('heading', { name: 'water', level: 2 }),
    ).toBeVisible();
    await page.locator('#eng-dict-input').fill('ba');
    await lookUp(page);
    await expect(page.getByText('No entry for exactly “ba”')).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'bad', level: 2 }),
    ).toBeVisible();
    await page.locator('#eng-dict-input').fill('zebraxyz');
    await lookUp(page);
    await expect(page.getByText('No entry for “zebraxyz”.')).toBeVisible();
    await expect(
      page.getByText('Check the spelling, or browse by letter.'),
    ).toBeVisible();
    await page.locator('#eng-dict-input').fill('x'.repeat(65));
    await lookUp(page);
    await expect(page.getByText('That is too long')).toBeVisible();
  });

  test('the address opens a lookup and Back returns to the one before', async ({
    page,
  }) => {
    await open(page, `${PATH}?q=bank`);
    await expect(
      page.getByRole('heading', { name: 'bank', level: 2 }),
    ).toBeVisible();
    await expect(page.locator('#eng-dict-input')).toHaveValue('bank');
    await page.locator('#eng-dict-input').fill('water');
    await lookUp(page);
    await expect(
      page.getByRole('heading', { name: 'water', level: 2 }),
    ).toBeVisible();
    await page.goBack();
    await expect(
      page.getByRole('heading', { name: 'bank', level: 2 }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Clear', exact: true }).click();
    await expect(page.locator('#eng-dict-input')).toHaveValue('');
    await expect(page.locator('article')).toHaveCount(0);
  });

  test('A–Z browsing shows a letter’s senses, keeps the letter in the address, and Back works', async ({
    page,
  }) => {
    await open(page);
    // A letter with no senses in the sample cannot be chosen.
    await expect(
      page.getByRole('button', { name: 'Words starting with A' }),
    ).toBeDisabled();
    await page.getByRole('button', { name: 'Words starting with B' }).click();
    await expect(page).toHaveURL(/\?letter=b$/);
    await expect(page.locator('article')).toHaveCount(4);
    await expect(
      page.getByRole('heading', { name: 'bank', level: 3 }),
    ).toBeVisible();
    await expect(page.getByText('Page 1 of 1')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Previous' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Next' })).toBeDisabled();
    await page.getByRole('button', { name: 'Words starting with W' }).click();
    await expect(page.locator('article')).toHaveCount(2);
    await page.goBack();
    await expect(page.locator('article')).toHaveCount(4);
    // The address alone opens it too.
    await page.goto(`${PATH}?letter=t&page=9`);
    await expect(page.locator('[data-ready="true"]')).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'the', level: 3 }),
    ).toBeVisible();
    await expect(page.getByText('Page 1 of 1')).toBeVisible();
  });

  test('About this data names the licence and both sources, and closes with its cross', async ({
    page,
  }) => {
    await open(page);
    await page.getByRole('button', { name: 'Learn more' }).click();
    const panel = page.locator('.mini-info-panel');
    await expect(panel).toContainText(
      'Creative Commons Attribution-ShareAlike 4.0',
    );
    await expect(
      panel.getByRole('link', { name: 'English Wiktionary' }),
    ).toBeVisible();
    await expect(
      panel.getByRole('link', { name: 'New General Service List' }),
    ).toBeVisible();
    await expect(panel).toContainText('Data version: v0.0.0-sample');
    await panel.getByRole('button', { name: 'Close' }).click();
    await expect(panel).toBeHidden();
    await expect(
      page.getByRole('button', { name: 'Learn more' }),
    ).toBeFocused();
  });

  test('a failed load keeps the page, shows Try again and recovers', async ({
    page,
  }) => {
    test.skip(!scenarios, 'a build with PUBLIC_ENGLISH_DICT_MOCK_SCENARIOS');
    await open(page, `${PATH}?mock=flaky`);
    await expect(
      page.getByText('The dictionary could not be loaded.'),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(
      page.getByText('The dictionary could not be loaded.'),
    ).toHaveCount(0);
    await page.locator('#eng-dict-input').fill('bad');
    await lookUp(page);
    await expect(page.locator('article')).toHaveCount(2);
  });
});

test.describe('reviewing', () => {
  test.skip(live || !reviewsOn, 'a build with PUBLIC_DICTIONARY_REVIEWS');

  test('opt in, rate a sense inline, see Rated, reload, edit', async ({
    page,
  }) => {
    const seen = await open(page);
    await stubReviews(page, seen);
    // Nothing is stored before the reader says yes.
    expect(await stored(page, 'contributor')).toBeNull();
    const prompt = page.getByRole('region', {
      name: 'Help review this dictionary',
    });
    await expect(prompt).toBeVisible();
    await expect(prompt).toContainText('random code that your browser makes');
    await prompt.getByRole('button', { name: 'Yes, I’ll help' }).click();
    await expect(prompt).toBeHidden();
    expect(await stored(page, 'review-choice')).toBe('on');
    const code = await stored(page, 'contributor');
    expect(code).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );

    await page.locator('#eng-dict-input').fill('bank');
    await lookUp(page);
    const card = page.locator('article[data-sense="62616e6b-1"]');
    await card.getByRole('button', { name: 'Rate' }).click();
    await expect(card.getByText('How is this Burmese meaning?')).toBeVisible();
    // The Rate panel is inside the card, so the sense stays in view while writing.
    await expect(card).toContainText('the sloping land at the edge of a river');
    await expect(card.getByRole('button', { name: 'Send' })).toBeDisabled();
    await card.getByRole('button', { name: 'Needs a fix' }).click();
    await card.getByRole('button', { name: 'Send' }).click();
    await expect(
      card.getByText('Write the corrected translation.'),
    ).toBeVisible();
    await card.getByLabel('Your Burmese translation').fill(SUGGESTION);
    await card.getByRole('button', { name: 'Send' }).click();
    await expect(card.getByText('Rated: Needs a fix')).toBeVisible();
    await expect(card.getByRole('button', { name: 'Edit' })).toBeVisible();

    expect(seen.reviewPosts).toHaveLength(1);
    expect(seen.reviewPosts[0]).toMatchObject({
      contributor: code,
      dict: 'v0.0.0-sample',
      sense: '62616e6b-1',
      headword: 'bank',
      shown: 'ကမ်းပါး',
      verdict: 'fix',
      text: SUGGESTION,
      pow: { token: 'stub-token' },
    });
    expect(Object.keys(seen.reviewPosts[0] ?? {}).sort()).toEqual(
      [
        'contributor',
        'dict',
        'headword',
        'id',
        'pow',
        'sense',
        'shown',
        'text',
        'verdict',
      ].sort(),
    );

    // Rated survives a reload, in lookup and in browsing.
    await page.reload();
    await expect(page.locator('[data-ready="true"]')).toBeVisible();
    await expect(
      page
        .locator('article[data-sense="62616e6b-1"]')
        .getByText('Rated: Needs a fix'),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Words starting with B' }).click();
    await expect(page.getByText('Rated: Needs a fix')).toHaveCount(1);
    await page.getByLabel('Not yet rated').check();
    await expect(page.locator('article')).toHaveCount(3);
    await page.getByLabel('Not yet rated').uncheck();

    // Edit sends a new review for the same sense with the same code; the local review is replaced.
    const again = page.locator('article[data-sense="62616e6b-1"]');
    await again.getByRole('button', { name: 'Edit' }).click();
    await again.getByRole('button', { name: 'Good' }).click();
    await again.getByRole('button', { name: 'Send' }).click();
    await expect(again.getByText('Rated: Good')).toBeVisible();
    expect(seen.reviewPosts).toHaveLength(2);
    expect(seen.reviewPosts[1]).toMatchObject({
      contributor: code,
      verdict: 'good',
    });
    expect(seen.reviewPosts[1]).not.toHaveProperty('text');
    expect(seen.reviewPosts[1]?.id).not.toBe(seen.reviewPosts[0]?.id);
  });

  test('No thanks is final, Ask me later asks again next visit', async ({
    page,
  }) => {
    await open(page);
    const prompt = page.getByRole('region', {
      name: 'Help review this dictionary',
    });
    await prompt.getByRole('button', { name: 'Ask me later' }).click();
    await expect(prompt).toBeHidden();
    expect(await stored(page, 'review-choice')).toBeNull();
    await page.reload();
    await expect(prompt).toBeVisible();
    await prompt.getByRole('button', { name: 'No thanks' }).click();
    expect(await stored(page, 'review-choice')).toBe('off');
    expect(await stored(page, 'contributor')).toBeNull();
    await page.reload();
    await expect(page.locator('[data-ready="true"]')).toBeVisible();
    await expect(prompt).toBeHidden();
    await page.locator('#eng-dict-input').fill('bad');
    await lookUp(page);
    await expect(page.getByRole('button', { name: 'Rate' })).toHaveCount(0);
  });

  test('a 429 pauses reviews: a notice, no Rate buttons, saved ratings kept', async ({
    page,
  }) => {
    const seen = await open(page);
    await stubReviews(page, seen);
    await page.getByRole('button', { name: 'Yes, I’ll help' }).click();
    await page.locator('#eng-dict-input').fill('bad');
    await lookUp(page);
    const first = page.locator('article[data-sense="626164-0"]');
    await first.getByRole('button', { name: 'Rate' }).click();
    await first.getByRole('button', { name: 'Good' }).click();
    await first.getByRole('button', { name: 'Send' }).click();
    await expect(first.getByText('Rated: Good')).toBeVisible();

    await page.unroute('**/api/reviews/challenge');
    await page.route('**/api/reviews/challenge', (route) =>
      route.fulfill({ status: 429, body: '{}' }),
    );
    const second = page.locator('article[data-sense="626164-1"]');
    await second.getByRole('button', { name: 'Rate' }).click();
    await second.getByRole('button', { name: 'Not sure how to fix' }).click();
    await second.getByRole('button', { name: 'Send' }).click();
    await expect(page.getByText('Reviews are paused for now.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Rate' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Edit' })).toHaveCount(0);
    // The saved rating stays, and the rest of the page keeps working.
    await expect(first.getByText('Rated: Good')).toBeVisible();
    await page.locator('#eng-dict-input').fill('water');
    await lookUp(page);
    await expect(page.locator('article')).toHaveCount(2);
    expect(seen.events.map((e) => e.name)).toContain('dict_review_error');
  });

  test('a failed send keeps what was typed and offers Try again', async ({
    page,
  }) => {
    const seen = await open(page);
    await stubReviews(page, seen, { post: 503 });
    await page.getByRole('button', { name: 'Yes, I’ll help' }).click();
    await page.locator('#eng-dict-input').fill('water');
    await lookUp(page);
    const card = page.locator('article[data-sense="7761746572-0"]');
    await card.getByRole('button', { name: 'Rate' }).click();
    await card.getByRole('button', { name: 'Needs a fix' }).click();
    await card.getByLabel('Your Burmese translation').fill('ရေ');
    await card.getByRole('button', { name: 'Send' }).click();
    // Same as the shown translation, so the page itself refuses it.
    await expect(
      card.getByText('That is the same as the current translation.'),
    ).toBeVisible();
    await card.getByLabel('Your Burmese translation').fill('ရေသန့်');
    await card.getByRole('button', { name: 'Send' }).click();
    await expect(
      card.getByText('The review could not be sent. Please try again.'),
    ).toBeVisible();
    await expect(card.getByLabel('Your Burmese translation')).toHaveValue(
      'ရေသန့်',
    );
    await expect(card.getByRole('button', { name: 'Try again' })).toBeVisible();
    await expect(card.getByText(/^Rated:/)).toHaveCount(0);
  });

  test('Settings: switch off and on, Reset, and Clear with a new code afterwards', async ({
    page,
  }) => {
    const seen = await open(page);
    await stubReviews(page, seen);
    await page.getByRole('button', { name: 'Yes, I’ll help' }).click();
    await page.locator('#eng-dict-input').fill('bad');
    await lookUp(page);
    const card = page.locator('article[data-sense="626164-0"]');
    await card.getByRole('button', { name: 'Rate' }).click();
    await card.getByRole('button', { name: 'Good' }).click();
    await card.getByRole('button', { name: 'Send' }).click();
    await expect(card.getByText('Rated: Good')).toBeVisible();
    const oldCode = await stored(page, 'contributor');

    await page.goto('/en/settings/');
    const review = page.locator('[data-dict-review-row]');
    await expect(review).toBeVisible();
    await expect(review.getByRole('button', { name: 'On' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    // The dictionary rows sit above the Reset row, which stays last.
    const rows = await page.locator('.settings-row h2').allInnerTexts();
    expect(rows.at(-1)).toBe('Reset to default');
    expect(rows).toContain('English–Myanmar Dictionary data on this device');

    // Off is immediate and keeps the code.
    await review.getByRole('button', { name: 'Off' }).click();
    expect(await stored(page, 'review-choice')).toBe('off');
    expect(await stored(page, 'contributor')).toBe(oldCode);
    // On explains first, and can be cancelled.
    await review.getByRole('button', { name: 'On' }).click();
    const explain = page.getByRole('alertdialog', {
      name: 'Help review the dictionary?',
    });
    await expect(explain).toBeVisible();
    await expect(explain).toContainText('random code');
    await explain.getByRole('button', { name: 'Cancel' }).click();
    expect(await stored(page, 'review-choice')).toBe('off');
    await review.getByRole('button', { name: 'On' }).click();
    await explain.getByRole('button', { name: 'Turn on' }).click();
    await expect.poll(() => stored(page, 'review-choice')).toBe('on');

    // Reset returns the choice to "not asked yet" and leaves reviews and the code alone.
    await page.getByRole('button', { name: 'Reset my settings' }).click();
    expect(await stored(page, 'review-choice')).toBeNull();
    expect(await stored(page, 'contributor')).toBe(oldCode);
    expect(await stored(page, 'reviews')).toContain('626164-0');

    // Clear asks first, says what stays, then removes everything.
    const clear = page
      .locator('[data-dict-data-row]')
      .getByRole('button', { name: 'Clear', exact: true });
    await expect(clear).toBeEnabled();
    await clear.click();
    const sure = page.getByRole('alertdialog', {
      name: 'Clear English–Myanmar Dictionary data?',
    });
    await expect(sure).toContainText(
      'Reviews you already sent are not removed',
    );
    await sure.getByRole('button', { name: 'Cancel' }).click();
    expect(await stored(page, 'contributor')).toBe(oldCode);
    await clear.click();
    await sure.getByRole('button', { name: 'Clear', exact: true }).click();
    await expect(
      page.getByText('English–Myanmar Dictionary data cleared.'),
    ).toBeVisible();
    for (const name of ['review-choice', 'contributor', 'reviews'])
      expect(await stored(page, name)).toBeNull();
    await expect(clear).toBeDisabled();

    // The next yes makes a new code, and the old rating is gone from this browser.
    await page.goto(PATH);
    await expect(page.locator('[data-ready="true"]')).toBeVisible();
    await page.getByRole('button', { name: 'Yes, I’ll help' }).click();
    const newCode = await stored(page, 'contributor');
    expect(newCode).toMatch(/^[0-9a-f-]{36}$/);
    expect(newCode).not.toBe(oldCode);
    await page.locator('#eng-dict-input').fill('bad');
    await lookUp(page);
    await expect(page.getByText(/^Rated:/)).toHaveCount(0);
  });

  test('no request to the tracker carries typed text, a headword, a sense ID, the code or a suggestion', async ({
    page,
  }) => {
    const seen = await open(page);
    await stubReviews(page, seen);
    await page.getByRole('button', { name: 'Yes, I’ll help' }).click();
    await page.locator('#eng-dict-input').fill('zebraxyz');
    await lookUp(page);
    await page.locator('#eng-dict-input').fill('bank');
    await lookUp(page);
    await page.getByRole('button', { name: 'Words starting with W' }).click();
    const card = page.locator('article[data-sense="7761746572-1"]');
    await card.getByRole('button', { name: 'Rate' }).click();
    await card.getByRole('button', { name: 'Needs a fix' }).click();
    await card.getByLabel('Your Burmese translation').fill(SUGGESTION);
    await card.getByRole('button', { name: 'Send' }).click();
    await expect(card.getByText('Rated: Needs a fix')).toBeVisible();
    const code = (await stored(page, 'contributor')) ?? 'missing';
    await page.goto('/en/settings/');
    await page
      .locator('[data-dict-review-row]')
      .getByRole('button', { name: 'Off' })
      .click();
    await page
      .locator('[data-dict-data-row]')
      .getByRole('button', { name: 'Clear', exact: true })
      .click();
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Clear', exact: true })
      .click();
    await expect(
      page.getByText('English–Myanmar Dictionary data cleared.'),
    ).toBeVisible();

    const names = seen.events.map((event) => event.name);
    for (const expected of [
      'dict_lookup',
      'dict_browse',
      'dict_review_prompt',
      'dict_review_setting',
      'dict_rate_open',
      'dict_rate_submit',
      'dict_data_clear',
    ])
      expect(names).toContain(expected);
    // `track` only counts events when a tracker exists; every event it got is fixed values.
    const everything = JSON.stringify(seen.events) + seen.outside.join('\n');
    for (const secret of [
      'zebraxyz',
      'bank',
      'water',
      '7761746572',
      SUGGESTION,
      code,
      'stub-token',
    ])
      expect(everything).not.toContain(secret);
    for (const event of seen.events) expect(event.name).toMatch(/^dict_/);
    expect(seen.events.find((e) => e.name === 'dict_lookup')?.data).toEqual({
      dir: 'en-my',
      match: 'none',
      length: '6-15',
      results: '0',
    });
    expect(
      seen.events.find((e) => e.name === 'dict_rate_submit')?.data,
    ).toEqual({
      from: 'en-my',
      verdict: 'fix',
      ok: true,
    });
  });
});

test.describe('the page in Burmese', () => {
  test.skip(live, SAMPLES);
  test('is fully translated and keeps the meanings in Burmese script', async ({
    page,
  }) => {
    await open(page, '/my/mini-apps/english-myanmar-dictionary/?q=bad');
    await expect(page.locator('html')).toHaveAttribute('lang', 'my');
    await expect(page.getByText('Google Gemini ဖြင့်').first()).toBeVisible();
    await expect(page.locator('article')).toHaveCount(2);
    const text = await page.locator('main').innerText();
    // No English interface sentences are left over (the headword and the English sense are data).
    expect(text).not.toContain('Look up');
    expect(text).not.toContain('Browse by letter');
  });
});

// The Burmese → English direction (docs/english-myanmar-dictionary.md §13), answered by the mock's
// sample senses. Only in a build made with PUBLIC_DICTIONARY_REVERSE=true.
const reverseOn = process.env.PUBLIC_DICTIONARY_REVERSE === 'true';

test.describe('Burmese to English', () => {
  test.skip(live, SAMPLES);
  test.skip(!reverseOn, 'built without PUBLIC_DICTIONARY_REVERSE');

  const box = (page: Page) => page.locator('#eng-dict-input-my');
  // The field can reset itself once while it mounts, so type and search again until the click lands.
  const search = (page: Page, word: string) =>
    expect(async () => {
      // React ignores an input event that leaves the value unchanged, so empty the box first.
      await box(page).fill('');
      await box(page).fill(word);
      await page
        .getByRole('button', { name: 'Look up' })
        .click({ timeout: 1000 });
    }).toPass();
  const switchToBurmese = (page: Page) =>
    page.getByRole('button', { name: 'Burmese → English' }).click();

  test('a temporary manifest failure preserves a shared lookup and can be retried', async ({
    page,
  }) => {
    test.skip(!scenarios, 'a build with PUBLIC_ENGLISH_DICT_MOCK_SCENARIOS');
    const path = `${PATH}?dir=my&q=${encodeURIComponent('ဘဏ်')}&mock=reverse-error#main`;
    await open(page, path);
    const retry = page.getByRole('button', { name: 'Try again' });
    await expect(retry).toBeVisible();
    await expect(page).toHaveURL(path);
    await expect(box(page)).toHaveValue('ဘဏ်');
    await retry.click();
    await expect(
      page.getByRole('heading', { name: 'bank', level: 2 }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Burmese → English' }),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(retry).toHaveCount(0);
    await expect(page).toHaveURL(path);
  });

  test('keeps English available during a reverse outage and Back restores the shared lookup', async ({
    page,
  }) => {
    test.skip(!scenarios, 'a build with PUBLIC_ENGLISH_DICT_MOCK_SCENARIOS');
    const path = `${PATH}?dir=my&q=${encodeURIComponent('ဘဏ်')}&mock=reverse-error#main`;
    await open(page, path);
    await expect(
      page.locator('[data-dir="my"] > [role="status"]'),
    ).toContainText('The dictionary could not be loaded.');
    await expect(
      page.getByRole('button', { name: 'Burmese → English' }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'English → Burmese' }).click();
    await expect(page.locator('#eng-dict-input')).toBeVisible();
    await expect(page).toHaveURL(`${PATH}?mock=reverse-error#main`);
    await page.locator('#eng-dict-input').fill('bad');
    await page.getByRole('button', { name: 'Look up' }).click();
    await expect(
      page.getByRole('heading', { name: 'bad', level: 2 }),
    ).toBeVisible();
    await page.goBack();
    await page.goBack();
    await expect(page).toHaveURL(path);
    await expect(box(page)).toHaveValue('ဘဏ်');
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  });

  test('a confirmed missing reverse manifest opens the English view', async ({
    page,
  }) => {
    test.skip(!scenarios, 'a build with PUBLIC_ENGLISH_DICT_MOCK_SCENARIOS');
    await open(
      page,
      `${PATH}?dir=my&q=${encodeURIComponent('ဘဏ်')}&mock=missing#main`,
    );
    await expect(page).toHaveURL(`${PATH}?mock=missing#main`);
    await expect(page.locator('#eng-dict-input')).toBeVisible();
    await expect(box(page)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(
      0,
    );
  });

  test('the switch opens a Burmese box and finds the English word of an exact meaning', async ({
    page,
  }) => {
    const seen = await open(page);
    await switchToBurmese(page);
    await expect(page).toHaveURL(/\?dir=my$/);
    await expect(page.locator('#eng-dict-input')).toHaveCount(0);
    await search(page, 'ဘဏ်');
    await expect(
      page.getByRole('heading', { name: 'bank', level: 2 }),
    ).toBeVisible();
    await expect(page.locator('article').first()).toContainText('ဘဏ်');
    await expect(page.locator('[data-tier="1"]')).toHaveCount(1);
    await expect(page).toHaveURL(/\?dir=my&q=/);
    // Counted without the typed word, a headword or a result.
    const lookup = seen.events.find((e) => e.name === 'dict_lookup');
    expect(lookup?.data).toMatchObject({ dir: 'my-en', match: 'exact' });
    expect(JSON.stringify(seen.events)).not.toMatch(/ဘဏ်|bank/);
    expect(seen.outside.join('\n')).not.toMatch(/ဘဏ်|%E1%80%98/);
  });

  test('a longer ending still finds the word, and "See all meanings" opens the English view', async ({
    page,
  }) => {
    await open(page, `${PATH}?dir=my&q=${encodeURIComponent('ရေလောင်း')}`);
    await expect(page.getByRole('heading', { level: 2 }).first()).toBeVisible();
    await page
      .getByRole('button', { name: /See all meanings of/ })
      .first()
      .click();
    await expect(page.locator('#eng-dict-input')).toBeVisible();
    await expect(page).not.toHaveURL(/dir=my/);
  });

  test('a word that is too short is refused and one nobody knows says so', async ({
    page,
  }) => {
    await open(page);
    await switchToBurmese(page);
    await search(page, 'က');
    await expect(page.getByText('Type at least two letters.')).toBeVisible();
    await search(page, 'ဇဇဇဇ');
    await expect(page.getByText(/No English word found/)).toBeVisible();
  });

  test('a review sent from a reverse card carries the sense id of the English card', async ({
    page,
  }) => {
    test.skip(!reviewsOn, 'built without PUBLIC_DICTIONARY_REVIEWS');
    const seen = await open(page);
    await stubReviews(page, seen);
    await page
      .getByRole('region', { name: 'Help review this dictionary' })
      .getByRole('button', { name: 'Yes, I’ll help' })
      .click();
    await switchToBurmese(page);
    await search(page, 'ဘဏ်');
    const card = page.locator('article[data-sense="62616e6b-0"]');
    await card.getByRole('button', { name: 'Rate' }).click();
    await card.getByRole('button', { name: 'Good' }).click();
    await card.getByRole('button', { name: 'Send' }).click();
    await expect(card.getByText('Rated: Good')).toBeVisible();
    expect(seen.reviewPosts).toHaveLength(1);
    expect(seen.reviewPosts[0]).toMatchObject({ sense: '62616e6b-0' });
    const submit = seen.events.find((e) => e.name === 'dict_rate_submit');
    expect(submit?.data).toMatchObject({ from: 'my-en' });
  });

  for (const viewport of [
    { width: 320, height: 700 },
    { width: 375, height: 800 },
    { width: 1280, height: 800 },
  ]) {
    test(`the Burmese box does not overflow at ${viewport.width}px`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await open(page, `${PATH}?dir=my&q=${encodeURIComponent('ဘဏ်')}`);
      await expect(
        page.getByRole('heading', { name: 'bank', level: 2 }),
      ).toBeVisible();
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth,
      );
      expect(overflow).toBe(false);
    });
  }
});
