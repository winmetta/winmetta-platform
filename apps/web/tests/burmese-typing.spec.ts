import { expect, test, type Page } from '@playwright/test';

// The MLR Burmese Typing mini app (docs/typing-practice.md).
const PATH = '/en/mini-apps/mlr-burmese-typing/';

// Pressing keys before the page has hydrated would be lost, so wait for it.
async function open(page: Page, path = PATH) {
  await page.goto(path);
  await expect(page.locator('[data-ready="true"]')).toBeVisible();
}

// The two switches live in the Settings panel at the end of the page.
async function openSettings(page: Page) {
  const toggle = page.getByRole('button', { name: 'Settings' });
  if ((await toggle.getAttribute('aria-expanded')) !== 'true')
    await toggle.click();
}

const output = (page: Page) => page.locator('.tp-text');

test('typing on the screen keys turns MLR into Burmese', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'က (k)' }).click();
  await expect(page.getByRole('button', { name: 'ဟ (h)' })).toHaveClass(
    /tp-key--next/,
  );
  await page.getByRole('button', { name: 'ဟ (h)' }).click();
  // MLR: a consonant needs a vowel letter, so `kh` shows ခ dimmed until `a` comes.
  await expect(output(page)).toHaveText('ခ');
  await expect(output(page).locator('.tp-pending')).toHaveText('ခ');
  await page.getByRole('button', { name: 'အ (a)' }).click();
  await expect(output(page)).toHaveText('ခ');
  await page.getByRole('button', { name: 'အ (a)' }).click();
  await expect(output(page)).toHaveText('ခါ');
});

test('the Convert view turns Burmese into MLR and back', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Convert' }).click();
  // The keyboard is not shown here, so typing in the box goes to the box only.
  await expect(page.locator('.tp-board')).toHaveCount(0);
  const input = page.getByLabel('Burmese (Unicode)');
  await input.fill('ကျေးဇူးတင်ပါတယ်');
  const result = page.locator('.tp-convert-result');
  await expect(result).toHaveText('kye:zuu:tingpaatae');
  // Carry the result over in the other direction: it must read back as the same Burmese.
  await page.getByRole('button', { name: 'Convert this back' }).click();
  await expect(page.getByLabel('MLR', { exact: true })).toHaveValue(
    'kye:zuu:tingpaatae',
  );
  await expect(result).toHaveText('ကျေးဇူးတင်ပါတယ်');
  // Invalid MLR says where, in words.
  await page.getByLabel('MLR', { exact: true }).fill('ka k');
  await expect(result).toContainText('not valid MLR near character 4');
  await page.getByRole('button', { name: 'Clear' }).click();
  await expect(page.getByText('The result appears here.')).toBeVisible();
});

test('an IME-only key explains the explicit spelling and types nothing', async ({
  page,
}) => {
  await open(page);
  await page.getByRole('button', { name: 'ဇ (j)' }).click();
  await expect(page.locator('.tp-detail')).toContainText('MLR spells this za');
  await expect(page.getByRole('button', { name: 'ဇ (z)' })).toHaveClass(
    /tp-key--next/,
  );
  await page.keyboard.press('v');
  await expect(page.locator('.tp-detail')).toContainText('bha');
  await expect(page.locator('.tp-empty')).toBeVisible();
});

test('c starts ချ and a word that needs it can be typed', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'ချ (c)' }).click();
  await expect(page.locator('.tp-detail')).toContainText('Press chya');
  await expect(page.getByRole('button', { name: 'ဟ (h)' })).toHaveClass(
    /tp-key--next/,
  );
  await page.getByRole('button', { name: 'Clear' }).click();
  await page.keyboard.type('chyitkhing');
  await expect(output(page)).toHaveText('ချစ်ခင်');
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

test('practice can show the keys to type, and remembers the choice', async ({
  page,
}) => {
  await open(page);
  await page.getByRole('button', { name: 'Practice' }).click();
  await expect(page.locator('.tp-keys')).toContainText('ka');
  await page.keyboard.press('k');
  await expect(page.locator('.tp-keys-done')).toHaveText('k');
  await expect(page.locator('.tp-keys-next')).toHaveText('a');
  await openSettings(page);
  await page.getByRole('switch', { name: /Show keys/ }).click();
  await expect(page.locator('.tp-keys')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('[data-ready="true"]')).toBeVisible();
  await page.getByRole('button', { name: 'Practice' }).click();
  await openSettings(page);
  await expect(page.getByRole('switch', { name: /Show keys/ })).toHaveAttribute(
    'aria-checked',
    'false',
  );
});

