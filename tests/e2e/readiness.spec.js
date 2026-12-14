// Deployment-readiness acceptance tests. Written before the fixes.
// The PDF tool is the PDF editor (pdf-editor.html); the old in-page PDF filler is retired.
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';
import { PDFDocument, PDFName, PDFRawStream } from 'pdf-lib';
import { openCleanerWithImage, openEditor, createPdf, canvasInkBox } from './fixtures.js';

const require = createRequire(import.meta.url);
const AXE_PATH = require.resolve('axe-core/axe.min.js');
const mainNav = page => page.getByRole('navigation', { name: /main/i });
const navItem = (page, name) => mainNav(page).locator(':is(a, button)', { hasText: name });
const homeHeading = page => page.getByRole('heading', { name: /work with your files/i });
const cleanerHeading = page => page.getByRole('heading', { name: /signature maker/i });
const editorHeading = page => page.getByRole('heading', { name: /make every placement precise/i });
const objectInk = page => canvasInkBox(page, '#object-canvas');

async function placeWithTool(page, tool, position = { x: 120, y: 150 }) {
  if (['tick', 'cross', 'bullet'].includes(tool)) await page.locator('#more-tools').click();
  await page.locator(`[data-tool="${tool}"]`).click();
  await page.locator('#object-canvas').click({ position });
  await expect.poll(() => objectInk(page)).not.toBeNull();
}

async function exportBytes(page) {
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export PDF' }).click();
  const download = await downloadPromise;
  return readFile(await download.path());
}

test.describe('mobile layout at 390 px', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('all four menu items are visible and not clipped', async ({ page }) => {
    await page.goto('./');
    const items = mainNav(page).locator(':is(a, button)');
    await expect(items).toHaveCount(4);
    const report = await items.evaluateAll(elements => elements.map(element => {
      const box = element.getBoundingClientRect();
      const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      return {
        label: element.textContent.trim(),
        inViewport: box.width > 0 && box.left >= 0 && box.right <= window.innerWidth,
        notCovered: Boolean(hit && (hit === element || element.contains(hit))),
        fullyShown: element.scrollWidth <= element.clientWidth + 1
      };
    }));
    expect(report.map(item => item.label)).toEqual(['Home', 'Signature Maker', 'Image to PNG', 'PDF Editor']);
    for (const item of report) expect(item, item.label).toEqual({ label: item.label, inViewport: true, notCovered: true, fullyShown: true });
    const navOverflow = await mainNav(page).evaluate(nav => nav.scrollWidth - nav.clientWidth);
    expect(navOverflow).toBeLessThanOrEqual(1);
  });
});

test('slider percentage label updates while dragging', async ({ page }) => {
  await page.goto('./');
  await page.locator('[data-open="cleaner"]').click();
  const slider = page.locator('#threshold');
  const box = await slider.boundingBox();
  expect(box).not.toBeNull();
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width * ((58 - 10) / (95 - 10)), y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.95, y, { steps: 6 });
  const during = await page.locator('#threshold-value').textContent();
  const value = await slider.inputValue();
  await page.mouse.up();
  expect(value).not.toBe('58');
  expect(during).toBe(value + '%');
});

test('cancelling the PNG save shows a cancelled message', async ({ page }) => {
  await page.addInitScript(() => {
    window.showSaveFilePicker = async () => { throw new DOMException('The user aborted a request.', 'AbortError'); };
  });
  await openCleanerWithImage(page);
  const download = page.getByRole('button', { name: /download transparent png/i });
  await expect(download).toBeEnabled();
  await download.click();
  await expect(page.locator('#toast-region')).toContainText(/cancel/i);
  await expect(page.locator('#toast-region')).not.toContainText(/ready/i);
});

