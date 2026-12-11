import { expect, type Page } from '@playwright/test';
// The origin the built pages put in canonical and hreflang links. A deployed site is
// built with SITE_URL set to its own address, so with BASE_URL (the post-deploy check)
// the expected origin is that address; otherwise it is the build's SITE_URL or the
// astro.config.mjs default.
export const siteOrigin = (
  process.env.BASE_URL
    ? new URL(process.env.BASE_URL).origin
    : (process.env.SITE_URL ?? 'http://localhost:4321')
).replace(/\/$/, '');

// Switches the interface language. Below 48 rem the language links are the last item of the Menu,
// so open the menu first when its button is showing.
export async function chooseLanguage(page: Page, code: 'en' | 'my') {
  const menu = page.locator('[data-menu]');
  if (await menu.count()) {
    await expect(page.locator('html')).toHaveAttribute('data-menu-ready', '');
    if (await menu.isVisible()) {
      if ((await menu.getAttribute('aria-expanded')) !== 'true')
        await menu.click();
      await expect(menu).toHaveAttribute('aria-expanded', 'true');
    }
  }
  await page.locator(`a[data-locale="${code}"]:visible`).click();
}
