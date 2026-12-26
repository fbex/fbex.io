import AxeBuilder from '@axe-core/playwright';
import sharp from 'sharp';
import { site } from '../src/data/site';
import { expect, expectRevealed, test } from './fixtures';

test('intro animation runs to completion', async ({ page }) => {
  await page.goto('/');

  // The 3 s safety net in Base.astro also makes content visible, but only GSAP
  // writes inline styles. Checking those proves the animation itself ran.
  const animated = page.locator('[data-letter], [data-rise]');
  await expect(animated).not.toHaveCount(0);
  for (const element of await animated.all()) {
    await expect(element).toHaveAttribute('style', /opacity: 1(;|$)/);
  }
  await expectRevealed(page);
});

test('role line cycles to the next phrase', async ({ page }) => {
  await page.goto('/');

  const role = page.locator('#role');
  await expect(role).toHaveText(site.roles[0]);
  await expect(role).toHaveText(site.roles[1]);
});

test('social links point at the configured profiles', async ({ page }) => {
  await page.goto('/');

  const links = page.getByRole('navigation', { name: 'Social links' }).getByRole('link');
  await expect(links).toHaveCount(site.socials.length);
  for (const [i, { name, handle, url }] of site.socials.entries()) {
    const link = links.nth(i);
    await expect(link).toHaveAccessibleName(`${name} — ${handle}`);
    await expect(link).toHaveAttribute('href', url);
    // rel="me" is what Mastodon checks to verify the profile link.
    await expect(link).toHaveAttribute('rel', /\bme\b/);
    // A name missing from Icon.astro's map renders an empty <svg>.
    await expect(link.locator('svg path')).toHaveCount(1);
  }
});

test('link preview metadata is absolute and matches the image', async ({ page, request }) => {
  await page.goto('/');

  const meta = (property: string) => page.locator(`meta[property="${property}"]`);
  await expect(page).toHaveTitle(site.title);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${site.url}/`);
  await expect(meta('og:url')).toHaveAttribute('content', `${site.url}/`);
  await expect(meta('og:image')).toHaveAttribute('content', `${site.url}/og.png`);

  const response = await request.get('/og.png');
  expect(response.ok()).toBe(true);
  const { width, height } = await sharp(await response.body()).metadata();
  await expect(meta('og:image:width')).toHaveAttribute('content', String(width));
  await expect(meta('og:image:height')).toHaveAttribute('content', String(height));
});

test('has no accessibility violations', async ({ page }) => {
  // Reduced motion puts the page in its final state right away; axe would
  // otherwise measure contrast on half-faded text.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expectRevealed(page);

  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
});

for (const [width, height] of [
  [320, 568],
  [390, 844],
  [844, 390],
  [1440, 900],
] as const) {
  test(`content fits a ${width}x${height} viewport`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');

    // Measured per element: body has overflow-x: hidden, so content that is
    // too wide gets clipped and never shows up in scrollWidth.
    for (const element of await page.locator('h1, #role, nav a, header, footer').all()) {
      const box = (await element.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
    }
  });
}
