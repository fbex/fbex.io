import { test as base, expect, type Page } from '@playwright/test';

/**
 * `page` with Google Fonts stubbed out, so no test depends on the network, and
 * any uncaught exception on the page fails the test.
 */
export const test = base.extend({
  page: async ({ page }, use) => {
    const errors: Error[] = [];
    page.on('pageerror', (error) => errors.push(error));
    await page.route('https://fonts.googleapis.com/**', (route) =>
      route.fulfill({ contentType: 'text/css', body: '' })
    );

    await use(page);

    expect(errors, 'uncaught exceptions on the page').toEqual([]);
  },
});

/** Everything the intro animates in must end up fully opaque. */
export async function expectRevealed(page: Page) {
  const elements = page.locator('.reveal');
  await expect(elements).not.toHaveCount(0);
  for (const element of await elements.all()) {
    await expect(element).toHaveCSS('opacity', '1');
  }
}

export { expect };
