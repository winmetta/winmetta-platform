import { expect, test, type Page } from '@playwright/test';
import { storageKey } from '../src/lib/clock/keys';

// The Clock (docs/clock.md §8). The page is built always and listed only with PUBLIC_MINI_APPS.
const winter = new Date('2026-12-12T20:00:00Z'); // 12:00 noon in Pacific time
const summer = new Date('2026-07-12T20:00:00Z'); // 1:00 PM in Pacific time
const earlyMorning = new Date('2026-12-12T14:30:00Z'); // 6:30 AM in Pacific time: before sunrise (about 6:49)
const midnight = new Date('2026-12-12T08:00:00Z'); // midnight in Pacific time

const agents = {
  iphone:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  android:
    'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36',
  windows:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36',
};

const saved = (page: Page) =>
  page.evaluate((key) => localStorage.getItem(key), storageKey);
// The island marks its card `pending` until it has mounted, so wait for that before clicking: a click
// that arrives before hydration is lost.
const hydrated = (page: Page) =>
  expect(page.getByTestId('clock')).not.toHaveAttribute(
    'data-phase',
    'pending',
  );
const openSettings = async (page: Page) => {
  await hydrated(page);
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
};

test.describe('in Pacific time', () => {
  test.use({ timezoneId: 'America/Los_Angeles', locale: 'en-US' });

  test('warns before full screen, hides app controls, and reveals a temporary exit button', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'wakeLock', {
        configurable: true,
        value: {
          request: async (type: string) => {
            sessionStorage.setItem('clock-wake-lock', type);
            return {
              addEventListener: () => undefined,
              release: async () => undefined,
            };
          },
        },
      });
    });
    await page.goto('/en/mini-apps/clock/');
    await hydrated(page);
    await page.getByRole('button', { name: 'Full screen' }).click();
    const warning = page.getByRole('dialog');
    await expect(warning).toContainText('uses more battery');
    await expect(warning).toContainText('Plug in your device');
    await expect(warning).toContainText('press Esc');
    await expect(
      warning.getByRole('button', { name: 'Enter full screen' }),
    ).toHaveClass(/mini-button--primary/);
    await expect(
      warning.getByRole('button', { name: 'Enter full screen' }).locator('svg'),
    ).toHaveCount(1);
    await expect(warning.getByRole('button', { name: 'Cancel' })).toHaveClass(
      /mini-button--quiet/,
    );
    const warningBox = await warning.boundingBox();
    const viewport = page.viewportSize();
    expect(warningBox).not.toBeNull();
    expect(viewport).not.toBeNull();
    expect(
      Math.abs(warningBox!.x + warningBox!.width / 2 - viewport!.width / 2),
    ).toBeLessThan(1);
    expect(
      Math.abs(warningBox!.y + warningBox!.height / 2 - viewport!.height / 2),
    ).toBeLessThan(1);
    await warning.getByRole('button', { name: 'Enter full screen' }).click();

    await expect(page.locator('body')).toHaveAttribute(
      'data-clock-fullscreen',
      'true',
    );
    await expect
      .poll(() =>
        page.evaluate(() => sessionStorage.getItem('clock-wake-lock')),
      )
      .toBe('screen');
    await expect(page.locator('.mini-header')).toBeHidden();
    await expect(page.locator('.mini-footer')).toBeHidden();
    await expect(page.getByRole('button', { name: 'Add clock' })).toBeHidden();
    await expect(page.getByRole('button', { name: 'Settings' })).toBeHidden();

    await page.locator('.mini-app-content').click({ position: { x: 5, y: 5 } });
    const exit = page.getByRole('button', { name: 'Exit full screen' });
    await expect(exit).toBeVisible();
    await expect(exit).toHaveText('Exit full screen');
    await expect(exit.locator('svg')).toHaveCount(1);
    expect((await exit.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await exit.click();
    await expect(page.locator('body')).not.toHaveAttribute(
      'data-clock-fullscreen',
    );
    await expect(page.locator('.mini-header')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add clock' })).toBeVisible();
  });

  test('Esc exits full screen', async ({ page }) => {
    await page.goto('/en/mini-apps/clock/');
    await hydrated(page);
    await page.getByRole('button', { name: 'Full screen' }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', {
        name: 'Enter full screen',
      })
      .click();
    await expect(page.locator('body')).toHaveAttribute(
      'data-clock-fullscreen',
      'true',
    );
    await page.keyboard.press('Escape');
    await expect(page.locator('body')).not.toHaveAttribute(
      'data-clock-fullscreen',
    );
  });

  test('the Burmese exit button keeps "full screen" in English', async ({
    page,
  }) => {
    await page.goto('/my/mini-apps/clock/');
    await hydrated(page);
    await page.getByRole('button', { name: 'Full screen' }).click();
    await page.getByRole('dialog').getByRole('button').first().click();
    await page.locator('.mini-app-content').click({ position: { x: 5, y: 5 } });
    const exit = page.getByRole('button', { name: 'ထွက်ရန် (full screen)' });
    await expect(exit).toBeVisible();
    await expect(exit.locator('svg')).toHaveCount(1);
    const box = (await exit.boundingBox())!;
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
    await exit.click();
    await expect(page.locator('body')).not.toHaveAttribute(
      'data-clock-fullscreen',
    );
  });

  test('the Burmese page shows the reviewed full-screen warning', async ({
    page,
  }) => {
    await page.goto('/my/mini-apps/clock/');
    await hydrated(page);
    await page.getByRole('button', { name: 'Full screen' }).click();
    await expect(page.getByRole('dialog')).toContainText(
      'မျက်နှာပြင်အပြည့် (Full screen) ဖွင့်ထားပါက ပံ့ပိုးပေးသည့် ဖုန်းနှင့် ကွန်ပျူတာကဲ့သို့သော အီလက်ထရွန်နစ် စက်ပစ္စည်းများတွင် မျက်နှာပြင်ကို ဆက်လက်ပွင့်နေစေပြီး ဘက်ထရီ ပိုကုန်စေပါသည်။ ဖြစ်နိုင်လျှင် စက်ကို အားသွင်းကြိုး တပ်ထားပါ။ မျက်နှာပြင်အပြည့်မှ ထွက်ရန် ညာဘက်အပေါ်ထောင့်ရှိ ထွက်ရန်ခလုတ် (exit button) ပေါ်လာစေရန် နေရာတစ်ခုခုကို နှိပ်ပြီးနောက် ထိုခလုတ်ကို နှိပ်ပါ သို့မဟုတ် Esc ခလုတ်ကို နှိပ်ပါ။',
    );
  });

  test('shows the time, a plain zone name and an approximate sunrise and sunset', async ({
    page,
  }) => {
    const errors: string[] = [];
    // The analytics build loads a tracker from another host, which CI cannot
    // reach; a failed resource load is not an app error.
    page.on(
      'console',
      (m) =>
        m.type() === 'error' &&
        !m.text().startsWith('Failed to load resource') &&
        errors.push(m.text()),
    );
    page.on('pageerror', (e) => errors.push(e.message));
    await page.clock.install({ time: winter });
    await page.goto('/en/mini-apps/clock/');
    await expect(page.getByTestId('clock-time')).toHaveText('12:00:00PM');
    await expect(page.getByTestId('clock-zone')).toHaveText(
      'Pacific Standard Time',
    );
    await expect(page.getByTestId('clock-offset')).toHaveText('GMT -08:00');
    await expect(page.getByTestId('clock-sunrise')).toHaveText('6:49 AM');
    await expect(page.getByTestId('clock-sunset')).toHaveText('4:44 PM');
    await expect(page.getByTestId('clock-place')).toHaveText(
      'Approximate, from your time zone',
    );
    expect(await page.getByTestId('clock').innerText()).not.toContain('/');
    expect(errors).toEqual([]);
  });

  test('is light by day and dark by night, by the real sun', async ({
    page,
  }) => {
    const card = page.getByTestId('clock');
    await page.clock.install({ time: winter });
    await page.goto('/en/mini-apps/clock/');
    await expect(card).toHaveAttribute('data-phase', 'day');
    // 6:30 AM is day by the fixed hours, but the sun is not up yet.
    await page.clock.install({ time: earlyMorning });
    await page.reload();
    await expect(card).toHaveAttribute('data-phase', 'night');
    await page.clock.install({ time: midnight });
    await page.reload();
    await expect(card).toHaveAttribute('data-phase', 'night');
  });

  test('keeps the day and night colours when sunrise and sunset is off, and has no Appearance setting', async ({
    page,
  }) => {
    await page.clock.install({ time: earlyMorning });
    await page.goto('/en/mini-apps/clock/');
    await openSettings(page);
    await expect(page.getByLabel('Appearance')).toHaveCount(0);
    await page.getByRole('switch', { name: 'Show sunrise and sunset' }).click();
    await expect(page.getByTestId('clock-sun')).toHaveCount(0);
    await expect(page.getByTestId('clock')).toHaveAttribute(
      'data-phase',
      'night',
    );
  });

  test('ignores the device colour scheme and an old saved appearance', async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.addInitScript((key) => {
      localStorage.setItem(
        key,
        JSON.stringify({ version: 1, appearance: 'dark', hours: 24 }),
      );
    }, storageKey);
    await page.clock.install({ time: winter });
    await page.goto('/en/mini-apps/clock/');
    const card = page.getByTestId('clock');
    await expect(card).toHaveAttribute('data-phase', 'day');
    await expect(card).toHaveCSS('color-scheme', 'light');
    await expect(page.getByTestId('clock-time')).toHaveText('12:00:00');
    await expect(card).toHaveCSS('background-color', /^(?!rgba\(0, 0, 0, 0\))/);
  });

  test('follows the daylight saving change by date', async ({ page }) => {
    await page.clock.install({ time: summer });
    await page.goto('/en/mini-apps/clock/');
    await expect(page.getByTestId('clock-zone')).toHaveText(
      'Pacific Daylight Time',
    );
    await expect(page.getByTestId('clock-offset')).toHaveText('GMT -07:00');
  });

  test('the Burmese page keeps English labels and Western digits', async ({
    page,
  }) => {
    await page.clock.install({ time: winter });
    await page.goto('/my/mini-apps/clock/');
    await expect(page.getByTestId('clock-time')).toHaveText('12:00:00PM');
    await expect(page.getByTestId('clock-zone')).toHaveText(
      'Pacific Standard Time',
    );
    await expect(
      page.getByTestId('clock-sun').getByText('Sunrise'),
    ).toBeVisible();
  });

  test('keeps clock font and spacing consistent across interface languages', async ({
    page,
  }) => {
    await page.clock.install({ time: winter });
    const measurements = [];
    for (const locale of ['en', 'my']) {
      await page.goto(`/${locale}/mini-apps/clock/`);
      await expect(page.getByTestId('clock-time')).toHaveText('12:00:00PM');
      measurements.push(
        await page.getByTestId('clock').evaluate((card) => {
          const time = card.querySelector<HTMLElement>(
            '[data-testid="clock-time"]',
          )!;
          const styles = getComputedStyle(time);
          return {
            font: styles.fontFamily,
            lineHeight: styles.lineHeight,
            timeHeight: time.getBoundingClientRect().height,
            cardHeight: card.getBoundingClientRect().height,
          };
        }),
      );
    }
    expect(measurements[1]).toEqual(measurements[0]);
  });

  test('settings change the display and survive a reload', async ({ page }) => {
    await page.clock.install({ time: winter });
    await page.goto('/en/mini-apps/clock/');
    await openSettings(page);
    await page.getByLabel('Time format').selectOption('24');
    await page.getByRole('switch', { name: 'Show seconds' }).click();
    await page.getByLabel('Time zone name').selectOption('short');
    await expect(page.getByTestId('clock-time')).toHaveText('12:00');
    await expect(page.getByTestId('clock-zone')).toHaveText('PST');
    await expect(page.getByTestId('clock-sunset')).toHaveText('16:44');
    await page.getByLabel('Time zone name').selectOption('offset');
    await expect(page.getByTestId('clock-zone')).toHaveCount(0);
    await expect(page.getByTestId('clock-offset')).toHaveText('GMT -08:00');
    await page.reload();
    await expect(page.getByTestId('clock-time')).toHaveText('12:00');
    await expect(page.getByTestId('clock-zone')).toHaveCount(0);
    await expect(page.getByTestId('clock-offset')).toHaveText('GMT -08:00');
  });

  test('turning sunrise and sunset off hides it but leaves the location fields on', async ({
    page,
  }) => {
    await page.goto('/en/mini-apps/clock/');
    await openSettings(page);
    await expect(page.getByTestId('clock-sun')).toBeVisible();
    await page.getByRole('switch', { name: 'Show sunrise and sunset' }).click();
    await expect(page.getByTestId('clock-sun')).toBeHidden();
    await expect(page.getByLabel('Latitude')).toBeEnabled();
    await page.reload();
    await expect(page.getByTestId('clock-sun')).toBeHidden();
  });

  test('a typed location is checked, saved and used', async ({ page }) => {
    const sent: string[] = [];
    page.on('request', (r) => sent.push(r.url() + (r.postData() ?? '')));
    await page.clock.install({ time: winter });
    await page.goto('/en/mini-apps/clock/');
    await openSettings(page);
    await page.getByLabel('Latitude').fill('99');
    await page.getByLabel('Longitude').fill('96.1');
    await page.getByRole('button', { name: 'Save location' }).click();
    await expect(page.getByTestId('clock-message')).toContainText(
      'Latitude must be from -90 to 90',
    );
    await page.getByLabel('Latitude').fill('16.7841');
    await page.getByLabel('Longitude').fill('96.1735');
    await page.getByRole('button', { name: 'Save location' }).click();
    await expect(page.getByTestId('clock-place')).toHaveText(
      'Location you entered',
    );
    expect(JSON.parse((await saved(page))!).location).toEqual({
      how: 'manual',
      latitude: 16.78,
      longitude: 96.17,
    });
    // Coordinates stay on the device: no request carries them.
    expect(sent.filter((s) => /16\.78|96\.17|16\.7841/.test(s))).toEqual([]);
    await page
      .getByRole('button', { name: 'Use approximate location' })
      .click();
    await expect(page.getByTestId('clock-place')).toHaveText(
      'Approximate, from your time zone',
    );
    expect(JSON.parse((await saved(page))!).location).toBeUndefined();
  });

  test('Reset settings returns the defaults and forgets the location', async ({
    page,
  }) => {
    await page.clock.install({ time: winter });
    await page.goto('/en/mini-apps/clock/');
    await openSettings(page);
    await page.getByLabel('Look').selectOption('soft');
    await page.getByLabel('Latitude').fill('10');
    await page.getByLabel('Longitude').fill('20');
    await page.getByRole('button', { name: 'Save location' }).click();
    const resetButton = page.getByRole('button', { name: 'Reset settings' });
    await resetButton.click();
    const resetNotice = page.getByTestId('clock-reset-message');
    await expect(resetNotice).toBeVisible();
    await expect(resetNotice).toContainText('Settings reset.');
    await expect(resetNotice.locator('svg')).toHaveCount(1);
    await expect(page.locator('.clock-reset-row')).toContainText(
      'Settings reset.',
    );
    await expect(page.getByLabel('Look')).toHaveValue('auto');
    await expect(page.getByLabel('Latitude')).toHaveValue('');
    expect(JSON.parse((await saved(page))!).location).toBeUndefined();
    await page.clock.fastForward(3001);
    await expect(resetNotice).toHaveCount(0);
  });
});

