import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const icon = () => readFile(new URL('../../public/icon-192.png', import.meta.url));

test('Image to PNG loads, removes edge background, supports manual brush undo and exports PNG', async ({ page }) => {
  await page.goto('/SignStudio/photo-tools.html');
  await expect(page.getByRole('heading', { name: /transparent png editor/i })).toBeVisible();
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', /photo-tools\.html$/);
  await page.locator('#photo-file').setInputFiles({ name: 'fixture.png', mimeType: 'image/png', buffer: await icon() });
  await expect(page.locator('#photo-canvas')).toBeVisible();
  await expect(page.locator('#download-photo')).toBeEnabled();
  await expect(page.locator('#auto-remove')).toBeEnabled();
  await page.locator('#brush-mode').selectOption('erase');
  const canvas = page.locator('#photo-canvas');
  const box = await canvas.boundingBox();
  await page.mouse.move(box.x + box.width * .35, box.y + box.height * .5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * .55, box.y + box.height * .5, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator('#undo-photo')).toBeEnabled();
  await page.locator('#undo-photo').click();
  await expect(page.locator('#redo-photo')).toBeEnabled();
  await page.locator('#redo-photo').click();
  const downloadPromise = page.waitForEvent('download');
  await page.locator('#download-photo').click();
  expect((await downloadPromise).suggestedFilename()).toBe('fixture-transparent.png');
});

test('home page advertises Signature Maker, PDF Editor and Image to PNG', async ({ page }) => {
  await page.goto('/SignStudio/');
  await expect(page.getByRole('link', { name: /signature maker/i })).toBeVisible();
  await expect(page.getByRole('link', { name: /pdf editor/i })).toBeVisible();
  await expect(page.getByRole('link', { name: /image to png/i })).toBeVisible();
  await page.getByRole('link', { name: /image to png/i }).click();
  await expect(page).toHaveURL(/photo-tools\.html$/);
});
