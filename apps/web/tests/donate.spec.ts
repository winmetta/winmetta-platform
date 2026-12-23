import { chooseLanguage } from './site';
import { expect, test } from '@playwright/test';

// The Dāna page (docs/donations.md). Built always; linked and indexable only with PUBLIC_DONATE.
const donate = process.env.PUBLIC_DONATE === 'true';
const locales = [
  { code: 'en', title: 'Dāna: support Win Metta' },
  { code: 'my', title: 'ဒါန - Win Metta ကို ထောက်ပံ့ပါ' },
] as const;

for (const l of locales) {
  test(`${l.code} monthly Zelle® instructions and receipt registration`, async ({
    page,
  }) => {
    await page.goto(`/${l.code}/donate/`);
    const zelle = page.locator('section[aria-labelledby="zelle"]');
    const instructions = zelle.locator('details');
    const summary = instructions.locator('summary');
    await expect(zelle.locator('ol > li')).toHaveCount(5);
    await expect(instructions.getByText('Chase', { exact: true })).toBeHidden();
    await summary.focus();
    await summary.press('Enter');
    await expect(
      instructions.getByText('Chase', { exact: true }),
    ).toBeVisible();
    await expect(
      instructions.getByRole('listitem').filter({ hasText: 'Chase' }),
    ).toContainText('Duration');
    await expect(
      instructions.getByText('Bank of America', { exact: true }),
    ).toBeVisible();
    await expect(
      instructions.getByText('Wells Fargo', { exact: true }),
    ).toBeVisible();
    await expect(
      instructions.getByRole('listitem').filter({ hasText: 'Bank of America' }),
    ).toContainText('11:59 p.m. ET');
    await expect(
      instructions.getByRole('listitem').filter({ hasText: 'Wells Fargo' }),
    ).toContainText('11:30 p.m. PT');
    await expect(
      instructions.getByRole('listitem').filter({ hasText: 'U.S. Bank' }),
    ).toContainText('Repeat this payment');
    for (const region of [zelle, instructions, page.locator('html')]) {
      expect(
        await region.evaluate((element) => element.scrollWidth),
      ).toBeLessThanOrEqual(
        await region.evaluate((element) => element.clientWidth),
      );
    }

    const tax = page.locator('section[aria-labelledby="tax"]');
    await expect(
      tax.locator('a[href="mailto:donate@winmetta.org"]'),
    ).toBeVisible();
    await expect(tax.getByRole('listitem')).toHaveCount(5);
    const registration = tax.locator('a[href^="mailto:donate@winmetta.org?"]');
    await expect(registration).toBeVisible();
    // Capture the activated mailto without handing it off to the test machine's mail app.
    await registration.evaluate((link) => {
      link.addEventListener('click', (event) => {
        event.preventDefault();
        link.setAttribute(
          'data-activated-mailto',
          (link as HTMLAnchorElement).href,
        );
      });
    });
    await registration.click();
    const mailto = new URL(
      (await registration.getAttribute('data-activated-mailto'))!,
    );
    expect(mailto.protocol).toBe('mailto:');
    expect(mailto.pathname).toBe('donate@winmetta.org');
    expect(mailto.searchParams.get('subject')).toBe(
      'Monthly Zelle Receipt Registration',
    );
    expect(mailto.searchParams.get('body')).toBe(
      'Name on Bank Account:\r\nEmail for Tax Receipt:\r\nMonthly Amount:\r\nPurpose (General / Monastic / Other. Include the name of the Sayadaw, monastery or program if applicable):\r\nStart Date:',
    );
  });

  test(`${l.code} Dāna page shows why and how to give`, async ({ page }) => {
    await page.goto(`/${l.code}/donate/`);
    await expect(page.locator('h1')).toHaveText(l.title);
    await expect(page.locator('html')).toHaveAttribute('lang', l.code);
    const main = page.locator('main');
    await expect(main).toContainText('winmetta.org@gmail.com');
    await expect(main).toContainText('42-2837605');
    await expect(main).toContainText('256 Campana Ave');
    // Zelle and checks are explained, and donors outside the USA are told how to ask.
    await expect(
      page.locator('section[aria-labelledby="abroad"] a[href^="mailto:"]'),
    ).toBeVisible();
    // Four "why give" cards, then the other organizations, each linking its teachers.
    await expect(
      page.locator('section[aria-labelledby="supports"] li.card'),
    ).toHaveCount(4);
    const other = page.locator('section[aria-labelledby="other"]');
    await expect(other.locator('li.card')).toHaveCount(3);
    await expect(
      other.locator(`a[href="/${l.code}/classes/sayadaws/garudhamma/"]`),
    ).toBeVisible();
    // Every payee's details are on the page itself, not behind a winmetta.org link.
    await expect(other).toContainText('garudhamma@gmail.com');
    await expect(other).toContainText('(480) 252-2799');
    await expect(
      other.locator('a[href*="winmetta.org/dhamma-donation"]'),
    ).toHaveCount(0);
    // The only phone number is the approved Zelle number (AGENTS.md §2 donation exception).
    expect(
      (await main.innerText()).match(/\(?\d{3}\)?[-. ]\d{3}[-. ]\d{4}/g),
    ).toEqual(['(480) 252-2799']);
  });
}

test('the header, footer, home and About link the Dāna page only when it is on', async ({
  page,
}) => {
  await page.goto('/en/about/');
  await expect(page.locator('#site-nav a[href="/en/donate/"]')).toHaveCount(
    donate ? 1 : 0,
  );
  await expect(page.locator('footer a[href="/en/donate/"]')).toHaveCount(
    donate ? 1 : 0,
  );
  await expect(page.locator('main a[href="/en/donate/"]')).toHaveCount(
    donate ? 1 : 0,
  );
  await page.goto('/en/donate/');
  if (!donate) {
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex',
    );
  } else {
    await expect(page.locator('footer a[aria-current="page"]')).toHaveText(
      'Donate',
    );
  }
});

test('Copy puts the Zelle address on the clipboard', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/en/donate/');
  const copy = page
    .locator('section[aria-labelledby="zelle"]')
    .getByRole('button', { name: 'Copy winmetta.org@gmail.com' });
  await copy.click();
  await expect(
    page.locator('section[aria-labelledby="zelle"] .text-action'),
  ).toHaveText('Copied');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    'winmetta.org@gmail.com',
  );
});

test('language switch keeps the Dāna page', async ({ page }) => {
  await page.goto('/en/donate/');
  await chooseLanguage(page, 'my');
  await expect(page).toHaveURL(/\/my\/donate\/$/);
});

test('the Dāna page fits a 320px screen in Burmese', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto('/my/donate/');
  await expect(page.locator('h1')).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test('Copy gives Zelle the digits of a phone number', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/en/donate/');
  await page.getByRole('button', { name: 'Copy (480) 252-2799' }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    '4802522799',
  );
});