test('Settings opens a panel above its button and closes with the cross', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 480 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/en/mini-apps/clock/');
  const toggle = page.getByRole('button', { name: 'Settings', exact: true });
  const panel = page.locator('#clock-panel');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(panel).toBeHidden();
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(panel).toBeVisible();
  const above = await Promise.all([panel.boundingBox(), toggle.boundingBox()]);
  expect(above[0]!.y + above[0]!.height).toBeLessThanOrEqual(above[1]!.y);
  const settings = await page.locator('.clock-settings').boundingBox();
  expect(settings!.y + settings!.height).toBeCloseTo(480, 0);
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(panel).toBeHidden();
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
});

test.describe('the look follows the device', () => {
  for (const [name, look] of [
    ['iphone', 'soft'],
    ['android', 'tonal'],
    ['windows', 'flat'],
  ] as const) {
    test(`${name} gets the ${look} look, and a saved choice wins`, async ({
      browser,
    }) => {
      const context = await browser.newContext({ userAgent: agents[name] });
      const page = await context.newPage();
      await page.goto('/en/mini-apps/clock/');
      await expect(page.getByTestId('clock')).toHaveAttribute(
        'data-look',
        look,
      );
      await openSettings(page);
      await expect(page.getByLabel('Look')).toHaveValue('auto');
      const other = look === 'flat' ? 'soft' : 'flat';
      await page.getByLabel('Look').selectOption(other);
      await expect(page.getByTestId('clock')).toHaveAttribute(
        'data-look',
        other,
      );
      await page.reload();
      await expect(page.getByTestId('clock')).toHaveAttribute(
        'data-look',
        other,
      );
      await context.close();
    });
  }
});

