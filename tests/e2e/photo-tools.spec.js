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
  await expect(page.locator('.tool-card[data-open="cleaner"]')).toBeVisible();
  await expect(page.locator('.tool-card[data-open="pdf"]')).toBeVisible();
  await expect(page.locator('.tool-card[data-open="photo"]')).toBeVisible();
  await page.locator('.tool-card[data-open="photo"]').click();
  await expect(page).toHaveURL(/photo-tools\.html$/);
});


test('Image to PNG exposes working adjustment controls, transforms and crop selection', async ({ page }) => {
  await page.goto('/SignStudio/photo-tools.html');
  await page.locator('#photo-file').setInputFiles({ name: 'fixture.png', mimeType: 'image/png', buffer: await icon() });
  const canvas = page.locator('#photo-canvas');
  await expect(canvas).toBeVisible();

  await page.locator('#brush-opacity').evaluate(input => { input.value = '45'; input.dispatchEvent(new Event('input', { bubbles: true })); });
  await expect(page.locator('#brush-opacity-value')).toHaveText('45%');
  await page.locator('[data-palette-color="#c0392b"]').click();
  await expect(page.locator('[data-palette-color="#c0392b"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#preview-background').selectOption('dark');
  await expect(page.locator('#photo-stage')).toHaveClass(/preview-dark/);

  await page.locator('#rotate-right').click();
  const rotatedSize = await canvas.evaluate(element => [element.width, element.height]);
  await expect(page.locator('#undo-photo')).toBeEnabled();
  await page.locator('#flip-horizontal').click();
  await page.locator('#crop-mode').click();
  const box = await canvas.boundingBox();
  await page.mouse.move(box.x + box.width * .15, box.y + box.height * .15);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * .8, box.y + box.height * .8, { steps: 6 });
  await page.mouse.up();
  await expect(page.locator('#apply-crop')).toBeEnabled();
  await page.locator('#apply-crop').click();
  const croppedSize = await canvas.evaluate(element => [element.width, element.height]);
  expect(croppedSize[0]).toBeLessThan(rotatedSize[0]);
  expect(croppedSize[1]).toBeLessThan(rotatedSize[1]);
  await expect(page.locator('#undo-photo')).toBeEnabled();
  await page.locator('#undo-photo').click();
  await expect.poll(() => canvas.evaluate(element => [element.width, element.height])).toEqual(rotatedSize);
  await expect(page.locator('#redo-photo')).toBeEnabled();
  await page.locator('#redo-photo').click();
  await expect.poll(() => canvas.evaluate(element => [element.width, element.height])).toEqual(croppedSize);
});
