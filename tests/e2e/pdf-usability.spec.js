import { test, expect } from '@playwright/test';
import { PDFDocument, PDFName } from 'pdf-lib';
import { readFileSync } from 'node:fs';
import { createInkPng } from './fixtures.js';

async function pdfBuffer() {
  const pdf = await PDFDocument.create();
  pdf.addPage([612, 792]).drawText('Usability fixture', { x: 40, y: 740, size: 14 });
  return Buffer.from(await pdf.save());
}
async function openEditor(page) {
  await page.goto('/SignStudio/pdf-editor.html');
  await page.getByLabel(/choose a pdf document/i).setInputFiles({ name: 'u.pdf', mimeType: 'application/pdf', buffer: await pdfBuffer() });
  await expect(page.locator('#workspace')).toBeVisible();
}
const click = (page, x = 160, y = 160) => page.locator('#object-canvas').click({ position: { x, y } });

test('Add photo picks a file straight from the toolbar', async ({ page }) => {
  await openEditor(page);
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Add photo' }).click();
  await (await chooser).setFiles({ name: 'p.png', mimeType: 'image/png', buffer: createInkPng() });
  await expect(page.locator('#workspace-hint')).toContainText(/added/i);
});

test('Cut-out photo opens Image to PNG inside the PDF session', async ({ page }) => {
  await openEditor(page);
  await page.getByRole('button', { name: /more tools/i }).click();
  await page.getByRole('menuitem', { name: /cut-out photo/i }).click();
  await expect(page.locator('#photo-tools-dialog')).toBeVisible();
  await expect(page.locator('#workspace')).toBeVisible();
});

test('More tools is a keyboard-operable dropdown that holds Tick, Cross and Bullet', async ({ page }) => {
  await openEditor(page);
  const toggle = page.getByRole('button', { name: /more tools/i });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  for (const name of [/tick/i, /cross/i, /bullet/i]) await expect(page.getByRole('menuitem', { name })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
});

test('Bullet tool places a bullet line and Repeat keeps it active for more points', async ({ page }) => {
  await openEditor(page);
  await page.getByRole('button', { name: /more tools/i }).click();
  await page.getByRole('menuitem', { name: /bullet/i }).click();
  await page.getByLabel(/place repeatedly/i).check();
  await click(page, 150, 150); await click(page, 150, 200); await click(page, 150, 250);
  await page.getByRole('button', { name: /added to this pdf/i }).click();
  await expect(page.locator('.added-object-row')).toHaveCount(3);
  await expect(page.locator('#prop-text')).toHaveValue(/^•/);
});

test('Without Repeat a tool returns to Select after one placement', async ({ page }) => {
  await openEditor(page);
  await page.getByRole('button', { name: 'Text', exact: true }).click();
  await click(page);
  await expect(page.locator('[data-tool="select"]')).toHaveAttribute('aria-pressed', 'true');
});

test('Font menu is grouped by category and a handwritten font applies to the text', async ({ page }) => {
  await openEditor(page);
  await page.getByRole('button', { name: 'Text', exact: true }).click();
  await click(page);
  const groups = await page.locator('#prop-font-family optgroup').evaluateAll(g => g.map(x => x.label));
  expect(groups).toEqual(['Standard PDF', 'Handwritten', 'Display', 'Serif', 'Sans-serif', 'Monospace']);
  await page.locator('#prop-font-family').selectOption('Patrick Hand');
  await expect(page.locator('#prop-font-family')).toHaveValue('Patrick Hand');
  await expect.poll(() => page.evaluate(() => document.fonts.check('16px "Patrick Hand"'))).toBe(true);
});

test('Exporting text in a handwritten font succeeds', async ({ page }) => {
  await openEditor(page);
  await page.getByRole('button', { name: 'Text', exact: true }).click();
  await click(page);
  await page.locator('#prop-font-family').selectOption('Satisfy');
  const download = page.waitForEvent('download');
  await page.locator('#export-pdf').click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/\.pdf$/i);
});

test('Signature pad offers blue, black, green and red pens', async ({ page }) => {
  await openEditor(page);
  await page.getByRole('button', { name: 'Signature', exact: true }).click();
  for (const name of ['Blue ink', 'Black ink', 'Green ink', 'Red ink']) {
    await expect(page.getByRole('button', { name })).toBeVisible();
  }
  await page.getByRole('button', { name: 'Green ink' }).click();
  await expect(page.getByRole('button', { name: 'Green ink' })).toHaveAttribute('aria-pressed', 'true');
});

test('Signature Maker opens in a dialog and never leaves or duplicates the PDF tab', async ({ page, context }) => {
  await openEditor(page);
  const before = page.url();
  let popup = false; context.on('page', () => { popup = true; });
  await page.getByRole('button', { name: /signature maker/i }).click();
  await expect(page.locator('#signature-maker-dialog')).toBeVisible();
  expect(page.url()).toBe(before);
  expect(popup).toBe(false);
  await expect(page.locator('#workspace')).toBeVisible();
});

test('Every tool offers reload and convert-another-file controls', async ({ page }) => {
  await openEditor(page);
  await expect(page.getByRole('button', { name: /reload/i }).first()).toBeEnabled();
  await expect(page.getByRole('button', { name: /convert another file/i })).toBeEnabled();
  await page.goto('/SignStudio/#cleaner');
  await expect(page.getByRole('button', { name: /reload tool/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /convert another file/i })).toBeVisible();
  await page.goto('/SignStudio/photo-tools.html');
  await expect(page.getByRole('button', { name: /reload tool/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /convert another file/i })).toBeVisible();
});

test('Toolbar icons are inline SVG, not text glyphs', async ({ page }) => {
  await openEditor(page);
  const toolbar = page.locator('.tool-row');
  expect(await toolbar.locator('.tool-button svg').count()).toBeGreaterThanOrEqual(7);
  const text = (await toolbar.locator('.tool-button span').allTextContents()).join('');
  expect(text).not.toMatch(/[↶↷↖✓×▧✎]/);
});

test('toolbar and dropdown do not overflow a 390 px screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openEditor(page);
  await page.getByRole('button', { name: /more tools/i }).click();
  const box = await page.locator('#more-tools-menu').boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
});

test('Bold and italic toggles style standard-font text and survive export', async ({ page }) => {
  await openEditor(page);
  await page.getByRole('button', { name: 'Text', exact: true }).click();
  await click(page);
  const bold = page.getByRole('button', { name: 'Bold' }), italic = page.getByRole('button', { name: 'Italic' });
  await expect(bold).toHaveAttribute('aria-pressed', 'false');
  await bold.click(); await italic.click();
  await expect(bold).toHaveAttribute('aria-pressed', 'true');
  await expect(italic).toHaveAttribute('aria-pressed', 'true');
  const download = page.waitForEvent('download');
  await page.locator('#export-pdf').click();
  const path = await (await download).path();
  const exported = await PDFDocument.load(readFileSync(path));
  const fonts = exported.context.enumerateIndirectObjects().map(([, object]) => object.get?.(PDFName.of('BaseFont'))?.toString()).filter(Boolean);
  expect(fonts).toContain('/Helvetica-BoldOblique');
});

test('Font picker shows a live sample in the chosen font', async ({ page }) => {
  await openEditor(page);
  await page.getByRole('button', { name: 'Text', exact: true }).click();
  await click(page);
  await page.locator('#prop-font-family').selectOption('Satisfy');
  const sample = page.locator('#font-sample');
  await expect(sample).toBeVisible();
  await expect.poll(() => sample.evaluate(el => getComputedStyle(el).fontFamily)).toContain('Satisfy');
});