test.describe('device location', () => {
  test('is used only when asked for, rounded and saved on the device', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      geolocation: { latitude: 16.840939, longitude: 96.173526 },
      permissions: ['geolocation'],
      // A zone with a known point, so the approximate default does not
      // depend on the machine's own zone (CI runs in UTC, which has none).
      timezoneId: 'Asia/Yangon',
    });
    const page = await context.newPage();
    const sent: string[] = [];
    page.on('request', (r) => sent.push(r.url() + (r.postData() ?? '')));
    await page.goto('/en/mini-apps/clock/');
    await expect(page.getByTestId('clock-place')).toHaveText(
      'Approximate, from your time zone',
    );
    await openSettings(page);
    await page.getByRole('button', { name: 'Use my location' }).click();
    await expect(page.getByTestId('clock-place')).toHaveText('Your location');
    expect(JSON.parse((await saved(page))!).location).toEqual({
      how: 'device',
      latitude: 16.84,
      longitude: 96.17,
    });
    expect(sent.filter((s) => /16\.84|96\.17/.test(s))).toEqual([]);
    await context.close();
  });

  test('a refusal keeps the approximate location and says so', async ({
    browser,
  }) => {
    const context = await browser.newContext({ permissions: [] });
    const page = await context.newPage();
    await page.addInitScript(() => {
      navigator.geolocation.getCurrentPosition = (_ok, fail) =>
        fail?.({ code: 1, message: 'denied' } as GeolocationPositionError);
    });
    await page.goto('/en/mini-apps/clock/');
    await openSettings(page);
    await page.getByRole('button', { name: 'Use my location' }).click();
    await expect(page.getByTestId('clock-message')).toContainText(
      'Location was not allowed',
    );
    expect(JSON.parse((await saved(page)) ?? '{}').location).toBeUndefined();
    await context.close();
  });
});

