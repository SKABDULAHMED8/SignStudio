import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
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

test('non-PDF selection shows a clear message and leaves the upload screen usable', async ({ page }) => {
  await page.goto('/SignStudio/pdf-editor.html');
  await page.getByLabel(/choose a pdf document/i).setInputFiles({
    name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('This is not a PDF.')
  });

  await expect(page.locator('#toast')).toHaveText('Choose a PDF document.');
  await expect(page.locator('#upload-screen')).toBeVisible();
  await expect(page.locator('#workspace')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Choose PDF' })).toBeVisible();
  await expect(page.locator('#pdf-file')).toHaveValue('');
});

test('corrupt PDF selection shows a readable message and leaves the upload screen usable', async ({ page }) => {
  await page.goto('/SignStudio/pdf-editor.html');
  await page.getByLabel(/choose a pdf document/i).setInputFiles({
    name: 'corrupt.pdf', mimeType: 'application/pdf', buffer: Buffer.from('not a valid PDF document')
  });

  await expect(page.locator('#toast')).toHaveText(
    'This PDF could not be opened. It may be damaged or use an unsupported feature.'
  );
  await expect(page.locator('#upload-screen')).toBeVisible();
  await expect(page.locator('#workspace')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Choose PDF' })).toBeVisible();
  await expect(page.locator('#pdf-file')).toHaveValue('');
});

test('unexpected export failures show a safe message and keep the editor usable', async ({ page }) => {
  await page.goto('/SignStudio/pdf-editor.html');
  await page.getByLabel(/choose a pdf document/i).setInputFiles({
    name: 'export-failure.pdf', mimeType: 'application/pdf', buffer: await fixture()
  });
  await expect(page.locator('#workspace')).toBeVisible();

  await page.evaluate(() => {
    URL.createObjectURL = () => {
      throw new Error('simulated browser export failure');
    };
  });
  await page.getByRole('button', { name: 'Export PDF' }).click();

  await expect(page.locator('#toast')).toHaveText(
    'The edited PDF could not be exported. Your original document is unchanged. Please try again.'
  );
  await expect(page.locator('#toast')).not.toContainText('simulated browser export failure');
  await expect(page.getByRole('button', { name: 'Export PDF' })).toBeEnabled();
  await expect(page.locator('#workspace')).toBeVisible();
});


test('Added to this PDF is collapsed by default and keeps its own scrollable object list', async ({ page }) => {
  await page.goto('/SignStudio/pdf-editor.html');
  await page.getByLabel(/choose a pdf document/i).setInputFiles({ name: 'objects.pdf', mimeType: 'application/pdf', buffer: await fixture() });
  const toggle = page.locator('#toggle-added-objects');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#added-object-list')).toBeHidden();
  for (let i = 0; i < 9; i++) {
    await page.locator('[data-tool="tick"]').click();
    await page.locator('#object-canvas').click({ position: { x: 90 + i * 24, y: 130 + i * 18 } });
  }
  await expect(page.locator('#added-object-count')).toHaveText('9');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('.added-object-row')).toHaveCount(9);
  const dimensions = await page.locator('#added-object-list').evaluate(element => ({ client: element.clientHeight, scroll: element.scrollHeight }));
  expect(dimensions.client).toBeLessThanOrEqual(210);
  expect(dimensions.scroll).toBeGreaterThan(dimensions.client);
  await page.locator('.added-object-row').first().click();
  await expect(page.locator('#selection-type')).toHaveText('Tick');
  await toggle.click();
  await expect(page.locator('#added-object-list')).toBeHidden();
});

test('PDF editor exposes only fonts that the export engine supports', async ({ page }) => {
  await page.goto('/SignStudio/pdf-editor.html');
  await page.getByLabel(/choose a pdf document/i).setInputFiles({ name: 'fonts.pdf', mimeType: 'application/pdf', buffer: await fixture() });
  await page.locator('[data-tool="text"]').click();
  await page.locator('#object-canvas').click({ position: { x: 130, y: 160 } });
  const family = page.locator('#prop-font-family');
  await expect(family.locator('option')).toHaveCount(3);
  await expect(family.locator('option').allTextContents()).resolves.toEqual(['Helvetica', 'Times Roman', 'Courier']);
  await family.selectOption('Times Roman');
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export PDF' }).click();
  expect((await downloadPromise).suggestedFilename()).toBe('signstudio-edited.pdf');
});

test('Photo tools returns the edited transparent PNG to the open PDF workspace', async ({ page }) => {
  await page.goto('/SignStudio/pdf-editor.html');
  await page.getByLabel(/choose a pdf document/i).setInputFiles({ name: 'photo.pdf', mimeType: 'application/pdf', buffer: await fixture() });
  const popupPromise = page.waitForEvent('popup');
  await page.locator('#add-photo').click();
  const photoPage = await popupPromise;
  await expect(photoPage).toHaveURL(/photo-tools\.html\?target=pdf/);
  await photoPage.locator('#photo-file').setInputFiles({
    name: 'signstudio-icon.png', mimeType: 'image/png', buffer: await readFile(new URL('../../public/icon-192.png', import.meta.url))
  });
  await expect(photoPage.locator('#download-photo')).toBeEnabled();
  await expect(photoPage.locator('#add-to-pdf')).toBeVisible();
  await photoPage.locator('#add-to-pdf').click();
  await expect(page.locator('.added-object-row')).toHaveCount(1);
  await expect(page.locator('.added-object-details strong')).toHaveText('Photo');
});

test('closing a loaded PDF offers export, discard and cancel actions', async ({ page }) => {
  await page.goto('/SignStudio/pdf-editor.html');
  await page.getByLabel(/choose a pdf document/i).setInputFiles({ name: 'unsaved.pdf', mimeType: 'application/pdf', buffer: await fixture() });
  await page.locator('#close-document').click();
  await expect(page.locator('#unsaved-dialog')).toBeVisible();
  await page.locator('#unsaved-cancel').click();
  await expect(page.locator('#unsaved-dialog')).toBeHidden();
  await expect(page.locator('#workspace')).toBeVisible();
  await page.locator('#close-document').click();
  await page.locator('#unsaved-discard').click();
  await expect(page.locator('#workspace')).toBeHidden();
  await expect(page.locator('#upload-screen')).toBeVisible();
});

test('export from the unsaved-work dialog downloads the current PDF before closing', async ({ page }) => {
  await page.goto('/SignStudio/pdf-editor.html');
  await page.getByLabel(/choose a pdf document/i).setInputFiles({ name: 'export-before-close.pdf', mimeType: 'application/pdf', buffer: await fixture() });
  await page.locator('#close-document').click();
  const downloadPromise = page.waitForEvent('download');
  await page.locator('#unsaved-export').click();
  expect((await downloadPromise).suggestedFilename()).toBe('signstudio-edited.pdf');
  await expect(page.locator('#unsaved-dialog')).toBeHidden();
  await expect(page.locator('#upload-screen')).toBeVisible();
});


test('Reload PDF editor presents export, reload and cancel choices', async ({ page }) => {
  await page.goto('/SignStudio/pdf-editor.html');
  await page.getByLabel(/choose a pdf document/i).setInputFiles({ name: 'reload-guard.pdf', mimeType: 'application/pdf', buffer: await fixture() });
  await expect(page.locator('#reload-editor')).toBeEnabled();
  await page.locator('#reload-editor').click();
  await expect(page.locator('#unsaved-dialog')).toBeVisible();
  await expect(page.locator('#unsaved-discard')).toHaveText('No thanks, reload');
  await page.locator('#unsaved-cancel').click();
  await expect(page.locator('#unsaved-dialog')).toBeHidden();
  await expect(page.locator('#workspace')).toBeVisible();
});

test('PDF inspector colour presets update the selected object and remain in sync with custom ink', async ({ page }) => {
  await page.goto('/SignStudio/pdf-editor.html');
  await page.getByLabel(/choose a pdf document/i).setInputFiles({
    name: 'colour-palette.pdf', mimeType: 'application/pdf', buffer: await fixture()
  });
  await expect(page.locator('#workspace')).toBeVisible();
  await page.locator('[data-tool="text"]').click();
  await page.locator('#object-canvas').click({ position: { x: 120, y: 140 } });
  await expect(page.locator('#object-properties')).toBeVisible();
  await page.locator('[data-pdf-color="#247a57"]').click();
  await expect(page.locator('#prop-color')).toHaveValue('#247a57');
  await expect(page.locator('[data-pdf-color="#247a57"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#prop-color').evaluate(input => { input.value = '#c0392b'; input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new Event('change', { bubbles: true })); });
  await expect(page.locator('[data-pdf-color="#c0392b"]')).toHaveAttribute('aria-pressed', 'true');
});

