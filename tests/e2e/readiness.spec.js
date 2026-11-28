// Deployment-readiness acceptance tests (Phase 1). Written before the fixes.
import { createRequire } from 'node:module';
import { test, expect } from '@playwright/test';
import { PDFDocument, PDFName, PDFRawStream } from 'pdf-lib';
import { openCleanerWithImage, openPdfEditor, overlayInk } from './fixtures.js';

const require = createRequire(import.meta.url);
const AXE_PATH = require.resolve('axe-core/axe.min.js');
const mainNav = page => page.getByRole('navigation', { name: /main/i });
const navItem = (page, name) => mainNav(page).locator(':is(a, button)', { hasText: name });
const homeHeading = page => page.getByRole('heading', { name: /work with your files/i });
const pdfHeading = page => page.getByRole('heading', { name: /fill and edit pdf documents/i });

test.describe('mobile layout at 390 px', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('all three menu items are visible and not clipped', async ({ page }) => {
    await page.goto('./');
    const items = mainNav(page).locator(':is(a, button)');
    await expect(items).toHaveCount(3);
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
  const startX = box.x + box.width * ((58 - 10) / (95 - 10));
  await page.mouse.move(startX, y);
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

test('exported signature is cropped to the drawn ink, not the whole 1000 x 300 pad', async ({ page }) => {
  await openPdfEditor(page);
  await page.getByRole('button', { name: /create handwritten signature/i }).click();
  const pad = page.getByLabel(/draw your signature/i);
  const bounds = await pad.boundingBox();
  await page.mouse.move(bounds.x + 30, bounds.y + 60);
  await page.mouse.down();
  await page.mouse.move(bounds.x + 80, bounds.y + 40, { steps: 5 });
  await page.mouse.move(bounds.x + 130, bounds.y + 70, { steps: 5 });
  await page.mouse.up();
  await page.getByRole('button', { name: /use signature/i }).click();
  await page.getByRole('button', { name: /prepare final pdf/i }).click();
  await expect(page.locator('#pdf-final')).toBeVisible();
  const base64 = await page.evaluate(async () => {
    const response = await fetch(document.querySelector('#pdf-final-preview').src);
    const bytes = new Uint8Array(await response.arrayBuffer());
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary);
  });
  const document = await PDFDocument.load(Buffer.from(base64, 'base64'));
  const images = document.context.enumerateIndirectObjects()
    .map(([, object]) => object)
    .filter(object => object instanceof PDFRawStream && object.dict.get(PDFName.of('Subtype'))?.toString() === '/Image')
    .map(object => ({ width: object.dict.get(PDFName.of('Width')).asNumber(), height: object.dict.get(PDFName.of('Height')).asNumber() }));
  expect(images.length).toBeGreaterThan(0);
  const signature = images.reduce((a, b) => (b.width > a.width ? b : a));
  expect(signature.width).toBeLessThan(1000);
  expect(signature.height).toBeLessThan(300);
});

test.describe('placed items can be removed', () => {
  async function placeTick(page) {
    await page.locator('[data-mark="tick"]').click();
    const overlay = page.locator('#pdf-overlay');
    await overlay.click({ position: { x: 100, y: 100 } });
    await expect.poll(() => overlayInk(page)).toBeGreaterThan(0);
    await overlay.click({ position: { x: 110, y: 110 } });
  }

  test('with the Delete key', async ({ page }) => {
    await openPdfEditor(page);
    await placeTick(page);
    await page.keyboard.press('Delete');
    await expect.poll(() => overlayInk(page)).toBe(0);
  });

  test('with an accessible remove (×) button', async ({ page }) => {
    await openPdfEditor(page);
    await placeTick(page);
    const remove = page.locator('#pdf-layout').getByRole('button', { name: /remove/i });
    await expect(remove).toBeVisible();
    await remove.click();
    await expect.poll(() => overlayInk(page)).toBe(0);
  });
});

test.describe('hash routes', () => {
  test('#pdf opens the PDF tool directly', async ({ page }) => {
    await page.goto('./#pdf');
    await expect(pdfHeading(page)).toBeVisible();
    await expect(homeHeading(page)).toBeHidden();
  });

  test('browser Back returns to Home', async ({ page }) => {
    await page.goto('./');
    await navItem(page, /pdf filler/i).click();
    await expect(pdfHeading(page)).toBeVisible();
    await expect(page).toHaveURL(/#pdf$/);
    await page.goBack();
    await expect(homeHeading(page)).toBeVisible();
    expect(new URL(page.url()).pathname).toBe('/SignStudio/');
  });

  test('logo link returns to Home', async ({ page }) => {
    await page.goto('./');
    await navItem(page, /pdf filler/i).click();
    await expect(pdfHeading(page)).toBeVisible();
    await page.getByRole('link', { name: /signstudio/i }).first().click();
    await expect(homeHeading(page)).toBeVisible();
  });
});

test.describe('accessibility (axe-core)', () => {
  for (const view of ['home', 'cleaner', 'pdf']) {
    test(`no serious or critical issues on the ${view} view`, async ({ page }) => {
      await page.goto('./');
      if (view !== 'home') await navItem(page, view === 'pdf' ? /pdf filler/i : /image/i).click();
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