test('Settings has a Clock data row that clears the clock after confirmation', async ({
  page,
}) => {
  await page.goto('/en/mini-apps/clock/');
  await openSettings(page);
  await page.getByLabel('Look').selectOption('tonal');
  expect(await saved(page)).not.toBeNull();
  await page.goto('/en/settings/');
  const clear = page.getByRole('button', {
    name: 'Clear Clock data',
    exact: true,
  });
  const dialog = page.getByRole('dialog', { name: 'Clear Clock data?' });
  await clear.click();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  expect(await saved(page)).not.toBeNull();
  await clear.click();
  await dialog.getByRole('button', { name: 'Clear Clock data' }).click();
  await expect(page.getByText('Clock data cleared.')).toBeVisible();
  expect(await saved(page)).toBeNull();
});

test('both locales load the Clock with saved clocks and no console errors', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on(
    'console',
    (m) =>
      m.type() === 'error' &&
      !m.text().startsWith('Failed to load resource') &&
      errors.push(m.text()),
  );
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(
    ([key]) =>
      localStorage.setItem(
        key!,
        JSON.stringify({
          version: 2,
          homeName: 'ရန်ကုန်',
          clocks: [{ id: 'a', zone: 'Europe/Paris' }],
        }),
      ),
    [storageKey],
  );
  for (const locale of ['en', 'my']) {
    await page.goto(`/${locale}/mini-apps/clock/`);
    await expect(page.getByTestId('clock-world-row')).toHaveCount(1);
    await expect(page.getByTestId('clock-home-label')).toHaveText('ရန်ကုန်');
  }
  expect(errors).toEqual([]);
});

