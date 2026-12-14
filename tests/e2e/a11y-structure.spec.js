// Phase 3 accessibility structure: headings, landmarks, skip link, labelled panels and
// keyboard access. axe (readiness.spec.js) covers contrast; these cover page structure.
import { test, expect } from '@playwright/test';
import { openEditor, canvasInkBox } from './fixtures.js';

async function expectOneVisibleH1(page) {
  await expect(page.locator('h1:visible')).toHaveCount(1);
}

async function expectLandmarks(page, { footer }) {
  await expect(page.getByRole('banner')).toHaveCount(1);
  await expect(page.getByRole('main')).toHaveCount(1);
  if (footer) await expect(page.getByRole('contentinfo')).toHaveCount(1);
  // Complementary landmarks (<aside>) must be top level, never inside <main>.
  await expect(page.locator('main aside, main [role="complementary"]')).toHaveCount(0);
}

for (const { name, url } of [{ name: 'Home', url: './' }, { name: 'Signature Maker', url: './#cleaner' }]) {
  test(`${name}: one h1 and header, main and footer landmarks`, async ({ page }) => {
    await page.goto(url);
    await expectOneVisibleH1(page);
    await expectLandmarks(page, { footer: true });
  });
}

test('PDF editor: one h1 before and after a document is opened, and no aside inside main', async ({ page }) => {
  await page.goto('pdf-editor.html');
  await expectOneVisibleH1(page);
  await expectLandmarks(page, { footer: false });
  await openEditor(page);
  await expectOneVisibleH1(page);
  await expect(page.locator('h1:visible')).toContainText('fixture.pdf');
  await expectLandmarks(page, { footer: false });
});

for (const { name, url } of [{ name: 'Home', url: './' }, { name: 'PDF editor', url: 'pdf-editor.html' }]) {
  test(`${name}: the first Tab stop is a skip link that moves focus to the main content`, async ({ page }) => {
    await page.goto(url);
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to main content' });
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('main')).toBeFocused();
  });
}

test('the skip link on the Signature Maker keeps the Signature Maker view open', async ({ page }) => {
  await page.goto('./#cleaner');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  await expect(page.getByRole('heading', { name: /signature maker/i })).toBeVisible();
});

test('the cleaner settings panel is a labelled region', async ({ page }) => {
  await page.goto('./#cleaner');
  await expect(page.getByRole('region', { name: 'Cleanup controls' })).toBeVisible();
});

test('the page view can be focused and a selected object moved with the arrow keys', async ({ page }) => {
  await openEditor(page);
  const pageRegion = page.getByRole('region', { name: 'Page view' });
  await expect(pageRegion).toHaveAttribute('tabindex', '0');
  await page.locator('#more-tools').click();
  await page.locator('[data-tool="tick"]').click();
  await page.locator('#object-canvas').click({ position: { x: 120, y: 150 } });
  await expect.poll(() => canvasInkBox(page, '#object-canvas')).not.toBeNull();
  const before = await canvasInkBox(page, '#object-canvas');
  await pageRegion.focus();
  await expect(pageRegion).toBeFocused();
  await page.keyboard.press('Shift+ArrowRight');
  await expect.poll(async () => (await canvasInkBox(page, '#object-canvas')).x).toBeGreaterThan(before.x + 5);
});
