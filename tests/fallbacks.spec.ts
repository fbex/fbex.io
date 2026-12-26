import type { Page } from '@playwright/test';
import sharp from 'sharp';
import { expect, expectRevealed, test } from './fixtures';

/** Brightest colour channel (0-255) the backdrop canvas currently shows. */
async function backdropPeak(page: Page) {
  const image = await page.locator('#backdrop').screenshot({
    // Leave only the canvas: text and texture overlays would count as light.
    style: '.z-10, .grid-veil, .grain { visibility: hidden !important; }',
  });
  const { channels } = await sharp(image).removeAlpha().stats();
  return Math.max(...channels.map((channel) => channel.max));
}

test('backdrop renders the shader', async ({ page }) => {
  await page.goto('/');
  await expect.poll(() => backdropPeak(page)).toBeGreaterThan(60);
});

test.describe('reduced motion', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
  });

  test('content shows without the intro', async ({ page }) => {
    await expectRevealed(page);
    await expect(page.locator('[data-letter][style], [data-rise][style]')).toHaveCount(0);
  });

  test('static backdrop survives a resize', async ({ page }) => {
    await expect.poll(() => backdropPeak(page)).toBeGreaterThan(60);
    await page.setViewportSize({ width: 360, height: 640 });
    await expect.poll(() => backdropPeak(page)).toBeGreaterThan(60);
  });
});

test('without WebGL the canvas is removed and the page still works', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto('/');

  await expect(page.locator('#backdrop')).toHaveCount(0);
  await expectRevealed(page);
});

test('content appears even if the scripts fail to load', async ({ page }) => {
  await page.route('**/_astro/*.js', (route) => route.abort());
  await page.goto('/');
  await expectRevealed(page);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('content is visible', async ({ page }) => {
    await page.goto('/');
    await expectRevealed(page);
  });
});