test('the Settings page row removes the added clocks too', async ({ page }) => {
  await page.goto('/en/mini-apps/clock/');
  await page.evaluate(
    ([key]) =>
      localStorage.setItem(
        key!,
        JSON.stringify({
          version: 2,
          clocks: [{ id: 'a', zone: 'Europe/Paris', name: 'Paris' }],
        }),
      ),
    [storageKey],
  );
  await page.goto('/en/settings/');
  await page
    .getByRole('button', { name: 'Clear Clock data', exact: true })
    .click();
  await page
    .getByRole('dialog', { name: 'Clear Clock data?' })
    .getByRole('button', { name: 'Clear Clock data' })
    .click();
  await expect(page.getByText('Clock data cleared.')).toBeVisible();
  expect(await saved(page)).toBeNull();
  await page.goto('/en/mini-apps/clock/');
  await expect(page.getByTestId('clock-world-row')).toHaveCount(0);
});

test('Privacy explains what the Clock stores in both locales', async ({
  page,
}) => {
  await page.goto('/en/privacy/');
  await expect(page.getByRole('region', { name: 'Clock data' })).toContainText(
    'It is never sent to us or to anyone else',
  );
  await expect(page.getByRole('region', { name: 'Clock data' })).toContainText(
    'any names you give them',
  );
  await page.goto('/my/privacy/');
  await expect(
    page.getByRole('region', { name: 'နာရီ၏ အချက်အလက်' }),
  ).toBeVisible();
});

