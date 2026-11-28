import { test, expect } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';

async function fixture() {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([612, 792]);
  page.drawText('SignStudio editor fixture', { x: 40, y: 740, size: 14 });
  return Buffer.from(await pdf.save());
}

test('new editor opens a PDF and exposes responsive zoom and editing controls', async ({ page }) => {
  await page.goto('/SignStudio/pdf-editor.html');
  await expect(page.getByRole('heading', { name: /make every placement precise/i })).toBeVisible();
  await page.getByLabel(/choose a pdf document/i).setInputFiles({
    name: 'editor-fixture.pdf', mimeType: 'application/pdf', buffer: await fixture()
  });
  await expect(page.locator('#workspace')).toBeVisible();
  await expect(page.locator('#page-indicator')).toContainText('Page 1 of 1');
  const zoomValue = page.locator('#zoom-value');
  const initialZoom = Number((await zoomValue.textContent()).replace('%', ''));
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect(zoomValue).toHaveText(`${initialZoom + 10}%`);
  await page.getByRole('button', { name: 'Fit page' }).click();
  await page.getByRole('button', { name: /text/i }).click();
  await page.locator('#object-canvas').click({ position: { x: 120, y: 150 } });
  await expect(page.locator('#object-properties')).toBeVisible();
  await page.locator('#prop-font-size').fill('18');
  await page.locator('#prop-font-size').dispatchEvent('change');
  await page.locator('#prop-anchor').selectOption('center');
  await page.locator('#prop-rotation').fill('18');
  await page.locator('#prop-rotation').dispatchEvent('change');
  await page.locator('#prop-position-lock').check();
  await expect(page.locator('#prop-anchor')).toHaveValue('center');
  await page.getByRole('button', { name: 'Undo' }).click();
  await page.getByRole('button', { name: 'Redo' }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export PDF' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('signstudio-edited.pdf');
});

test('mobile editor keeps the document workspace and properties accessible', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/SignStudio/pdf-editor.html');
  await page.getByLabel(/choose a pdf document/i).setInputFiles({
    name: 'mobile-fixture.pdf', mimeType: 'application/pdf', buffer: await fixture()
  });
  await expect(page.locator('#workspace')).toBeVisible();
  await expect(page.locator('.tool-row')).toBeVisible();
  await page.getByRole('button', { name: 'Properties' }).click();
  await expect(page.locator('#inspector')).toHaveClass(/open/);
  await expect(page.getByRole('button', { name: 'Zoom in' })).toBeVisible();
});