test.describe('PDF editor', () => {
  test('exported signature is cropped to the drawn ink, not the whole 1000 x 300 pad', async ({ page }) => {
    await openEditor(page);
    await page.getByRole('button', { name: /signature/i }).first().click();
    const pad = page.locator('#signature-pad');
    const bounds = await pad.boundingBox();
    await page.mouse.move(bounds.x + 30, bounds.y + 60);
    await page.mouse.down();
    await page.mouse.move(bounds.x + 80, bounds.y + 40, { steps: 5 });
    await page.mouse.move(bounds.x + 130, bounds.y + 70, { steps: 5 });
    await page.mouse.up();
    await page.getByRole('button', { name: /use signature/i }).click();
    await expect.poll(() => objectInk(page)).not.toBeNull();
    const document = await PDFDocument.load(await exportBytes(page));
    const images = document.context.enumerateIndirectObjects()
      .map(([, object]) => object)
      .filter(object => object instanceof PDFRawStream && object.dict.get(PDFName.of('Subtype'))?.toString() === '/Image')
      .map(object => ({ width: object.dict.get(PDFName.of('Width')).asNumber(), height: object.dict.get(PDFName.of('Height')).asNumber() }));
    expect(images.length).toBeGreaterThan(0);
    const signature = images.reduce((a, b) => (b.width > a.width ? b : a));
    expect(signature.width).toBeLessThan(1000);
    expect(signature.height).toBeLessThan(300);
  });

  test('a selected object is removed with the Delete key', async ({ page }) => {
    await openEditor(page);
    await placeWithTool(page, 'tick');
    await page.keyboard.press('Delete');
    await expect.poll(() => objectInk(page)).toBeNull();
  });

  test('a selected object is removed with the accessible Delete object button', async ({ page }) => {
    await openEditor(page);
    await placeWithTool(page, 'tick');
    const remove = page.getByRole('button', { name: /delete object/i });
    await expect(remove).toBeVisible();
    await remove.click();
    await expect.poll(() => objectInk(page)).toBeNull();
  });

  test('₹ and Hindi text export without an error', async ({ page }) => {
    await openEditor(page);
    await placeWithTool(page, 'text');
    await page.locator('#prop-text').fill('Fee ₹500 नाम');
    await page.locator('#prop-text').dispatchEvent('change');
    await page.getByRole('button', { name: 'Export PDF' }).click();
    await expect(page.locator('#toast')).toContainText(/pdf exported/i);
  });

  // Re-opens the exported PDF in the editor and compares where the ink lands with the preview.
  for (const { label, rotation, itemRotation } of [
    { label: 'unrotated page', rotation: 0, itemRotation: 0 },
    { label: 'page with /Rotate 90', rotation: 90, itemRotation: 0 },
    { label: 'object rotated 30 degrees', rotation: 0, itemRotation: 30 }
  ]) {
    test(`exported text lands where the preview shows it (${label})`, async ({ page }) => {
      await openEditor(page, await createPdf({ rotation, blank: true }), 'blank.pdf');
      await placeWithTool(page, 'text');
      if (itemRotation) {
        await page.locator('#prop-rotation').fill(String(itemRotation));
        await page.locator('#prop-rotation').dispatchEvent('change');
      }
      await page.keyboard.press('Escape');
      await page.waitForTimeout(100);
      const preview = await objectInk(page);
      expect(preview).not.toBeNull();
      const exported = await exportBytes(page);
      await page.locator('#pdf-file').setInputFiles({ name: 'exported.pdf', mimeType: 'application/pdf', buffer: exported });
      await expect(page.locator('#document-name')).toHaveText('exported.pdf');
      await page.waitForTimeout(300);
      const rendered = await canvasInkBox(page, '#pdf-canvas', { darkOnly: true });
      expect(rendered, 'exported ink is visible').not.toBeNull();
      const centre = box => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
      const [a, b] = [centre(preview), centre(rendered)];
      expect(Math.abs(a.x - b.x), `centre x preview ${a.x} vs export ${b.x}`).toBeLessThanOrEqual(4);
      expect(Math.abs(a.y - b.y), `centre y preview ${a.y} vs export ${b.y}`).toBeLessThanOrEqual(4);
      expect(Math.abs(preview.width - rendered.width), `width ${preview.width} vs ${rendered.width}`).toBeLessThanOrEqual(Math.max(5, preview.width * 0.2));
      expect(Math.abs(preview.height - rendered.height), `height ${preview.height} vs ${rendered.height}`).toBeLessThanOrEqual(Math.max(5, preview.height * 0.2));
    });
  }
});

test.describe('navigation and routes', () => {
  test('#pdf opens the PDF editor', async ({ page }) => {
    await page.goto('./#pdf');
    await expect(page).toHaveURL(/\/SignStudio\/pdf-editor\.html$/);
    await expect(editorHeading(page)).toBeVisible();
  });

  test('#cleaner opens the Signature Maker directly', async ({ page }) => {
    await page.goto('./#cleaner');
    await expect(cleanerHeading(page)).toBeVisible();
    await expect(homeHeading(page)).toBeHidden();
  });

  test('menu link opens the PDF editor and browser Back returns to Home', async ({ page }) => {
    await page.goto('./');
    await navItem(page, /pdf/i).click();
    await expect(editorHeading(page)).toBeVisible();
    await page.goBack();
    await expect(homeHeading(page)).toBeVisible();
    expect(new URL(page.url()).pathname).toBe('/SignStudio/');
  });

  test('Back from the Signature Maker returns to Home, and the logo link goes Home', async ({ page }) => {
    await page.goto('./');
    await navItem(page, /signature/i).click();
    await expect(cleanerHeading(page)).toBeVisible();
    await expect(page).toHaveURL(/#cleaner$/);
    await page.goBack();
    await expect(homeHeading(page)).toBeVisible();
    await navItem(page, /signature/i).click();
    await page.getByRole('link', { name: /signstudio/i }).first().click();
    await expect(homeHeading(page)).toBeVisible();
  });

  test('the editor logo link returns to Home', async ({ page }) => {
    await page.goto('pdf-editor.html');
    await page.getByRole('link', { name: /signstudio/i }).first().click();
    await expect(homeHeading(page)).toBeVisible();
  });
});

test.describe('accessibility (axe-core)', () => {
  const views = [
    { name: 'Home', open: page => page.goto('./') },
    { name: 'Signature Maker', open: page => page.goto('./').then(() => navItem(page, /signature/i).click()) },
    { name: 'PDF editor (no document)', open: page => page.goto('pdf-editor.html') },
    { name: 'PDF editor (document open)', open: page => openEditor(page) }
  ];
  for (const view of views) {
    test(`no serious or critical issues: ${view.name}`, async ({ page }) => {
      await view.open(page);
      await page.addScriptTag({ path: AXE_PATH });
      const violations = await page.evaluate(async () => {
        const result = await window.axe.run(document);
        return result.violations
          .filter(item => item.impact === 'serious' || item.impact === 'critical')
          .map(item => `${item.id} (${item.impact}) x${item.nodes.length}: ${item.nodes.slice(0, 3).map(node => node.target.join(' ')).join(' | ')}`);
      });
      expect(violations).toEqual([]);
    });
  }
});