test.describe('world clocks', () => {
  test.use({ timezoneId: 'America/Los_Angeles', locale: 'en-US' });

  const ready = (page: Page) =>
    expect(page.getByTestId('clock')).not.toHaveAttribute(
      'data-phase',
      'pending',
    );

  test('scrolls the Add clock panel to the top of the screen', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 480 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/en/mini-apps/clock/');
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.getByRole('button', { name: 'Add clock' }).click();
    const panel = page.locator('form.clock-add');
    await expect(panel).toBeVisible();
    await expect(page.getByLabel('Search time zones')).toBeFocused();
    expect((await panel.boundingBox())!.y).toBeCloseTo(96, 0);
  });

  test('adds, renames and removes a clock, and labels the current location only with two or more', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on(
      'console',
      (m) =>
        m.type() === 'error' &&
        !m.text().startsWith('Failed to load resource') &&
        errors.push(m.text()),
    );
    page.on('pageerror', (e) => errors.push(e.message));
    await page.clock.install({ time: winter });
    await page.goto('/en/mini-apps/clock/');
    await ready(page);
    await expect(page.getByTestId('clock-home-label')).toHaveCount(0);

    const addClock = page.getByRole('button', { name: 'Add clock' });
    await expect(addClock.locator('svg')).toHaveCount(1);
    await addClock.click();
    await expect(page.getByLabel('Search time zones')).toBeFocused();
    const searchHelp = page.getByRole('button', {
      name: 'About time zone search',
    });
    await searchHelp.click();
    await expect(searchHelp).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByText(/Search by country/)).toBeVisible();
    await searchHelp.click();
    await expect(page.getByText('population data from GeoNames')).toBeVisible();
    await page.getByLabel('Search time zones').fill('myanmar');
    await expect(
      page.getByRole('button', { name: /\+06:30 Myanmar Time/ }),
    ).toBeVisible();
    await page.getByLabel('Search time zones').press('Enter');
    await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue(
      'Myanmar Time',
    );
    const addPickedClock = page.getByRole('button', {
      name: 'Add',
      exact: true,
    });
    await expect(addPickedClock.locator('svg')).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Cancel' })).toHaveClass(
      /mini-button--quiet/,
    );
    await addPickedClock.click();

    const row = page.getByTestId('clock-world-row');
    await expect(row).toHaveCount(1);
    await expect(page.getByTestId('clock-world-label')).toHaveText(
      'Myanmar Time',
    );
    // The fake clock keeps ticking, so match any second rather than :00.
    await expect(row).toContainText(/2:30:\d{2}AM/);
    await expect(row).toContainText('Myanmar Time');
    await expect(row.getByTestId('clock-world-offset')).toHaveText(
      'GMT +06:30',
    );
    await expect(row).toContainText('Tomorrow, 14 hours 30 minutes ahead');
    await expect(row).toHaveAttribute('data-phase', 'night');
    await expect(page.getByTestId('clock-home-label')).toHaveText(
      'Current Location',
    );
    await expect(
      page.getByRole('button', { name: /^Rename Current/ }),
    ).toHaveCount(0);
    expect(await row.innerText()).not.toContain('/');

    // The icons are hidden until Edit is pressed.
    await expect(row.getByRole('button', { name: /^Rename/ })).toHaveCount(0);
    await expect(row.getByRole('button', { name: /^Remove/ })).toHaveCount(0);
    await page.getByRole('button', { name: 'Edit', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Done' })).toBeVisible();

    // A name replaces the zone name; reload keeps it.
    await row.getByRole('button', { name: /^Rename/ }).click();
    await row.getByRole('textbox', { name: 'Name' }).fill('ရန်ကုန်');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByTestId('clock-world-label')).toHaveText('ရန်ကုန်');
    await page.reload();
    await expect(page.getByTestId('clock-world-label')).toHaveText('ရန်ကုန်');

    // Remove asks first: Cancel keeps the clock, Remove deletes it and ends edit mode.
    await page.getByRole('button', { name: 'Edit', exact: true }).click();
    await page
      .getByTestId('clock-world-row')
      .getByRole('button', { name: /^Remove/ })
      .click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Remove this clock?');
    await expect(dialog).toContainText('ရန်ကုန်');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByTestId('clock-world-row')).toHaveCount(1);
    await page
      .getByTestId('clock-world-row')
      .getByRole('button', { name: /^Remove/ })
      .click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Remove' })
      .click();
    await expect(page.getByTestId('clock-world-row')).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: 'Edit', exact: true }),
    ).toHaveCount(0);
    await expect(page.getByTestId('clock-home-label')).toHaveCount(0);

    // Adding a clock afterwards does not bring edit mode back.
    await page.getByRole('button', { name: 'Add clock' }).click();
    await page.getByLabel('Search time zones').fill('myanmar');
    await page.getByLabel('Search time zones').press('Enter');
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(
      page.getByRole('button', { name: 'Edit', exact: true }),
    ).toBeVisible();
    await expect(
      page
        .getByTestId('clock-world-row')
        .getByRole('button', { name: /^Rename/ }),
    ).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('shows the clocks in time order, the current location included, and updates the label', async ({
    page,
  }) => {
    await page.addInitScript(
      ([key]) =>
        localStorage.setItem(
          key!,
          JSON.stringify({
            version: 2,
            clocks: [
              { id: 'a', zone: 'Asia/Yangon', name: 'Yangon' },
              { id: 'b', zone: 'Pacific/Honolulu', name: 'Honolulu' },
              { id: 'c', zone: 'Europe/London', name: 'London' },
            ],
          }),
        ),
      [storageKey],
    );
    await page.clock.install({ time: winter });
    await page.goto('/en/mini-apps/clock/');
    await ready(page);
    // Honolulu (-10), Pacific (-8, here), London (0), Yangon (+6:30): the earliest time first.
    const order = page.locator(
      '[data-testid="clock-world-label"], [data-testid="clock-home-label"]',
    );
    await expect(order).toHaveText([
      'Honolulu',
      'Current Location',
      'London',
      'Yangon',
    ]);
  });

  test('pre-fills the editable name but keeps an intentionally empty clock title blank', async ({
    page,
  }) => {
    await page.clock.install({ time: winter });
    await page.goto('/en/mini-apps/clock/');
    await ready(page);
    await page.getByRole('button', { name: 'Add clock' }).click();
    await page.getByLabel('Search time zones').fill('japan');
    await page.getByLabel('Search time zones').press('Enter');
    const name = page.getByRole('textbox', { name: 'Name' });
    await expect(name).toHaveValue('Japan Standard Time');
    await name.fill('');
    await expect(name).toHaveValue('');
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    const savedClockData = await saved(page);
    expect(savedClockData).toContain('Asia/Tokyo');
    expect(savedClockData).not.toContain('"name"');
    await expect(page.getByTestId('clock-world-label')).toHaveCount(0);
  });

  test('pre-fills Rename with the visible clock name and hides it when cleared', async ({
    page,
  }) => {
    await page.addInitScript(
      ([key]) => {
        if (sessionStorage.getItem('clock-name-test-seed')) return;
        localStorage.setItem(
          key!,
          JSON.stringify({
            version: 2,
            clocks: [
              {
                id: 'pacific',
                zone: 'America/Los_Angeles',
                name: 'Pacific Time',
              },
            ],
          }),
        );
        sessionStorage.setItem('clock-name-test-seed', '1');
      },
      [storageKey],
    );
    await page.clock.install({ time: winter });
    await page.goto('/en/mini-apps/clock/');
    await ready(page);
    const row = page.getByTestId('clock-world-row');
    await expect(row.getByTestId('clock-world-label')).toHaveText(
      'Pacific Time',
    );
    await page.getByRole('button', { name: 'Edit', exact: true }).click();
    await row.getByRole('button', { name: 'Rename Pacific Time' }).click();
    const name = row.getByRole('textbox', { name: 'Name' });
    await expect(name).toHaveValue('Pacific Time');
    await expect(row.getByRole('button', { name: 'Save' })).toHaveClass(
      /mini-button--primary/,
    );
    await expect(row.getByRole('button', { name: 'Cancel' })).toHaveClass(
      /mini-button--quiet/,
    );
    await name.fill('');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(row.getByTestId('clock-world-label')).toHaveCount(0);
    expect(await saved(page)).not.toContain('"name"');
    expect(await saved(page)).not.toContain('Pacific Time');
    await page.reload();
    await ready(page);
    await expect(
      page.getByTestId('clock-world-row').getByTestId('clock-world-label'),
    ).toHaveCount(0);
  });

  test('pre-fills the current location label and hides it when cleared', async ({
    page,
  }) => {
    await page.addInitScript(
      ([key]) => {
        if (sessionStorage.getItem('clock-home-name-test-seed')) return;
        localStorage.setItem(
          key!,
          JSON.stringify({
            version: 2,
            clocks: [{ id: 'tokyo', zone: 'Asia/Tokyo', name: 'Tokyo' }],
          }),
        );
        sessionStorage.setItem('clock-home-name-test-seed', '1');
      },
      [storageKey],
    );
    await page.goto('/en/mini-apps/clock/');
    await ready(page);
    await page.getByRole('button', { name: 'Edit', exact: true }).click();
    await page.getByRole('button', { name: 'Rename Current Location' }).click();
    const name = page.getByRole('textbox', { name: 'Name' });
    await expect(name).toHaveValue('Current Location');
    await name.fill('');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByTestId('clock-home-label')).toHaveCount(0);
    expect(await saved(page)).toContain('"homeName":""');
    await page.reload();
    await ready(page);
    await expect(page.getByTestId('clock-home-label')).toHaveCount(0);
  });

  test('keeps the Settings button last, below the world clocks and Add clock', async ({
    page,
  }) => {
    await page.addInitScript(
      ([key]) =>
        localStorage.setItem(
          key!,
          JSON.stringify({
            version: 2,
            clocks: [{ id: 'a', zone: 'Asia/Yangon' }],
          }),
        ),
      [storageKey],
    );
    await page.goto('/en/mini-apps/clock/');
    await ready(page);
    const top = async (name: string) =>
      (await page.getByRole('button', { name, exact: true }).boundingBox())!.y;
    expect(await top('Settings')).toBeGreaterThan(await top('Add clock'));
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await page.getByRole('button', { name: 'Add clock' }).waitFor();
    expect(await top('Settings')).toBeGreaterThan(await top('Add clock'));
  });

  test('stops at 10 clocks including the current location', async ({
    page,
  }) => {
    await page.clock.install({ time: winter });
    await page.goto('/en/mini-apps/clock/');
    await ready(page);
    for (let i = 0; i < 9; i++) {
      await page.getByRole('button', { name: 'Add clock' }).click();
      await page.getByLabel('Search time zones').fill('time');
      await page.getByLabel('Search time zones').press('Enter');
      await page.getByRole('button', { name: 'Add', exact: true }).click();
    }
    await expect(page.getByTestId('clock-world-row')).toHaveCount(9);
    await expect(page.getByTestId('clock-limit')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add clock' })).toHaveCount(
      0,
    );
  });

  test('shows day and night on each row by its own hours', async ({ page }) => {
    await page.addInitScript(
      ([key]) =>
        localStorage.setItem(
          key!,
          JSON.stringify({
            version: 2,
            clocks: [
              { id: 'a', zone: 'Asia/Yangon', name: 'Yangon' },
              { id: 'b', zone: 'Pacific/Honolulu', name: 'Honolulu' },
              { id: 'c', zone: 'Asia/Tokyo', name: 'Tokyo' },
            ],
          }),
        ),
      [storageKey],
    );
    await page.clock.install({ time: winter });
    await page.goto('/en/mini-apps/clock/');
    await ready(page);
    const phase = (name: string) =>
      page.getByRole('region', { name, exact: true });
    // 12:00 in Pacific time: 2:30 AM in Yangon, 10:00 AM in Honolulu, 5:00 AM the next day in Tokyo.
    await expect(phase('Yangon')).toHaveAttribute('data-phase', 'night');
    await expect(phase('Honolulu')).toHaveAttribute('data-phase', 'day');
    await expect(phase('Tokyo')).toHaveAttribute('data-phase', 'night');
    await expect(page.getByTestId('clock')).toHaveAttribute(
      'data-phase',
      'day',
    );
  });

  test('cuts a long name with an ellipsis and keeps it whole in the Rename field', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.addInitScript(
      ([key, long]) =>
        localStorage.setItem(
          key!,
          JSON.stringify({
            version: 2,
            clocks: [{ id: 'a', zone: 'Asia/Yangon', name: long }],
          }),
        ),
      [storageKey, 'W'.repeat(30)],
    );
    await page.goto('/en/mini-apps/clock/');
    await ready(page);
    const label = page.getByTestId('clock-world-label');
    await expect(label).toHaveText('W'.repeat(30));
    await page.getByRole('button', { name: 'Edit', exact: true }).click();
    // Cut on one line by CSS, so the visible width is less than the text's.
    const cut = await label.evaluate((el) => el.scrollWidth > el.clientWidth);
    expect(cut).toBe(true);
    await page
      .getByTestId('clock-world-row')
      .getByRole('button', { name: /^Rename/ })
      .click();
    await expect(
      page
        .getByTestId('clock-world-row')
        .getByRole('textbox', { name: 'Name' }),
    ).toHaveValue('W'.repeat(30));
  });

  test('stops a name at 30 characters while typing, and says when a search finds nothing', async ({
    page,
  }) => {
    await page.clock.install({ time: winter });
    await page.goto('/en/mini-apps/clock/');
    await ready(page);
    await page.getByRole('button', { name: 'Add clock' }).click();
    await page.getByLabel('Search time zones').fill('zzzzzz');
    await expect(
      page.getByText('No time zone matches your search.'),
    ).toBeVisible();
    await page.getByLabel('Search time zones').fill('japan');
    await page.getByLabel('Search time zones').press('Enter');
    await page.getByRole('textbox', { name: 'Name' }).fill('x'.repeat(45));
    await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue(
      'x'.repeat(30),
    );
  });

  test('sends no name, search text or zone to the tracker', async ({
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
    await page.clock.install({ time: winter });
    await page.goto('/en/mini-apps/clock/');
    await ready(page);
    await page.getByRole('button', { name: 'Add clock' }).click();
    await page.getByLabel('Search time zones').fill('secretsearch');
    await page.getByLabel('Search time zones').fill('myanmar');
    await page.getByLabel('Search time zones').press('Enter');
    await page.getByRole('textbox', { name: 'Name' }).fill('SecretName');
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await page.getByRole('button', { name: 'Edit', exact: true }).click();
    await page
      .getByRole('button', { name: /^Rename/ })
      .first()
      .click();
    await page.getByRole('textbox', { name: 'Name' }).fill('SecretRename');
    await page.getByRole('button', { name: 'Save' }).click();
    const events = await page.evaluate(
      () => (window as unknown as { __events: unknown[] }).__events,
    );
    const text = JSON.stringify(events);
    expect(text).toContain('clock_world_add');
    expect(text).toContain('clock_world_rename');
    for (const forbidden of [
      'Secret',
      'secret',
      'myanmar',
      'Myanmar',
      'Yangon',
      'Asia',
    ])
      expect(text).not.toContain(forbidden);
  });

  test('keeps a saved clock whose zone is gone, with a Remove action', async ({
    page,
  }) => {
    await page.addInitScript(
      ([key]) =>
        localStorage.setItem(
          key!,
          JSON.stringify({
            version: 2,
            clocks: [{ id: 'old', zone: 'Old/Place' }],
          }),
        ),
      [storageKey],
    );
    await page.goto('/en/mini-apps/clock/');
    const row = page.getByTestId('clock-world-row');
    await expect(row).toContainText('This time zone is no longer available.');
    await page.getByRole('button', { name: 'Edit', exact: true }).click();
    await row.getByRole('button', { name: /^Remove/ }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Remove' })
      .click();
    await expect(row).toHaveCount(0);
  });
});