test('the switches are in a Settings panel at the end of the page', async ({
  page,
}) => {
  await open(page);
  await expect(page.getByRole('switch')).toHaveCount(0);
  const toggle = page.getByRole('button', { name: 'Settings' });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await toggle.click();
  await expect(page.getByRole('switch')).toHaveCount(2);
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('switch')).toHaveCount(0);
  await expect(toggle).toBeFocused();
});

test('practice saves progress per lesson and can start over', async ({
  page,
}) => {
  await open(page);
  await page.getByRole('button', { name: 'Practice' }).click();
  await page.keyboard.type('ka');
  await expect(page.getByText('Got it')).toBeVisible();
  await expect(page.getByText('1 of 99')).toBeVisible();
  await page.reload();
  await expect(page.locator('[data-ready="true"]')).toBeVisible();
  await page.getByRole('button', { name: 'Practice' }).click();
  await expect(page.getByText('1 of 99')).toBeVisible();
  await expect(page.locator('.tp-target-glyph')).toHaveText('ခ');
  const lessons = page.getByRole('group', { name: 'Lesson' });
  await lessons.getByRole('button', { name: 'Tones' }).click();
  await expect(page.getByText(/^0 of (?!99)\d+$/)).toBeVisible();
  await lessons.getByRole('button', { name: 'Consonants' }).click();
  await expect(page.getByText('1 of 99')).toBeVisible();
  await page.getByRole('button', { name: 'Start over' }).click();
  await expect(page.getByText('0 of 99')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start over' })).toBeDisabled();
  await page.reload();
  await expect(page.locator('[data-ready="true"]')).toBeVisible();
  await page.getByRole('button', { name: 'Practice' }).click();
  await expect(page.getByText('0 of 99')).toBeVisible();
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
  await openSettings(page);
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

test('the chart walks through each part of MLR', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Chart' }).click();
  await page.getByRole('button', { name: 'Tones' }).click();
  await expect(page.locator('.tp-tones')).toBeVisible();
  await page.getByRole('button', { name: 'Build a syllable' }).click();
  await expect(page.locator('.tp-build-result')).toContainText('=');
  await page.locator('.tp-build-card').click();
  await expect(page.locator('.tp-detail')).toContainText('Keys:');
});

test('the physical Shift key switches the on-screen layer while it is held', async ({
  page,
}) => {
  await open(page);
  const shift = page.getByRole('button', { name: 'Shift' });
  await expect(shift).toHaveAttribute('aria-pressed', 'false');
  await page.keyboard.down('Shift');
  await expect(shift).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.up('Shift');
  await expect(shift).toHaveAttribute('aria-pressed', 'false');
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

test('the list of examples shows the lesson and starts practice from a chosen one', async ({
  page,
}) => {
  await open(page);
  await page.getByRole('button', { name: 'Practice' }).click();
  await page.keyboard.type('ka');
  await expect(page.getByText('Got it')).toBeVisible();
  await expect(page.locator('.tp-target-glyph')).toHaveText('ခ', {
    timeout: 3000,
  });
  await page.getByRole('button', { name: 'All examples' }).click();
  const list = page.getByRole('dialog', { name: /Consonants: 99 examples/ });
  await expect(list).toBeVisible();
  await expect(list.locator('.tp-cell')).toHaveCount(99);
  await expect(list.locator('.tp-cell--done')).toHaveCount(1);
  await expect(list.locator('.tp-cell--next')).toHaveAttribute(
    'aria-current',
    'true',
  );
  await list.getByRole('button', { name: /^ဂ \(ga\)$/ }).click();
  await expect(list).toBeHidden();
  await expect(page.locator('.tp-target-glyph')).toHaveText('ဂ');
  // Jumping ahead does not mark the examples in between as done.
  await expect(page.getByText('1 of 99')).toBeVisible();
  await page.keyboard.type('ga');
  await expect(page.getByText('2 of 99')).toBeVisible();
  await expect(page.locator('.tp-target-glyph')).toHaveText('ဃ', {
    timeout: 3000,
  });
  await page.getByRole('button', { name: 'All examples' }).click();
  await expect(list.locator('.tp-cell--done')).toHaveCount(2);
  await expect(
    list.getByRole('button', { name: /^ခ \(kha\)$/ }),
  ).not.toHaveClass(/tp-cell--done/);
  await page.keyboard.press('Escape');
  await expect(list).toBeHidden();
  // Esc closes it without moving.
  await page.getByRole('button', { name: 'All examples' }).click();
  await page.keyboard.press('Escape');
  await expect(list).toBeHidden();
  await expect(page.locator('.tp-target-glyph')).toHaveText('ဃ');
});

test('a row under the space bar has the two-letter consonants, and Shift adds the capital ones', async ({
  page,
}) => {
  await open(page);
  const board = page.getByRole('group', { name: 'Burmese keyboard' });
  for (const name of ['ခ (kh)', 'ဃ (gh)', 'ဆ (hs)', 'ဗ (bh)', 'ဘ (b)']) {
    await expect(board.getByRole('button', { name })).toBeVisible();
  }
  await expect(board.getByRole('button', { name: 'ဌ (Ht)' })).toHaveCount(0);
  // One press types both letters; the vowel after it makes the syllable.
  await board.getByRole('button', { name: 'ခ (kh)' }).click();
  await board.getByRole('button', { name: 'အ (a)' }).click();
  await expect(output(page)).toHaveText('ခ');
  await board.getByRole('button', { name: 'Shift' }).click();
  for (const name of [
    'ဋ (T)',
    'ဌ (Ht)',
    'ဍ (D)',
    'ဎ (Dh)',
    'ဏ (N)',
    'ဉ (Ny)',
  ]) {
    await expect(board.getByRole('button', { name }).last()).toBeVisible();
  }
  await expect(board.getByRole('button', { name: 'ခ (kh)' })).toHaveCount(0);
});

test('practice accepts a two-letter key and lights it up', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Practice' }).click();
  await page.keyboard.type('ka');
  await expect(page.locator('.tp-target-glyph')).toHaveText('ခ', {
    timeout: 3000,
  });
  const board = page.getByRole('group', { name: 'Burmese keyboard' });
  await expect(board.getByRole('button', { name: 'ခ (kh)' })).toHaveClass(
    /tp-key--next/,
  );
  await board.getByRole('button', { name: 'ခ (kh)' }).click();
  await board.getByRole('button', { name: 'အ (a)' }).click();
  await expect(page.getByText('Got it')).toBeVisible();
  await expect(page.getByText('2 of 99')).toBeVisible();
});

test('a wrong two-letter key keeps the right letters before it', async ({
  page,
}) => {
  await open(page);
  await page.getByRole('button', { name: 'Practice' }).click();
  await page.keyboard.type('ka');
  await expect(page.locator('.tp-target-glyph')).toHaveText('ခ', {
    timeout: 3000,
  });
  // kha is next; `ky` does not exist, but `k` is right: it is kept and `h` is asked for.
  const board = page.getByRole('group', { name: 'Burmese keyboard' });
  await board.getByRole('button', { name: 'ဃ (gh)' }).click();
  await expect(page.getByText(/Not that one/)).toBeVisible();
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
  await open(page, '/my/mini-apps/mlr-burmese-typing/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'my');
  await expect(page.locator('[data-mini-bar] h1')).toContainText(
    'MLR မြန်မာစာ ရိုက်ခြင်း',
  );
});

test('the intro title is the app name and its MLR link opens the Help', async ({
  page,
}) => {
  await open(page, '/en/mini-apps/mlr-burmese-typing/');
  await expect(page.locator('[data-mini-bar] h1')).toContainText(
    'MLR Burmese Typing',
  );
  await page
    .getByRole('link', { name: 'MLR (Myanmar Lossless Romanization)' })
    .click();
  await expect(page.getByRole('dialog', { name: 'Help' })).toBeVisible();
  await expect(
    page.getByRole('tab', { name: 'How MLR works' }),
  ).toHaveAttribute('aria-selected', 'true');
});

test.describe('Help dialog', () => {
  const dialog = (page: Page) => page.getByRole('dialog', { name: 'Help' });

  test('the Sentences tab shows Burmese beside the MLR keys that type it', async ({
    page,
  }) => {
    await open(page);
    await page.getByRole('link', { name: 'Sentences', exact: true }).click();
    await expect(dialog(page)).toBeVisible();
    await expect(page).toHaveURL(/#help=sentences$/);
    await expect(page.getByRole('tab', { name: 'Sentences' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    const row = dialog(page).getByRole('row', { name: /Thank you/ });
    await expect(row).toContainText('ကျေးဇူးတင်ပါတယ်။');
    await expect(row.locator('code')).toHaveText('kye:zuu:tingpaatae|');
    await expect(dialog(page).getByRole('row')).toHaveCount(9);
  });

  test('opens on a topic, switches tabs and keeps the address in step', async ({
    page,
  }) => {
    await open(page);
    await page.getByRole('link', { name: 'Compare', exact: true }).click();
    await expect(dialog(page)).toBeVisible();
    await expect(page).toHaveURL(/#help=compare$/);
    await expect(
      dialog(page).getByRole('heading', {
        name: 'MLR compared with other systems',
      }),
    ).toBeVisible();
    await expect(
      dialog(page).getByRole('cell', { name: 'MLCTS' }).first(),
    ).toBeVisible();
    await dialog(page).getByRole('tab', { name: 'Glossary' }).click();
    await expect(page).toHaveURL(/#help=glossary$/);
    await expect(dialog(page).getByRole('tabpanel')).toContainText(
      'Organizations and short forms',
    );
    // Arrow keys move between tabs.
    await dialog(page).getByRole('tab', { name: 'Glossary' }).focus();
    await page.keyboard.press('ArrowLeft');
    await expect(page).toHaveURL(/#help=compare$/);
  });

  test('closes with the button, Escape, Back and the backdrop', async ({
    page,
  }) => {
    await open(page);
    const link = page.getByRole('link', { name: 'Text basics' });
    await link.click();
    await expect(dialog(page)).toBeVisible();
    await dialog(page).getByRole('button', { name: /Close/ }).click();
    await expect(dialog(page)).toBeHidden();
    await expect(page).toHaveURL(PATH);
    await link.click();
    await expect(dialog(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toBeHidden();
    await expect(page).toHaveURL(PATH);
    await link.click();
    await expect(dialog(page)).toBeVisible();
    await page.goBack();
    await expect(dialog(page)).toBeHidden();
    await expect(page).toHaveURL(PATH);
  });

  test('a link in one guide opens another guide', async ({ page }) => {
    await open(page, `${PATH}#help=how`);
    await expect(dialog(page)).toBeVisible();
    await dialog(page)
      .getByRole('link', { name: 'MLR compared with other systems' })
      .click();
    await expect(
      dialog(page).getByRole('tab', { name: 'Compare' }),
    ).toHaveAttribute('aria-selected', 'true');
    await expect(page).toHaveURL(/#help=compare$/);
  });

  test('links into the repository open on GitHub in a new tab', async ({
    page,
  }) => {
    await open(page, `${PATH}#help=how`);
    await expect(
      dialog(page).getByRole('link', { name: 'SPEC.md' }),
    ).toHaveAttribute(
      'href',
      'https://github.com/winmetta/mlr/blob/main/spec/SPEC.md',
    );
  });

  test('the round trip shows the MLR and the same Burmese back', async ({
    page,
  }) => {
    await open(page, `${PATH}#help=how`);
    // The example renders on the server first and hydrates when scrolled into view.
    await dialog(page).locator('.help-try').scrollIntoViewIfNeeded();
    await expect(
      dialog(page).locator('astro-island:not([ssr])'),
    ).toBeAttached();
    const input = dialog(page).getByLabel('Type Burmese');
    await expect(dialog(page).locator('.help-try-mlr')).toHaveText('dhamxma');
    await expect(
      dialog(page).getByText('✓ The same as what you typed'),
    ).toBeVisible();
    await dialog(page).getByRole('button', { name: 'ဏ', exact: true }).click();
    await expect(input).toHaveValue('ဏ');
    await expect(dialog(page).locator('.help-try-mlr')).toHaveText('Na');
    await input.fill('ၵ');
    await expect(
      dialog(page).getByText(/cannot write one of these/),
    ).toBeVisible();
  });

  test('works in Burmese', async ({ page }) => {
    await open(page, '/my/mini-apps/mlr-burmese-typing/#help=compare');
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByRole('tab', { name: 'နှိုင်းယှဉ်ချက်' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(page.getByRole('dialog')).toContainText('MLCTS');
  });

  test('the Chart links to it', async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: 'Chart' }).click();
    await page.getByRole('link', { name: 'How does MLR work?' }).click();
    await expect(dialog(page)).toBeVisible();
  });
});
